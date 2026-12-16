"""Fixed catalogue actions. The host resolves every target from verified Docker metadata."""
import contextlib
import fcntl
import os
import re
import secrets
import stat
import tempfile
import time
from dataclasses import dataclass
from pathlib import Path

from engine import CASES, EngineError, container_names
from progress import key

LIMIT = 4
ACTIONS = ("inventory", "pause", "unpause", "rename", "discard", "confirm")


def replay_session(session, identity):
    return "rep-" + key(session + ":" + identity)


@contextlib.contextmanager
def admission():
    """Serialize the last slot and parent/replay transitions across local catalogues."""
    path = Path(tempfile.gettempdir()) / f"bgc-catalogue-{os.getuid()}"
    path.mkdir(mode=0o700, exist_ok=True)
    fd = os.open(path, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
    try:
        info = os.fstat(fd)
        if info.st_uid != os.getuid() or stat.S_IMODE(info.st_mode) != 0o700:
            raise OSError("Untrusted catalogue lock")
        # A second launcher's short Docker query should not make this tab look
        # like it owns a busy shell. Wait only for the lock, never retry a mutation.
        for attempt in range(61):
            try:
                fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
                break
            except BlockingIOError:
                if attempt == 60:
                    raise
                time.sleep(.05)
        yield
    finally:
        os.close(fd)


@dataclass(frozen=True)
class Action:
    name: str
    handle: str

    @classmethod
    def parse(cls, fields):
        name = fields.get("action")
        expected = {"action"} if name == "inventory" else {"action", "handle"}
        if name not in ACTIONS or set(fields) != expected:
            raise ValueError
        handle = fields.get("handle", "")
        if name != "inventory" and (not isinstance(handle, str) or not re.fullmatch("[0-9a-f]{32}", handle)):
            raise ValueError
        return cls(name, handle)


@dataclass(frozen=True)
class Target:
    case: str
    session: str
    cid: str
    name: str
    state: str


class Manager:
    """One-use references belong to the view that requested them. No IDs cross the wire."""
    def __init__(self, library, all_sessions):
        self.library = library
        self.engine = library.engine
        self.all_sessions = all_sessions
        self.reset()

    def reset(self):
        self.issued = {}
        self.confirmation = None

    def inventory(self, view):
        self.reset()
        items, issued = [], {}
        session = self.library.session
        source = self.engine._source()[:12]
        names = {line.split()[0] for line in self.engine.sessions().splitlines() if len(line.split()) == 2}
        # Only inspect the current profile unless the host explicitly widened the scope.
        repeats = self.library.repeats
        others = used = skipped = 0
        for name in sorted(names):
            match = re.fullmatch(r"(?:bgc|breakfix)-([a-z]+)-([a-z0-9][a-z0-9-]{0,23})", name)
            if not match or match[1] not in CASES:
                continue
            case, profile = match.groups()
            repeat = (case, profile) in repeats
            foreign = profile != session and not repeat
            if foreign:
                others += 1
                if not self.all_sessions:
                    continue
            else:
                used += 1
            try:
                row = self.engine.management(case, profile)
            except EngineError:
                skipped += 1
                continue
            if row["name"] != name:
                skipped += 1
                continue
            slot = case + (":repeat" if repeat else "")
            identity = key(row["id"])
            current = not foreign and view.cid == row["id"]
            children = container_names(case, replay_session(profile, identity))
            handle = secrets.token_hex(16)
            issued[handle] = Target(case, profile, row["id"], name, row["state"])
            items.append(dict(handle=handle, case=case, slot=slot, name=name, state=row["state"],
                              legacy=row["legacy"], current=current, busy=row["busy"] and not current,
                              foreign=foreign, older=row["source"] != source, repeat=repeat,
                              protected=bool(names.intersection(children)),
                              blocked=not foreign and slot in view.metadata["blocked"]))
        self.issued = issued
        items.sort(key=lambda i: (i["foreign"], not i["current"], i["state"] != "running", i["name"]))
        return dict(items=items, used=used, limit=LIMIT, others=others, all=self.all_sessions, skipped=skipped)

    def perform(self, view, action):
        if view is not self.library.view:
            return {"error": "stale"}
        if action.name == "inventory":
            self.library.refresh(view)
            return self.inventory(view)
        if action.name == "confirm":
            pending = self.confirmation
            self.confirmation = None
            if not pending or pending[0] != action.handle or pending[1] < time.monotonic():
                return {"error": "changed"}
            target = pending[2]
        else:
            target = self.issued.get(action.handle)
        self.reset()
        if not target:
            return {"error": "changed"}
        case, profile, cid = target.case, target.session, target.cid
        row = self.engine.management(case, profile)
        if (row["id"], row["name"], row["state"]) != (cid, target.name, target.state):
            return {"error": "changed"}
        current = view.cid == cid
        if current:
            if action.name != "pause" or row["state"] != "running":
                return {"error": "busy"}
            return self.library.park(view)
        if row["busy"]:
            return {"error": "busy"}
        if action.name in ("discard", "confirm"):
            # Never strand a replay by removing the primary that determines its name.
            children = container_names(case, replay_session(profile, key(cid)))
            if any(line.split()[0] in children for line in self.engine.sessions().splitlines() if line.split()):
                return {"error": "protected"}
            if action.name == "discard":
                proof = secrets.token_hex(16)
                self.confirmation = (proof, time.monotonic() + 60, target)
                return {"confirm": proof}
            self.engine.discard(case, profile, expected=cid)
        elif action.name == "pause" and row["state"] == "running":
            self.engine.pause(case, profile, expected=cid)
        elif action.name == "unpause" and row["state"] == "paused":
            self.engine.unpause(case, profile, expected=cid)
        elif action.name == "rename" and row["legacy"]:
            self.engine.rename_legacy(case, profile, expected=cid)
        else:
            return {"error": "changed"}
        self.library.refresh(view)
        return self.inventory(view)
