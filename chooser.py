"""An interactive launcher can choose a predefined lab, never a command or a Docker target."""
import contextlib
from http.server import ThreadingHTTPServer
import json
import queue
import secrets
import sys
import threading
import time
import webbrowser

from deskbridge import Bridge, _control
from engine import CASES, EngineError, validate_start
from observer import HOST, _Reader, _poll, _snapshot
from wsframes import frame, read_frame, upgrade


def selection(raw, authorization):
    request = _control(raw)
    if set(request) != {"token", "case"}:
        raise ValueError
    token, case = request["token"], request["case"]
    if not isinstance(token, str) or not secrets.compare_digest(("Bearer " + token).encode(), authorization):
        raise ValueError
    if not isinstance(case, str) or case not in CASES:
        raise ValueError
    return case


class View:
    """One generation of the local desk. Retired keys never authorize the next lab."""
    def __init__(self, running, session, case=None, blocked=()):
        self.case = case
        self.token = secrets.token_hex(16)
        self.authorization = ("Bearer " + self.token).encode()
        self.listing = json.dumps(dict(running=running, active=case, session=session, blocked=blocked)).encode()
        self.stopped = threading.Event()
        self.bridge = None
        self.stack = contextlib.ExitStack()

    def attach(self, engine, cid, session, snapshot):
        self.snapshot = json.dumps(snapshot).encode()
        self.bridge = self.stack.enter_context(Bridge(engine.terminal(cid, self.case, session)))
        def refresh():
            if not self.stopped.wait(.75):
                _poll(self, engine, cid, self.case, session)
        poll = threading.Thread(target=refresh, daemon=True)
        poll.start()
        self.stack.callback(poll.join)
        self.stack.callback(self.stopped.set)

    def close(self):
        self.stack.close()


class Library:
    def __init__(self, engine, session, seed):
        self.engine, self.session, self.seed = engine, session, seed
        self.names = {case: validate_start(case, session, None) for case in CASES}
        running, blocked = self.attempts()
        self.view = View(running, session, blocked=blocked)
        self.inbox = queue.Queue(maxsize=1)
        self.deadline = time.monotonic() + 1800

    def attempts(self):
        states = dict(line.split() for line in self.engine.sessions().splitlines() if len(line.split()) == 2)
        running = [case for case, name in self.names.items() if states.get(name) == "running"]
        blocked = [case for case, name in self.names.items() if name in states and case not in running]
        return running, blocked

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
        if view is not self.view or case not in self.names:
            return {"error": "stale"}
        old = view.bridge
        # The switching tab first releases its own PTY. Never evict another attached tab.
        if old and not old.owner.acquire(timeout=.45):
            return {"error": "busy"}
        try:
            running, blocked = self.attempts()
            if case in blocked:
                return {"error": "unavailable"}
            snapshot = None
            if case in running:
                cid = self.engine.get(case, self.session)
                snapshot = _snapshot(self.engine, cid, case, self.session)
            else:
                cid = self.engine.start(case, self.session, seed=self.seed if case == "checkout" else None)
                running.append(case)
            # Only a successful baseline creates the first event. A launch can be
            # interrupted between container creation and that initial measurement.
            if snapshot is None or (not snapshot["timeline"] and snapshot["status"] == "open"):
                ready = self.engine.exec(cid, ["python", "-Bs", "/opt/bf/desk.py", "baseline"], timeout=14)
                if ready.returncode:
                    return {"error": "baseline"}
                snapshot = _snapshot(self.engine, cid, case, self.session)
            if not snapshot["timeline"]:
                return {"error": "unavailable"}
            next_view = View(running, self.session, case, blocked)
            try:
                next_view.attach(self.engine, cid, self.session, snapshot)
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
        print(f"Lab open · {case} / {self.session}   |   Save: ./breakfix export {case} --session {self.session}",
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
                print(f"Discard files  ./breakfix stop {library.view.case} --session {session}")
