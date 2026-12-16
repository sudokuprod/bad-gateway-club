"""One local, authenticated browser owns the already selected lab's PTY."""
import contextlib
import json
import os
import secrets
import select
import socket
import struct
import subprocess
import threading
import time

from engine import EngineError
from wsframes import frame, read_frame, upgrade

REPLAY = 128 * 1024
WINDOW = 256 * 1024
GRACE = 45


def _unique(items):
    fields = dict(items)
    if len(fields) != len(items):
        raise ValueError
    return fields


def _control(payload):
    if len(payload) > 256:
        raise ValueError
    fields = json.loads(payload.decode("utf-8"), object_pairs_hook=_unique)
    if not isinstance(fields, dict):
        raise ValueError
    return fields


def _resize(fields):
    if set(fields) != {"cols", "rows"}:
        raise ValueError
    cols, rows = fields["cols"], fields["rows"]
    if not (type(cols) is int and type(rows) is int and 2 <= cols <= 500 and 2 <= rows <= 200):
        raise ValueError
    return struct.pack("!cIHH", b"r", 4, cols, rows)


def _handshake(reader, authorization):
    opcode, raw = read_frame(reader)
    if opcode != 1:
        raise ValueError
    fields = _control(raw)
    token = fields.pop("token", None)
    if type(token) is not str or not secrets.compare_digest(("Bearer " + token).encode(), authorization):
        raise ValueError
    flow = fields.pop("flow", False)
    if type(flow) is not bool:
        raise ValueError
    return _resize(fields), flow


class Bridge:
    """The CLI owns the worker. There is no operation for choosing a target over the wire."""
    def __init__(self, process):
        self.process = process
        self.attempt = None
        self.owner = threading.Lock()
        self.finished = threading.Event()
        self.output = threading.Event()  # A coalesced wake-up, never a command or payload.
        self.deadline = time.monotonic() + 90
        self.history = bytearray()
        self.pending = bytearray()
        self.client = None

    def __enter__(self):
        os.set_blocking(self.process.stdin.fileno(), False)
        return self

    def __exit__(self, *exc):
        self.finished.set()
        client = self.client
        if client:
            with contextlib.suppress(OSError):
                client.shutdown(socket.SHUT_RDWR)
        with self.owner:
            # EOF tells the worker to reap its own terminal, leaving services running.
            self.process.stdin.close()
            self.process.stdout.close()
            try:
                self.process.wait(timeout=4)
            except subprocess.TimeoutExpired:
                self.process.kill()
                self.process.wait()
            self.history.clear()
            self.pending.clear()

    def wait(self):
        while not self.finished.wait(.15):
            if self.owner.locked():
                continue
            if self.process.poll() is not None:
                break
            if time.monotonic() >= self.deadline:
                if not self.history:
                    raise EngineError("No browser connected. Retry --web on a local desktop.")
                return 0
        try:
            return self.process.wait(timeout=4)
        except subprocess.TimeoutExpired:
            raise EngineError("The terminal stopped responding. Rejoin with shell.") from None

    def serve(self, handler, authorization=None):
        if not upgrade(handler):
            return
        conn = handler.connection
        conn.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1)
        try:
            size, flow = _handshake(handler.rfile, authorization or handler.server.authorization)
            if not self.owner.acquire(blocking=False):
                conn.sendall(frame(1, b"busy") + frame(8, b""))
                return
            try:
                if not self.finished.is_set():
                    self.client = conn
                    self._stream(conn, handler.rfile, size, flow)
            finally:
                self.deadline = time.monotonic() + GRACE
                self.client = None
                self.owner.release()
        except (ValueError, RecursionError):
            with contextlib.suppress(OSError):
                conn.sendall(frame(8, struct.pack("!H", 1008)))
        except (EOFError, OSError):
            pass  # The open PTY can be reattached after a tab reload.

    def _queue(self, payload):
        if len(self.pending) + len(payload) > WINDOW:
            raise ValueError
        self.pending.extend(payload)

    def _stream(self, conn, reader, size, flow):
        source, target = self.process.stdout, self.process.stdin
        self._queue(size)
        conn.sendall(frame(1, b"ready"))
        outstanding = len(self.history)
        for start in range(0, outstanding, 16384):
            conn.sendall(frame(2, bytes(self.history[start:start + 16384])))
        while not self.finished.is_set():
            # Only read more output when the browser has rendered earlier writes.
            watch = [conn, source] if not flow or outstanding < WINDOW else [conn]
            ready, writable, _ = select.select(watch, [target] if self.pending else [], [], .5)
            if source in ready:
                chunk = os.read(source.fileno(), 16384)
                if not chunk:
                    self.finished.set()
                    conn.sendall(frame(1, b"exit") + frame(8, b""))
                    return
                if not self.output.is_set():
                    self.output.set()
                self.history.extend(chunk)
                if len(self.history) > REPLAY:
                    del self.history[:-REPLAY]
                if flow:
                    outstanding += len(chunk)
                conn.sendall(frame(2, chunk))
            if target in writable:
                sent = os.write(target.fileno(), self.pending)
                del self.pending[:sent]
            if conn not in ready:
                continue
            opcode, raw = read_frame(reader)
            if opcode == 8:
                conn.sendall(frame(8, raw))
                return
            if opcode == 9:
                conn.sendall(frame(10, raw))
            elif opcode == 2 and raw:
                self._queue(struct.pack("!cI", b"i", len(raw)) + raw)
            elif opcode == 1:
                fields = _control(raw)
                if flow and self.attempt is not None and set(fields) == {"step", "assisted"}:
                    step, aid = fields["step"], fields["assisted"]
                    if type(step) is not int or not 0 <= step <= 4 or type(aid) is not bool:
                        raise ValueError
                    self.attempt.lesson(step, aid)
                elif flow and set(fields) == {"ack"}:
                    ack = fields["ack"]
                    if type(ack) is not int or not 1 <= ack <= outstanding:
                        raise ValueError
                    outstanding -= ack
                else:
                    self._queue(_resize(fields))
