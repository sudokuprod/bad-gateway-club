"""Per-session learning history. Only a measured sandbox result can record recovery."""
import fcntl
import hashlib
import json
import os
import re
import secrets
import stat
import threading
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path

from engine import CASES
from lab.history import _utc

LIMIT = 48


def key(value):
    return hashlib.sha256(value.encode()).hexdigest()[:20]


def valid(row):
    return (isinstance(row, dict) and set(row) == {
        "id", "case", "repeat", "opened", "step", "help", "passed", "solo"
    } and isinstance(row["id"], str) and re.fullmatch("[0-9a-f]{20}", row["id"])
        and row["case"] in CASES and _utc(row["opened"])
        and type(row["step"]) is int and 0 <= row["step"] <= 4
        and (row["passed"] is None or _utc(row["passed"]))
        and all(type(row[name]) is bool for name in ("help", "repeat", "solo"))
        and (not row["solo"] or row["passed"]))


@contextmanager
def directory(create):
    folder = Path("reports")
    if create:
        folder.mkdir(mode=0o700, exist_ok=True)
    fd = os.open(folder, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
    try:
        # A non-blocking lock also works across two host launchers.
        fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
        yield fd
    finally:
        os.close(fd)


class Journal:
    """A missing or read-only journal must never block the actual exercise."""
    def __init__(self, session):
        self.filename = ".practice-" + key(session) + ".json"
        self.lock = threading.RLock()
        self.rows = []
        self.saved = True
        try:
            with directory(False) as folder:
                self.rows = self._load(folder)
        except FileNotFoundError:
            pass
        except (OSError, ValueError, RecursionError, TypeError):
            self.saved = False

    def _load(self, folder):
        try:
            fd = os.open(self.filename, os.O_NOFOLLOW | os.O_RDONLY | os.O_NONBLOCK, dir_fd=folder)
        except FileNotFoundError:
            return []
        with os.fdopen(fd, "rb") as stream:
            info = os.fstat(fd)
            if not stat.S_ISREG(info.st_mode) or info.st_nlink != 1 or info.st_size > 32768:
                raise ValueError
            rows = json.loads(stream.read(32769))
            if not (isinstance(rows, list) and len(rows) <= LIMIT and all(valid(row) for row in rows)):
                raise ValueError
            return rows

    def record(self, row):
        with self.lock:
            def merge(rows):
                previous = next((r for r in rows if r["id"] == row["id"]), None)
                if previous:
                    row["help"] |= previous["help"]
                    if row["help"]:
                        row["solo"] = False
                    if previous["passed"]:
                        row.update(passed=previous["passed"], solo=previous["solo"])
                return [row.copy(), *(r for r in rows if r["id"] != row["id"])][:LIMIT]

            if not valid(row):
                return
            self.rows = merge(self.rows)
            try:
                with directory(True) as folder:
                    rows = merge(self._load(folder))
                    tmp = self.filename + "." + secrets.token_hex(8)
                    fd = os.open(tmp, os.O_CREAT | os.O_EXCL | os.O_WRONLY | os.O_NOFOLLOW,
                                 0o600, dir_fd=folder)
                    with os.fdopen(fd, "w") as stream:
                        json.dump(rows, stream)
                    os.replace(tmp, self.filename, src_dir_fd=folder, dst_dir_fd=folder)
                    self.rows = rows
                    self.saved = True
            except (OSError, ValueError, RecursionError, TypeError):
                self.saved = False

    def history(self):
        with self.lock:
            return dict(attempts=self.rows, saved=self.saved)


class Attempt:
    def __init__(self, journal, case, cid, repeat=False):
        self.journal = journal
        self.lock = threading.Lock()
        self.guidance_known = False
        self.row = next((r.copy() for r in journal.rows if r["id"] == key(cid)), None)
        if self.row is None:
            self.row = dict(case=case, id=key(cid), repeat=repeat,
                            opened=datetime.now(timezone.utc).isoformat(), step=0,
                            help=False, passed=None, solo=False)
            journal.record(self.row)

    def lesson(self, step, assisted):
        # The authenticated terminal accepts a bounded step and a one-way hint flag.
        with self.lock:
            self.guidance_known = True
            if not self.row["passed"] and (step != self.row["step"] or (assisted and not self.row["help"])):
                self.row.update(step=step, help=self.row["help"] or assisted)
                self.journal.record(self.row)

    def public(self):
        with self.lock:
            return dict(self.row, saved=self.journal.saved)

    def update(self, snapshot):
        with self.lock:
            before = self.row.copy()
            if not self.row["passed"] and any(event["kind"] == "hint" for event in snapshot["timeline"]):
                self.row["help"] = True
            report = snapshot["latest"]
            if (report and report["passed"] and snapshot["status"] == "restored"
                    and not self.row["passed"]):
                self.row.update(passed=report["checkedAt"],
                                solo=self.guidance_known and not self.row["help"])
            if self.row != before:
                self.journal.record(self.row)
            return dict(snapshot, practice=dict(self.row, saved=self.journal.saved))
