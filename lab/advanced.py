"""HTTP endpoints and independent recovery obligations for the reliability labs."""

from functools import partial
import hashlib
import json
from pathlib import Path
import re
import secrets
import sqlite3
import subprocess

import advanced_models as models
import operations
import investigations
from catalog import checkout_draw


# The two draws expose the same customer symptom via different mechanisms.
# The lab never grades these switches directly.
OPTIONS = {
    "storefront": dict(route=("shop", "first"), cache=("shared", "scoped", "partitioned", "off")),
    "blindspot": dict(source=("idle", "live"), include=("success", "all"), gap=("alert", "ignore")),
    "digest": dict(path=("shell", "cwd", "fixed"), publish=("replace", "append")),
    "flush": dict(ack=("queued", "staged"), stop=("drain", "discard", "open"), retry=("unique", "append")),
    "receipt": dict(identify=("attempt", "order", "sku"), journal=("memory", "durable")),
    "billing": dict(group=("route", "attempt", "event"), rate=("first", "event", "latest")),
    "drain": dict(drain=("kill", "grace", "finish"), join=("boot", "ready", "never")),
    "backlog": dict(consume=("traffic", "always", "pause"), overflow=("evict", "retry", "grow")),
    "clients": dict(names=("primary", "aliases", "wildcard"), chain=("standard", "legacy", "bridge")),
    "cutover": dict(ttl=("1", "2", "8"), retire=("forever", "finish", "abort")),
    "storage": dict(keep=("all", "pending", "nothing"), quota=("2", "6", "8")),
    "writers": dict(finish=("idle", "rollback", "commit"), retry=("once", "none")),
    "profile": dict(read=("primary", "replica", "session"), marker=("off", "write")),
    "report": dict(population=("success", "responses"), gaps=("count", "zero", "drop")),
    "canary": dict(scope=("global", "version", "freeze", "fleet"), source=("http", "client")),
    "rollback": dict(fields=("replace", "merge", "legacy"), stale=("snapshot", "patch")),
}

FAULTS = {
    "storefront": (("first", "scoped"), ("shop", "shared")),
    "blindspot": (("idle", "all", "alert"), ("live", "success", "alert")),
    "digest": (("shell", "replace"), ("cwd", "replace")),
    "flush": (("queued", "drain", "unique"), ("staged", "discard", "unique")),
    "receipt": (("order", "memory"), ("attempt", "durable")),
    "billing": (("attempt", "event"), ("event", "latest")),
    "drain": (("kill", "ready"), ("finish", "boot")),
    "backlog": (("traffic", "retry"), ("pause", "retry")),
    "clients": (("primary", "bridge"), ("aliases", "standard")),
    "cutover": (("8", "finish"), ("2", "forever")),
    "storage": (("all", "8"), ("pending", "2")),
    "writers": (("idle", "once"), ("commit", "none")),
    "profile": (("replica", "write"), ("session", "off")),
    "report": (("responses", "count"), ("success", "zero")),
    "canary": (("global", "client"), ("version", "http")),
    "rollback": (("replace", "patch"), ("merge", "snapshot")),
}

NOTES = {
    "storefront": "Hill sells tea, Bay sells pears. The first shopper adds milk after three reads. "
                  "Scoped keys include the shop. Partitioned stores keep separate caches.",
    "blindspot": "Rows: [ingress, measured, errors]. A page starts on errors or two consecutive missing windows.",
    "digest": "Each child runs am, am, pm. Only the manual job is guaranteed both app cwd and SHIFT_ROOT.",
    "flush": "The child stops after intake or checkpoint. Only staged work can drain. A new child retries the batch.",
    "receipt": "The worker exits after dispatch. The retry has a new attempt ID. Each run has its own journal.",
    "billing": "Replay. The tariff changes from 2 to 4 cents at minute 60. Route names may repeat.",
    "drain": "Replay. Old work ends at tick 2 or 4. Grace lasts 2 ticks. Green boots at tick 1 and is ready at 3.",
    "backlog": "Replay. Four worker slots. Traffic mode reads on input. Pause mode stops on a full queue.",
    "clients": "TLS model. Primary covers api.test. Aliases adds shop.test. Bridge connects both roots.",
    "cutover": "Replay. Cache TTL in ticks. Blue may finish old work, but new calls must switch by tick 3.",
    "storage": "File quota model. An eight-file directory contains pending jobs and acknowledged exports.",
    "writers": "SQLite transactions. Connection B may attempt its first write before A releases the lock.",
    "profile": "Lag model. A session marker stores the version the writer saw. Other sessions are independent.",
    "report": "Replay. Rows contain [status, duration_ms]. Null means missing. Error percentage uses all rows.",
    "canary": "Replay. Count client failures at a 5% threshold. Freeze blocks all releases. Fleet stops both versions on alarm.",
    "rollback": "Replay. Two clients edit the same revision. V1 knows name. V2 stores display_name and theme. Legacy mode ignores new fields.",
}

RUN = {name: getattr(models, name) for name in OPTIONS}
RUN.update({name: getattr(operations, name) for name in operations.OPTIONS})
RUN.update({name: getattr(investigations, name) for name in investigations.OPTIONS})
OPTIONS.update(investigations.OPTIONS)
NOTES.update(investigations.NOTES)
FAULTS.update(investigations.FAULTS)
OPTIONS.update(operations.OPTIONS)
NOTES.update(operations.NOTES)
FAULTS.update(operations.FAULTS)


def initialize(case):
    values = FAULTS[case][checkout_draw()]
    lines = ["listen=8080", "# " + NOTES[case]]
    for (name, choices), value in zip(OPTIONS[case].items(), values, strict=True):
        lines.extend(["# " + name + ": " + ", ".join(choices), name + "=" + value])
    Path(case + ".conf").write_text("\n".join(lines) + "\n")
    return [case]


def validate(role, opts):
    if role == "regression":
        operations.probes(opts)
    for name, choices in OPTIONS[role].items():
        if opts.get(name) not in choices:
            raise ValueError(f"{name} must be one of {', '.join(choices)}")


def handle(app, method, path, body, host, log):
    role = app.role
    if path != "/" + role or method not in ("GET", "POST"):
        return 404, {"error": "Not found"}
    trials = ("incident", "control", "edge") if role == "canary" else ("incident", "control")
    if method == "GET":
        return 200, dict(service=role, experiment=NOTES[role], trials=trials)
    try:
        item = json.loads(body)
        key = item["id"]
        trial = item.get("trial", "incident")
        if not re.fullmatch(r"[a-zA-Z0-9_-]{1,48}", key) or trial not in trials:
            raise ValueError()
    except (ValueError, KeyError, TypeError, RecursionError):
        return 400, {"error": "Supply a short id and one of the listed trials"}

    def trace(message):
        log(f"id={key} trial={trial} {message}")

    try:
        if role == "regression" and "build" in item:
            build = item["build"]
            if type(build) is not int or not 2 <= build <= 11:
                return 400, {"error": "Choose a build from 2 to 11"}
            probe = operations.regression(app.opts, key, False, trace, build=build)
            trace(f"manual={probe['probe']}")
            return 200, dict(id=key, trial=trial, **probe)
        run = RUN[role]
        data = (run(app.opts, key, trial == "control", trace, edge=trial == "edge") if role == "canary"
                else run(app.opts, key, trial == "control", trace))
    except (OSError, sqlite3.Error, ValueError, subprocess.SubprocessError) as exc:
        trace(f"experiment unavailable: {type(exc).__name__}")
        return 503, {"error": "Experiment unavailable"}
    return 200, dict(id=key, trial=trial, **data)


def _request(fetch, case, trial):
    item = dict(id=secrets.token_hex(6), trial=trial)
    code, value = fetch(8080, "/" + case, item)
    if code == 200 and isinstance(value, dict) and all(value.get(k) == v for k, v in item.items()):
        return value
    return {}


def ready(case, fetch):
    """Require the advertised failing observation, not an arbitrary non-200."""
    result = _request(fetch, case, "incident")
    try:
        if case in investigations.OPTIONS:
            return investigations.broken(case, result)
        if case in operations.OPTIONS:
            return operations.broken(case, result)
        if case == "storefront":
            return result["reads"][:2] == [["hill", result["id"]+"-tea"], ["bay", result["id"]+"-tea"]]
        if case == "blindspot":
            return result["windows"][0][2] in (0, None) and [0, "errors"] not in result["pages"]
        if case == "digest":
            return len(result["manual"]) == 2 and result["scheduled"] == []
        if case == "flush":
            return len(result["accepted"]) == 3 and not result["saved"] and len(set(result["workers"])) == 2
        if case == "receipt":
            return result["warehouse"].count(result["id"]+"-A") == 2 and len(set(result["workers"])) == 2
        if case == "billing":
            return result["cents"] == 8
        if case == "drain":
            return len(result["accepted"]) == 3 and len(result["completed"]) == 2
        if case == "backlog":
            return result["depths"][-1] > 0
        if case == "clients":
            return [r["accepted"] for r in result["sessions"]] == [True, False]
        if case == "cutover":
            return result["reused"] == "blue"
        if case == "storage":
            return len(result["written"]) < 3 and result["byte_budget_left"] > 0
        if case == "writers":
            return result["writer_b"][-1] == "busy"
        if case == "profile":
            return result["reads"][0]["version"] < result["write"]
        if case == "report":
            return result["p95_ms"] < 100 and result["samples"] == 20
        if case == "canary":
            return result["decision"] == "promote" and result["timeouts"] == 2
        if case == "rollback":
            return result["old_reader"] != result["requested"]
    except (KeyError, IndexError, TypeError, AttributeError):
        pass
    return False


def _receipt(row, control):
    key = row["id"]
    a, b = key + "-A", key + "-B"
    tickets = ["ack-" + key + "-1", "ack-" + key + "-3"]
    expected = [b, a] if control else [a, b]
    return (row["warehouse"].count(a) == 1 and row["receipts"][int(control)] == tickets[0],
            row["warehouse"] == [a, b] and row["tickets"] == tickets and row["requests"] == expected
            and row["receipts"] == (tickets[::-1] if control else tickets),
            len(row["workers"]) == 2 and len(set(row["workers"])) == 2 and row["preserved"] is True)


def _billing(row, control):
    expected = [[row["id"]+"-A", 2], [row["id"]+"-B", 4]]
    a, b = expected[0][0], expected[1][0]
    second_route = "read" if control else "write"
    source = [(a, 1, "read", 59), (b, 2, second_route, 60), (a, 3, "read", 59)]
    if control:
        source[0], source[1] = source[1], source[0]
    observed = [(v["event"], v["attempt"], v["route"], v["minute"]) for v in row["events"]]
    return (row["cents"] == 6 and row["charged"] == (expected[::-1] if control else expected)
            and observed == source)


def _drain(row, control):
    required = [row["id"] + "-" + suffix for suffix in "ABC"]
    return (row["accepted"] == required and sorted(row["completed"]) == required
            and row["targets"][0] == "stable", row["targets"][-1] == "green")


def _queue(row, control):
    expected = {f"{row['id'][:8]}-{tick}-{index}" for tick, n in ((0, 3 if control else 6), (3, 2 if control else 5))
                for index in range(n)}
    accepted = row["accepted"]
    return (row["depths"][2] == row["depths"][-1] == 0,
            len(accepted) >= (5 if control else 8)
            and sorted(accepted + row["retry"]) == sorted(expected)
            and sorted(accepted) == sorted(row["completed"]),
            len(row["peaks"]) == 6 and max(row["peaks"]) <= 4)


def _clients(row, control):
    expected = [("other", False), ("unknown", False)] if control else [("modern", True), ("legacy", True)]
    return [(v["client"], v["accepted"]) for v in row["sessions"]] == expected


def _writes(row):
    return (row["written"] == [row["id"] + f"-{i}" for i in range(3)] and row["free_slots"] >= 0,
            row["pending_kept"] == 2)


def _writers(row):
    a, b = row["increments"]
    return (row["writer_b"][-1] == "committed" and b in row["committed"],
            row["committed"] == [a, b] and row["balance"] == a+b and row["writable"] is True
            and row["writer_a_open"] is False)


def _profile(row):
    author, other, synced = row["reads"]
    return (author["version"] == row["write"] == synced["version"],
            other["node"] == synced["node"] == "replica")


def _window(row, control):
    # Compute the reference from the raw rows, independently of the reporter.
    raw = row["window"]
    count = 27 if control else 21
    measured = sorted(d for code, d in raw if 200 <= code < 300 and type(d) is int)
    missing = sum(d is None for code, d in raw)
    errors = len([code for code, _ in raw if code >= 400])
    salt = int.from_bytes(hashlib.sha256(row["id"].encode("ascii")).digest()[:2], "big")
    return (len(measured) == (23 if control else 19) and max(measured) == 430 + salt % 90
            and row["samples"] == len(measured) and row["p95_ms"] == measured[-1-len(measured)//20],
            missing == row["missing"] == (2 if control else 1),
            len(raw) == count and errors == (3 if control else 1)
            and row["error_pct"] == round(100*errors/count, 2))


def _rollback(row, control):
    name = "user-" + row["id"]
    first = ["initial", "initial", "dark"] if control else [name, name, "light"]
    last = [name, name, "dark"]
    return (row["old_reader"] == name,
            row["new_reader"] == name and row["theme"] == "dark" and row["revisions"] == [first, last])


def _shops(row, control):
    hill, bay = ["hill", row["id"]+"-tea"], ["bay", row["id"]+"-pear"]
    a, b = (bay, hill) if control else (hill, bay)
    return row["reads"] == [a, b, a, [a[0], a[1]+"+milk"], b, ["unknown", None]]


def _digest(row):
    key = row["id"]
    amount = 10 + sum(key.encode()) % 90
    expected = [["am", [key+"-1", key+"-2"], amount+7], ["pm", [key+"-3"], 9]]
    return (row["scheduled"] == row["probe"] == row["manual"] == expected
            and row["unchanged"] is True and row["orders"] == [
                ["am", key+"-1", amount], ["am", key+"-2", 7], ["pm", key+"-3", 9]])


def _windows(row, control):
    n = 4 + int(hashlib.sha256(row["id"].encode()).hexdigest()[:4], 16) % 4
    bad, ok, absent = [n, n, 2], [5, 5, 0], [5, 0, None]
    expected = ([absent, ok, bad, bad, ok, absent, absent, absent, ok, bad] if control
                else [bad, ok, absent, absent, ok, bad])
    return row["windows"] == expected


def _checks(case, live, control, fetch):
    both = (live, control)
    if case in investigations.OPTIONS:
        return investigations.checks(case, live, control)
    if case in operations.OPTIONS:
        return operations.checks(case, live, control)
    if case == "storefront":
        return (_shops(live, False) and _shops(control, True), all(r["hits"] == 2 for r in both))
    if case == "blindspot":
        return (_windows(live, False) and _windows(control, True),
                live["pages"] == [[0, "errors"], [3, "missing"], [5, "errors"]]
                and control["pages"] == [[2, "errors"], [6, "missing"], [9, "errors"]])
    if case == "digest":
        return (all(len(r["scheduled"]) == 2 for r in both), all(_digest(r) for r in both))
    if case == "flush":
        return (all(r["accepted"] == r["saved"] == [r["id"]+s for s in ("-1", "-2", "-3")] for r in both),
                all(r["late"] is False and r["replay"] == r["saved"] and len(set(r["workers"])) == 2
                    for r in both) and live["phase"] == "intake" and control["phase"] == "checkpoint")
    if case == "receipt":
        a, b = _receipt(live, False), _receipt(control, True)
        return a[0], a[1] and b[0] and b[1], a[2] and b[2]
    if case == "billing":
        return _billing(live, False), _billing(control, True)
    if case == "drain":
        a, b = _drain(live, False), _drain(control, True)
        return a[0], a[1] and b[1], b[0]
    if case == "backlog":
        a, b = _queue(live, False), _queue(control, True)
        return tuple(x and y for x, y in zip(a, b, strict=True))
    if case == "clients":
        return _clients(live, False), _clients(control, True)
    if case == "cutover":
        return (all(x["fresh"] == x["reused"] == "green" for x in (live, control)),
                all(x["earlier_completed"] is True for x in (live, control)),
                all(x["history"][1:] == [[t, "green", "green", "green"] for t in (3, 9)] for x in both))
    if case == "rollback":
        a, b = _rollback(live, False), _rollback(control, True)
        return a[0], a[1] and b[0] and b[1]
    if case in ("storage", "writers", "profile"):
        probe = {"storage": _writes, "writers": _writers, "profile": _profile}[case]
        a, b = probe(live), probe(control)
        return a[0], a[1] and b[0] and b[1]
    if case == "report":
        a, b = _window(live, False), _window(control, True)
        return tuple(x and y for x, y in zip(a, b, strict=True))
    if case == "canary":
        edge = _request(fetch, case, "edge")
        return (live["decision"] == "stop" and live["timeouts"] == 2 and live["candidate"] == 20,
                control["decision"] == "promote" and control["errors"] == 1 and control["candidate"] == 100,
                edge.get("decision") == "stop" and edge["errors"] == 1 and edge["candidate"] == 20
                and all(x.get("stable") == "serving" for x in (live, control, edge)))
    raise ValueError("Unknown reliability lab")


# Exact strings are localized by advanced_cases. Public output uses only the
# first row until the learner requests the underlying checks.
LABELS = {
    "slowquery": ("Query plan", "Lookup scans the table", "Lookup uses an index",
        ("Matching orders", "Return every exact match and exclude other spellings"),
        ("New writes", "Find the new order after insertion")),
    "regression": ("Release boundary", "First failing build unproven", "Adjacent builds verified",
        ("Probe budget", "Prove both neighbours in four comparisons or fewer")),
    "artifact": ("Running binary", "Production differs from CI", "Production matches the tested binary",
        ("Smoke gate", "Stop a release on a failed smoke test"),
        ("Staging identity", "Leave the staging binary intact")),
    "pipeline": ("Build duration", "Build exceeds eleven ticks", "Build meets the deadline",
        ("Mandatory jobs", "Keep lint, unit and smoke and reject a red build"),
        ("Fresh dependencies", "Install the changed lock on a second run")),
    "backup": ("Restore contents", "Confirmed operations missing", "Confirmed operations restored once",
        ("Original archive", "Restore to a separate directory and preserve the original bytes")),
    "zombies": ("Child processes", "Exited children still waiting", "All children collected",
        ("Worker results", "Record every exit including failures in both batches")),
    "starvation": ("Interactive wait", "Interactive task waited too long", "Both requests served within one tick",
        ("Batch completion", "Finish every task once in queue order without dropping work")),
    "storefront": ("Cart contents", "Wrong cart returned", "Both carts isolated",
                   ("Cache reuse", "Two cache hits in each shopping sequence")),
    "blindspot": ("Request coverage", "Failed requests missing", "Each measured failure is visible",
                  ("Alert transitions", "Page once per error episode or sustained gap")),
    "digest": ("Scheduled summary", "Shift summary missing", "Both shifts published",
               ("Shift totals", "Match each order once and preserve the source journal")),
    "flush": ("Shutdown journal", "Acknowledged events lost", "Every accepted event persisted",
              ("Restart replay", "Reject late intake and handle retries once in a new worker")),
    "receipt": ("Shipment after restart", "Order repeated at the warehouse", "One shipment after restart",
                ("Second purchase", "Both same-item purchases must retain separate original receipts"),
                ("Worker restart", "The receipt journal must survive a change of worker PID")),
    "billing": ("API invoice", "Invoice differs from six cents", "Six cents charged",
                ("Independent calls", "Honor separate calls to the same route at their original rates")),
    "drain": ("Orders during rollout", "An accepted order stalled", "Three orders completed",
              ("Traffic after warmup", "The new worker must take traffic after warmup"),
              ("Long request", "Complete an earlier order even when it lasts four ticks")),
    "backlog": ("Queue recovery", "Jobs remain after the burst", "Both bursts drained",
                ("Delivery accounting", "Account for each arrival and deliver every accepted job exactly once"),
                ("Worker capacity", "No more than four jobs in flight during either burst")),
    "clients": ("Store access", "Store connection failed", "Both clients reached the store",
                ("Invalid peers", "Reject an unlisted hostname and an unrelated trust root")),
    "cutover": ("New requests", "Old release still serving", "New requests reach green",
                ("Earlier request", "Preserve the request already assigned to blue"),
                ("DNS and pool", "Fresh and pooled connections agree at ticks three and nine")),
    "storage": ("Export writes", "Export write failed", "Three exports saved",
                ("Pending exports", "Keep both pending files intact under different directory loads")),
    "writers": ("Second writer", "Second credit stalled", "Second credit committed",
                ("Committed balance", "Apply both credits exactly once and release the lock")),
    "profile": ("Profile readback", "Author saw stale data", "Latest revision visible to author",
                ("Replica traffic", "Other sessions and synchronized reads must still use the replica")),
    "report": ("Successful requests", "Unexpected p95", "Both p95 values match",
               ("Missing durations", "Count all missing durations in both windows"),
               ("Error rate", "Use the full population for the failure percentage")),
    "canary": ("Rollout decision", "Affected build promoted", "Affected build stopped",
               ("Healthy rollout", "Allow healthy candidates to proceed"),
               ("Exact threshold", "Stop at exactly 5% while the stable version serves traffic")),
    "rollback": ("Name after rollback", "Saved name lost", "Both versions read the new name",
                 ("Concurrent preferences", "Keep both changes when the order of writes changes")),
}


LABELS.update({'oom': ('Worker memory',
         'Workers restarted under load',
         'Six ticks within the limit',
         ('First victim', 'Identify the first killed PID in both histories'),
         ('Job continuity', 'Complete every job once after replay')),
 'readonly': ('Export retry',
              'Export volume rejects writes',
              'All four writes succeeded',
              ('Paid orders', 'Retain the paid order and private access on every volume'),
              ('Volume diagnosis', 'Correct the failed layer on each target')),
 'slo': ('Client alert',
         'App degradation went unnoticed',
         'App degradation detected',
         ('Error budget', 'Recalculate whole requests for each client and include slow successes'),
         ('Quiet boundary', 'Keep healthy clients and the exact boundary quiet')),
 'tfplan': ('Volume upgrade',
            'Storage change blocked',
            'Tier two reached',
            ('Data continuity', 'Preserve volume ID and every paid order including a late write'),
            ('Plan convergence', 'Expect an empty second plan in both trials'))})


def _audit(case, fetch, folder):
    incident = _request(fetch, case, "incident")
    control = _request(fetch, case, "control")
    primary, failed, passed, *additional = LABELS[case]
    try:
        results = _checks(case, incident, control, fetch)
    except (KeyError, IndexError, TypeError, ValueError):
        return [(primary, False, "Incomplete experiment response")]
    return [(primary, results[0], passed if results[0] else failed)] + [
        (name, ok, detail) for (name, detail), ok in zip(additional, results[1:], strict=True)
    ]


POLICIES = {case: partial(_audit, case) for case in OPTIONS}
