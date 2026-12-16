"""Bounded activity and last measurement for the current /work directory."""
import fcntl
import json
import os
import stat
import tempfile
from datetime import datetime, timedelta, timezone
from pathlib import Path

STATE = Path(".breakfix-history.json")
LIMIT = 128 * 1024
KINDS = {"start", "check", "restored", "hint", "note", "reload", "review", "probe", "edit", "error"}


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
        if (len(raw) == info.st_size and set(data) == {"events", "latest", "repeats", "validity"}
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


def record(kind, text, *, report=None):
    """Append one public summary and return the streak of matching failed checks."""
    if kind not in KINDS or not isinstance(text, str):
        raise ValueError("Invalid activity")
    # Lock a stable inode across replacement, with no second file to manage.
    directory = os.open(".", os.O_DIRECTORY | os.O_RDONLY)
    try:
        fcntl.flock(directory, fcntl.LOCK_EX)
        data = _read()
        if report is not None:
            current, previous = _report(report), data["latest"]
            if (not previous or current["case"] != previous["case"]
                    or _failures(current) != _failures(previous)):
                data["repeats"] = 0
            data["repeats"] = 0 if current["passed"] else data["repeats"] + 1
            data["latest"] = current
            data["validity"] = "measured"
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
