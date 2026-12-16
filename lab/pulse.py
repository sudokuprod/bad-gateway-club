"""Passive, bounded observations for the local live desk. No request or log text crosses this boundary."""
if __package__:
    from . import loadwave, release_view
else:
    import loadwave
    import release_view

import math
import os
from pathlib import Path
import stat
import struct
import time

# One writer per role, one fixed-size ring per writer in the lab's own tmpfs.
# Completion UTC in µs, elapsed µs, HTTP status (0 for a dropped reply), method and route family.
ENTRY = struct.Struct("!QIHBB")
CAPACITY = 1024
WINDOW = 30
LOG_SIZE = 64
ROOT = Path("/tmp")
SECOND = 1_000_000


def roles(case):
    if case in ("checkout", "returns"):
        return ("proxy", "orders")
    if case == "rollout":
        return (case, "blue", "mint", "gold", "rose")
    return (case,)


def _open(role, flags):
    fd = os.open(ROOT / (".bgc-traffic-" + role), flags | os.O_NONBLOCK | os.O_NOFOLLOW, 0o600)
    try:
        info = os.fstat(fd)
        if not stat.S_ISREG(info.st_mode) or info.st_nlink != 1 or info.st_size > CAPACITY * ENTRY.size:
            raise OSError("Unusable measurement ring")
    except BaseException:
        os.close(fd)
        raise
    return fd


def record(app, method, path, status, elapsed):
    """Keep only fixed route codes, never IDs, names, headers, body or query strings."""
    if app.case == "modelgate":
        observation = getattr(app, "model_snapshot", None)
        if observation is not None:
            app.model_snapshot = None
            release_view.record(observation)
    path = path.split("?", 1)[0].split("/", 2)[1:2]
    endpoint = "orders" if app.case in ("checkout", "returns") else app.case
    family = 1 if path == ["health"] else 2 if path == [endpoint] else 0
    try:
        index = getattr(app, "_pulse_index", 0)
        data = ENTRY.pack(time.time_ns() // 1000, min(3600 * SECOND, max(0, elapsed // 1000)),
                          status, int(method == "POST"), family)
        fd = _open(app.role, os.O_CREAT | os.O_WRONLY)
        try:
            if os.pwrite(fd, data, index * ENTRY.size) == ENTRY.size:
                app._pulse_index = (index + 1) % CAPACITY
        finally:
            os.close(fd)
    except (OSError, struct.error):
        # A monitoring failure must never turn a valid service operation into an error.
        pass


def _events(role, now):
    try:
        fd = _open(role, os.O_RDONLY)
    except FileNotFoundError:
        return []
    try:
        data = os.read(fd, CAPACITY * ENTRY.size)
    finally:
        os.close(fd)
    if len(data) % ENTRY.size:
        raise OSError("Incomplete measurement ring")
    return [row for row in ENTRY.iter_unpack(data) if 0 < row[0] <= now and
            (row[2] == 0 or 100 <= row[2] <= 599) and row[3] < 2 and row[4] < 3]


def _workers(proc=Path("/proc")):
    """CPU time and summed resident pages of the supervised lab workers, excluding Bash and the observer."""
    children = (proc / "1/task/1/children").read_text().split()
    if not children:
        return None
    ticks = pages = 0
    for pid in children:
        # task comm may contain a space or a closing parenthesis.
        fields = (proc / pid / "stat").read_text().rsplit(")", 1)[1].split()
        ticks += int(fields[11]) + int(fields[12])
        pages += int(fields[21])
    return [ticks * SECOND // os.sysconf("SC_CLK_TCK"), pages * os.sysconf("SC_PAGESIZE") // 1024]


def snapshot(case):
    """Return one sample without generating traffic or touching the live shell."""
    try:
        resources = _workers()
    except (OSError, ValueError, IndexError):
        resources = None
    now = time.time_ns() // 1000
    records = []
    try:
        for i, role in enumerate(roles(case)):
            rows = _events(role, now)
            if i == 0:
                current = sorted(rows)
            records.extend([*row, i] for row in rows)
    except OSError:
        return None
    recent = [row for row in current if row[0] > now - WINDOW * SECOND]
    bins = [[0, 0] for _ in range(WINDOW)]
    for at, _, status, _, _ in recent:
        bins[-1 - ((now - at) // SECOND)][int(not status or status >= 400)] += 1
    total = len(recent)
    result = dict(at=now, workers=resources, total=total, errors=sum(row[1] for row in bins),
                clipped=total == CAPACITY, bins=bins,
                p95=sorted(row[1] for row in recent)[math.ceil(total * .95) - 1] if total else None,
                  logs=sorted(records, reverse=True)[:LOG_SIZE])
    if case == "checkout":
        result["wave"] = loadwave.snapshot()
    elif case == "modelgate":
        result["release"] = release_view.snapshot()
    return result


def public(case, sample):
    """Host-side allowlist. Accept only numeric data and bound it independently of the sandbox."""
    def number(n, limit):
        return type(n) is int and 0 <= n <= limit

    if not isinstance(sample, dict):
        return None
    at, workers = sample.get("at"), sample.get("workers")
    total, errors, p95 = sample.get("total"), sample.get("errors"), sample.get("p95")
    logs, bins = sample.get("logs"), sample.get("bins")
    if not (number(at, 2**53 - 1) and number(total, CAPACITY) and number(errors, total)
            and (number(p95, 3600 * SECOND) if total else p95 is None)
            and (workers is None or (isinstance(workers, list) and len(workers) == 2
                                     and number(workers[0], 2**53 - 1) and number(workers[1], 2**32)))
            and isinstance(logs, list) and len(logs) <= LOG_SIZE
            and isinstance(bins, list) and len(bins) == WINDOW
            and all(isinstance(row, list) and len(row) == 2 and all(number(n, CAPACITY) for n in row)
                    for row in bins)
            and sum(sum(row) for row in bins) == total and sum(row[1] for row in bins) == errors):
        return None
    actors = roles(case)
    clean = []
    for row in logs:
        if not (isinstance(row, list) and len(row) == 6 and number(row[0], at)
                and number(row[1], 3600 * SECOND) and number(row[2], 599) and (not row[2] or row[2] >= 100)
                and number(row[3], 1) and number(row[4], 2) and number(row[5], len(actors) - 1)):
            return None
        stamp, elapsed, status, post, family, i = row
        route = ("…", "health", "orders" if case in ("checkout", "returns") else case)[family]
        clean.append(dict(at=stamp, us=elapsed, code=status, method="POST" if post else "GET",
                          path="/" + route, role=actors[i]))
    result = dict(at=at, workers=workers, total=total, errors=errors, p95=p95, bins=bins,
                  clipped=total == CAPACITY, logs=clean, primary=actors[0])
    if case == "checkout" and (wave := loadwave.public(sample.get("wave"))) is not None:
        result["wave"] = wave
    if case == "modelgate" and (release := release_view.public(sample.get("release"))) is not None:
        result["release"] = release
    return result
