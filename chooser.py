"""An interactive launcher can choose a predefined lab, never a command or a Docker target."""
import contextlib
import json
import queue
import re
import secrets
import sys
import threading
import time
import webbrowser

from container_manager import Action, LIMIT, Manager, admission, replay_session as retry_name
from deskbridge import Bridge, _control
from engine import CASES, DYNAMIC, EngineError, MissingImage, SourceChanged, container_names, validate_start
from observer import HOST, _Reader, _poll, _snapshot, pin_assets
from preview import LocalServer
from wsframes import frame, read_frame, upgrade
from progress import Attempt, Journal, key
from lab.catalog import checkout_draw
from lab import relay


def opposite_seed(row):
    seeds = [s[8:] for s in row["Config"].get("Env", []) if s.startswith("BF_DRAW=")]
    if len(seeds) != 1 or not re.fullmatch(r"[a-z0-9-]{1,48}", seeds[0]):
        raise EngineError("Unknown incident draw.")
    target = 1 - checkout_draw(seeds[0])
    while True:
        seed = secrets.token_hex(16)
        if checkout_draw(seed) == target:
            return seed


def selection(raw, authorization):
    request = _control(raw)
    token = request.pop("token", None)
    if not isinstance(token, str) or not secrets.compare_digest(("Bearer " + token).encode(), authorization):
        raise ValueError
    shift = set(request) == {"case", "shift"} and request["shift"] is True
    if not shift and set(request) != {"case"}:
        return Action.parse(request)
    case = request["case"]
    if not isinstance(case, str) or case.removesuffix(":repeat") not in CASES:
        raise ValueError
    if shift:
        if case.removesuffix(":repeat") not in relay.LIMIT:
            raise ValueError
        return (case, "shift")
    return case


def _transfer(engine, view, case):
    # The browser can choose a branch, never a batch, process or payload.
    if case == "rollout":
        return 10000 + secrets.randbelow(90000), 255
    if relay.PREVIOUS.get(case) != view.case or not view.bridge:
        return None
    prior = _snapshot(engine, view.cid, view.case, view.selected)
    flow = prior.get("flow")
    if prior["status"] != "restored" or not flow or not flow["complete"]:
        return None
    return flow["batch"], flow["pending"]


def _opening_snapshot(engine, cid, case, session):
    # A Docker exec can miss the first read even after baseline completed.
    # Retry only state on this verified ID, never the action that produced it.
    state = _snapshot(engine, cid, case, session)
    if not state["timeline"]:
        time.sleep(.08)
        state = _snapshot(engine, cid, case, session)
    return state


class View:
    """One generation of the local desk. Retired keys never authorize the next lab."""
    def __init__(self, running, session, case=None, blocked=(), *, journal=None, older=None, repeat=False,
                 identities=None, paused=(), used=0):
        self.case = case
        self.cid = self.selected = None
        self.token = secrets.token_hex(16)
        self.authorization = ("Bearer " + self.token).encode()
        self.journal = journal
        self.repeat = repeat
        self.metadata = dict(running=running, paused=paused, limit=LIMIT, active=case, session=session, blocked=blocked,
                             repeat=repeat, older=older or {}, identities=identities or {}, used=used)
        self.stopped = threading.Event()
        self.bridge = None
        self.stack = contextlib.ExitStack()

    @property
    def listing(self):
        return json.dumps(dict(self.metadata, dynamic=sorted(DYNAMIC), **self.journal.history())).encode()

    def attach(self, engine, cid, session, snapshot):
        self.cid, self.selected = cid, session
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
        self.stack.callback(self.bridge.output.set)  # Wake the sampler after marking this view stopped.
        self.stack.callback(self.stopped.set)

    def close(self):
        self.stack.close()


class Library:
    def __init__(self, engine, session, seed, *, all_sessions=False):
        self.engine, self.session, self.seed = engine, session, seed
        # Each host session has a second, deterministic slot. The browser never supplies a name.
        self.journal = Journal(session)
        self.names = {case: validate_start(case, session, None) for case in CASES}
        self.manager = Manager(self, all_sessions)
        self.view = View([], session, journal=self.journal)
        self.refresh(self.view)
        self.inbox = queue.Queue(maxsize=1)
        self.deadline = time.monotonic() + 1800

    def refresh(self, view):
        running, blocked, older, identities, paused, used = self.attempts()
        view.metadata = dict(view.metadata, running=running, blocked=blocked, older=older,
                             identities=identities, paused=paused, used=used)

    def attempts(self):
        states = dict(line.split() for line in self.engine.sessions().splitlines() if len(line.split()) == 2)
        running, blocked, older, identities, paused = [], [], {}, {}, []

        # A conflicting pair blocks a single choice, but occupies two physical slots.
        occupied = set()

        def inspect(case, choice, session, *, blocked_parent=False):
            matched = [name for name in container_names(case, session) if name in states]
            if not matched:
                return
            occupied.update(matched)
            if blocked_parent or len(matched) != 1 or states[matched[0]] not in ("running", "paused"):
                blocked.append(choice)
                return
            try:
                version, cid = self.engine.compatibility(case, session, identify=True)
                if version:
                    older[choice] = version
                    blocked.append(choice)
                else:
                    identities[choice] = key(cid)
                    (paused if states[matched[0]] == "paused" else running).append(choice)
            except EngineError:
                blocked.append(choice)

        repeats = set()
        for case in self.names:
            inspect(case, case, self.session)
            identity = identities.get(case)
            if not identity and case in blocked and any(
                    name.startswith(tuple(container_names(case, "rep-"))) for name in states):
                # An incompatible or stopped primary can still have a linked replay.
                # Count it for management without granting a terminal on either lab.
                with contextlib.suppress(EngineError):
                    identity = key(self.engine.management(case, self.session)["id"])
            if identity:
                profile = retry_name(self.session, identity)
                repeats.add((case, profile))
                inspect(case, case + ":repeat", profile, blocked_parent=case not in identities)
        self.repeats = repeats
        return running, blocked, older, identities, paused, len(occupied)

    def serve(self, handler, view):
        """One authenticated, typed catalogue request per connection. Only the CLI runs the selection."""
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

    def _freeze(self, view):
        # Wait until this view's worker and final measurement have both left.
        # An unrelated exec, including another Bash, must prevent any pause.
        if not view.cid:
            return False
        try:
            self.engine.pause(view.case, view.selected, expected=view.cid)
            return True
        except (EngineError, OSError):
            print("Could not pause the previous lab. Check Containers or ./bgc status.", flush=True)
            return False

    def park(self, view):
        bridge = view.bridge
        if not bridge or not bridge.owner.acquire(timeout=.45):
            return {"error": "busy"}
        try:
            bridge.finished.set()
            self.view = View([], self.session, journal=self.journal)
            self.deadline = time.monotonic() + 1800
        finally:
            bridge.owner.release()
        view.close()
        paused = self._freeze(view)
        with contextlib.suppress(EngineError, OSError):
            self.refresh(self.view)
        # Even if Docker refused the pause, the old terminal lease is now retired.
        return {"choose": self.view.token, "pauseFailed": not paused}

    def dispatch(self, view, request):
        if view is not self.view:
            return {"error": "stale"}
        try:
            with admission():
                if isinstance(request, Action):
                    return self.manager.perform(view, request)
                if isinstance(request, tuple):
                    return self.select(view, request[0], shift=True)
                return self.select(view, request)
        except BlockingIOError:
            return {"error": "busy"}
        except (EngineError, OSError):
            return {"error": "docker"}
        except Exception:
            return {"error": "unavailable"}

    def bind_queue(self, cid, case, transfer):
        args = ["python", "-Bs", "/opt/bf/relay.py", case, *map(str, transfer)]
        return self.engine.exec(cid, args, timeout=14).returncode == 0

    def select(self, view, case, *, shift=False):
        if view is not self.view or case.removesuffix(":repeat") not in self.names:
            return {"error": "stale"}
        old = view.bridge
        # The switching tab first releases its own PTY. Never evict another attached tab.
        if old and not old.owner.acquire(timeout=.45):
            return {"error": "busy"}
        stage = "docker"
        resumed = None
        try:
            running, blocked, older, identities, paused, used = self.attempts()
            view.metadata["used"] = used
            stage = "launch"
            choice = case
            case, _, repeat = choice.partition(":")
            transfer = _transfer(self.engine, view, case) if shift else None
            if shift and not transfer:
                return {"error": "snapshot"}
            if choice in blocked or (repeat and case not in identities):
                return {"error": "unavailable"}
            # A reset or removal since displaying the catalogue must not silently
            # switch a resume into a different attempt or a new container.
            for slot in (case, choice):
                shown = view.metadata["identities"].get(slot)
                if shown and shown != identities.get(slot):
                    return {"error": "launch"}
            selected = retry_name(self.session, identities[case]) if repeat else self.session
            snapshot = None
            if choice in running:
                row = self.engine.management(case, selected)
                prior = row["id"]
                if key(prior) != identities[choice] or row["state"] != "running":
                    return {"error": "launch"}
                # Reuse this desk's worker without attaching to another catalogue's Bash.
                if old and view.cid == prior and view.case == case and view.selected == selected:
                    if transfer:
                        if not self.bind_queue(prior, case, transfer):
                            return {"error": "snapshot"}
                    return {"desk": view.token}
                if row["busy"]:
                    return {"error": "busy"}
            elif choice in paused:
                # Read and verify the full ID before resuming the exact displayed attempt.
                prior = self.engine.info(case, selected)["Id"]
                if key(prior) != identities[choice]:
                    return {"error": "launch"}
                self.engine.unpause(case, selected, expected=prior)
                resumed = (case, selected, prior)
                paused.remove(choice)
                running.append(choice)
            if choice in running:
                cid = self.engine.get(case, selected)
                if cid != prior:
                    return {"error": "launch"}
                stage = "snapshot"
                snapshot = _opening_snapshot(self.engine, cid, case, selected)
            else:
                if used >= LIMIT:
                    return {"error": "limit"}
                seed = self.seed if case in DYNAMIC else None
                if repeat:
                    first = self.engine.info(case, self.session)
                    if (key(first["Id"]) != identities[case] or
                            not any(r["id"] == identities[case] and r["passed"] for r in self.journal.rows)):
                        return {"error": "unavailable"}
                    if case in DYNAMIC:
                        seed = opposite_seed(first)
                cid = self.engine.start(case, selected, seed=seed)
                used += 1
                view.metadata["used"] = used
                resumed = (case, selected, cid)
                running.append(choice)
            # Only a successful baseline creates the first event. A launch can be
            # interrupted between container creation and that initial measurement.
            if snapshot is None or (not snapshot["timeline"] and snapshot["status"] == "open"):
                stage = "baseline"
                ready = self.engine.exec(cid, ["python", "-Bs", "/opt/bf/desk.py", "baseline"], timeout=14)
                if ready.returncode:
                    return {"error": "baseline"}
                stage = "snapshot"
                snapshot = _opening_snapshot(self.engine, cid, case, selected)
            if not snapshot["timeline"]:
                return {"error": "snapshot"}
            if transfer:
                if not self.bind_queue(cid, case, transfer):
                    return {"error": "snapshot"}
                snapshot = _opening_snapshot(self.engine, cid, case, selected)
                if snapshot.get("flow", {}).get("batch") != transfer[0]:
                    return {"error": "snapshot"}
            identities[choice] = key(cid)
            next_view = View(running, self.session, case, blocked, journal=self.journal,
                             older=older, repeat=bool(repeat), identities=identities, paused=paused, used=used)
            stage = "terminal"
            try:
                next_view.attach(self.engine, cid, selected, snapshot)
            except BaseException:
                next_view.close()
                raise
            if old:
                old.finished.set()
            self.view = next_view
            self.manager.reset()
        except (MissingImage, SourceChanged):
            return {"error": "build"}
        except (EngineError, OSError):
            return {"error": stage}
        except Exception:
            # Keep the old view usable and never forward host diagnostics.
            return {"error": "unavailable"}
        finally:
            if old:
                old.owner.release()
            if resumed and self.view is view:
                with contextlib.suppress(EngineError, OSError):
                    self.engine.pause(resumed[0], resumed[1], expected=resumed[2])
        view.close()
        if old and view.cid != cid:
            previous = view.case + (":repeat" if view.repeat else "")
            if self._freeze(view):
                if previous in running:
                    running.remove(previous)
                    paused.append(previous)
            else:
                next_view.metadata["pauseFailed"] = True
        print(f"Lab open · {case} / {selected}   |   Save: ./bgc export {case} --session {selected}",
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
                        raise EngineError("Selection timed out. Run ./bgc --web to try again.")
                elif current.finished.is_set() or (not current.owner.locked() and
                        (current.process.poll() is not None or time.monotonic() >= current.deadline)):
                    return current.wait()
            else:
                response.put(self.dispatch(view, case))


def launch(engine, session, seed, port, *, all_sessions=False):
    if not (sys.stdin.isatty() and sys.stdout.isatty()):
        raise EngineError("The lab catalogue requires an interactive terminal.")
    library = Library(engine, session, seed, all_sessions=all_sessions)
    with LocalServer((HOST, port), _Reader) as server:
        server.library = library
        pin_assets(server)
        server.stopped = threading.Event()
        http = threading.Thread(target=server.serve_forever, args=(.1,), daemon=True)
        http.start()
        try:
            url = f"http://{HOST}:{server.server_port}/#choose={library.view.token}"
            if not webbrowser.open(url):
                raise EngineError("No desktop browser found. Run ./bgc list, then ./bgc start CASE.")
            print("Choose a lab in your browser. Keep this window open. Ctrl-C closes the desk.", flush=True)
            return library.run()
        finally:
            server.stopped.set()
            server.shutdown()
            http.join()
            library.view.close()
            if library.view.case:
                if library._freeze(library.view):
                    print("Lab paused. Files remain in memory until Docker stops. See ./bgc status.")
                active = (retry_name(session, library.view.metadata["identities"][library.view.case])
                          if library.view.repeat else session)
                print(f"Reopen catalogue  ./bgc --web --session {session}")
                print(f"Discard files  ./bgc stop {library.view.case} --session {active}")
