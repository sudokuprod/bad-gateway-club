"""Use the browser desk through its actual loopback server and container PTY."""
import argparse
import base64
from contextlib import contextmanager
import errno
import hashlib
from http.client import HTTPConnection, HTTPResponse
import json
import os
import pty
import re
import secrets
import select
import socket
import struct
import subprocess
import sys
import termios
import threading
import time
from urllib.parse import urlsplit

from attached import LAUNCH
from terminal import OUT, ROOT, PROMPT, plain, require


def request(url, *, authorized=True, method="GET", path="/state"):
    conn = HTTPConnection("127.0.0.1", url.port, timeout=5)
    headers = {"Authorization": "Bearer " + url.fragment[5:]} if authorized else {}
    try:
        conn.request(method, path, headers=headers)
        response = conn.getresponse()
        return response.status, response.read()
    finally:
        conn.close()


def snapshot(url, status, *events):
    deadline = time.monotonic() + 20
    while time.monotonic() < deadline:
        code, raw = request(url)
        require(code == 200 and b"private-test-note" not in raw and url.fragment[5:].encode() not in raw,
                "Invalid or sensitive snapshot")
        data = json.loads(raw)
        recent = tuple(e["kind"] for e in data["timeline"][-len(events):])
        if data.get("status") == status and recent == events:
            return data
        time.sleep(.15)
    raise RuntimeError(f"No {events} in {status} state")


# A small independent client for the Linux runner. No browser installation required.
class Socket:
    def __init__(self, sock, reader):
        self.sock, self.reader = sock, reader

    def send(self, body, opcode=2):
        require(len(body) < 126, "Expected a short test frame")
        mask = secrets.token_bytes(4)
        masked = bytes(b ^ mask[i % 4] for i, b in enumerate(body))
        self.sock.sendall(bytes((128 | opcode, 128 | len(body))) + mask + masked)

    def json(self, **data):
        self.send(json.dumps(data).encode(), 1)

    def receive(self):
        while True:
            header = self.reader.read(2)
            if not header:
                return 8, b""
            require(len(header) == 2 and header[0] & 240 == 128 and header[1] < 128, "Invalid server frame")
            op, size = header[0] & 15, header[1]
            if size > 125:
                size = int.from_bytes(self.reader.read(2 if size == 126 else 8), "big")
            require(size <= 131072, "Unbounded server frame")
            body = self.reader.read(size)
            require(len(body) == size, "Truncated frame")
            if op != 9:
                return op, body
            self.send(body, 10)

    def output(self, expected="", until=PROMPT):
        raw = bytearray()
        deadline = time.monotonic() + 20
        while len(raw) < 262144 and time.monotonic() < deadline:
            try:
                opcode, body = self.receive()
            except TimeoutError:
                raise RuntimeError(f"Timed out waiting for {expected or until!r} in the PTY") from None
            require(opcode == 2, "Unexpected end of terminal output")
            raw.extend(body)
            text = plain(raw)
            # Ignore a prompt restored from scrollback or redrawn by a window change.
            if expected in text and until in text[text.index(expected) + len(expected):]:
                return text
        raise RuntimeError(f"Missing PTY result {expected!r}")

    def command(self, line, expected="", *, until=PROMPT):
        self.send(line.encode() + b"\r")
        return self.output(expected, until)


@contextmanager
def upgrade(url, *, bad_host=False, origin="local", path="/terminal"):
    key = base64.b64encode(secrets.token_bytes(16)).decode()
    host = "invalid.test" if bad_host else url.netloc
    headers = [f"GET {path} HTTP/1.1", "Host: " + host, "Connection: Upgrade",
               "Upgrade: websocket", "Sec-WebSocket-Version: 13", "Sec-WebSocket-Key: " + key]
    if origin:
        headers.append("Origin: " + ("http://" + url.netloc if origin == "local" else origin))
    with socket.create_connection(("127.0.0.1", url.port), timeout=15) as sock:
        sock.sendall(("\r\n".join(headers) + "\r\n\r\n").encode())
        with HTTPResponse(sock) as response:
            response.begin()
            if bad_host or origin != "local":
                require(response.status in (400, 403), "Accepted the wrong authority or origin")
                yield None
                return
            challenge = (key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").encode()
            accept = base64.b64encode(hashlib.sha1(challenge, usedforsecurity=False).digest()).decode()
            require(response.status == 101 and response.getheader("Sec-WebSocket-Accept") == accept,
                    "WebSocket upgrade failed")
            yield Socket(sock, response.fp)


@contextmanager
def terminal(url, *, resume=False):
    deadline = time.monotonic() + 5
    while True:
        with upgrade(url) as channel:
            channel.json(token=url.fragment[5:], cols=100, rows=24)
            response = channel.receive()
            if response == (1, b"ready"):
                yield channel
                return
            require(resume and response == (1, b"busy") and time.monotonic() < deadline,
                    "Could not attach the terminal")
        time.sleep(.1)


def exercise(url):
    require(request(url, authorized=False)[0] == 403, "Unprotected state")
    require(request(url, method="POST", path="/terminal")[0] in (405, 501), "Unexpected HTTP command route")
    require(request(url, path="/lab/service.py")[0] == 404, "Unexpected public file")
    for invalid in (dict(bad_host=True), dict(origin=None), dict(origin="https://invalid.test")):
        with upgrade(url, **invalid):
            pass
    with upgrade(url) as other:
        other.json(token=secrets.token_hex(16), cols=80, rows=24)
        opcode, body = other.receive()
        require(opcode == 8 or (opcode == 1 and body != b"ready" and other.receive()[0] == 8),
                "A wrong key gained access")
    with terminal(url) as shell:
        shell.output()
        with upgrade(url) as other:
            other.json(token=url.fragment[5:], cols=100, rows=24)
            require(other.receive() == (1, b"busy"), "A second tab took the shell")
        require(snapshot(url, "open", "start")["latest"] is None, "A new lab showed a stored verdict")
        shell.command("id -u", "\n10001\n")
        shell.command("stty size", "\n24 100\n")
        shell.json(cols=80, rows=24)
        shell.command("stty size", "\n24 80\n")
        shell.command("sh -c 'echo running; exec sleep 20'", until="\nrunning\n")
        shell.send(b"\x03")
        shell.output()
        shell.command("echo $?", "\n130\n")
        shell.command("marker=retained")
        shell.send(struct.pack("!H", 1000), 8)
    with terminal(url, resume=True) as shell:
        shell.command('echo "resumed-$marker"', "\nresumed-retained\n")
        shell.command("http 8080/orders", "HTTP 502")
        shell.command("note private-test-note")
        initial = shell.command("check", "0/5 orders verified")
        require("Saved route" not in initial and "upstream=" not in initial, "First check suggested a repair")
        require(not snapshot(url, "open", "check")["latest"]["passed"], "Initial measurement passed")
        shell.command("edit proxy.conf", until="edit> ")
        shell.command("2", until="2> ")
        shell.command("upstream=9120", until="edit> ")
        saved = shell.command("w", "Settings changed on disk")
        require("Auto-check" in saved and "0/5 orders verified" in saved, "A saved but unapplied fix passed")
        changed = snapshot(url, "open", "edit", "check")
        require(not changed["latest"]["passed"], "The second failure did not follow the save")
        start = time.monotonic()
        shell.command("reload proxy", "RESTORED  /")
        result = snapshot(url, "restored", "restored")
        elapsed = time.monotonic() - start
        require(result["latest"]["passed"] and result["latest"]["checks"][-1]["name"] == "Cold start",
                "Missing proof from the live session")
        shell.send(b"exit 0\r")
        while True:
            opcode, data = shell.receive()
            if opcode == 8 or (opcode == 1 and data == b"exit"):
                break
            require(opcode == 2, "Unexpected exit frame")
    print(f"PASS  browser PTY · access, one tab, resize, Ctrl-C, resume, edit, reload to state in {elapsed:.3f}s")


def host_output(fd):
    result = bytearray()
    while select.select([fd], [], [], 0)[0]:
        try:
            block = os.read(fd, 8192)
        except OSError as exc:
            if exc.errno == errno.EIO:
                break
            raise
        if not block:
            break
        result.extend(block)
    return result


class ChooserOutput:
    """Consume the host PTY throughout a browser run, as an open terminal would."""
    def __init__(self, master):
        self.master = master
        self.output = bytearray()
        self.stopped = threading.Event()
        self.reader = threading.Thread(target=self.read, daemon=True)
        self.reader.start()

    def read(self):
        while not self.stopped.wait(.04):
            self.output.extend(host_output(self.master))

    def close(self):
        self.stopped.set()
        self.reader.join()

    def verify_exit(self, child):
        require(child.wait(timeout=20) == 0, "Chooser did not exit with Bash")
        self.close()
        self.output.extend(host_output(self.master))
        require(not re.search(rb"[a-f0-9]{32}", self.output), "Possible key in launcher output")


def launch(port, *, chrome=False, pulse=False, experiment=None):
    session = [experiment or "checkout", "--session", "desk-" + secrets.token_hex(5)]
    master, slave = pty.openpty()
    receive, send = os.pipe()
    env = dict(os.environ, TERM="xterm-256color", TEST_OPENER_FD=str(send))
    env.pop("NO_COLOR", None)
    termios.tcsetwinsize(slave, (32, 118))
    child = None
    # Long bilingual lab briefs can fill the host PTY while Chrome owns Bash.
    # Drain output concurrently, then check its full contents after exit.
    capture = ChooserOutput(master)
    try:
        try:
            child = subprocess.Popen([sys.executable, "-B", "-c", LAUNCH, "start", *session,
                                      "--seed", "trial-c", "--web", "--web-port", str(port)],
                                     cwd=ROOT, env=env, stdin=slave, stdout=slave, stderr=slave,
                                     pass_fds=(send,), start_new_session=True)
        finally:
            os.close(slave)
            os.close(send)
        require(select.select([receive], [], [], 45)[0], "Desktop opener timed out")
        link = os.read(receive, 256).decode()
        require(re.fullmatch(r"http://127\.0\.0\.1:\d+/#desk=[a-f0-9]{32}", link), "Missing local desk URL")
        url = urlsplit(link)
        require(not port or url.port == port, "Desk ignored its port")
        if chrome or pulse or experiment:
            OUT.mkdir(exist_ok=True)
            script = "tests/pulse_check.cjs" if pulse else "tests/desk.cjs"
            args = ["node", "tests/experiments.cjs", experiment] if experiment else ["node", script]
            subprocess.run(args, cwd=ROOT, input=link, text=True, timeout=120, check=True)
        else:
            exercise(url)
        require(child.wait(timeout=20) == 0, "Desk launcher did not exit cleanly")
        capture.close()
        capture.output.extend(host_output(master))
        require(url.fragment[5:].encode() not in capture.output, "Desk key leaked in launcher output")
        try:
            request(url)
        except OSError:
            pass
        else:
            raise RuntimeError("Desk still serving after exit")
    finally:
        os.close(receive)
        capture.close()
        os.close(master)
        if child is not None:
            if child.poll() is None:
                child.terminate()
                try:
                    child.wait(timeout=10)
                except subprocess.TimeoutExpired:
                    child.kill()
                    child.wait(timeout=5)
            subprocess.run(["./bgc", "stop", *session, "--yes"], cwd=ROOT,
                           stdout=subprocess.DEVNULL, check=True, timeout=30)
    print("PASS  desk closed, link kept private, container removed")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=0)
    parser.add_argument("--chrome", action="store_true")
    parser.add_argument("--pulse", action="store_true", help="test the live diagnostics in Chrome")
    parser.add_argument("--investigations", action="store_true", help="Opening evidence in live labs")
    parser.add_argument("--experiments", action="store_true", help="Live checkout load and model rollback inspectors")
    args = parser.parse_args()
    if args.experiments:
        for lab in ("checkout", "modelgate"):
            launch(args.port, experiment=lab)
    if args.investigations:
        for lab in ("oom", "readonly", "slo", "tfplan"):
            launch(args.port, experiment=lab)
    if not (args.pulse or args.experiments or args.investigations) or args.chrome:
        launch(args.port)
    if args.chrome:
        launch(args.port, chrome=True)
    if args.pulse:
        launch(args.port, pulse=True)
