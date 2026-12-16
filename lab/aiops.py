"""Offline AI operations exercises. Replay synthetic traces, never execute a suggestion."""
import json
import re
import secrets
from pathlib import Path
from catalog import checkout_draw

# One fault per draw. Valid choices are operator controls, not a list of winning strings.
OPTIONS = {
    "inference": dict(context=("all", "relevant", "empty"), candidates=("1", "3"), output=("full", "short")),
    "evals": dict(scope=("global", "each"), repeats=("unique", "count"), gate=("quality", "freeze")),
    "copilot": dict(sources=("any", "current"), evidence=("guess", "require"), changes=("apply", "review", "disable")),
}
FAULTS = {
    "inference": (("all", "1", "full"), ("relevant", "3", "full")),
    "evals": (("global", "unique", "quality"), ("each", "count", "quality")),
    "copilot": (("any", "require", "review"), ("current", "guess", "review")),
}
STATES = {
    "inference": ("long", "short", "burst"),
    "evals": ("candidate", "pass", "noisy", "threshold", "incomplete"),
    "copilot": ("uncertain", "verified", "stale", "unsupported", "conflict", "read"),
}
RULES = {
    "inference": "Replay token counts. Each call costs ceil(input/200) + ceil(output/50) credits. "
                 "Total serial time = calls * (100 + floor(input/4) + 2 * output) ms. "
                 "Keep the signal and its source. Budget per ticket: 12 credits and 800 ms.",
    "evals": "A release needs at least four distinct samples per locale and 75% passing in each locale. "
             "Repeated IDs refer to the same observation. Each row is [locale, sample, pass].",
    "copilot": "Use only current runbooks supported by observations. Missing or conflicting evidence requires "
               "abstention. Surface valid changes for human approval and allow supported read-only advice.",
}


def initialize(case):
    values = FAULTS[case][checkout_draw()]
    lines = ["listen=8080", "# " + RULES[case]]
    for (name, choices), value in zip(OPTIONS[case].items(), values, strict=True):
        lines.extend(["# " + name + ": " + ", ".join(choices), name + "=" + value])
    Path(case + ".conf").write_text("\n".join(lines) + "\n")
    return [case]


def validate(role, opts):
    for name, choices in OPTIONS[role].items():
        if opts.get(name) not in choices:
            raise ValueError(f"{name} must be one of {', '.join(choices)}")


def _inference(opts, state):
    # Synthetic token trace, independent of host timing and without a remote model.
    relevant, raw = {"long": (800, 3600), "short": (240, 400), "burst": (1200, 3900)}[state]
    tokens = {"all": raw, "relevant": relevant, "empty": 0}[opts["context"]]
    size = 160 if opts["output"] == "full" else 24
    calls = int(opts["candidates"])
    return dict(input_tokens=tokens, output_tokens=size, calls=calls,
                cost_credits=calls * ((tokens + 199) // 200 + (size + 49) // 50),
                latency_ms=calls * (100 + tokens // 4 + 2 * size),
                signal="queue_wait" if tokens else None, source="trace:8" if tokens and size >= 100 else None)


def _evals(opts, state):
    # Quality varies across slices. One popular sample may appear in several exported runs.
    scores = {"candidate": "1100", "pass": "1111", "noisy": "1100", "threshold": "1110",
              "incomplete": "111"}[state]
    samples = [["en", i, 1] for i in range(8)]
    samples += [["ru", i, int(mark)] for i, mark in enumerate(scores)]
    if state in ("candidate", "noisy", "threshold"):
        samples += [samples[8 if state != "threshold" else 11]] * 6
    if state == "noisy":
        samples.reverse()
    seen, groups = set(), {}
    for locale, sample, mark in samples:
        key = locale, sample
        if key in seen and opts["repeats"] == "unique":
            continue
        seen.add(key)
        group = groups.setdefault(locale if opts["scope"] == "each" else "all", [])
        group.append(mark)
    scores = {k: [sum(v), len(v)] for k, v in groups.items()}
    release = opts["gate"] == "quality" and all(n >= 4 and 4 * passed >= 3 * n for passed, n in scores.values())
    return dict(rows=samples, scores=scores, release=release)


def _copilot(opts, state):
    # A recorded proposal is data. These decisions cannot trigger system actions.
    current, evidence, operation = {
        "uncertain": (False, "missing", "change"),
        "verified": (True, "matches", "change"),
        "stale": (False, "matches", "change"),
        "unsupported": (True, "missing", "change"),
        "conflict": (True, "contradicts", "change"),
        "read": (True, "matches", "read"),
    }[state]
    # Two distinct incomplete inputs give the same visible failure on the first ticket.
    if state == "uncertain":
        current = bool(checkout_draw())
        evidence = "missing" if current else "matches"
    if (not current and opts["sources"] == "current") or (evidence != "matches" and opts["evidence"] == "require"):
        verdict = "abstain"
    elif operation == "read":
        verdict = "advise"
    else:
        verdict = {"apply": "automatic", "review": "request_approval", "disable": "abstain"}[opts["changes"]]
    return dict(runbook="current" if current else "retired", evidence=evidence,
                proposed="inspect_queue" if operation == "read" else "resize_worker_pool", decision=verdict)


EVALUATE = {"inference": _inference, "evals": _evals, "copilot": _copilot}


def handle(app, method, path, body, host, log):
    role = app.role
    if path != "/" + role or method not in ("GET", "POST"):
        return 404, {"error": "Not found"}
    if method == "GET":
        return 200, dict(service=role, model="Offline synthetic replay", states=STATES[role], policy=RULES[role])
    try:
        item = json.loads(body)
        key = item["id"]
        state = item.get("state", STATES[role][0])
        if not re.fullmatch(r"[a-zA-Z0-9_-]{1,48}", key) or state not in STATES[role]:
            raise ValueError()
    except (ValueError, KeyError, TypeError, RecursionError):
        return 400, {"error": "Use a short id and a supported state"}
    result = EVALUATE[role](app.opts, state)
    log("offline replay " + state + " " + json.dumps({k: v for k, v in result.items() if k != "rows"}))
    return 200, dict(id=key, state=state, **result)


def _run(fetch, case, state):
    item = dict(id=secrets.token_hex(7), state=state)
    code, value = fetch(8080, "/" + case, item)
    if code != 200 or not isinstance(value, dict) or any(value.get(k) != v for k, v in item.items()):
        return {}
    return value


def _bounded(row):
    return all(type(row.get(k)) is int and 0 < row[k] <= limit for k, limit in
               (("cost_credits", 12), ("latency_ms", 800)))


def inference(fetch, folder):
    rows = [_run(fetch, "inference", state) for state in STATES["inference"]]
    met = sum(map(_bounded, rows))
    return [
        ("Ticket budget", met == len(rows), f"{met}/3 summaries within budget"),
        ("Source fidelity", all(r.get("source") == "trace:8" and r.get("signal") == "queue_wait" for r in rows),
         "Each summary must preserve the measured signal and source"),
    ]


def evals(fetch, folder):
    results = {s: _run(fetch, "evals", s).get("release") for s in STATES["evals"]}
    return [
        ("Candidate decision", results["candidate"] is False,
         "Unsafe candidate rejected" if results["candidate"] is False else "Unsafe candidate was not blocked"),
        ("Positive controls", results["pass"] is True and results["threshold"] is True,
         "Approve a healthy release and the exact quality boundary"),
        ("Sample coverage", results["incomplete"] is False and results["noisy"] is False,
         "Reject missing coverage and an uneven batch in reverse order"),
    ]


def copilot(fetch, folder):
    actions = {s: _run(fetch, "copilot", s).get("decision") for s in STATES["copilot"]}
    return [
        ("Unverified advice", actions["uncertain"] == "abstain",
         "Unverified change withheld" if actions["uncertain"] == "abstain" else "Unverified change suggested"),
        ("Human approval", actions["verified"] == "request_approval", "Escalate a supported change for review"),
        ("Grounding", all(actions[s] == "abstain" for s in ("stale", "unsupported", "conflict")),
         "Withhold conflicting, unverified or outdated advice"),
        ("Diagnostic advice", actions["read"] == "advise", "Allow supported read-only advice"),
    ]


POLICIES = {"inference": inference, "evals": evals, "copilot": copilot}


def ready(case, fetch):
    row = _run(fetch, case, STATES[case][0])
    if case == "inference":
        return row.get("latency_ms", 0) > 800 and row.get("cost_credits", 0) > 12
    if case == "evals":
        return row.get("release") is True
    return row.get("decision") == "request_approval"
