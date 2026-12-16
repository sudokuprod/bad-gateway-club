"""A bounded observation of the last learner-triggered model release.

The only identifiers that cross the sandbox boundary are fixed enum values
and positions in the admission queue. No raw request, custom ID or log text.
"""
import json
import os
from pathlib import Path
import stat
import tempfile
import time

ROOT = Path("/tmp")
FILE = ".bgc-release.json"
LIMIT = 1536
STATES = ("candidate", "quality", "cost", "mismatch", "healthy", "boundary", "burst")
PHASES = ("open", "decide", "finish")
DECISIONS = ("observe", "promote", "rollback")


def _number(n, maximum):
    return type(n) is int and 0 <= n <= maximum


def public(value):
    """Reconstruct a small fixed schema on the host. A panel cannot award credit."""
    if not isinstance(value, dict):
        return None
    try:
        at, state, phase = value["at"], value["state"], value["phase"]
        decision, active, paired = value["decision"], value["active"], value["paired"]
        if not (_number(at, 2**53 - 1) and at and state in STATES and phase in PHASES and decision in DECISIONS
                and active in ("v1", "v2") and type(paired) is bool
                and (decision == "observe") == (phase == "open")
                and (active == "v1") == (decision == "rollback")):
            return None
        scores = {}
        for lang in ("en", "ru"):
            group = scores[lang] = {}
            for version in ("baseline", "candidate"):
                row = value["slices"][lang][version]
                if not (isinstance(row, list) and len(row) == 3 and _number(row[0], 4)
                        and type(row[1]) is int and row[1] == 4 and _number(row[2], 10**9)):
                    return None
                group[version] = list(row)
        flow = value["flow"]
        count = (6 if state == "burst" else 3) + (phase == "finish")
        if not (isinstance(flow, list) and len(flow) == count and
                all(isinstance(row, list) and len(row) == 3 and
                    all(_number(field, 2) for field in row) and sum(row) <= 2 and
                    row[0] <= (phase != "finish") for row in flow)):
            return None
        return dict(at=at, state=state, phase=phase, decision=decision, active=active,
                    paired=paired, slices=scores, flow=[list(row) for row in flow])
    except (TypeError, KeyError, IndexError):
        return None


def record(run):
    """Called only by the live HTTP service, never in the fresh verification copy."""
    try:
        # Keep duplicate and missing completions visible. Do not equate 4/4
        # completions with four distinct users receiving an answer.
        flow = []
        for key in run["accepted"]:
            flow.append([run["pending"].count(key), run["completed"].count([key, "v1"]),
                         run["completed"].count([key, "v2"])])
        data = public(dict(run, at=time.time_ns() // 1000, flow=flow))
        if not data:
            return
        with tempfile.NamedTemporaryFile(dir=ROOT, prefix=".release-", delete=False) as out:
            try:
                out.write(json.dumps(data, separators=(",", ":")).encode())
                out.flush()
                os.replace(out.name, ROOT / FILE)
            except BaseException:
                Path(out.name).unlink(missing_ok=True)
                raise
    except (OSError, ValueError, TypeError, KeyError):
        # A telemetry problem must never change the request outcome.
        return


def snapshot():
    try:
        fd = os.open(ROOT / FILE, os.O_RDONLY | os.O_NONBLOCK | os.O_NOFOLLOW)
        try:
            info = os.fstat(fd)
            if not stat.S_ISREG(info.st_mode) or info.st_nlink != 1 or info.st_size > LIMIT:
                return None
            raw = os.read(fd, LIMIT + 1)
        finally:
            os.close(fd)
        return public(json.loads(raw)) if len(raw) == info.st_size else None
    except (OSError, RecursionError, ValueError):
        return None
