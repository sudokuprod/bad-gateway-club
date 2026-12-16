"""Drive the real checkout shell in two PTYs and save spoiler-free excerpts."""
import contextlib
import errno
import os
from pathlib import Path
import pty
import re
import secrets
import select
import subprocess
import termios
import time

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "out"
PROMPT = "bf /work $ "
CSI = re.compile(r"\x1b\[[0-?]*[ -/]*[@-~]")
SGR = re.compile(rb"\x1b\[[0-9;]+m")


def require(ok, message):
    if not ok:
        raise RuntimeError(message)


def plain(data):
    return CSI.sub("", data.decode(errors="replace")).replace("\r", "")


class Terminal:
    def __init__(self, fd):
        self.fd = fd
        self.raw = b""

    def read(self, token=PROMPT, timeout=12):
        deadline = time.monotonic() + timeout
        chunk = b""
        while True:
            remaining = deadline - time.monotonic()
            if remaining <= 0 or not select.select([self.fd], [], [], remaining)[0]:
                break
            try:
                data = os.read(self.fd, 8192)
            except OSError as exc:
                if exc.errno != errno.EIO:
                    raise
                break  # Linux closes the slave with EIO.
            if not data:
                break
            self.raw += data
            chunk += data
            text = plain(chunk)
            if token in text:
                return text
        raise RuntimeError(f"Expected {token!r}, last output {plain(self.raw)[-600:]!r}")

    def command(self, line, expected="", *, until=PROMPT):
        os.write(self.fd, (line + "\n").encode())
        text = self.read(until)
        require(expected in text, f"Missing {expected!r} in {text!r}")
        return text


@contextlib.contextmanager
def checkout(columns, *, workspace=False, case="checkout"):
    session = [case, "--session", "pty-" + secrets.token_hex(6)]
    flags = ["--seed", "trial-c"] if case == "checkout" else []
    if not workspace:
        flags.append("--plain")
    env = os.environ.copy()
    for key in ("NO_COLOR", "COLUMNS", "LINES"):
        env.pop(key, None)
    if columns == 42:
        env.update(TERM="dumb", NO_COLOR="1")
    else:
        env["TERM"] = "xterm-256color"
    master, slave = pty.openpty()
    try:
        termios.tcsetwinsize(slave, (32, columns))
        with subprocess.Popen(["./bgc", "start", *session, *flags], cwd=ROOT, env=env,
                              stdin=slave, stdout=slave, stderr=slave, start_new_session=True) as child:
            os.close(slave)
            slave = None
            try:
                yield Terminal(master)
                os.write(master, b"exit 0\n")
                require(child.wait(timeout=12) == 0, "Interactive CLI did not exit cleanly")
            finally:
                if child.poll() is None:
                    child.kill()
    finally:
        if slave is not None:
            os.close(slave)
        os.close(master)
        result = subprocess.run(["./bgc", "stop", *session, "--yes"], cwd=ROOT,
                                text=True, capture_output=True, timeout=30)
        require(result.returncode == 0, f"Cleanup failed for {session[-1]}: {result.stderr}")


def exercise(columns):
    start = time.monotonic()
    with checkout(columns) as shell:
        greeting = shell.read(timeout=40)
        seconds = time.monotonic() - start
        ticket = greeting[greeting.rindex("BAD GATEWAY CLUB  /  checkout"):]
        require("Checkout returns 502" in ticket, "Missing ticket")
        opening = ticket + shell.command("http 8080/orders", "HTTP 502")
        # Capture the same portion as the text excerpt, including any color
        # prefix on the first ticket line, but excluding host setup messages.
        heading = shell.raw.rindex(b"BAD GATEWAY CLUB  /  checkout")
        raw_open = shell.raw[shell.raw.rfind(b"\n", 0, heading) + 1:]
        shell.command("sleep 8", until="sleep 8")
        time.sleep(0.25)
        os.write(shell.fd, b"\x03")
        shell.read(timeout=4)
        shell.command("echo $?", "\n130\n")
        shell.command("hint", "1/3")
        shell.command("note 'Proxy returned 502'", "Saved to notes.md")
        shell.command("note", "Proxy returned 502")
        initial = shell.command("check", "OPEN  /")
        require("Saved route" not in initial and "Direct read" not in initial and "0/5" in initial,
                "Check disclosed internal diagnostics or lost the customer outcome")
        shell.command("echo $?", "\n1\n")
        shell.command("check --details", "Saved route")
        snapshot = shell.command("timeline", "Proxy returned 502")
        require("GET :8080/orders · HTTP 502" in snapshot, "Customer probe absent from timeline")
        shell.command("(sleep 0.6 && python -Bs /opt/bf/desk.py note 'New observation') &")
        shell.command("timeline --follow", until="New observation")
        os.write(shell.fd, b"\x03")
        shell.read(timeout=4)

        shell.command("edit proxy.conf", until="edit> ")
        shell.command("2", until="2> ")
        shell.command("upstream=9120", until="edit> ")
        result = shell.command("w\nreload proxy", "Saved", until="reload accepted")
        if not result.endswith(PROMPT):
            shell.read()
        actions = shell.command("timeline", "Saved proxy.conf")
        require("upstream=" not in actions and actions.index("Saved proxy.conf") < actions.index("proxy · accepted"),
                "The timeline lost edit order or recorded the replacement")
        deadline = time.monotonic() + 4
        while "HTTP 200" not in shell.command("http 8080/orders"):
            require(time.monotonic() < deadline, "Proxy did not recover")
            time.sleep(0.1)
        last_prompt = shell.raw.rfind(b"bf")
        restored = PROMPT + shell.command("check", "RESTORED  /")
        raw_restored = shell.raw[last_prompt:]
        shell.command("echo $?", "\n0\n")
        require(bool(SGR.search(shell.raw)) == (columns == 88), "Unexpected terminal color mode")

    prefix = "terminal-narrow" if columns == 42 else "terminal"
    OUT.mkdir(exist_ok=True)
    for name, text in (("open", opening), ("restored", restored)):
        require(all(len(line) <= columns for line in text.splitlines()), f"Overflow at {columns} columns")
        require(all(c.isprintable() or c == "\n" for c in text), "Unexpected control character")
        require(not any(x in text for x in ("/Users/", "/home/", "upstream=", "9120", "proxy.conf")),
                "Unexpected data in excerpt")
        (OUT / f"{prefix}-{name}.txt").write_text(text.rstrip() + "\n", encoding="utf-8")
    for name, data in (("open", raw_open), ("restored", raw_restored)):
        clean = data.replace(b"\r", b"").replace(b"\x1b[?2004h", b"").replace(b"\x1b[?2004l", b"")
        require(plain(clean).strip() == (OUT / f"{prefix}-{name}.txt").read_text().strip(),
                "ANSI excerpt differs from verified text")
        (OUT / f"{prefix}-{name}.ansi").write_bytes(clean)
    print(f"PASS  checkout PTY {columns} columns · prompt in {seconds:.3f}s · 502, interrupt, hint, note, edit, reload, 1 → 0, exit, cleanup")


def workspace():
    """Prove that the automatic verdict follows changes, not reads or elapsed time."""
    start = time.monotonic()
    with checkout(118, workspace=True) as shell:
        first = shell.read(timeout=40)
        elapsed = time.monotonic() - start
        require(all(part in first for part in ("SHIFT TIMELINE", "OPEN", "Checkout returns 502")),
                "Missing workspace header or feed")
        require("Auto-check  /" not in first, "Opening a session checked it twice")
        shell.command("http 8080/orders", "HTTP 502")
        shell.command("http 8080/health", "HTTP 200")
        shell.command("note 'Health is green. A customer request still fails.'")
        initial = shell.command("check", "0/5 orders verified")
        require("Saved route" not in initial and "upstream=" not in initial, "First result gave a clue")
        (OUT / "shift-open.ansi").write_bytes(shell.raw)
        shell.command("echo $?", "\n1\n")
        shell.command("sleep 8", until="sleep 8")
        time.sleep(.25)
        os.write(shell.fd, b"\x03")
        shell.read(timeout=5)
        shell.command("echo $?", "\n130\n")
        failed = shell.command("edit proxy.conf --replace 2 upstream=9120", "Auto-check  /")
        require("0/5 orders verified" in failed, "A saved but unapplied fix passed")
        require("Settings changed on disk" in failed and "Still stuck?" not in failed,
                "A save should prompt a comparison of running and saved settings")
        shell.command("note 'The endpoint and the live route differ.'")
        shell.command("http 9120/orders", "HTTP 200")
        os.write(shell.fd, b"\x0c")
        shell.read(timeout=5)
        passed = shell.command("reload proxy", "RESTORED  /")
        require("Cold start" in passed and "5/5" in passed and "Checkout restored" in passed,
                "Live recovery missed a check or kept the broken title")
        (OUT / "shift-restored.ansi").write_bytes(shell.raw)
        shell.command("check --details", "Last check")
        shell.command("cat proxy.conf", "upstream=9120")
        require(shell.raw.count(b"Auto-check  /") == 2, "Unrelated commands sent extra traffic")
        shell.command("sed -i s/9120/9210/ proxy.conf", "Saved route still needs attention")
        termios.tcsetwinsize(shell.fd, (30, 82))
        time.sleep(.25)
        shell.command("echo resized", "resized")
        shell.command("check", "OPEN  /")
        require(b"SHIFT TIMELINE" in shell.raw and b"\033[?1049h" in shell.raw, "No live frame")
    print(f"PASS  live Bash 118 columns · prompt in {elapsed:.3f}s · edit, reload, regression, resize, Ctrl-C")
    with checkout(42, workspace=True, case="queue") as shell:
        shell.read(timeout=40)
        shell.command("chmod 777 spool", "Spool access still needs attention")
        shell.command("chmod 700 spool", "RESTORED  /")
        shell.command("check", "RESTORED  /")
        require(not SGR.search(shell.raw), "Color in plain terminal")
        require(shell.raw.count(b"Auto-check  /") == 2, "Queue probes recursively checked their own writes")
    print("PASS  compact live Bash · permissions, false fix, recovery, no repeated checks")
    with checkout(88, workspace=True, case="events") as shell:
        shell.read(timeout=40)
        shell.command("sed -i s/pool_size=80/pool_size=2/ events.conf", until="Auto-check  /")
        os.write(shell.fd, b"\x03")
        shell.read(timeout=10)
        shell.command("reload events", "RESTORED  /")
        shell.command("echo synced", "\nsynced\n")
    print("PASS  interrupt during automatic measurement · synchronized prompt and next recovery")


if __name__ == "__main__":
    for width in (42, 88):
        exercise(width)
    workspace()
