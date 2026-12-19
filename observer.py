"""Local incident snapshots. Only --web attaches a separate PTY channel."""
from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler
import json
import secrets
import sys
import threading
import time

from engine import EngineError
from lab import history, pulse, relay
from preview import ASSETS, WEB, LocalServer, read_asset
from progress import Attempt, Journal

HOST = "127.0.0.1"
LIBRARY_ASSETS = {
    "chooser.js": "text/javascript", "chooser.css": "text/css",
    "containers.js": "text/javascript", "containers.css": "text/css",
    "review.js": "text/javascript", "review-desk.js": "text/javascript", "review.css": "text/css",
}
LIBRARY_HEAD = b"""<link rel="stylesheet" href="chooser.css">
  <link rel="stylesheet" href="review.css">
  <script defer src="review.js"></script>
  <script defer src="review-desk.js"></script>
  <link rel="stylesheet" href="containers.css">
  <script defer src="containers.js"></script>
  <script defer src="chooser.js"></script>
  """
DESK_ASSETS = {
    "investigation.js": "text/javascript",
    "watch.js": "text/javascript", "watch.css": "text/css",
    "pulse.js": "text/javascript", "pulse.css": "text/css",
    "experiments.js": "text/javascript", "experiments.css": "text/css",
    "modes.js": "text/javascript", "modes.css": "text/css",
    "lessons.js": "text/javascript", "walkthrough.js": "text/javascript", "walkthrough.css": "text/css",
    "terminal.js": "text/javascript", "terminal.css": "text/css",
    "vendor/xterm.js": "text/javascript", "vendor/addon-fit.js": "text/javascript",
    "vendor/xterm.css": "text/css",
}
GUIDE_HEAD = b"""<link rel="stylesheet" href="modes.css">
  <link rel="stylesheet" href="watch.css">
  <script defer src="watch.js"></script>
  <script defer src="investigation.js"></script>
  <script defer src="modes.js"></script>
  <link rel="stylesheet" href="walkthrough.css">
  <script defer src="walkthrough.js"></script>
  """
TERMINAL_HEAD = GUIDE_HEAD + b"""<link rel="stylesheet" href="vendor/xterm.css">
  <link rel="stylesheet" href="terminal.css">
  <script defer src="lessons.js"></script>
  <script defer src="vendor/xterm.js"></script>
  <script defer src="vendor/addon-fit.js"></script>
  <script defer src="terminal.js"></script>
  <link rel="stylesheet" href="pulse.css">
  <link rel="stylesheet" href="experiments.css">
  <script defer src="experiments.js"></script>
  <script defer src="pulse.js"></script>
  """
PUBLIC_EVENTS = {"start", "probe", "edit", "reload", "check", "restored", "hint", "note", "review"}
CSP = ("default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; "
       "connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'")


def _event(item):
    at, kind, text = item["at"], item["kind"], item["text"]
    if not (history._utc(at) and kind in PUBLIC_EVENTS and isinstance(text, str) and len(text) <= 180):
        raise ValueError
    return dict(at=at, kind=kind, text="Note added" if kind == "note" else text)


def _snapshot(engine, cid, case, session):
    try:
        result = engine.exec(cid, ["python", "-Bs", "/opt/bf/shift.py", "state"], timeout=3)
        if result.returncode or len(result.stdout) > 1024 * 1024:
            raise ValueError
        data = json.loads(result.stdout)
        timeline, latest, status = data["timeline"], data["latest"], data["status"]
        if not (data["case"] == case and status in ("open", "checking", "restored", "error")
                and isinstance(timeline, list) and len(timeline) <= 60):
            raise ValueError
        if latest is not None:
            latest = history._report(latest)
            if latest["case"] != case or status == "error":
                raise ValueError
        if status == "restored" and not (latest and latest["passed"]):
            raise ValueError
        state = dict(case=case, session=session, status=status, latest=latest,
                     timeline=[_event(item) for item in timeline])
        if (latest and latest["checks"][0]["ok"] and isinstance(data.get("opening"), str)
                and 0 < len(data["opening"]) <= 180 and data["opening"].isprintable()):
            state["opening"] = data["opening"]
        if (type(data.get("contrast")) is int and data["contrast"] in (0, 1)
                and any(e["kind"] in ("probe", "check", "restored") for e in state["timeline"])):
            state["contrast"] = data["contrast"]
        if flow := relay.public(case, data.get("flow")):
            state["flow"] = flow
        if (sample := pulse.public(case, data.get("pulse"))) is not None:
            state["pulse"] = sample
        return state
    except (EngineError, OSError, TypeError, KeyError, ValueError, RecursionError):
        return _unavailable(case, session)


def _unavailable(case, session):
    return dict(case=case, session=session, status="error", latest=None, timeline=[])


class _Updates:
    # Each live desk owns a separate version counter. HTTP readers can only
    # wait on the cache; neither a read nor a reconnect triggers Docker.
    def __init__(self):
        self.published = threading.Condition()
        self.revision = 0

    def publish(self, view, body):
        with self.published:
            view.snapshot = body
            self.revision += 1
            self.published.notify_all()

    def read(self, view, after):
        with self.published:
            if after == str(self.revision):
                self.published.wait_for(lambda: after != str(self.revision), timeout=1.2)
            return view.snapshot, str(self.revision)


def _poll(server, engine, cid, case, session):
    # Publish one immutable response at a time, independently of HTTP traffic.
    bridge = server.bridge
    if bridge is not None:
        server.updates = _Updates()
    while not server.stopped.is_set():
        if bridge is not None:
            bridge.output.clear()
        state = _snapshot(engine, cid, case, session)
        if bridge is None:
            state.pop("pulse", None)
            server.snapshot = json.dumps(state).encode()
            server.stopped.wait(.75)
            continue
        if bridge.attempt is not None:
            state = bridge.attempt.update(state)
        server.updates.publish(server, json.dumps(state).encode())
        # Collapse bursts of echoed keys or output, including activity while
        # reading Docker. Keep at least 250 ms between reads and the same idle rate.
        published = time.monotonic()
        if not server.stopped.is_set() and bridge.output.wait(.75):
            server.stopped.wait(max(.06, .25 - (time.monotonic() - published)))


def pin_assets(server):
    """Serve the launcher's version on reload, even after an in-place update."""
    allowed = ASSETS
    if getattr(server, "library", None) is not None:
        allowed = ASSETS | DESK_ASSETS | LIBRARY_ASSETS
    elif server.bridge is not None:
        allowed = ASSETS | DESK_ASSETS
    pinned = {}
    for name in allowed:
        path = "/" + name
        asset = read_asset(WEB, path, allowed)
        if not asset:
            raise EngineError("Missing or invalid web assets. Reopen a complete copy of Bad Gateway Club.")
        pinned[path] = asset
    pinned["/"] = pinned["/index.html"]
    server.assets = pinned


class _Reader(BaseHTTPRequestHandler):
    timeout = 3
    rbufsize = 0  # Do not read ahead into an upgraded connection.

    def log_message(self, *_):
        pass

    def send_error(self, code, message=None, explain=None):
        # Never echo request data in error pages.
        self._reply(code, "text/plain", b"")

    def _reply(self, code, content_type, body, revision=None):
        self.send_response(code)
        if revision is not None:
            self.send_header("X-BGC-Revision", revision)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        policy = CSP
        library = getattr(self.server, "library", None)
        if library is not None or getattr(self.server, "bridge", None) is not None:
            socket_url = f"ws://{HOST}:{self.server.server_port}/terminal"
            if library is not None:
                socket_url += f" ws://{HOST}:{self.server.server_port}/choose"
            policy = CSP.replace("connect-src 'self'", "connect-src 'self' " + socket_url)
            # xterm generates a stylesheet and positions glyphs at runtime.
            policy = policy.replace("style-src 'self'", "style-src 'self' 'unsafe-inline'")
        self.send_header("Content-Security-Policy", policy)
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Cross-Origin-Resource-Policy", "same-origin")
        self.end_headers()
        if self.command == "GET":
            self.wfile.write(body)

    def do_GET(self):
        authority = f"{HOST}:{self.server.server_port}"
        if self.headers.get_all("Host") != [authority]:
            return self.send_error(400)
        if self.headers.get_all("Origin") not in (None, ["http://" + authority]):
            return self.send_error(403)
        if self.server.stopped.is_set():
            return self.send_error(503)
        library = getattr(self.server, "library", None)
        # Pin the credential, worker and snapshot to the same selection for this request.
        view = library.view if library is not None else self.server
        bridge = getattr(view, "bridge", None)
        if self.path == "/choose" and library is not None:
            if self.headers.get_all("Origin") != ["http://" + authority]:
                return self.send_error(403)
            return library.serve(self, view)
        if self.path == "/terminal" and bridge is not None:
            if self.headers.get_all("Origin") != ["http://" + authority]:
                return self.send_error(403)
            return bridge.serve(self, view.authorization)
        listing = self.path == "/library" and library is not None
        if (listing or self.path == "/state") and self.command == "GET":
            auth = self.headers.get_all("Authorization", [])
            if len(auth) != 1 or not secrets.compare_digest(auth[0].encode(), view.authorization):
                return self.send_error(403)
            if listing:
                return self._reply(200, "application/json", view.listing)
            if library is not None and bridge is None:
                return self.send_error(404)
            updates = getattr(view, "updates", None) if bridge is not None else None
            if updates is None:
                body, revision = view.snapshot, None
            else:
                body, revision = updates.read(view, self.headers.get("X-BGC-Revision"))
                if view.stopped.is_set():
                    return self.send_error(503)
            if bridge is not None and isinstance(bridge.attempt, Attempt):
                # A lesson can advance just before reload, between two Docker polls.
                state = json.loads(body)
                state["practice"] = bridge.attempt.public()
                body = json.dumps(state).encode()
            # A tab can leave the desk while waiting for the next snapshot.
            try:
                return self._reply(200, "application/json", body, revision)
            except ConnectionError:
                return
        assets = ASSETS if bridge is None else ASSETS | DESK_ASSETS
        if library is not None:
            assets = ASSETS | DESK_ASSETS | LIBRARY_ASSETS
        cache = getattr(self.server, "assets", None)
        asset = cache.get(self.path) if cache is not None else read_asset(WEB, self.path, assets)
        if asset is None:
            return self.send_error(404)
        name, content_type, content = asset
        if (library is not None or bridge is not None) and name == "index.html":
            marker = b'<script defer src="desk.js">'
            extra = LIBRARY_HEAD if library is not None else b""
            scripts = TERMINAL_HEAD if bridge is not None else GUIDE_HEAD
            content = content.replace(marker, scripts + extra + marker, 1)
        self._reply(200, content_type, content)

    do_HEAD = do_GET


@contextmanager
def observe(engine, cid, case, session, *, port=0, bridge=None):
    """Keep the CLI's chosen mode and target fixed until the server closes."""
    if not (sys.stdin.isatty() and sys.stdout.isatty()):
        raise EngineError("The live desk requires an interactive terminal.")
    token = secrets.token_hex(16)
    with LocalServer((HOST, port), _Reader) as server:
        server.library = None
        server.bridge = bridge
        pin_assets(server)
        if bridge is not None:
            bridge.attempt = Attempt(Journal(session), case, cid)
        server.authorization = ("Bearer " + token).encode()
        server.snapshot = json.dumps(_unavailable(case, session)).encode()
        server.stopped = threading.Event()
        http = threading.Thread(target=server.serve_forever, args=(.1,), daemon=True)
        poll = threading.Thread(target=_poll, args=(server, engine, cid, case, session), daemon=True)
        http.start()
        try:
            poll.start()
            mode = "desk" if bridge is not None else "live"
            yield f"http://{HOST}:{server.server_port}/#{mode}={token}"
        finally:
            server.stopped.set()
            if bridge is not None:
                bridge.output.set()  # Wake the sampler even if Bash is quiet.
            server.shutdown()
            http.join()
            if poll.ident is not None:
                poll.join()
                if bridge is not None:
                    bridge.attempt.update(_snapshot(engine, cid, case, session))
