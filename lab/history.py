"""Bounded activity and last measurement for the current /work directory."""
import fcntl
import hashlib
import json
import os
import stat
import tempfile
from datetime import datetime, timedelta, timezone
from pathlib import Path

STATE = Path(".breakfix-history.json")
LIMIT = 128 * 1024
KINDS = {"start", "check", "restored", "hint", "note", "reload", "review", "probe", "edit", "error"}


def watched(case):
    if case in ("checkout", "returns"):
        return ("proxy.conf", "orders.conf")
    if case == "rates":
        return ("rates.conf", "zone.ini")
    if case == "space":
        return ("space.conf", "audit.log", "audit.log.1")
    if case == "stock":
        return ("stock.conf", "neighbor.conf")
    if case == "retries":
        return ("retries.conf", "attempts.ndjson")
    if case == "latency":
        return ("latency.conf", "access.tsv")
    if case == "ledger":
        return ("ledger.conf", "damaged.db", "restored.db", "confirmed.csv",
                "backup-0900.db", "backup-1000.db", "backup-1100.db")
    if case == "papers":
        return ("papers.conf", "accepted.ndjson", "delivered.ndjson")
    if case == "queue":
        return ("queue.conf", "spool", "spool/pending.json")
    return (case + ".conf",)


def _content_digest(name, info):
    """Include bounded input bytes when an in-place edit can share a timestamp."""
    if not stat.S_ISREG(info.st_mode) or info.st_size > LIMIT:
        return None
    directory = None
    flags = os.O_RDONLY | os.O_NONBLOCK | os.O_NOFOLLOW
    try:
        # The pending job is the only nested input. Never follow a replaced spool.
        if name == "spool/pending.json":
            directory = os.open("spool", flags | os.O_DIRECTORY)
            name = "pending.json"
        fd = os.open(name, flags, dir_fd=directory)
        try:
            current = os.fstat(fd)
            if (not stat.S_ISREG(current.st_mode) or not os.path.samestat(info, current)
                    or current.st_size != info.st_size):
                return None
            raw = os.read(fd, info.st_size + 1)
            return hashlib.sha256(raw).digest() if len(raw) == info.st_size else None
        finally:
            os.close(fd)
    except OSError:
        # Permission failures are part of several exercises. Keep tracking mode.
        return None
    finally:
        if directory is not None:
            os.close(directory)


def fingerprint(case):
    """Watch small input files, permissions and atomic replacement."""
    result = []
    for name in watched(case):
        try:
            s = os.lstat(name)
            # New jobs and appends from a check change timestamps. Watch
            # identity, permissions and existence without a feedback loop.
            if name == "attempts.ndjson":
                result.append((s.st_ino, s.st_mode, s.st_nlink))
            elif name == "audit.log.1":
                # Check writes append to this inode before reopen. Only a
                # transition across the retention threshold changes headroom.
                result.append((s.st_ino, s.st_mode, s.st_size >= 18 * 1024 * 1024))
            elif name in {"spool", "audit.log", "accepted.ndjson", "delivered.ndjson"}:
                result.append((s.st_ino, s.st_mode))
            else:
                result.append((s.st_ino, s.st_mode, s.st_size, s.st_ctime_ns, s.st_mtime_ns,
                               _content_digest(name, s)))
        except OSError:
            result.append(None)
    return result


def _stamp(files):
    return hashlib.sha256(repr(files).encode()).hexdigest()


def changed(case, data, files):
    if data["validity"] != "measured":
        return data["validity"] == "changed"
    last = data["latest"]
    return not last or last["case"] != case or data.get("stamp") != _stamp(files)


def state(case, data=None):
    """Use one freshness rule for the live desk, terminal panel and debrief."""
    fd = os.open("/tmp", os.O_DIRECTORY | os.O_RDONLY)
    try:
        try:
            fcntl.flock(fd, fcntl.LOCK_SH | fcntl.LOCK_NB)
            busy = False
        except BlockingIOError:
            busy = True
        if data is None:
            data = _read()
        last, status = None, "open"
        if busy:
            status = "checking"
        elif data["validity"] == "error":
            status = "error"
        elif data["validity"] == "measured" and not changed(case, data, fingerprint(case)):
            last = data["latest"]
            status = "restored" if last["passed"] else "open"
        view = dict(case=case, latest=last, timeline=data["events"], status=status)
        if last and last["checks"][0]["ok"] and "opening" in data:
            view["opening"] = data["opening"]
        return view
    finally:
        os.close(fd)


def _utc(value):
    return (isinstance(value, str) and len(value) <= 32
            and datetime.fromisoformat(value).utcoffset() == timedelta(0))


def _report(value):
    # Keep only measurement fields. Never persist an export's notes or logs.
    checks = value["checks"]
    if not (isinstance(value["case"], str) and 0 < len(value["case"]) <= 32
            and _utc(value["checkedAt"]) and isinstance(checks, list) and 1 <= len(checks) <= 16
            and all(type(row["ok"]) is bool and isinstance(row["name"], str)
                    and isinstance(row["detail"], str) for row in checks)
            and value["passed"] is all(row["ok"] for row in checks)):
        raise ValueError("Invalid check in activity history")
    return dict(case=value["case"], checkedAt=value["checkedAt"], passed=value["passed"],
                checks=[{k: row[k] for k in ("name", "ok", "detail")} for row in checks])


def _read():
    try:
        fd = os.open(STATE, os.O_RDONLY | os.O_NONBLOCK | os.O_NOFOLLOW)
    except FileNotFoundError:
        return {"events": [], "latest": None, "repeats": 0, "validity": "new"}
    try:
        info = os.fstat(fd)
        # A concurrent rename can leave a reader holding the previous inode.
        if not stat.S_ISREG(info.st_mode) or info.st_nlink > 1 or info.st_size > LIMIT:
            raise ValueError("Expected a small regular history file")
        raw = os.read(fd, LIMIT + 1)
    finally:
        os.close(fd)
    try:
        data = json.loads(raw.decode("utf-8"))
        items = data["events"]
        if (len(raw) == info.st_size and set(data) - {"stamp", "opening"} == {"events", "latest", "repeats", "validity"}
                and ("opening" not in data or (isinstance(data["opening"], str) and len(data["opening"]) <= 180))
                and ("stamp" not in data or (isinstance(data["stamp"], str) and len(data["stamp"]) == 64))
                and data["validity"] in ("new", "changed", "error", "measured")
                and isinstance(items, list) and len(items) <= 60
                and all(set(e) == {"at", "kind", "text"} and _utc(e["at"]) and e["kind"] in KINDS
                        and isinstance(e["text"], str) and len(e["text"]) <= 180 for e in items)
                and type(data["repeats"]) is int and data["repeats"] >= 0
                and (data["latest"] is None or _report(data["latest"]) == data["latest"])):
            return data
    except (ValueError, KeyError, TypeError, RecursionError):
        pass
    raise ValueError("Invalid activity history")


def _failures(report):
    return [(row["name"], row["detail"]) for row in report["checks"] if not row["ok"]]


def record(kind, text, *, report=None, inputs=None, opening=None):
    """Append one public summary and return the streak of matching failed checks."""
    if kind not in KINDS or not isinstance(text, str):
        raise ValueError("Invalid activity")
    # Lock a stable inode across replacement, with no second file to manage.
    directory = os.open(".", os.O_DIRECTORY | os.O_RDONLY)
    try:
        fcntl.flock(directory, fcntl.LOCK_EX)
        data = _read()
        if kind == "start" and isinstance(opening, str) and opening.isprintable():
            data["opening"] = opening[:180]
        if report is not None:
            current, previous = _report(report), data["latest"]
            if (not previous or current["case"] != previous["case"]
                    or _failures(current) != _failures(previous)):
                data["repeats"] = 0
            data["repeats"] = 0 if current["passed"] else data["repeats"] + 1
            data["latest"] = current
            data["validity"] = "measured"
            # Retain no paths or file contents in history or exported reports.
            data["stamp"] = _stamp(inputs)
        elif kind in ("edit", "reload", "error"):
            # Keep the last measurement readable with --details, even if stale.
            # Do not let the 60-event retention window turn it green again.
            data["validity"] = "error" if kind == "error" else "changed"
        short = text if len(text) <= 180 else text[:179] + "…"
        summary = "".join(c if c.isprintable() else " " for c in short)
        now = datetime.now(timezone.utc).isoformat(timespec="seconds")
        data["events"] = data["events"][-59:] + [dict(at=now, kind=kind, text=summary)]
        raw = json.dumps(data, ensure_ascii=False).encode("utf-8")
        if len(raw) > LIMIT:
            raise ValueError("Activity history exceeds 128 KiB")
        with tempfile.NamedTemporaryFile(dir=".", prefix=".bf-", delete=False) as out:
            try:
                out.write(raw)
                out.flush()
                os.replace(out.name, STATE)
            except BaseException:
                Path(out.name).unlink(missing_ok=True)
                raise
        return data["repeats"]
    finally:
        os.close(directory)


def events():
    return _read()["events"]


def latest():
    return _read()["latest"]
