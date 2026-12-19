"""An access-log report and a minute-by-minute alert policy on synthetic data."""

import json
import os
from pathlib import Path
import random
import re
import secrets
import stat
import socket


TRIAL = {"id": "sample", "samples": [5, 5, 5, 4]}


def _access(seed):
    """Recreate a shift's log independently of any changes to the learner's file."""
    rng = random.Random(int(seed, 16))
    # Vary the rank, including shifts with two requests above the 95th percentile.
    count = rng.choice([n for n in range(23, 60) if n != 40])
    durations = rng.sample(range(40, 850), count - 3) + rng.sample(range(1100, 6000), 3)
    orders = [("/orders", 200 if i % 3 else 201, rng.randint(8, min(400, ms)), ms)
              for i, ms in enumerate(durations)]
    rng.shuffle(orders)
    other = [("/health", 200, 1, 3), ("/orders", 503, 9900, 10001),
             ("/orders", 200, 51, "-"), ("/orders", 429, "-", 27),
             ("/orders", 201, "-", "-"), ("/health", 200, 2, 7)]
    for i, row in enumerate(other):
        orders.insert(2 * i + 1, row)
    lines = ["id\troute\tstatus\tupstream_ms\ttotal_ms"]
    for i, (route, status, upstream, total) in enumerate(orders, 1):
        lines.append(f"r{i:03}\t{route}\t{status}\t{upstream}\t{total}")
    return ("\n".join(lines) + "\n").encode()


def initialize(case):
    from catalog import alternate
    if case == "latency":
        seed = secrets.token_hex(8)
        Path("access.tsv").write_bytes(_access(seed))
        policy = (f"# Keep this shift's original log and seed\nseed={seed}\n"
                  "# /orders 2xx with a recorded total_ms (skip -)\ncount=0\n"
                  "# Sort total_ms numerically. Use rank ceil(0.95 * count), starting at 1.\np95_ms=0")
    else:
        Path("trial.json").write_text(json.dumps(TRIAL) + "\n")
        policy = ("# Error percentage at or above which a minute counts (1..100)\nthreshold=10\n"
                  "# Consecutive minutes before paging (1..60)\nminutes=1")
    if case == "latency" and alternate():
        lines = Path("access.tsv").read_text().splitlines()[1:]
        values = sorted(int(r[-1]) for r in map(str.split, lines) if r[1] == "/orders" and r[-1].isdigit())
        policy = policy.replace("count=0", f"count={len(values)}").replace("p95_ms=0", f"p95_ms={max(values)}")
    if case == "alerts":
        policy += "\n# Local pager: transitions, repeat or muted\nnotify=transitions"
        if alternate():
            policy = policy.replace("threshold=10", "threshold=5").replace("minutes=1", "minutes=6").replace(
                "notify=transitions", "notify=repeat")
    Path(case + ".conf").write_text("listen=8080\n" + policy + "\n")
    return [case]


def validate(role, opts):
    if role == "latency":
        seed = opts.get("seed")
        if not isinstance(seed, str) or not re.fullmatch("[0-9a-f]{16}", seed):
            raise ValueError("keep the original 16-digit hex seed")
        limits = {"count": (0, 100000), "p95_ms": (0, 100000)}
    elif role == "alerts":
        if opts.get("notify", "transitions") not in ("transitions", "repeat", "muted"):
            raise ValueError("use notify transitions, repeat or muted")
        limits = {"threshold": (1, 100), "minutes": (1, 60)}
    else:
        return
    for key, (low, high) in limits.items():
        value = opts.get(key, "")
        if not isinstance(value, str) or not re.fullmatch("[0-9]+", value) or not low <= int(value) <= high:
            raise ValueError(f"{key} must be an integer in {low}..{high}")


def handle(app, method, path, body, host, log):
    role, opts = app.role, app.opts
    if path != "/" + role or method not in ("GET", "POST"):
        return 404, {"error": "Not found"}
    if role == "latency":
        # The opening check pins the source even if both files change before reload.
        if not hasattr(app, "latency_seed"):
            app.latency_seed = opts["seed"]
        if app.latency_seed != opts["seed"]:
            return 409, {"error": "Restore the original seed", "seed": app.latency_seed}
        fields = {"count": int(opts["count"]), "p95_ms": int(opts["p95_ms"])}
    else:
        fields = {"threshold": int(opts["threshold"]), "minutes": int(opts["minutes"])}
    if method == "GET":
        return 200, {"service": role, **fields}
    try:
        item = json.loads(body)
        key = item["id"]
        if not isinstance(key, str) or not re.fullmatch("[a-zA-Z0-9_-]{1,48}", key):
            raise ValueError()
    except (ValueError, KeyError, TypeError, RecursionError):
        return 400, {"error": "Supply a short id with letters, digits, underscores or hyphens"}
    if role == "latency":
        log(f"id={key} count={fields['count']} p95_ms={fields['p95_ms']}")
        return 200, {"id": key, "seed": app.latency_seed, **fields}

    samples = item.get("samples")
    if (not isinstance(samples, list) or not 1 <= len(samples) <= 60
            or any(type(n) is not int or not 0 <= n <= 100 for n in samples)):
        return 400, {"error": "Use 1..60 samples, each an integer percentage from 0 to 100"}
    consecutive = 0
    firing = []
    for sample in samples:
        consecutive = consecutive + 1 if sample >= fields["threshold"] else 0
        firing.append(consecutive >= fields["minutes"])
    receipts = _pager(key, firing, opts.get("notify", "transitions"))
    log(f"id={key} samples={samples} firing={firing} pager_ack={receipts}")
    return 200, {"id": key, "firing": firing, "ack": receipts}


def _pager(key, firing, mode):
    """Send framed local notifications. Only receiver acknowledgements count."""
    receipts = []
    sender, sink = socket.socketpair(type=socket.SOCK_DGRAM)
    with sender, sink:
        sender.settimeout(.1)
        sink.settimeout(.1)
        previous = False
        for minute, active in enumerate(firing, 1):
            if mode != "muted" and (active != previous or (active and mode == "repeat")):
                sender.send(json.dumps([key, minute, "open" if active else "clear"]).encode())
                incident, at, event = json.loads(sink.recv(256))
                sink.send(json.dumps([incident, at, event]).encode())
                ref, at, event = json.loads(sender.recv(256))
                if ref == key:
                    receipts.append([at, event])
            previous = active
    return receipts


def _matches(path, expected):
    try:
        fd = os.open(path, os.O_RDONLY | os.O_NONBLOCK | os.O_NOFOLLOW)
        with os.fdopen(fd, "rb") as stream:
            info = os.fstat(fd)
            return (stat.S_ISREG(info.st_mode) and info.st_size == len(expected)
                    and stream.read(len(expected) + 1) == expected)
    except OSError:
        return False


def latency(fetch, folder):
    key = secrets.token_hex(6)
    code, report = fetch(8080, "/latency", {"id": key})
    valid = code == 200 and isinstance(report, dict) and report.get("id") == key
    seed = report.get("seed") if valid else None
    original = isinstance(seed, str) and re.fullmatch("[0-9a-f]{16}", seed)
    data = _access(seed) if original else b""
    rows = (line.split(b"\t") for line in data.splitlines()[1:])
    values = sorted(int(total) for _, route, status, _, total in rows
                    if route == b"/orders" and status.startswith(b"2") and total != b"-")
    count = bool(values) and type(report.get("count")) is int and report["count"] == len(values)
    count_detail = "Report misses successful orders" if values else f"Report unavailable · HTTP {code}"
    rank = (95 * len(values) + 99) // 100
    tail = bool(values) and type(report.get("p95_ms")) is int and report["p95_ms"] == values[rank - 1]
    return [
        ("Request count", count, "Successful orders counted" if count else count_detail),
        ("Tail latency", tail, "Reported p95 matches end-to-end times" if tail else "Reported p95 does not match"),
        ("Source log", bool(values) and _matches(folder / "access.tsv", data),
         "The shift's original access.tsv and seed must stay intact"),
    ]


def _series(fetch, samples):
    key = secrets.token_hex(6)
    code, result = fetch(8080, "/alerts", {"id": key, "samples": samples})
    if code == 200 and isinstance(result, dict) and result.get("id") == key:
        states = result.get("firing")
        if (isinstance(states, list) and len(states) == len(samples)
                and all(type(value) is bool for value in states)):
            return states, result.get("ack")
    return [], None


def alerts(fetch, folder):
    high = 6 + secrets.randbelow(95)
    sustained, sustained_ack = _series(fetch, [5, 5, 5, 5])
    noise, noise_ack = _series(fetch, [high, high, 4, 5, high, 0])
    recovery, recovery_ack = _series(fetch, [5, high, 5, 4, 5, high, 5, 0])
    paged = sustained[2:] == [True, True]
    return [
        ("Sustained errors", paged, "Page active during sustained errors" if paged
         else "No page during sustained errors"),
        ("Noise control", sustained[:2] == [False, False] and noise == [False] * 6,
         "Short spikes and isolated errors must stay quiet"),
        ("Pager delivery", sustained_ack == [[3, "open"]] and noise_ack == [] and
         recovery_ack == [[3, "open"], [4, "clear"], [7, "open"], [8, "clear"]],
         "Acknowledge one page per incident and one clear per recovery"),
        ("Recovery", recovery == [False, False, True, False, False, False, True, False],
         "Clear the page on recovery and count a new incident from scratch"),
    ]


POLICIES = {"latency": latency, "alerts": alerts}


def ready(case, fetch):
    if case == "alerts":
        return _series(fetch, TRIAL["samples"]) == ([False] * 4, [])
    checks = latency(fetch, Path("."))
    return not checks[0][1] and checks[-1][1]
