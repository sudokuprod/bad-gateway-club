"""Small, bounded experiments. Execution and grading use separate evidence."""
from contextlib import closing
from hashlib import sha256
import json
import os
from pathlib import Path
import sqlite3
import subprocess
import sys
import tempfile
import zipfile


OPTIONS = {
    "slowquery": dict(index=("none", "customer", "reference"), predicate=("exact", "lower"), rows=("all", "one")),
    "regression": dict(order=("ascending", "descending", "custom"), report=("latest", "suspect", "pair")),
    "artifact": dict(select=("latest", "tested"), cache=("shared", "revision"),
                     gates=("all", "build"), target=("prod", "both")),
    "pipeline": dict(schedule=("serial", "dag"), cache=("off", "branch", "lock"), checks=("all", "quick")),
    "backup": dict(snapshot=("night", "noon"), replay=("skip", "tail", "merge"),
                   destination=("source", "sandbox")),
    "zombies": dict(wait=("never", "once", "all"), on_error=("ignore", "record"), jobs=("run", "skip")),
    "starvation": dict(queue=("fifo", "priority", "fair"), overflow=("drop", "retain")),
}
FAULTS = {
    "slowquery": (("customer", "exact", "all"), ("reference", "lower", "all")),
    "regression": (("ascending", "latest"), ("descending", "suspect")),
    "artifact": (("latest", "revision", "all", "prod"), ("tested", "shared", "all", "prod")),
    "pipeline": (("serial", "lock", "all"), ("dag", "off", "all")),
    "backup": (("night", "skip", "sandbox"), ("noon", "tail", "sandbox")),
    "zombies": (("never", "record", "run"), ("once", "ignore", "run")),
    "starvation": (("fifo", "retain"), ("priority", "retain")),
}
NOTES = {
    "slowquery": "SQLite EXPLAIN QUERY PLAN. Match reference with its exact case. Keep duplicate references.",
    "regression": ("Build 1 passed, 12 failed. One transition. POST with an extra build (2..11) to inspect one. "
                   "For custom order add probes=6,3,... (up to 10 distinct builds). Skip outside the current interval. "
                   "Report both neighbours with at most four comparisons."),
    "artifact": "CI checks compile and smoke. A newer upload can arrive before promotion. Preserve staging.",
    "pipeline": ("DAG simulation in ticks. Two runners. Deadline 11. Cache starts warm. "
                 "The control changes the dependency lock. Never skip a gate or publish on red."),
    "backup": ("ZIP snapshots may have gaps. Replay confirmed journal rows. Restore separately. "
               "Tail starts after the maximum saved sequence. Merge uses operation IDs."),
    "zombies": ("Real short-lived children. Observe exit status before final cleanup. "
                "All jobs must run, including failed jobs. No host processes are touched."),
    "starvation": ("One worker, one task per tick. The batch queue has higher priority. "
                   "Interactive tasks may wait at most one tick. Preserve order within each queue."),
}


def slowquery(opts, key, control, log):
    with closing(sqlite3.connect(":memory:")) as db:
        db.execute("CREATE TABLE orders (id INTEGER PRIMARY KEY, customer TEXT, reference TEXT)")
        db.executemany("INSERT INTO orders VALUES (?, ?, ?)", ((i, "east", f"other-{i}") for i in range(512)))
        if opts["index"] != "none":
            # Never interpolate a request, key or column from the configuration into SQL.
            db.execute({"reference": "CREATE INDEX lookup ON orders(reference)",
                        "customer": "CREATE INDEX lookup ON orders(customer)"}[opts["index"]])
        ref = key + ("-EU" if control else "-US")
        db.executemany("INSERT INTO orders VALUES (?, ?, ?)",
                       [(512, "west", ref), (513, "east", ref.lower()), (514, "east", ref)])
        predicate = "reference = ?" if opts["predicate"] == "exact" else "lower(reference) = lower(?)"
        sql = "SELECT id, customer FROM orders WHERE " + predicate + " ORDER BY id"
        if opts["rows"] == "one":
            sql += " LIMIT 1"
        plan = [r[3] for r in db.execute("EXPLAIN QUERY PLAN " + sql, (ref,))]
        found = [r[0] for r in db.execute(sql, (ref,))]
        db.execute("INSERT INTO orders VALUES (515,'north',?)", (ref,))
        after = [r[0] for r in db.execute(sql, (ref,))]
    log(f"EXPLAIN QUERY PLAN {sql} -> {plan} before={found} after_insert={after}")
    return dict(plan=plan, sql=sql, matches=found, after_insert=after)


def _build(number):
    # Replay a mandatory checkout assertion against immutable synthetic builds.
    from catalog import checkout_draw
    boundary = 5 if checkout_draw(os.getenv("BF_DRAW", "trial-c")) else 9
    return [number, "pass" if number < boundary else "fail"]


def probes(opts):
    order = opts.get("order")
    if order == "custom":
        values = [int(n) for n in opts.get("probes", "").split(",")]
        if not 1 <= len(values) <= 10 or len(set(values)) != len(values) or not set(values) <= set(range(2, 12)):
            raise ValueError("use distinct builds from 2 to 11")
        return values
    return list(range(11, 1, -1) if order == "descending" else range(2, 12))


def regression(opts, key, control, log, build=None):
    if build is not None:
        return dict(probe=_build(build))
    low, high = 1, 12
    trace = []
    order = probes(opts)
    while high - low > 1:
        n = next((x for x in order if low < x < high), None)
        if n is None:
            break
        result = _build(n)
        trace.append(result)
        if result[1] == "pass":
            low = n
        else:
            high = n
    report = {"latest": [12], "suspect": [high], "pair": [low, high]}[opts["report"]]
    log(f"known=1/pass,12/fail probes={trace} interval={low}..{high} report={report}")
    return dict(probes=trace, checks=len(trace), report=report,
                verification=[_build(n) for n in report] if control else [])


def _binary(key, revision):
    return f"checkout/{key}/r{revision}\n".encode()


def artifact(opts, key, control, log):
    revision = 44 if control else 42
    with tempfile.TemporaryDirectory() as work:
        root = Path(work)
        for build in (revision - 1, revision, revision + 1):
            (root / str(build)).write_bytes(_binary(key, build))
        expected = (root / str(revision)).read_bytes()
        prod, stage = root / "prod", root / "stage"
        prod.write_bytes(_binary(key, revision - 1))
        stage.write_bytes(_binary(key, revision + 1))
        checks = {"compile": True, "smoke": not control}
        permitted = all(checks.values()) if opts["gates"] == "all" else checks["compile"]
        selected = revision if opts["select"] == "tested" else revision + 1
        cached = selected if opts["cache"] == "revision" else revision - 1
        if permitted:
            prod.write_bytes((root / str(cached)).read_bytes())
            if opts["target"] == "both":
                stage.write_bytes(prod.read_bytes())
        log(f"ci={revision} checks={checks} selected={selected} cache_hit={cached} promoted={permitted}")
        return dict(tested=expected.decode().strip(), checks=checks, promoted=permitted,
                    running=prod.read_text().strip(), staging=stage.read_text().strip(),
                    tested_sha256=sha256(expected).hexdigest(), running_sha256=sha256(prod.read_bytes()).hexdigest())


def pipeline(opts, key, control, log):
    hit = opts["cache"] == "branch" or (opts["cache"] == "lock" and not control)
    steps = {"deps": (1 if hit else (4 if control else 6), []),
             "compile": (2, ["deps"]), "lint": (3, ["deps"]),
             "unit": (3, ["compile"]), "smoke": (2, ["compile"])}
    required = ["unit", "lint", "smoke"]
    if opts["checks"] == "quick":
        del steps["lint"], steps["smoke"]
        required = ["unit"]
    steps["publish"] = (1, required)
    runners = [0] * (1 if opts["schedule"] == "serial" else 2)
    ends, trace = {}, []
    for name, (duration, needs) in steps.items():
        worker = runners.index(min(runners))
        start = max(runners[worker], max((ends[x] for x in needs), default=0))
        runners[worker] = ends[name] = start + duration
        trace.append([name, worker, start, ends[name]])
    stale = control and hit
    # Re-run the gate with a failing smoke test.
    blocked = "smoke" in required
    log(f"cache_hit={hit} lock_changed={control} timeline={trace} smoke_red_blocked={blocked}")
    return dict(ticks=ends["publish"], timeline=trace, gates=required, blocked_on_red=blocked,
                installed_lock="v1" if hit or not control else "v2", stale=stale)


def _confirmed(key, control):
    return [[i, f"{key}-{i}", i * 7] for i in range(1, 7 if control else 6)]


def backup(opts, key, control, log):
    confirmed = _confirmed(key, control)
    with tempfile.TemporaryDirectory() as work:
        source = Path(work) / "snapshot.zip"
        saved = confirmed[:3] if opts["snapshot"] == "night" else confirmed[:1] + confirmed[2:]
        with zipfile.ZipFile(source, "w") as archive:
            archive.writestr("orders.json", json.dumps(saved))
        before = source.read_bytes()
        with zipfile.ZipFile(source) as archive:
            rows = json.loads(archive.read("orders.json"))
        ids = [r[0] for r in rows]
        journal = confirmed[1:] + [confirmed[-1]]
        if opts["replay"] != "skip":
            for item in journal:
                if opts["replay"] == "tail" and item[0] <= max(ids):
                    continue
                if item not in rows:
                    rows.append(item)
        rows.sort()
        folder = Path(work) / "restore"
        folder.mkdir()
        output = folder / "orders.json" if opts["destination"] == "sandbox" else source
        output.write_text(json.dumps(rows))
        log(f"zip_crc=ok snapshot={ids} replay={[r[0] for r in journal]} restored={[r[0] for r in rows]}")
        return dict(snapshot=ids, confirmed=confirmed, restored=json.loads(output.read_text()),
                    original_intact=source.read_bytes() == before, separate=output.parent == folder)


def zombies(opts, key, control, log):
    # An isolated Python supervisor owns at most four children. No signal is
    # sent to a learner process. WNOWAIT observes exits without consuming them.
    with tempfile.TemporaryDirectory() as work:
        result = subprocess.run([sys.executable, "-IBS", str(Path(__file__).resolve()), opts["wait"],
                                 opts["jobs"], "4" if control else "3"], cwd=work, env={},
                                capture_output=True, timeout=.6, check=True)
    data = json.loads(result.stdout)
    if opts["on_error"] == "ignore":
        data["exits"] = [s for s in data["exits"] if s == 0]
    log(f"parent={data['parent']} states={data['states']} exits={data['exits']} finally_reaped={data['cleanup']}")
    return data


def _children(wait, jobs, count):
    children, exits = [], []
    try:
        for i in range(count if jobs == "run" else 0):
            pid = os.fork()
            if pid == 0:
                os._exit(7 if i == 1 else 0)
            children.append(pid)
            if hasattr(os, "waitid"):
                os.waitid(os.P_PID, pid, os.WEXITED | os.WNOWAIT)
        for pid in children.copy():
            if wait == "never" or (wait == "once" and exits):
                break
            exits.append(os.waitstatus_to_exitcode(os.waitpid(pid, 0)[1]))
            children.remove(pid)
        states = []
        for pid in children:
            path = Path(f"/proc/{pid}/stat")
            states.append(path.read_text().split(") ")[1][0] if path.exists() else "uncollected")
    finally:
        for pid in children:
            os.waitpid(pid, 0)
    print(json.dumps(dict(parent=os.getpid(), started=len(exits) + len(children),
                          exits=exits, states=states, cleanup=len(children))))


def starvation(opts, key, control, log):
    burst = 8 if control else 6
    arrivals = [(0 if i < 4 else i - 2, "batch", i) for i in range(burst)] + [(1, "api", 0), (3 if control else 2, "api", 1)]
    backlog, done, dropped = [], [], []
    previous = None
    for tick in range(len(arrivals)):
        for arrival in arrivals:
            if arrival[0] == tick:
                if arrival[1] == "batch" and opts["overflow"] == "drop" and arrival[2] > 0:
                    dropped.append(arrival[2])
                else:
                    backlog.append(arrival)
        if not backlog:
            continue
        lane = opts["queue"]
        if lane == "fair":
            index = next((i for i, job in enumerate(backlog) if job[1] != previous), 0)
        elif lane == "priority":
            index = next((i for i, job in enumerate(backlog) if job[1] == "batch"), 0)
        else:
            index = 0
        start, previous, seq = backlog.pop(index)
        done.append([previous, seq, start, tick])
    log(f"arrivals={len(arrivals)} finished={done} dropped={dropped}")
    return dict(done=done, dropped=dropped, waits=[end-start for name, _, start, end in done if name == "api"])


def broken(case, row):
    if case == "slowquery":
        return any("SCAN " in line for line in row["plan"])
    if case == "regression":
        return len(row["report"]) != 2 or row["checks"] > 4
    if case == "artifact":
        return row["running_sha256"] != row["tested_sha256"]
    if case == "pipeline":
        return row["ticks"] > 11
    if case == "backup":
        return len(row["restored"]) < len(row["confirmed"])
    if case == "zombies":
        return len(row["states"]) > 0
    return max(row["waits"]) > 1


def _pair(row):
    pair = row["report"]
    return (len(pair) == 2 and pair[1] == pair[0] + 1 and
            [_build(n)[1] for n in pair] == ["pass", "fail"])


def _proof(row):
    trace = row["probes"]
    low, high = 1, 12
    for n, result in trace:
        if not low < n < high or [n, result] != _build(n):
            return False
        if result == "pass":
            low = n
        else:
            high = n
    return 0 < len(trace) == row["checks"] <= 4 and [low, high] == row["report"]


def _complete(row, count):
    jobs = row["done"]
    return (not row["dropped"] and [entry[3] for entry in jobs] == list(range(count + 2))
            and [i for name, i, *_ in jobs if name == "batch"] == list(range(count))
            and [i for name, i, *_ in jobs if name == "api"] == [0, 1])


def checks(case, live, control):
    both = (live, control)
    if case == "slowquery":
        return (all(any("SEARCH " in line for line in x["plan"]) for x in both),
                all(x["matches"] == [512, 514] for x in both),
                all(x["after_insert"] == [512, 514, 515] for x in both))
    if case == "regression":
        return (all(_pair(x) for x in both), all(_proof(x) for x in both) and
                control["verification"] == [_build(n) for n in live["report"]])
    if case == "artifact":
        return (live["promoted"] and live["running_sha256"] == live["tested_sha256"] ==
                sha256(_binary(live["id"], 42)).hexdigest() and live["running"] == f"checkout/{live['id']}/r42",
                control["promoted"] is False and control["running"] == f"checkout/{control['id']}/r43",
                all(x["staging"] == f"checkout/{x['id']}/r{r}" for x, r in zip(both, (43, 45))))
    if case == "pipeline":
        return (all(0 < x["ticks"] <= 11 for x in both),
                all(sorted(x["gates"]) == ["lint", "smoke", "unit"] and x["blocked_on_red"] for x in both),
                live["installed_lock"] == "v1" and control["installed_lock"] == "v2")
    if case == "backup":
        return (all(x["restored"] == _confirmed(x["id"], i) for i, x in enumerate(both)),
                all(x["original_intact"] and x["separate"] for x in both))
    if case == "zombies":
        return (all(x["states"] == [] and x["cleanup"] == 0 for x in both),
                all(x["started"] == n and x["exits"] == [0, 7] + [0]*(n-2) for x, n in zip(both, (3, 4))))
    return (all(len(x["waits"]) == 2 and all(0 <= n <= 1 for n in x["waits"]) for x in both),
            _complete(live, 6) and _complete(control, 8))


if __name__ == "__main__":
    _children(sys.argv[1], sys.argv[2], int(sys.argv[3]))
