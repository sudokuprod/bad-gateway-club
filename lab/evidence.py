"""Independent customer and data-path probes for the three transfer exercises."""

import json
import os
import secrets
import stat
from datetime import datetime, timedelta
from pathlib import Path

from scenarios import REPLICAS


def _batch(request):
    counts = dict.fromkeys(REPLICAS.values(), 0)
    complete = bad_gateway = 0
    for _ in range(8):
        item = {"id": secrets.token_hex(6), "units": 1 + secrets.randbelow(20)}
        route = "/rollout/" + item["id"]
        code, result = request(8080, "/rollout", item)
        if code == 502:
            bad_gateway += 1
            continue
        if code != 201 or result != item or request(8080, route) != (200, item):
            break
        complete += 1
        # A gateway receipt cannot substitute for the replica's own copy.
        replies = {port: request(port, route) for port in counts}
        owners = [port for port, response in replies.items() if response == (200, item)]
        if len(owners) == 1 and all(r[0] == 404 for p, r in replies.items() if p != owners[0]):
            counts[owners[0]] += 1
    return complete, bad_gateway, counts


def rollout(request, folder):
    complete, bad_gateway, counts = _batch(request)
    return [
        ("Checkout batch", complete == 8, f"{complete}/8 orders read back · HTTP 502 × {bad_gateway}"),
        ("Replica coverage", all(n == 2 for n in counts.values()),
         f"Verified orders per replica · {list(counts.values())}"),
    ]


def _journal(path, start=None):
    """Bound the read and exclude records written before the measurement began."""
    fd = os.open(path, os.O_RDONLY | os.O_NONBLOCK | os.O_NOFOLLOW)
    with os.fdopen(fd, "rb") as stream:
        info = os.fstat(fd)
        if not stat.S_ISREG(info.st_mode):
            raise ValueError("Invalid journal")
        if start == "all":
            start = (info.st_ino, 0)
        if start is None:
            return info.st_ino, info.st_size
        inode, offset = start
        if info.st_ino != inode or not 0 <= info.st_size - offset <= 8192:
            raise ValueError("Journal changed")
        stream.seek(offset)
        return [json.loads(row) for row in stream.read(8192).splitlines()]


def papers(request, folder):
    jobs = [{"id": secrets.token_hex(6), "pages": pages} for pages in (1, 1, 4)]
    results = []
    accepted = delivered = []
    try:
        paths = [folder / f"{name}.ndjson" for name in ("accepted", "delivered")]
        cursors = [_journal(path) for path in paths]
        for job, cut in zip(jobs, ("before", "after", "none"), strict=True):
            results.append(request(8080, "/papers", dict(job, interrupt=cut)))
        accepted, delivered = [_journal(p, c) for p, c in zip(paths, cursors, strict=True)]
    except (OSError, ValueError, RecursionError):
        pass
    matched = sum(job in delivered for job in jobs)
    empty = request(8080, "/papers")[1].get("pending") == 0
    received = accepted == jobs and all(code == 202 and body.get("id") == job["id"]
                                        for (code, body), job in zip(results, jobs))
    return [
        ("Document delivery", received and matched == 3, f"{matched}/3 documents delivered · {len(accepted)} accepted"),
        ("Unique output", delivered == jobs, f"{len(delivered)} output records for three documents"),
        ("Worker recovery", received and empty and [r[1].get("attempts") for r in results] == [2, 2, 1],
         "Two interrupted jobs must recover and the queue must drain"),
    ]


def _decision(request, store, day, at, expected):
    item = {"id": store, "day": day, "at": at}
    code, data = request(8080, "/coupon", item)
    return code == 200 and data.get("id") == store and data.get("applied") is expected


def coupon(request, folder):
    # Fixed UTC cutoffs serve as an oracle independent of the service's clock policy.
    days = ("2028-02-29", f"{2027 + secrets.randbelow(10)}-12-31")
    matches = {"east": [], "west": []}
    for day in days:
        start = datetime.fromisoformat(day)
        for store, hours in (("east", 22), ("west", 29)):
            for second in (-1, 0, 1):
                at = start + timedelta(hours=hours, seconds=second)
                matches[store].append(_decision(request, store, day, at.isoformat() + "Z", second < 0))
    before = matches["east"][0]
    return [
        ("Final second", before, "East store · discount applied at 23:59:59" if before
         else "East store · missing discount at 23:59:59"),
        ("East cutoff", all(matches["east"]), f"{sum(matches['east'])}/6 correct decisions · UTC+02"),
        ("West cutoff", all(matches["west"]), f"{sum(matches['west'])}/6 correct decisions · UTC-05"),
    ]


def ready(case, request, owns):
    if case == "rollout":
        if not all(owns(role, port) and request(port, "/health") == (200, {"service": role})
                   for role, port in REPLICAS.items()):
            return False
        return _batch(request)[:2] == (6, 2)
    if case == "papers":
        jobs = ({"id": "invoice-7", "pages": 2}, {"id": "invoice-8", "pages": 2})
        for item, cut in zip(jobs, ("none", "before"), strict=True):
            if request(8080, "/papers", dict(item, interrupt=cut))[0] != 202:
                return False
        return (request(8080, "/papers")[1].get("pending") == 0
                and _journal(Path("accepted.ndjson"), "all") == list(jobs)
                and _journal(Path("delivered.ndjson"), "all") == [jobs[0]])
    return (_decision(request, "east", "2028-02-29", "2028-02-29T20:59:59Z", True)
            and _decision(request, "east", "2028-02-29", "2028-02-29T21:59:59Z", False))
