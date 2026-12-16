"""An interactive launcher can choose a predefined lab, never a command or a Docker target."""
import contextlib
from http.server import ThreadingHTTPServer
import json
import queue
import re
import secrets
import sys
import threading
import time
import webbrowser

from deskbridge import Bridge, _control
from engine import CASES, EngineError, validate_start
from observer import HOST, _Reader, _poll, _snapshot
from wsframes import frame, read_frame, upgrade
from progress import Attempt, Journal, key
from lab.catalog import checkout_draw


def retry_name(session, identity):
    """Derive a single replay slot per original container, even after a reset."""
    return "rep-" + key(session + ":" + identity)


def opposite_seed(row):
    seeds = [s[8:] for s in row["Config"].get("Env", []) if s.startswith("BF_DRAW=")]
    if len(seeds) != 1 or not re.fullmatch(r"[a-z0-9-]{1,48}", seeds[0]):
        raise EngineError("Unknown checkout draw.")
    target = 1 - checkout_draw(seeds[0])
    while True:
        seed = secrets.token_hex(16)
        if checkout_draw(seed) == target:
            return seed


def selection(raw, authorization):
    request = _control(raw)
    if set(request) != {"token", "case"}:
        raise ValueError
    token, case = request["token"], request["case"]
    if not isinstance(token, str) or not secrets.compare_digest(("Bearer " + token).encode(), authorization):
        raise ValueError
    if not isinstance(case, str) or case.removesuffix(":repeat") not in CASES:
        raise ValueError
    return case


class View:
    """One generation of the local desk. Retired keys never authorize the next lab."""
    def __init__(self, running, session, case=None, blocked=(), *, journal=None, older=None, repeat=False, identities=None):
        self.case = case
        self.token = secrets.token_hex(16)
        self.authorization = ("Bearer " + self.token).encode()
        self.journal = journal
        self.repeat = repeat
        self.metadata = dict(running=running, active=case, session=session, blocked=blocked,
                             repeat=repeat, older=older or {}, identities=identities or {})
        self.stopped = threading.Event()
        self.bridge = None
        self.stack = contextlib.ExitStack()

    @property
    def listing(self):
        return json.dumps(dict(self.metadata, **self.journal.history())).encode()

    def attach(self, engine, cid, session, snapshot):
        attempt = Attempt(self.journal, self.case, cid, self.repeat)
        self.snapshot = json.dumps(attempt.update(snapshot)).encode()
        self.bridge = self.stack.enter_context(Bridge(engine.terminal(cid, self.case, session)))
        self.bridge.attempt = attempt

        def refresh():
            if not self.stopped.wait(.75):
                _poll(self, engine, cid, self.case, session)
        poll = threading.Thread(target=refresh, daemon=True)
        poll.start()
        # A check followed immediately by exit can fall between two polls.
        self.stack.callback(lambda: attempt.update(_snapshot(engine, cid, self.case, session)))
        self.stack.callback(poll.join)
        self.stack.callback(self.stopped.set)

    def close(self):
        self.stack.close()


class Library:
    def __init__(self, engine, session, seed):
        self.engine, self.session, self.seed = engine, session, seed
        # Each host session has a second, deterministic slot. The browser never supplies a name.
        self.journal = Journal(session)
        self.names = {case: validate_start(case, session, None) for case in CASES}
        running, blocked, older, identities = self.attempts()
        self.view = View(running, session, blocked=blocked, older=older, journal=self.journal,
                         identities=identities)
        self.inbox = queue.Queue(maxsize=1)
        self.deadline = time.monotonic() + 1800

    def attempts(self):
        states = dict(line.split() for line in self.engine.sessions().splitlines() if len(line.split()) == 2)
        running, blocked, older, identities = [], [], {}, {}

        def inspect(case, choice, session):
            name = validate_start(case, session, None)
            if name not in states:
                return
            if states[name] != "running":
                blocked.append(choice)
                return
            try:
                version, cid = self.engine.compatibility(case, session, identify=True)
                if version:
                    older[choice] = version
                    blocked.append(choice)
                else:
                    identities[choice] = key(cid)
                    running.append(choice)
            except EngineError:
                blocked.append(choice)

        for case in self.names:
            inspect(case, case, self.session)
            if case in identities:
                inspect(case, case + ":repeat", retry_name(self.session, identities[case]))
        return running, blocked, older, identities

    def serve(self, handler, view):
        """One strictly typed selection per upgraded connection. Only the CLI runs the selection."""
        if not upgrade(handler):
            return
        send = handler.connection.sendall
        try:
            opcode, raw = read_frame(handler.rfile)
            if opcode != 1:
                raise ValueError
            case = selection(raw, view.authorization)
            response = queue.Queue(maxsize=1)
            try:
                self.inbox.put_nowait((view, case, response))
                result = response.get(timeout=100)
            except queue.Full:
                result = {"error": "busy"}
            except queue.Empty:
                result = {"error": "unavailable"}
            send(frame(1, json.dumps(result).encode()) + frame(8, b""))
        except (ValueError, RecursionError):
            with contextlib.suppress(OSError):
                send(frame(8, b"\x03\xf0"))
        except (EOFError, OSError):
            pass

    def select(self, view, case):
        if view is not self.view or case.removesuffix(":repeat") not in self.names:
            return {"error": "stale"}
        old = view.bridge
        # The switching tab first releases its own PTY. Never evict another attached tab.
        if old and not old.owner.acquire(timeout=.45):
            return {"error": "busy"}
        try:
            running, blocked, older, identities = self.attempts()
            choice = case
            case, _, repeat = choice.partition(":")
            if choice in blocked or (repeat and case not in identities):
                return {"error": "unavailable"}
            selected = retry_name(self.session, identities[case]) if repeat else self.session
            snapshot = None
            if choice in running:
                cid = self.engine.get(case, selected)
                snapshot = _snapshot(self.engine, cid, case, selected)
            else:
                seed = self.seed if case == "checkout" else None
                if repeat:
                    first = self.engine.info(case, self.session)
                    if (key(first["Id"]) != identities[case] or
                            not any(r["id"] == identities[case] and r["passed"] for r in self.journal.rows)):
                        return {"error": "unavailable"}
                    if case == "checkout":
                        seed = opposite_seed(first)
                cid = self.engine.start(case, selected, seed=seed)
                running.append(choice)
            # Only a successful baseline creates the first event. A launch can be
            # interrupted between container creation and that initial measurement.
            if snapshot is None or (not snapshot["timeline"] and snapshot["status"] == "open"):
                ready = self.engine.exec(cid, ["python", "-Bs", "/opt/bf/desk.py", "baseline"], timeout=14)
                if ready.returncode:
                    return {"error": "baseline"}
                snapshot = _snapshot(self.engine, cid, case, selected)
            if not snapshot["timeline"]:
                return {"error": "unavailable"}
            identities[choice] = key(cid)
            next_view = View(running, self.session, case, blocked, journal=self.journal,
                             older=older, repeat=bool(repeat), identities=identities)
            try:
                next_view.attach(self.engine, cid, selected, snapshot)
            except BaseException:
                next_view.close()
                raise
            if old:
                old.finished.set()
            self.view = next_view
        except (EngineError, OSError):
            return {"error": "unavailable"}
        finally:
            if old:
                old.owner.release()
        view.close()
        print(f"Lab open · {case} / {selected}   |   Save: ./breakfix export {case} --session {selected}",
              flush=True)
        return {"desk": next_view.token}

    def run(self):
        while True:
            try:
                view, case, response = self.inbox.get(timeout=.15)
            except queue.Empty:
                current = self.view.bridge
                if current is None:
                    if time.monotonic() >= self.deadline:
                        raise EngineError("Selection timed out. Run ./breakfix --web to try again.")
                elif current.finished.is_set() or (not current.owner.locked() and
                        (current.process.poll() is not None or time.monotonic() >= current.deadline)):
                    return current.wait()
            else:
                response.put(self.select(view, case))


def launch(engine, session, seed, port):
    if not (sys.stdin.isatty() and sys.stdout.isatty()):
        raise EngineError("The lab catalogue requires an interactive terminal.")
    library = Library(engine, session, seed)
    with ThreadingHTTPServer((HOST, port), _Reader) as server:
        server.library = library
        server.stopped = threading.Event()
        http = threading.Thread(target=server.serve_forever, args=(.1,), daemon=True)
        http.start()
        try:
            url = f"http://{HOST}:{server.server_port}/#choose={library.view.token}"
            if not webbrowser.open(url):
                raise EngineError("No desktop browser found. Run ./breakfix list, then ./breakfix start CASE.")
            print("Choose a lab in your browser. Keep this window open. Ctrl-C closes the desk.", flush=True)
            return library.run()
        finally:
            server.stopped.set()
            server.shutdown()
            http.join()
            library.view.close()
            if library.view.case:
                print("Sessions kept. List them with ./breakfix status")
                active = (retry_name(session, library.view.metadata["identities"][library.view.case])
                          if library.view.repeat else session)
                print(f"Reopen catalogue  ./breakfix --web --session {session}")
                print(f"Discard files  ./breakfix stop {library.view.case} --session {active}")
