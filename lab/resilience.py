"""Local health decisions and two layers of retries against a synthetic upstream."""
import json
import os
from pathlib import Path
import re
import secrets
import stat

from evidence import _journal

STATES = {
    "probes": ("start", "dependency", "hang", "healthy"),
    "retries": ("overload", "transient", "permanent", "unsafe", "healthy"),
}
ATTEMPTS = Path("attempts.ndjson")


def initialize(case):
    if case == "probes":
        settings = """# Restart decision: live (heartbeat), ready (serving) or off
liveness=ready
# Route traffic: live (heartbeat) or ready (serving)
readiness=live"""
        trial = {"id": "api-7", "state": "dependency"}
    elif case == "retries":
        settings = """# Extra attempts per layer: 0, 1 or 2
gateway_retries=2
client_retries=2
# Retry scope: all failures (all) or temporary failures on reads (safe)
retry=all"""
        trial = {"id": "quote-7", "state": "overload"}
    else:
        raise ValueError("Unknown incident")
    Path(case + ".conf").write_text(f"listen=8080\n{settings}\n")
    Path("trial.json").write_text(json.dumps(trial) + "\n")
    return [case]


def validate(role, opts):
    if role == "probes" and (opts.get("liveness") not in ("live", "ready", "off")
                             or opts.get("readiness") not in ("live", "ready")):
        raise ValueError("use liveness live, ready or off and readiness live or ready")
    if role == "retries" and (opts.get("retry") not in ("all", "safe")
                              or any(opts.get(key) not in ("0", "1", "2")
                                     for key in ("client_retries", "gateway_retries"))):
        raise ValueError("use retry all or safe and 0..2 retries per layer")


def _decide(opts, key, state, log):
    # One observation after any failure threshold. No process is actually killed.
    signals = {"live": state != "hang", "ready": state == "healthy", "off": True}
    restart = not signals[opts["liveness"]]
    traffic = signals[opts["readiness"]]
    log(f"id={key} state={state} live={signals['live']} ready={signals['ready']} "
        f"restart={restart} traffic={traffic}")
    return 200, dict(id=key, state=state, restart=restart, traffic=traffic)


def _upstream(stream, key, state, attempt, log):
    # In the unsafe case the write commits but the reply times out.
    status = {"overload": 503, "transient": 503 if attempt == 1 else 200,
              "permanent": 422, "unsafe": 504, "healthy": 200}[state]
    record = dict(id=key, attempt=attempt, status=status, committed=state == "unsafe")
    stream.write(json.dumps(record) + "\n")
    log(f"id={key} state={state} attempt={attempt} upstream={status} committed={record['committed']}")
    return status


def _send(opts, key, state, log):
    flags = os.O_WRONLY | os.O_CREAT | os.O_APPEND | os.O_NOFOLLOW | os.O_NONBLOCK
    try:
        with os.fdopen(os.open(ATTEMPTS, flags, 0o600), "a") as stream:
            info = os.fstat(stream.fileno())
            if not stat.S_ISREG(info.st_mode) or info.st_nlink != 1:
                raise ValueError("invalid journal")
            attempts = 0
            for _ in range(1 + int(opts["client_retries"])):
                for _ in range(1 + int(opts["gateway_retries"])):
                    attempts += 1
                    status = _upstream(stream, key, state, attempts, log)
                    safe = status in (503, 504) and state != "unsafe"
                    if status == 200 or (opts["retry"] == "safe" and not safe):
                        return status, dict(id=key, state=state, attempts=attempts)
            return status, dict(id=key, state=state, attempts=attempts)
    except (OSError, ValueError) as exc:
        log(f"id={key} attempt journal unavailable: {type(exc).__name__}")
        return 503, {"error": "Attempt journal unavailable"}


def handle(app, method, path, body, host, log):
    case = app.role
    if path != "/" + case or method not in ("GET", "POST"):
        return 404, {"error": "Not found"}
    if method == "GET":
        model = ("Local probe decisions without Kubernetes" if case == "probes"
                 else "Local client and gateway with a simulated upstream")
        return 200, dict(service=case, model=model, states=list(STATES[case]))
    try:
        item = json.loads(body)
        key, state = item["id"], item["state"]
        if not re.fullmatch(r"[a-zA-Z0-9_-]{1,48}", key) or state not in STATES[case]:
            raise ValueError()
    except (ValueError, KeyError, TypeError, RecursionError):
        return 400, {"error": "Use a short id and state " + ", ".join(STATES[case])}
    run = _decide if case == "probes" else _send
    return run(app.opts, key, state, log)


def _probe(fetch, state):
    item = dict(id=secrets.token_hex(6), state=state)
    code, data = fetch(8080, "/probes", item)
    if (code == 200 and isinstance(data, dict) and all(data.get(k) == v for k, v in item.items())
            and all(type(data.get(k)) is bool for k in ("restart", "traffic"))):
        return data
    return {}


def probes(fetch, folder):
    decisions = {state: _probe(fetch, state) for state in STATES["probes"]}
    outage = decisions["dependency"].get("restart")
    hung = decisions["hang"].get("restart")
    warmup = decisions["start"].get("restart")
    routed = [state for state, data in decisions.items() if data.get("traffic") is True]
    routing = all(data.get("traffic") is (state == "healthy") for state, data in decisions.items())
    return [
        ("Dependency outage", outage is False, {
            True: "Restart requested during a dependency outage",
            False: "No restart during a dependency outage",
        }.get(outage, "No valid response during the outage")),
        ("Hang recovery", hung is True, "Hung worker must trigger a restart"),
        ("Traffic routing", routing, "Traffic admitted during: " + (", ".join(routed) or "none")),
        ("Warmup", warmup is False and decisions["healthy"].get("restart") is False,
         "Starting and healthy workers must stay up"),
    ]


def _attempts(fetch, folder, state):
    """Match the receipt to fresh effects, even on a first request after a cold start."""
    path = folder / ATTEMPTS
    item = dict(id=secrets.token_hex(6), state=state)
    try:
        try:
            cursor = _journal(path)
        except FileNotFoundError:
            cursor = "all"
        code, data = fetch(8080, "/retries", item)
        rows = _journal(path, cursor)
        if (not rows or not isinstance(data, dict) or type(data.get("attempts")) is not int
                or data != dict(item, attempts=len(rows)) or code != rows[-1]["status"]):
            return []
        for n, row in enumerate(rows, 1):
            if (row["id"] != item["id"] or type(row["attempt"]) is not int or row["attempt"] != n
                    or type(row["status"]) is not int or not 100 <= row["status"] <= 599
                    or row["committed"] is not (state == "unsafe")):
                return []
        return [row["status"] for row in rows]
    except (OSError, ValueError, KeyError, TypeError, RecursionError):
        return []


def retries(fetch, folder):
    load = _attempts(fetch, folder, "overload")
    unit = "attempt" if len(load) == 1 else "attempts"
    detail = f"{len(load)} upstream {unit} for one request" if load else "No verified upstream attempt"
    checks = [("Upstream load", load in ([503], [503, 503]), detail)]
    for name, state, expected in (
            ("Transient recovery", "transient", [503, 200]),
            ("Permanent error", "permanent", [422]),
            ("Unsafe write", "unsafe", [504]),
            ("Healthy request", "healthy", [200])):
        statuses = _attempts(fetch, folder, state)
        trace = " → ".join(map(str, statuses))
        checks.append((name, statuses == expected, "HTTP " + trace if trace else "No verified upstream attempt"))
    return checks


POLICIES = {"probes": probes, "retries": retries}


def ready(case, fetch):
    if case == "probes":
        result = _probe(fetch, "dependency")
        return result.get("restart") is True and result.get("traffic") is True
    return case == "retries" and _attempts(fetch, Path("."), "overload") == [503] * 9
