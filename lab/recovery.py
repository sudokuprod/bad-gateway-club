"""SQLite point-in-time recovery and a deterministic replay of deployment jobs."""

from contextlib import closing
from hashlib import sha256
import json
import os
from pathlib import Path
import re
import secrets
import sqlite3
import stat
import tempfile


BACKUPS = ("backup-0900.db", "backup-1000.db", "backup-1100.db")
SCHEMA = "CREATE TABLE entries (seq INTEGER PRIMARY KEY, cents INTEGER NOT NULL)"
MAX_IMAGE = 65536


def _snapshot(rows):
    with closing(sqlite3.connect(":memory:")) as db:
        db.execute(SCHEMA)
        db.executemany("INSERT INTO entries VALUES (?, ?)", rows)
        db.commit()
        return db.serialize()


def _originals(rows):
    from catalog import alternate
    # Rebuild the draw independently on live and cold checks. A later snapshot
    # can be missing a middle entry even when its final sequence number matches.
    full = _snapshot(rows)
    partial = _snapshot(rows[:1] + rows[2:])
    middle, latest = (full, partial) if rows[0][1] % 2 else (partial, full)
    return {
        "confirmed.csv": ("seq,cents\n" + "".join(f"{n},{c}\n" for n, c in rows)).encode(),
        "damaged.db": (b"BAD" + full[3:]) if alternate() else full[:256],
        BACKUPS[0]: _snapshot(rows[:-2]),
        BACKUPS[1]: middle,
        BACKUPS[2]: latest,
    }


def _job(env, start, version):
    return {"env": env, "start": start, "version": version}


RACE = [_job("prod", 2, 42), _job("prod", 1, 41)]


def initialize(case):
    from catalog import alternate
    if case == "ledger":
        rows = [(101 + i, 100 + secrets.randbelow(9900)) for i in range(3 + secrets.randbelow(4))]
        if "BF_DRAW" in os.environ:
            rows[0] = (101, (rows[0][1] // 2) * 2 + int(alternate()))
        for name, data in _originals(rows).items():
            Path(name).write_bytes(data)
        policy = "# Standalone database: damaged.db or restored.db\ndatabase=damaged.db"
    elif case == "deploy":
        Path("jobs.json").write_text(json.dumps({"id": "race", "jobs": RACE}, indent=2) + "\n")
        policy = ("# Compare by arrival, version or start (jobs arrive in finish order)\n"
                  "guard=arrival\n# Track progress globally or per environment: global, environment\n"
                  "scope=global\n# Runtime artifact: pinned or latest\nartifact=pinned")
        if alternate():
            policy = policy.replace("guard=arrival", "guard=start").replace("artifact=pinned", "artifact=latest")
    else:
        raise ValueError("Unknown incident")
    Path(case + ".conf").write_text("listen=8080\n" + policy + "\n")
    return [case]


def validate(role, opts):
    if role == "ledger" and opts.get("database") not in ("damaged.db", "restored.db"):
        raise ValueError("use database damaged.db or restored.db")
    if role == "deploy" and (opts.get("artifact", "pinned") not in ("pinned", "latest")
                             or opts.get("guard") not in ("arrival", "version", "start")
                             or opts.get("scope") not in ("global", "environment")):
        raise ValueError("use guard arrival, version or start and scope global or environment")


def _read(path):
    fd = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
    try:
        info = os.fstat(fd)
        if not stat.S_ISREG(info.st_mode) or info.st_nlink != 1 or info.st_size > MAX_IMAGE:
            raise ValueError("Expected a small independent file")
        data = os.read(fd, MAX_IMAGE + 1)
        if len(data) != info.st_size:
            raise ValueError("File changed during read")
        return data
    finally:
        os.close(fd)


def stage(folder):
    """Only copy the standalone database and its evidence into the cold run."""
    for name in (*BACKUPS, "confirmed.csv", "damaged.db", "restored.db"):
        data = _read(name)
        with (Path(folder) / name).open("xb") as target:
            target.write(data)


def _entries(path):
    # SQLite sees only bounded bytes, never a learner-supplied path, sidecar or SQL.
    image = _read(path)
    if len(image) < 512 or not image.startswith(b"SQLite format 3\0"):
        raise ValueError("Incomplete SQLite image")
    with closing(sqlite3.connect(":memory:")) as db:
        db.deserialize(image)
        db.execute("PRAGMA trusted_schema=OFF")
        db.execute("PRAGMA query_only=ON")
        db.setlimit(sqlite3.SQLITE_LIMIT_LENGTH, MAX_IMAGE)
        db.set_progress_handler(lambda: 1, 100_000)
        if (db.execute("SELECT sql FROM sqlite_schema LIMIT 2").fetchall() != [(SCHEMA,)]
                or db.execute("PRAGMA integrity_check(1)").fetchone() != ("ok",)):
            raise ValueError("Invalid ledger")
        rows = db.execute("SELECT seq, cents FROM entries ORDER BY seq LIMIT 7").fetchall()
        if not 1 <= len(rows) <= 6 or any(type(c) is not int for _, c in rows):
            raise ValueError("Invalid entries")
        return rows


def _summary(key, rows):
    return dict(id=key, count=len(rows), last=rows[-1][0], total_cents=sum(c for _, c in rows))


def _deploy(key, jobs, opts, log):
    if not isinstance(jobs, list) or not 1 <= len(jobs) <= 12:
        raise ValueError("Supply 1..12 jobs in finish order")
    with tempfile.TemporaryDirectory() as work:
        return _publish(key, jobs, opts, log, Path(work))


def _publish(key, jobs, opts, log, root):
    active, high, decisions, running = {}, {}, [], {}
    for arrival, job in enumerate(jobs):
        if (not isinstance(job, dict) or job.get("env") not in ("prod", "staging")
                or any(type(job.get(k)) is not int or not 1 <= job[k] <= 999999
                       for k in ("start", "version"))):
            raise ValueError("Use env prod or staging with integer start and version in 1..999999")
        env = job["env"]
        scope = env if opts["scope"] == "environment" else "global"
        rank = arrival if opts["guard"] == "arrival" else job[opts["guard"]]
        apply = rank > high.get(scope, -1)
        if apply:
            active[env] = job["version"]
            high[scope] = rank
        if apply or opts.get("artifact") == "latest":
            # A mutable release pointer can change the bytes served even
            # when the admission controller correctly ignored the job.
            image = root / env
            image.write_bytes(f"release-{job['version']}".encode())
            running[env] = int(image.read_text().split("-")[1])
        decisions.append("apply" if apply else "skip")
        log(f"id={key} env={env} start={job['start']} version={job['version']} "
            f"finish={arrival + 1} decision={decisions[-1]} active={active.get(env)} running={running.get(env)}")
    return 200, dict(id=key, active=active, decisions=decisions, running=running,
                     artifacts={env: sha256((root / env).read_bytes()).hexdigest() for env in running})


def handle(app, method, path, body, host, log):
    if path != "/" + app.role or method not in ("GET", "POST"):
        return 404, {"error": "Not found"}
    # The initial readiness probe runs before the learner enters Bash. Retain
    # the original confirmation digest across reloads, outside editable files.
    if app.role == "ledger" and not hasattr(app, "confirmed_sha256"):
        try:
            app.confirmed_sha256 = sha256(_read("confirmed.csv")).hexdigest()
        except (OSError, ValueError):
            return 503, {"error": "Confirmation list unavailable"}
    if method == "GET":
        if app.role == "ledger":
            return 200, dict(service="ledger", database=app.opts["database"],
                             confirmed_sha256=app.confirmed_sha256)
        return 200, dict(service="deploy", guard=app.opts["guard"], scope=app.opts["scope"])
    try:
        item = json.loads(body)
        if (not isinstance(item, dict) or not isinstance(item.get("id"), str)
                or not re.fullmatch(r"[a-zA-Z0-9_-]{1,48}", item["id"])):
            raise ValueError()
    except (ValueError, RecursionError):
        return 400, {"error": "Supply a short id with letters, digits, underscores or hyphens"}
    key = item["id"]
    if app.role == "deploy":
        try:
            return _deploy(key, item.get("jobs", RACE), app.opts, log)
        except ValueError as exc:
            return 400, {"error": str(exc)}
    name = app.opts["database"]
    try:
        rows = _entries(Path(name))
    except (OSError, sqlite3.Error, ValueError) as exc:
        log(f"id={key} database={name} failed SQLite read: {type(exc).__name__}")
        return 503, {"error": "Ledger unavailable"}
    log(f"id={key} database={name} rows={len(rows)} last={rows[-1][0]}")
    return 200, _summary(key, rows)


def _confirmed(folder):
    lines = _read(folder / "confirmed.csv").decode("ascii").splitlines()
    if not 4 <= len(lines) <= 7 or any(not re.fullmatch(r"10[1-6],[1-9]\d{2,3}", s) for s in lines[1:]):
        raise ValueError("Invalid confirmation list")
    return [tuple(map(int, row.split(","))) for row in lines[1:]]


def _intact(fetch, folder, rows):
    code, info = fetch(8080, "/ledger")
    originals = _originals(rows)
    return (code == 200 and info.get("confirmed_sha256") == sha256(originals["confirmed.csv"]).hexdigest()
            and all(_read(folder / name) == image for name, image in originals.items()))


def ledger(fetch, folder):
    key = secrets.token_hex(6)
    code, data = fetch(8080, "/ledger", {"id": key})
    readable = code == 200 and data.get("id") == key and type(data.get("count")) is int and data["count"] > 0
    intact = matched = False
    try:
        rows = _confirmed(folder)
        intact = _intact(fetch, folder, rows)
        matched = readable and data == _summary(key, rows) and _entries(folder / "restored.db") == rows
    except (OSError, sqlite3.Error, ValueError):
        pass
    return [
        ("Ledger read", readable, f"POST /ledger · HTTP {code}"),
        ("Confirmed entries", matched, "Compare every sequence number and amount with confirmed.csv"),
        ("Original files", intact, "Keep the original database, snapshots and confirmation list intact"),
    ]


def _replay(fetch, jobs, active, decisions, *, metadata=False):
    key = secrets.token_hex(6)
    reply = fetch(8080, "/deploy", {"id": key, "jobs": jobs})
    if metadata:
        code, result = reply
        return (code == 200 and isinstance(result, dict) and result.get("id") == key and result.get("active") == active
                and result.get("decisions") == decisions)
    return reply == (200, {"id": key, "active": active, "decisions": decisions, "running": active,
                           "artifacts": {env: sha256(f"release-{v}".encode()).hexdigest() for env, v in active.items()}})


def deploy(fetch, folder):
    v = 10 + secrets.randbelow(900)
    t = 10 + secrets.randbelow(900)
    old = _job("prod", t, v)
    current = _job("prod", t + 2, v + 1)
    late = _replay(fetch, [current, old], {"prod": v + 1}, ["apply", "skip"])
    # A rollback is a new job for a previously deployed version. An older
    # in-flight job must not undo the rollback even if its version is higher.
    rollback = _replay(fetch, [old, current, _job("prod", t + 3, v), _job("prod", t + 1, v + 2)],
                       {"prod": v}, ["apply", "apply", "apply", "skip"])
    separate = _replay(fetch, [current, _job("staging", t, v)],
                       {"prod": v + 1, "staging": v}, ["apply", "apply"])
    identity = _replay(fetch, [old, current], {"prod": v + 1}, ["apply", "apply"])
    admission = _replay(fetch, [current, old], {"prod": v + 1}, ["apply", "skip"], metadata=True)
    return [
        ("Late deployment", late, "Production kept the new release" if late else "New release lost after two jobs"),
        ("Explicit rollback", rollback, "A new job can restore a previous version and keep it active"),
        ("Running artifact", identity and (not admission or late), "Match the tested build and the running artifact digest"),
        ("Independent environments", separate, "Production and staging each accept their own release"),
    ]


def ready(case, fetch):
    if case == "deploy":
        code, result = fetch(8080, "/deploy", {"id": "probe", "jobs": RACE})
        return code == 200 and result.get("running") == {"prod": 41}
    try:
        return (fetch(8080, "/ledger", {"id": "probe"}) == (503, {"error": "Ledger unavailable"})
                and _intact(fetch, Path("."), _confirmed(Path("."))))
    except (OSError, sqlite3.Error, ValueError):
        return False


POLICIES = {"ledger": ledger, "deploy": deploy}
