"""Exercise the browser shortcut, its restricted case chooser and live Linux labs."""
import argparse
import json
import os
from pathlib import Path
import pty
import re
import secrets
import select
import struct
import subprocess
import sys
import termios
import time
from urllib.parse import urlsplit

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from chooser import retry_name, key
from engine import Engine
from attached import LAUNCH
from desk import request, snapshot, terminal, upgrade, ChooserOutput
from terminal import OUT, ROOT, require


def containers(session):
    status = subprocess.run(["./bgc", "status"], cwd=ROOT, timeout=30,
                            check=True, text=True, capture_output=True)
    return set(re.findall(r"^(?:bgc|breakfix)-([a-z]+)-" + re.escape(session) + r"\s", status.stdout, re.M))


def library(url, active, running):
    code, raw = request(url, path="/library")
    require(code == 200 and url.fragment[5:].encode() not in raw, "Missing or sensitive library")
    data = json.loads(raw)
    require(data["active"] == active and data["running"] == ([active] if active else [])
            and sorted(data["paused"]) == sorted(case for case in running if case != active),
            "Wrong active, running or paused labs for this session")


def choose(url, case, *, reject=False, **extra):
    with upgrade(url, path="/choose") as channel:
        channel.json(token=url.fragment[5:], case=case, **extra)
        opcode, body = channel.receive()
        if reject:
            require(opcode == 8, "Unexpected response to an invalid lab choice")
            return
        require(opcode == 1, "Missing launch result")
        return json.loads(body)


def switch(url, case):
    # A browser closing a WebSocket and immediately switching labs can race its close frame.
    deadline = time.monotonic() + 4
    while True:
        reply = choose(url, case)
        if reply != {"error": "busy"} or time.monotonic() >= deadline:
            break
        time.sleep(.1)
    key = reply.get("desk")
    require(isinstance(key, str) and re.fullmatch("[a-f0-9]{32}", key) and key != url.fragment[5:],
            "A new lab needs a fresh terminal key")
    require(request(url, path="/library")[0] == 403 and request(url)[0] == 403,
            "Previous key still reads lab data")
    return url._replace(fragment="desk=" + key)


def manage(url, action, *, reject=False, **fields):
    with upgrade(url, path="/choose") as channel:
        # Keep even the extra ID test within this client's 125-byte frame limit.
        payload = dict(token=url.fragment[5:], action=action, **fields)
        channel.send(json.dumps(payload, separators=(",", ":")).encode(), 1)
        opcode, body = channel.receive()
        if reject:
            require(opcode == 8, "Unexpected response to an invalid management request")
            return
        require(opcode == 1 and url.fragment[5:].encode() not in body and not re.search(rb"[a-f0-9]{64}", body),
                "Missing management result or exposed a private identifier")
        return json.loads(body)


def controls(url, session):
    listing = manage(url, "inventory")
    require(listing["all"] is False and listing["used"] == len(listing["items"]) == 2 and listing["limit"] == 4,
            "Unexpected inventory scope or capacity")
    handles = {}
    for item in listing["items"]:
        case = item["slot"]
        require(case in ("stock", "prices") and item["name"] == f"bgc-{case}-{session}" and not item["foreign"],
                "Unexpected container in the catalogue")
        require(item["current"] is (case == "stock") and item["state"] == ("running" if case == "stock" else "paused"),
                "Inventory does not reflect the resumed terminal")
        require("id" not in item and re.fullmatch("[a-f0-9]{32}", item["handle"]), "Expected an opaque handle")
        handles[case] = item["handle"]
    require(len(set(handles.values())) == 2, "Missing or duplicate controls")
    return handles


def check_management(url, session):
    engine = Engine()
    cid = engine.identity("prices", session)
    handles = controls(url, session)
    # A caller cannot add a different target to a legitimate request or use a Docker ID as a handle.
    manage(url, "pause", handle=handles["stock"], id=cid[:12], reject=True)
    require(manage(url, "pause", handle=handles["stock"]) == {"error": "busy"},
            "Attached Bash did not prevent pause")
    require(manage(url, "discard", handle=cid[:32]) == {"error": "changed"}, "Accepted an unissued handle")
    handles = controls(url, session)
    proof = manage(url, "discard", handle=handles["prices"])
    require(set(proof) == {"confirm"} and re.fullmatch("[a-f0-9]{32}", proof["confirm"])
            and proof["confirm"] not in handles.values(), "Missing separate discard confirmation")
    refreshed = controls(url, session)
    require(set(handles.values()).isdisjoint(refreshed.values()), "Inventory reused old handles")
    require(manage(url, "confirm", handle=proof["confirm"]) == {"error": "changed"},
            "Refreshing the inventory did not revoke the pending deletion")
    same = engine.management("prices", session)
    require(same["id"] == cid and same["state"] == "paused", "The original paused lab did not survive cancellation")
    print("PASS  container controls · isolated inventory, attached Bash, rejected ID, revoked confirmation")


def exercise(url, session):
    require(request(url, authorized=False, path="/library")[0] == 403, "Unprotected lab list")
    require(request(url)[0] == 404 and request(url, path="/terminal")[0] == 404, "Early terminal access")
    require(request(url, method="POST", path="/choose")[0] in (405, 501), "HTTP accepted a choice")
    for invalid in (dict(bad_host=True), dict(origin=None), dict(origin="https://invalid.test")):
        with upgrade(url, path="/choose", **invalid):
            pass
    wrong = url._replace(fragment="desk=" + secrets.token_hex(16))
    choose(wrong, "stock", reject=True)
    manage(wrong, "inventory", reject=True)
    choose(url, "unknown", reject=True)
    choose(url, "stock", reject=True, session=session)
    library(url, None, [])
    require(not containers(session), "Preview or invalid choice created a lab")

    stock = switch(url, "stock")
    library(stock, "stock", ["stock"])
    choose(url, "prices", reject=True)
    with upgrade(stock) as stale:
        stale.json(token=url.fragment[5:], cols=100, rows=24)
        require(stale.receive()[0] == 8, "An old key still controls Bash")
    with terminal(stock) as shell:
        shell.output()
        require(choose(stock, "prices") == {"error": "busy"}, "Another tab replaced an active terminal")
        require(snapshot(stock, "open", "start")["case"] == "stock", "Wrong first lab")
        shell.command("echo stock-file > chooser.txt")
        shell.command("note stock-observation")
        snapshot(stock, "open", "note")
        shell.send(struct.pack("!H", 1000), 8)

    prices = switch(stock, "prices")
    library(prices, "prices", ["stock", "prices"])
    with terminal(prices) as shell:
        shell.output()
        require(snapshot(prices, "open", "start")["case"] == "prices", "Wrong second lab")
        shell.command("test ! -e chooser.txt && echo isolated", "\nisolated\n")
        shell.send(struct.pack("!H", 1000), 8)

    resumed = switch(prices, "stock")
    library(resumed, "stock", ["stock", "prices"])
    with terminal(resumed) as shell:
        shell.output()
        require(snapshot(resumed, "open", "note")["case"] == "stock", "Lost the first timeline")
        check_management(resumed, session)
        shell.command("cat chooser.txt", "\nstock-file\n")
        shell.send(b"exit 0\r")
        while shell.receive()[0] == 2:
            pass
    print("PASS  lab chooser · no automatic start, selection, key rotation, one owner, isolated files, resume")


def launch(port, *, chrome=False, practice=False, on_call=False, spaced=False):
    replay_case = "delivery" if spaced else "checkout" if practice else None
    session = "choose-" + secrets.token_hex(6)
    require(not containers(session), "Test session already exists")
    master, slave = pty.openpty()
    receive, send = os.pipe()
    env = dict(os.environ, TERM="xterm-256color", TEST_OPENER_FD=str(send))
    env.pop("NO_COLOR", None)
    termios.tcsetwinsize(slave, (32, 118))
    child = None
    capture = ChooserOutput(master)
    try:
        try:
            child = subprocess.Popen([sys.executable, "-B", "-c", LAUNCH, "--web", "--session", session, "--seed", "trial-c",
                                      "--web-port", str(port)], cwd=ROOT, env=env, stdin=slave, stdout=slave,
                                     stderr=slave, pass_fds=(send,), start_new_session=True)
        finally:
            os.close(slave)
            os.close(send)
        require(select.select([receive], [], [], 45)[0], "Desktop opener timed out")
        link = os.read(receive, 256).decode()
        require(re.fullmatch(r"http://127\.0\.0\.1:\d+/#choose=[a-f0-9]{32}", link), "Missing chooser URL")
        # Use the same key representation as the shared desk HTTP and WebSocket helpers.
        url = urlsplit(link.replace("#choose=", "#desk="))
        require(not port or url.port == port, "Chooser ignored its port")
        if chrome or practice or on_call or spaced:
            OUT.mkdir(exist_ok=True)
            test = ("tests/spaced.cjs" if spaced else "tests/modes-live.cjs" if on_call else
                    "tests/practice.cjs" if practice else "tests/chooser.cjs")
            subprocess.run(["node", test], cwd=ROOT, input=link, text=True, timeout=150, check=True)
        else:
            exercise(url, session)
        capture.verify_exit(child)
        expected = {"checkout", "uploads"} if practice else {"stock", "prices"}
        if spaced:
            expected = {"delivery", "rates", "stock"}
        elif on_call:
            expected = ({"rollout", "retries", "receipt"} if os.getenv("BGC_BRANCH") == "retries"
                        else {"rollout", "drain", "backlog"})
        elif chrome and not practice:
            expected.update({"alerts", "ledger"})
        require(containers(session) == expected, "Unexpected set of retained attempts")
        if replay_case:
            identity = key(Engine().identity(replay_case, session))
            require(containers(retry_name(session, identity)) == {replay_case}, "Missing separate replay")
        try:
            request(url, path="/library")
        except OSError:
            pass
        else:
            raise RuntimeError("Chooser still serving after exit")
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
            if replay_case and replay_case in containers(session):
                replay = retry_name(session, key(Engine().identity(replay_case, session)))
                if replay_case in containers(replay):
                    subprocess.run(["./bgc", "stop", replay_case, "--session", replay, "--yes"],
                                   cwd=ROOT, stdout=subprocess.DEVNULL, check=True, timeout=30)
                    require(not containers(replay), "Replay was not cleaned up")
            for case in sorted(containers(session)):
                subprocess.run(["./bgc", "stop", case, "--session", session, "--yes"],
                               cwd=ROOT, stdout=subprocess.DEVNULL, check=True, timeout=30)
            require(not containers(session), "Lab chooser cleanup failed")
    print("PASS  chooser closed, link kept private, test containers removed")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=0)
    parser.add_argument("--chrome", action="store_true")
    standalone = parser.add_mutually_exclusive_group()
    standalone.add_argument("--practice", action="store_true", help="Standalone Chrome transfer and layout checks")
    standalone.add_argument("--on-call", action="store_true", help="Chrome, three real recoveries and incident report")
    standalone.add_argument("--spaced", action="store_true", help="Chrome, delayed practice with a different cause")
    args = parser.parse_args()
    launch(args.port, practice=args.practice, on_call=args.on_call, spaced=args.spaced)
    if args.chrome:
        launch(args.port, chrome=True)
        launch(args.port, practice=True)
