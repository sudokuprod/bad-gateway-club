"""Drive the real Bash and the read-only loopback desk as a single shift."""
import argparse
import contextlib
from http.client import HTTPConnection
import json
import os
import pty
import secrets
import select
import subprocess
import sys
import termios
import time
from urllib.parse import urlsplit

from terminal import OUT, ROOT, Terminal, require

# Substitute only the desktop opener. Pass the ephemeral URL over a pipe, never a log.
LAUNCH = """
import os, runpy, webbrowser
fd = int(os.environ.pop("TEST_OPENER_FD"))
def opened(url):
    os.write(fd, url.encode())
    os.close(fd)
    return True
webbrowser.open = opened
runpy.run_path("breakfix", run_name="__main__")
"""


def request(url, path="/state", *, authorized=True, method="GET"):
    client = HTTPConnection("127.0.0.1", url.port, timeout=4)
    headers = {"Authorization": "Bearer " + url.fragment.removeprefix("live=")} if authorized else {}
    try:
        client.request(method, path, headers=headers)
        reply = client.getresponse()
        return reply.status, reply.read()
    finally:
        client.close()


def wait_for(url, status, event):
    end = time.monotonic() + 16
    while time.monotonic() < end:
        code, raw = request(url)
        require(code == 200 and b"private-test-note" not in raw, "Desk lost access or shared note text")
        value = json.loads(raw)
        if value["status"] == status and any(e["kind"] == event for e in value["timeline"]):
            return value
        time.sleep(.15)
    raise RuntimeError(f"No {event} in {status} state")


def browser(url, stage):
    result = subprocess.run(["node", "tests/attached.cjs", stage], cwd=ROOT, timeout=30,
                            text=True, input=url.geturl())
    require(result.returncode == 0, f"Browser failed at {stage}")


def proxy_count(shell):
    rows = shell.command("wc -l <proxy.log").splitlines()
    counts = [int(row.strip()) for row in rows if row.strip().isdecimal()]
    require(len(counts) == 1 and counts[0] > 0, "Missing proxy request count")
    return counts[0]


def exercise(port, chrome=False):
    OUT.mkdir(exist_ok=True)
    session = ["checkout", "--session", "shift-" + secrets.token_hex(4)]
    with contextlib.ExitStack() as stack:
        master, slave = pty.openpty()
        receive, send = os.pipe()
        stack.callback(os.close, receive)
        stack.callback(os.close, master)
        env = dict(os.environ, TERM="xterm-256color", TEST_OPENER_FD=str(send))
        env.pop("NO_COLOR", None)
        termios.tcsetwinsize(slave, (32, 118))
        try:
            child = subprocess.Popen([sys.executable, "-B", "-c", LAUNCH, "start", *session,
                                      "--seed", "trial-c", "--watch", "--web-port", str(port)],
                                     cwd=ROOT, env=env, stdin=slave, stdout=slave, stderr=slave,
                                     pass_fds=(send,), start_new_session=True)
        finally:
            os.close(slave)
            os.close(send)
        try:
            require(select.select([receive], [], [], 40)[0], "Desktop opener timed out")
            url = urlsplit(os.read(receive, 256).decode())
            require(url.hostname == "127.0.0.1" and url.fragment.startswith("live="), "No local desk")
            shell = Terminal(master)
            shell.read(timeout=30)
            require(request(url, authorized=False)[0] == 403 and request(url, method="POST")[0] == 501,
                    "Reader accepted unauthorized access or command input")
            require(request(url, "/lab/service.py")[0] == 404, "Unexpected public file")
            require(wait_for(url, "open", "start")["latest"] is None, "A new lab showed a stored verdict")
            shell.command("http 8080/orders", "HTTP 502")
            shell.command("http 8080/health", "HTTP 200")
            shell.command("note private-test-note")
            shell.command("check", "0/5 orders verified")
            before = wait_for(url, "open", "check")
            require(not before["latest"]["passed"], "Initial measurement passed")
            if chrome:
                browser(url, "open")
            count = proxy_count(shell)
            time.sleep(1.2)
            require(proxy_count(shell) == count, "Polling sent probes")
            shell.command("edit proxy.conf --replace 2 upstream=9120", "0/5 orders verified")
            wait_for(url, "open", "edit")
            start = time.monotonic()
            shell.command("reload proxy", "RESTORED  /")
            after = wait_for(url, "restored", "restored")
            elapsed = time.monotonic() - start
            require(after["latest"]["passed"] and after["latest"]["checks"][-1]["name"] == "Cold start",
                    "Live recovery lacks its proof")
            require(url.fragment.encode() not in shell.raw, "Live URL leaked to the terminal")
            if chrome:
                browser(url, "restored")
            os.write(master, b"exit 0\n")
            require(child.wait(timeout=12) == 0, "Live shell did not close cleanly")
            try:
                request(url)
            except OSError:
                pass
            else:
                raise RuntimeError("Desk still running after Bash exit")
        finally:
            if child.poll() is None:
                child.kill()
                child.wait()
            subprocess.run(["./breakfix", "stop", *session, "--yes"], cwd=ROOT,
                           stdout=subprocess.DEVNULL, check=True, timeout=30)
    print(f"PASS  loopback desk · isolated URL, no POST, no idle traffic, reload to state in {elapsed:.3f}s · closed")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=0)
    parser.add_argument("--chrome", action="store_true")
    args = parser.parse_args()
    exercise(args.port, args.chrome)
