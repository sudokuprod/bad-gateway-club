"""Exercise the container manager through the web shortcut and real Bash in Chrome."""
import argparse
import json
import os
import pty
import re
import secrets
import select
import socket
import subprocess
import sys
import termios
from urllib.parse import urlsplit

from attached import LAUNCH
from desk import ChooserOutput
from terminal import ROOT, require

sys.path.insert(0, str(ROOT))
from engine import Engine


CASES = ("stock", "rates", "queue", "uploads", "prices")


def inventory(engine, session):
    require(re.fullmatch("manage-[0-9a-f]{14}", session), "Invalid test session")
    names = (line.split()[0] for line in engine.sessions().splitlines() if line.strip())
    return {name for name in names if re.fullmatch(r"(?:bgc|breakfix)-[a-z]+-" + session, name)}


def cleanup(engine, session):
    remaining = inventory(engine, session)
    for case in CASES:
        name = f"bgc-{case}-{session}"
        if name in remaining:
            # Verify owner labels, exact current name and ID again before force removal.
            row = engine.management(case, session)
            require(row["name"] == name, "Refusing to remove a different container")
            engine.remove(case, session, expected=row["id"])
    require(not inventory(engine, session), "Test containers still present")


def exercise(port):
    with socket.socket() as probe:
        probe.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        probe.bind(("127.0.0.1", port))
    engine = Engine()
    session = "manage-" + secrets.token_hex(7)
    require(not inventory(engine, session), "Test session already exists")
    master, slave = pty.openpty()
    receive, send = os.pipe()
    env = dict(os.environ, TERM="xterm-256color", TEST_OPENER_FD=str(send))
    env.pop("NO_COLOR", None)
    child = None
    capture = ChooserOutput(master)
    try:
        try:
            termios.tcsetwinsize(slave, (32, 118))
            child = subprocess.Popen([sys.executable, "-B", "-c", LAUNCH, "--web", "--session", session,
                                      "--seed", "trial-c", "--web-port", str(port)],
                                     cwd=ROOT, env=env, stdin=slave, stdout=slave, stderr=slave,
                                     pass_fds=(send,), start_new_session=True)
        finally:
            os.close(slave)
            os.close(send)
        require(select.select([receive], [], [], 75)[0], "Desktop opener timed out")
        link = os.read(receive, 256).decode()
        require(re.fullmatch(r"http://127\.0\.0\.1:\d+/#choose=[a-f0-9]{32}", link), "Missing chooser URL")
        require(not port or urlsplit(link).port == port, "Chooser ignored its port")
        # No access key in argv, stdout or browser screenshots.
        subprocess.run(["node", "tests/containers.cjs"], cwd=ROOT, text=True, timeout=360, check=True,
                       input=json.dumps(dict(link=link, session=session)))
        capture.verify_exit(child)
        remaining = set(CASES) - {"rates"}
        require(inventory(engine, session) == {f"bgc-{case}-{session}" for case in remaining},
                "Unexpected retained test attempts")
        require(all(engine.management(case, session)["state"] == "paused" for case in remaining),
                "Expected all test labs to be paused after Bash exited")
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
            cleanup(engine, session)
    print("PASS  chooser exited with Bash, launcher output checked, test containers removed")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, required=True)
    exercise(parser.parse_args().port)
