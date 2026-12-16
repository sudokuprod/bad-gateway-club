"""Keep a native interactive Bash in charge of the terminal.

The prompt hook sends only a numbered pulse over a private socket. In
browser mode a separate process relays opaque bytes to a container PTY.
"""
import errno
import fcntl
import json
import os
from pathlib import Path
import select
import signal
import socket
import struct
import subprocess
import sys
import termios

import desk
import history
from panel import Panel


def watched(case):
    if case in ("checkout", "returns"):
        return ("proxy.conf", "orders.conf")
    if case == "rates":
        return ("zone.ini",)
    if case == "queue":
        return ("queue.conf", "spool", "spool/pending.json")
    return (case + ".conf",)


def fingerprint(case):
    """Detect permission changes and atomic replacement without reading files."""
    result = []
    for name in watched(case):
        try:
            s = os.lstat(name)
            # A successful job creates a file, changing the directory times.
            if name == "spool":
                result.append((s.st_ino, s.st_mode))
            else:
                result.append((s.st_ino, s.st_mode, s.st_size, s.st_ctime_ns, s.st_mtime_ns))
        except OSError:
            result.append(None)
    return result


def state(case, data=None):
    if data is None:
        data = history._read()
    events = data["events"]
    last = data["latest"] if data["validity"] == "measured" else None
    status = "restored" if last and last["passed"] else "open"
    if data["validity"] == "error":
        status = "error"
    # A shared, non-blocking read of the existing verifier lock has no side effects.
    fd = os.open("/tmp", os.O_DIRECTORY | os.O_RDONLY)
    try:
        try:
            fcntl.flock(fd, fcntl.LOCK_SH | fcntl.LOCK_NB)
        except BlockingIOError:
            status, last = "checking", None
    finally:
        os.close(fd)
    return dict(case=case, latest=last, timeline=events, status=status)


class Shift:
    def __init__(self, case, session, *, browser=False):
        self.case = case
        self.panel = None if browser else Panel(session)
        self.files = fingerprint(case)
        self.started = False

    def refresh(self, *, clear=False):
        data = history._read()
        snapshot = state(self.case, data) if self.panel else None
        files = fingerprint(self.case)
        changed = files != self.files or data["validity"] == "changed"
        if self.panel and not self.started and not self.panel.draw(snapshot):
            desk.brief(self.case)
            desk.line("Auto-check after changes. Probes send traffic.", "36")
        if changed:
            if self.panel:
                self.panel.draw(dict(snapshot, status="checking"))
            desk.line("Auto-check  /  Verifying recovery", "1;36")
            try:
                report, streak = desk.measure(self.case)
                saved = any(name.endswith(".conf") and before != after
                            for name, before, after in zip(watched(self.case), self.files, files))
                desk.render(report["checks"], streak=streak, saved=saved)
            except (OSError, ValueError, KeyError) as error:
                desk.line(f"Check unavailable. {error} Run check to retry.", "33")
            if self.panel:
                snapshot = state(self.case)
        self.files = fingerprint(self.case)
        self.started = True
        if self.panel:
            self.panel.draw(snapshot, clear=clear)


def run(case, session, *, browser=False):
    shift = Shift(case, session, browser=browser)
    parent, pulse = socket.socketpair()
    with parent, pulse, parent.makefile("rb", buffering=0) as prompts:
        fd = pulse.fileno()
        env = dict(os.environ, BF_PANEL_FD=str(fd))
        if browser:
            env.update(TERM="xterm-256color", BF_BROWSER="1")
        shell = subprocess.Popen(["bash", "--noprofile", "--rcfile", "/opt/bf/bashrc", "-i"],
                                 env=env, pass_fds=(fd,))
        pulse.close()
        try:
            while shell.poll() is None:
                if not select.select([parent], [], [], .25)[0]:
                    continue
                request = prompts.readline(32)
                if not request:
                    break
                if request[:1] not in (b"p", b"c") or not request[1:-1].isdigit():
                    continue
                try:
                    shift.refresh(clear=request.startswith(b"c"))
                except (ValueError, KeyError, OSError) as exc:
                    if shift.panel:
                        shift.panel.close()
                    desk.line(f"Workspace unavailable. {exc} Use check or exit.", "33")
                parent.sendall(request[1:])
            return shell.wait()
        finally:
            if shift.panel:
                shift.panel.close()


HEADER = struct.Struct("!cI")
SIZE = struct.Struct("!HH")


def _dimensions(payload):
    cols, rows = SIZE.unpack(payload)
    if not (2 <= cols <= 500 and 2 <= rows <= 200):
        raise ValueError("Invalid terminal size")
    return rows, cols


def _frame(data):
    """Consume at most one complete input or resize record."""
    if len(data) < HEADER.size:
        return None
    kind, length = HEADER.unpack_from(data)
    if not (kind == b"i" and 1 <= length <= 65536 or kind == b"r" and length == SIZE.size):
        raise ValueError("Invalid terminal record")
    end = HEADER.size + length
    if len(data) < end:
        return None
    payload = data[HEADER.size:end]
    del data[:end]
    return kind, payload


def _write(fd, buffer):
    try:
        del buffer[:os.write(fd, buffer)]
    except BlockingIOError:
        pass


def _relay(master, child, pending):
    """Keep reading control input even with a full output pipe or a stopped job."""
    os.set_blocking(master, False)
    os.set_blocking(1, False)
    incoming, outgoing = bytearray(), bytearray()
    while True:
        while not incoming and (frame := _frame(pending)):
            kind, payload = frame
            if kind == b"r":
                termios.tcsetwinsize(master, _dimensions(payload))
            else:
                incoming = payload
        read = [0] if outgoing else [0, master]
        write = ([master] if incoming else []) + ([1] if outgoing else [])
        ready, writable, _ = select.select(read, write, [], .15)
        if 0 in ready:
            chunk = os.read(0, 16384)
            if not chunk:
                return 2 if pending else 0
            pending.extend(chunk)
            if len(pending) > 256 * 1024:
                raise ValueError("Terminal input stalled")
        if master in ready:
            try:
                outgoing.extend(os.read(master, 16384))
            except OSError as exc:
                if exc.errno != errno.EIO:  # Linux signals PTY disconnect with EIO.
                    raise
            if not outgoing:
                return child.wait(timeout=1)
        elif not outgoing and child.poll() is not None:
            return child.returncode
        if master in writable:
            _write(master, incoming)
        if 1 in writable:
            _write(1, outgoing)


def _adopt_jobs():
    # Linux normally reparents an orphaned Bash job to the lab's PID 1.
    # Keep these descendants in this exec so disconnect also ends background jobs.
    if sys.platform == "linux":
        import ctypes
        PR_SET_CHILD_SUBREAPER = 36
        if ctypes.CDLL(None).prctl(PR_SET_CHILD_SUBREAPER, 1, 0, 0, 0) != 0:
            raise OSError("Cannot supervise terminal jobs")


def _reap_jobs():
    if sys.platform == "linux":
        children = Path(f"/proc/self/task/{os.getpid()}/children")
        # Only direct descendants of this dedicated single-threaded relay.
        # Reaping them may bring another generation into our care.
        while pids := children.read_text().split():
            for pid in map(int, pids):
                os.kill(pid, signal.SIGKILL)
                os.waitpid(pid, 0)


def browser_pty(argv):
    """The initial dimensions must be known before Bash renders its first line."""
    pending = bytearray()
    while not (frame := _frame(pending)):
        chunk = os.read(0, 16384)
        if not chunk:
            return 2
        pending.extend(chunk)
    if frame[0] != b"r":
        return 2
    size = _dimensions(frame[1])
    _adopt_jobs()
    master, slave = os.openpty()
    child = None
    try:
        termios.tcsetwinsize(slave, size)
        child = subprocess.Popen(argv, stdin=slave, stdout=slave, stderr=slave, start_new_session=True)
        os.close(slave)
        slave = None
        return _relay(master, child, pending)
    finally:
        os.close(master)
        if slave is not None:
            os.close(slave)
        if child is not None:
            try:
                child.wait(timeout=.25)
            except subprocess.TimeoutExpired:
                child.kill()
                child.wait()
            _reap_jobs()


if __name__ == "__main__":
    os.chdir("/work")
    ticket = Path("/proc/1/cmdline").read_bytes().rstrip(b"\0").split(b"\0")[-1].decode()
    if sys.argv[1:] == ["state"]:
        view = state(ticket)
        view["timeline"] = [e for e in view["timeline"] if e["kind"] != "error"]
        print(json.dumps(view))
    elif sys.argv[1] == "browser":
        try:
            sys.exit(browser_pty([sys.executable, "-Bs", __file__, "browser-shell", sys.argv[2]]))
        except (ValueError, OSError, subprocess.TimeoutExpired):
            print("Terminal stream unavailable.", file=sys.stderr)
            sys.exit(2)
    elif sys.argv[1] == "browser-shell":
        fcntl.ioctl(0, termios.TIOCSCTTY, 0)
        from catalog import CASES
        desk.line("Start with " + CASES[ticket]["probe"], "36")
        desk.line("Type guide for tools. Use exit to leave the lab.")
        desk.line()
        sys.exit(run(ticket, sys.argv[2], browser=True))
    else:
        sys.exit(run(ticket, sys.argv[2]))
