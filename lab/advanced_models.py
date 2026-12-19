"""Small reproducible workloads. Models use explicit phases rather than host timing."""
from collections import deque
from contextlib import closing
import hashlib
from pathlib import Path
import sqlite3
import tempfile

from advanced_receipt import receipt
from advanced_jobs import digest, flush


def _draw(key):
    return int.from_bytes(hashlib.sha256(key.encode("ascii")).digest()[:2], "big")


def billing(opts, key, control, log):
    # Late arrival of a pre-boundary event after the rate changed.
    a = dict(event=key+"-A", attempt=1, route="read", minute=59)
    b = dict(event=key+"-B", attempt=2, route="read" if control else "write", minute=60)
    events = [b, a, dict(a, attempt=3)] if control else [a, b, dict(a, attempt=3)]
    seen, lines = set(), []
    for event in events:
        identity = event[opts["group"]]
        price = 4 if opts["rate"] == "latest" else 2 if opts["rate"] == "first" else (
            2 if event["minute"] < 60 else 4)
        billed = identity not in seen
        if billed:
            seen.add(identity)
            lines.append([event["event"], price])
        log(f"event={event['event']} attempt={event['attempt']} minute={event['minute']} "
            f"route={event['route']} charge={price if billed else 0}")
    return dict(events=events, charged=lines, cents=sum(line[1] for line in lines))


def drain(opts, key, control, log):
    old, warm, late = (key + suffix for suffix in ("-A", "-B", "-C"))
    finish = 4 if control else 2
    deadline = {"kill": 0, "grace": 2, "finish": 5}[opts["drain"]]
    join = {"boot": 1, "ready": 3, "never": 99}[opts["join"]]
    routed = []
    completed = []
    for tick in range(6):
        if tick == 0:
            log(f"tick=0 retiring=blue running={old} exit_at={min(finish, deadline)}")
        if tick == finish:
            log(f"tick={tick} old_request={old} outcome={'complete' if finish <= deadline else 'lost'}")
            if finish <= deadline:
                completed.append(old)
        if tick in (1, 5):
            ident = warm if tick == 1 else late
            target = "green" if tick >= join else "stable"
            ready = target != "green" or tick >= 3
            log(f"tick={tick} assigned={ident} target={target} ready={ready}")
            routed.append(target)
            if ready:
                completed.append(ident)
    return dict(accepted=[old, warm, late], completed=completed, targets=routed, green_ready_at=3)


def backlog(opts, key, control, log):
    # Per-tick capacity is low during the bursts, higher while catching up.
    sizes = [3, 0, 0, 2, 0, 0] if control else [6, 0, 0, 5, 0, 0]
    queue = deque()
    accepted, refused, done, depths, peaks = [], [], [], [], []
    for tick, count in enumerate(sizes):
        for i in range(count):
            job = f"{key[:8]}-{tick}-{i}"
            if len(queue) >= 4:
                if opts["overflow"] == "retry":
                    refused.append(job)
                    continue
                if opts["overflow"] == "evict":
                    queue.popleft()
            queue.append(job)
            accepted.append(job)
        peaks.append(len(queue))
        budget = 1 if count else 3
        if ((opts["consume"] == "traffic" and not count)
                or (opts["consume"] == "pause" and len(queue) >= 4)):
            budget = 0
        for _ in range(min(budget, len(queue))):
            done.append(queue.popleft())
        depths.append(len(queue))
        log(f"tick={tick} arrivals={count} peak={peaks[-1]} depth={len(queue)} "
            f"accepted={len(accepted)} completed={len(done)} refused={len(refused)}")
    return dict(accepted=accepted, completed=done, retry=refused, depths=depths, peaks=peaks)


def clients(opts, key, control, log):
    # Small path-building model. No keys, TLS library or external endpoints.
    stores = [("modern", "new", "api.test"), ("legacy", "old", "shop.test")]
    if control:
        stores = [("other", "unrelated", "api.test"), ("unknown", "new", "other.test")]
    names = {"primary": ["api.test"], "aliases": ["api.test", "shop.test"], "wildcard": ["*.test"]}[opts["names"]]
    issuers = {"standard": ["new"], "bridge": ["old", "new"], "legacy": ["old"]}[opts["chain"]]
    sessions = []
    for client, anchor, host in stores:
        path = anchor in issuers
        name = host in names or "*.test" in names
        sessions.append(dict(client=client, hostname=host, trusts=anchor, accepted=name and path))
        log(f"client={client} issuer={issuers} anchor={anchor} path={path} requested={host} san={names} name={name}")
    return dict(names=names, chains=issuers, sessions=sessions)


def cutover(opts, key, control, log):
    tick = 9 if control else 3
    resolved = "green" if tick >= int(opts["ttl"]) else "blue"
    reused = "blue" if opts["retire"] == "forever" else resolved
    completed = opts["retire"] != "abort"
    log(f"tick=0 active={key}-A connected=blue migration=green")
    history = []
    for t in (1, 3, 9):
        dns = "green" if t >= int(opts["ttl"]) else "blue"
        pooled = "blue" if opts["retire"] == "forever" else dns
        history.append([t, "green", dns, pooled])
        log(f"tick={t} authoritative=green resolved={dns} pooled_connected={pooled} active_request_completed={completed}")
    return dict(tick=tick, authoritative="green", fresh=resolved, reused=reused,
                history=history, earlier_completed=completed)


def storage(opts, key, control, log):
    # The quota is a local model. Only ten small, generated files can ever be
    # involved. The host filesystem, user workspace and its limits are untouched.
    limit = int(opts["quota"])
    with tempfile.TemporaryDirectory() as root:
        folder = Path(root)
        originals = {f"pending-{i}": f"{key}-old-{i}" for i in range(2)}
        for name, value in originals.items():
            (folder / name).write_text(value)
        for i in range(1 if control else 5):
            (folder / f"acked-{i}").write_text("delivered")
        initial = len(list(folder.iterdir()))
        for path in folder.iterdir():
            if opts["keep"] == "nothing" or (opts["keep"] == "pending" and path.name.startswith("acked-")):
                path.unlink()
        writes = []
        refusals = []
        for i in range(3):
            used = len(list(folder.iterdir()))
            reason = "volume" if used >= 8 else "quota" if used >= limit else ""
            log(f"write={i} files={used}/8 quota={limit} result={reason or 'ok'}")
            if reason:
                refusals.append(reason)
                continue
            path = folder / f"new-{i}"
            path.write_text(f"{key}-{i}")
            writes.append(path.read_text())
        kept = sum((folder/name).is_file() and (folder/name).read_text() == value
                   for name, value in originals.items())
        files = list(folder.iterdir())
        return dict(start_files=initial, byte_budget_left=8192-sum(p.stat().st_size for p in files),
                    free_slots=8-len(files), project_limit=limit, written=writes, pending_kept=kept,
                    refusals=refusals)


def writers(opts, key, control, log):
    # File-backed, two real SQLite connections. The overlap is controlled by
    # statement order, so a lock conflict does not depend on scheduler timing.
    first, second = 10 + _draw(key) % 70, 1 + _draw(key[::-1]) % 8
    with tempfile.TemporaryDirectory() as root:
        db = Path(root) / "account.sqlite"
        with closing(sqlite3.connect(db, timeout=0)) as a, closing(sqlite3.connect(db, timeout=0)) as b:
            a.execute("CREATE TABLE credits(amount INTEGER)")
            a.execute("INSERT INTO credits VALUES (?)", (first,))
            log(f"A pending={first}")
            events = []

            def credit():
                try:
                    b.execute("INSERT INTO credits VALUES (?)", (second,))
                    b.commit()
                    events.append("committed")
                except sqlite3.OperationalError as exc:
                    b.rollback()
                    if exc.sqlite_errorcode != sqlite3.SQLITE_BUSY:
                        raise
                    events.append("busy")
                log(f"B increment={second} result={events[-1]}")

            if not control:
                credit()
            if opts["finish"] == "commit":
                a.commit()
            elif opts["finish"] == "rollback":
                a.rollback()
            log(f"A action={opts['finish']} open={a.in_transaction}")
            if control or (events == ["busy"] and opts["retry"] == "once"):
                credit()
            visible = [row[0] for row in b.execute("SELECT amount FROM credits ORDER BY rowid")]
            writable = True
            try:
                b.execute("BEGIN IMMEDIATE")
                b.rollback()
            except sqlite3.OperationalError as exc:
                if exc.sqlite_errorcode != sqlite3.SQLITE_BUSY:
                    raise
                writable = False
            return dict(increments=[first, second], writer_b=events, committed=visible,
                        balance=sum(visible), writer_a_open=a.in_transaction, writable=writable)


def profile(opts, key, control, log):
    version = 100 + _draw(key)
    replica = version if control else version - 1
    log(f"write user={key} commit={version} replica={replica}")
    reads = []
    for who in ("author", "other", "caught_up"):
        if who == "caught_up":
            replica = version
        floor = version if who == "author" and opts["marker"] == "write" else replica
        primary = opts["read"] == "primary" or (opts["read"] == "session" and replica < floor)
        row = dict(reader=who, node="primary" if primary else "replica", version=version if primary else replica)
        log(f"reader={who} replay={replica} minimum={floor} node={row['node']} seen={row['version']}")
        reads.append(row)
    return dict(write=version, reads=reads)


def report(opts, key, control, log):
    # 19 samples put the final successful observation just above the rank
    # boundary. One fast error or a fabricated zero changes the reported p95.
    salt = _draw(key)
    measured = [40 + (salt + i*7) % 50 for i in range(18 if not control else 22)]
    measured.append(430 + salt % 90)
    window = [[200, v] for v in measured] + [[200, None], [503, 1]]
    if control:
        window.extend([[500, 7], [503, None]])
    valid = [duration for code, duration in window
             if code < 400 or opts["population"] == "responses"]
    values = sorted((value or 0) for value in valid if value is not None or opts["gaps"] == "zero")
    missing = sum(value is None for code, value in window)
    failures = sum(code >= 400 for code, value in window)
    shown = 0 if opts["gaps"] == "drop" else missing
    log(f"requests={len(window)} failures={failures} missing={missing} "
        f"rank_samples={len(values)} rank={(len(values)*95+99)//100} shortest={values[0]}ms")
    return dict(window=window, p95_ms=values[(len(values)*95+99)//100-1], samples=len(values),
                missing=shown, error_pct=round(100*failures/len(window), 2))


def canary(opts, key, control, log, *, edge=False):
    # The rollout sees three windows: incident, a healthy candidate with
    # background noise and the exact boundary using explicit server errors.
    group = 20 if not control else 100
    traffic = 1000
    timeout = 0 if control else 2
    server = 1 if control else 0
    if edge:
        timeout, server, group = 0, 1, 20
    failures = server + (0 if opts["source"] == "http" else timeout)
    denominator = traffic if opts["scope"] == "global" else group
    stop = opts["scope"] == "freeze" or failures * 100 >= 5 * denominator
    log(f"all={traffic} candidate={group} timeouts={timeout} errors={server} "
        f"counted={failures} denominator={denominator}")
    stable = "offline" if stop and opts["scope"] == "fleet" else "serving"
    return dict(candidate=group, all_requests=traffic, timeouts=timeout, errors=server,
                decision="stop" if stop else "promote", stable=stable)


def rollback(opts, key, control, log):
    # Both clients read revision 1. V1 serializes "name", V2 uses
    # "display_name" and adds a preference the old writer cannot see.
    name = "user-" + key
    original = {"name": "initial", "display_name": "initial", "theme": "light"}
    current = original.copy()
    changes = [("v1", {"name": name}), ("v2", {"theme": "dark"})]
    if control:
        changes.reverse()
    observations = []
    for revision, (client, patch) in enumerate(changes, start=2):
        before = current
        basis = original if opts["stale"] == "snapshot" else current
        current = {} if opts["fields"] == "replace" else basis.copy()
        if "name" in patch:
            current.update(name=patch["name"], display_name=patch["name"])
        if "theme" in patch and opts["fields"] != "legacy":
            current["theme"] = patch["theme"]
        observations.append([current.get("name"), current.get("display_name"), current.get("theme")])
        log(f"client={client} based_on=1 committed={revision} requested={patch} "
            f"before={before} persisted={current}")

    # Roll back the writer to V1. An unrelated older update exercises the
    # round trip of fields invisible to the old client.
    persisted = dict(current) if opts["fields"] == "merge" else {"name": current.get("name")}
    persisted["region"] = "north"
    log(f"rollback=v1 modified=region stored={persisted}")
    return dict(requested=name, revisions=observations, old_reader=persisted.get("name"),
                new_reader=persisted.get("display_name"), theme=persisted.get("theme"))


def storefront(opts, key, control, log):
    first, other = ("bay", "hill") if control else ("hill", "bay")
    carts = {"hill": key + "-tea", "bay": key + "-pear"}
    shared, partitions, reads, hits = {}, {}, [], 0
    for i, shop in enumerate([first, other, first, first, other, "unknown"]):
        # A shop-local cache and a composite key in one cache are both valid.
        cache = partitions.setdefault(shop, {}) if opts["cache"] == "partitioned" else shared
        slot = (shop, key) if opts["cache"] == "scoped" else key
        if i == 3:
            carts[first] += "+milk"
            cache.pop(slot, None)
        target = shop if opts["route"] == "shop" else first
        hit = slot in cache
        value = cache[slot] if hit else carts.get(target)
        if shop not in carts:
            value, hit = None, False
        if value and opts["cache"] != "off":
            cache[slot] = value
        hits += hit
        log(f"shop={shop} cart={key} backend={target} hit={int(hit)} item={value}")
        reads.append([shop, value])
    return dict(reads=reads, hits=hits)


def blindspot(opts, key, control, log):
    # (requests seen at ingress, actual failures, samples delivered on time)
    failure = (4 + _draw(key) % 4, 2, True)
    healthy, lost = (5, 0, True), (5, 0, False)
    windows = ([lost, healthy, failure, failure, healthy, lost, lost, lost, healthy, failure]
               if control else [failure, healthy, lost, lost, healthy, failure])
    gaps, active, pages, series = 0, None, [], []
    for minute, (count, errors, on_time) in enumerate(windows):
        incoming = count if on_time and opts["source"] == "live" else 0
        measured = incoming - errors if incoming and opts["include"] == "success" else incoming
        bad = errors if incoming and measured == incoming else 0
        gaps = gaps + 1 if measured != count else 0
        state = "errors" if bad else "missing" if gaps >= 2 and opts["gap"] == "alert" else None
        if state and state != active:
            pages.append([minute, state])
        active = state
        series.append([count, measured, bad if measured else None])
        log(f"minute={minute} ingress={count} feed={incoming} measured={measured} errors={bad}")
    return dict(windows=series, pages=pages)
