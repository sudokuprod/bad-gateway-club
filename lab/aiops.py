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
    "modelgate": dict(scope=("global", "locale"), compare=("absolute", "paired", "freeze"),
                      rollback=("replay", "drain", "drop", "restart")),
}
FAULTS = {
    "inference": (("all", "1", "full"), ("relevant", "3", "full")),
    "evals": (("global", "unique", "quality"), ("each", "count", "quality")),
    "copilot": (("any", "require", "review"), ("current", "guess", "review")),
    "modelgate": (("global", "paired", "replay"), ("locale", "absolute", "replay")),
}
STATES = {
    "inference": ("long", "short", "burst"),
    "evals": ("candidate", "pass", "noisy", "threshold", "incomplete"),
    "copilot": ("uncertain", "verified", "stale", "unsupported", "conflict", "read"),
    "modelgate": ("candidate", "quality", "cost", "mismatch", "healthy", "boundary", "burst"),
}
RULES = {
    "inference": "Replay token counts. Each call costs ceil(input/200) + ceil(output/50) credits. "
                 "Total serial time = calls * (100 + floor(input/4) + 2 * output) ms. "
                 "Keep the signal and its source. Budget per ticket: 12 credits and 800 ms.",
    "evals": "A release needs at least four distinct samples per locale and 75% passing in each locale. "
             "Repeated IDs refer to the same observation. Each row is [locale, sample, pass].",
    "copilot": "Use only current runbooks supported by observations. Missing or conflicting evidence requires "
               "abstention. Surface valid changes for human approval and allow supported read-only advice.",
    "modelgate": "Compare the same samples in each language. Require 75% correct and mean cost at most "
                 "12000 millionths per request. Stop on any quality loss or cost increase. "
                 "Keep accepted requests and serve each exactly once.",
}


def initialize(case):
    values = FAULTS[case][checkout_draw()]
    lines = ["listen=8080", "# " + RULES[case]]
    for (name, choices), value in zip(OPTIONS[case].items(), values, strict=True):
        lines.extend(["# " + name + ": " + ", ".join(choices), name + "=" + value])
    if case == "modelgate":
        lines.extend(["# scope: combine languages or score them separately",
                      "# compare: fixed budgets only, matched samples against v1, or block every release",
                      "# rollback: requeue unfinished, drain unfinished, abandon queue, or retry entire batch"])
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


# Each trace contains two releases. A pair is (correct answers out of four, mean
# cost in millionths). The opening trace mirrors the public CLI evaluation sample.
_TRACES = {
    #             v1 English  v1 Russian    v2 English  v2 Russian
    "candidate": (((4, 8300), (3, 8300)), ((3, 8800), (4, 7200))),
    "quality":   (((4, 8300), (3, 8300)), ((3, 8300), (3, 8300))),
    "cost":      (((4, 8300), (3, 8300)), ((4, 8300), (3, 8301))),
    "mismatch":  (((4, 8300), (3, 8300)), ((4, 8100), (4, 8100))),
    "healthy":   (((4, 8300), (3, 8300)), ((4, 8100), (4, 8100))),
    "boundary":  (((3, 12000), (3, 12000)), ((3, 12000), (3, 12000))),
    "burst":     (((3, 8300), (3, 8300)), ((2, 8300), (4, 8300))),
}


def _samples(state, candidate):
    # Match IDs within a language, independent of arrival order. In one replay
    # a replacement record makes the apparently healthy sample incomparable.
    result = {}
    for locale, (passed, cost) in zip(("en", "ru"), _TRACES[state][candidate], strict=True):
        for i in (range(4, 0, -1) if candidate else range(1, 5)):
            replace = state == "mismatch" and candidate and locale == "ru" and i == 4
            result[locale, 5 if replace else i] = (int(i <= passed), cost)
    return result


def _totals(samples, locale):
    group = [v for (lang, _), v in samples.items() if not locale or lang == locale]
    return sum(v[0] for v in group), len(group), sum(v[1] for v in group)


def _score(samples, locale):
    passed, size, total = _totals(samples, locale)
    return [passed, size, total // size]


def _decision(opts, baseline, candidate):
    if opts["compare"] == "freeze":
        return "rollback"
    paired = opts["compare"] == "paired"
    if paired and baseline.keys() != candidate.keys():
        return "rollback"
    for locale in (("en", "ru") if opts["scope"] == "locale" else (None,)):
        passed, size, cost = _totals(candidate, locale)
        if 4 * passed < 3 * size or cost > 12000 * size:
            return "rollback"
        if paired:
            before, _, old_cost = _totals(baseline, locale)
            if passed < before or cost > old_cost:
                return "rollback"
    return "promote"


def _open_canary(key, state):
    accepted = [f"{key}-{n}" for n in range(1, 7 if state == "burst" else 4)]
    baseline, candidate = _samples(state, False), _samples(state, True)
    slices = {lang: dict(baseline=_score(baseline, lang), candidate=_score(candidate, lang))
              for lang in ("en", "ru")}
    return dict(id=key, state=state, phase="open", decision="observe", active="v2",
                slices=slices, paired=baseline.keys() == candidate.keys(), accepted=accepted,
                pending=accepted[1:], completed=[[accepted[0], "v2"]])


def _finish_pending(run):
    run["completed"].extend([key, run["active"]] for key in run["pending"])
    run["pending"].clear()


def _advance(run, opts, phase):
    if run["phase"] == "open" and phase in ("decide", "finish"):
        state = run["state"]
        run["decision"] = _decision(opts, _samples(state, False), _samples(state, True))
        if run["decision"] == "rollback":
            run["active"] = "v1"
            if opts["rollback"] == "drop":
                run["pending"].clear()
            elif opts["rollback"] == "restart":
                run["pending"] = run["accepted"].copy()
            elif opts["rollback"] == "drain":
                _finish_pending(run)
        run["phase"] = "decide"
    if run["phase"] == "decide" and phase == "finish":
        # A new request after the switch proves the selected version serves traffic.
        late = run["id"] + "-" + str(len(run["accepted"]) + 1)
        run["accepted"].append(late)
        run["pending"].append(late)
        _finish_pending(run)
        run["phase"] = "finish"


def _canary(app, key, state, phase, diagnostic):
    if phase not in (None, "open", "decide", "finish"):
        return 400, {"error": "Use phase open, decide or finish"}
    if phase is None:
        run = _open_canary(key, state)
        _advance(run, app.opts, "finish")
        return 200, run
    # The single-threaded service retains explicit replays across HTTP calls.
    # Bound memory without evicting accepted work before a terminal result.
    # A check cannot evict a learner's receipt or wait on a full practice queue.
    if diagnostic:
        runs = app.records
    else:
        if not hasattr(app, "control_runs"):
            app.control_runs = {}
        runs = app.control_runs
    if key not in runs:
        if phase != "open":
            return 409, {"error": "Open this replay before advancing it"}
        if len(runs) >= 64:
            oldest = next((k for k, item in runs.items() if item["phase"] == "finish"), None)
            if oldest is None:
                return 409, {"error": "Finish an open replay before starting another"}
            del runs[oldest]
        runs[key] = _open_canary(key, state)
    run = runs[key]
    if run["state"] != state:
        return 409, {"error": "Choose a new id for a different replay"}
    _advance(run, app.opts, phase)
    return 200, run


EVALUATE = {"inference": _inference, "evals": _evals, "copilot": _copilot}


def handle(app, method, path, body, host, log):
    role = app.role
    if path != "/" + role or method not in ("GET", "POST"):
        return 404, {"error": "Not found"}
    if method == "GET":
        if role == "modelgate":
            return 200, dict(service=role, model="Offline synthetic replay", states=STATES[role], policy=RULES[role],
                             slices=["correct", "samples", "mean_cost_micros"],
                             phases="Omit phase for a full replay or send open, decide, finish with the same id and state.")
        return 200, dict(service=role, model="Offline synthetic replay", states=STATES[role], policy=RULES[role])
    try:
        item = json.loads(body)
        key = item["id"]
        state = item.get("state", STATES[role][0])
        if not re.fullmatch(r"[a-zA-Z0-9_-]{1,48}", key) or state not in STATES[role]:
            raise ValueError()
    except (ValueError, KeyError, TypeError, RecursionError):
        return 400, {"error": "Use a short id and a supported state"}
    if role == "modelgate":
        diagnostic = item.get("diagnostic") is not False
        code, result = _canary(app, key, state, item.get("phase"), diagnostic)
        if code == 200:
            if diagnostic:
                app.model_snapshot = result
            log(f"offline replay {state} phase={result['phase']} paired={result['paired']} "
                f"decision={result['decision']} active={result['active']} "
                f"accepted={len(result['accepted'])} completed={len(result['completed'])} pending={len(result['pending'])}")
        return code, result
    result = EVALUATE[role](app.opts, state)
    log("offline replay " + state + " " + json.dumps({k: v for k, v in result.items() if k != "rows"}))
    return 200, dict(id=key, state=state, **result)


def _run(fetch, case, state, *, key=None, phase=None):
    item = dict(id=key or secrets.token_hex(7), state=state)
    if phase:
        item["phase"] = phase
    payload = dict(item, diagnostic=False) if case == "modelgate" else item
    code, value = fetch(8080, "/" + case, payload)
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


def _routed(row, stop):
    return (row.get("decision"), row.get("active")) == (("rollback", "v1") if stop else ("promote", "v2"))


def _preserved(fetch, state, size, stop):
    key = secrets.token_hex(7)

    def step(phase):
        return _run(fetch, "modelgate", state, key=key, phase=phase)

    initial = step("open")
    accepted = [f"{key}-{i}" for i in range(1, size + 1)]
    if not (initial.get("accepted") == accepted and initial.get("pending") == accepted[1:]
            and initial.get("completed") == [[accepted[0], "v2"]]):
        return False
    decided = step("decide")
    if not _routed(decided, stop) or decided.get("accepted") != accepted:
        return False
    done = step("finish")
    expected = accepted + [f"{key}-{size + 1}"]
    versions = [[item, "v1" if stop and i else "v2"] for i, item in enumerate(expected)]
    completed = done.get("completed")
    return (_routed(done, stop) and done.get("accepted") == expected and done.get("pending") == []
            and isinstance(completed, list) and len(completed) == len(versions)
            and all(pair in completed for pair in versions) and step("finish") == done)


def modelgate(fetch, folder):
    trials = {state: _run(fetch, "modelgate", state) for state in STATES["modelgate"]}
    stopped = _routed(trials["candidate"], True)
    return [
        ("Canary decision", stopped, "Canary rolled back" if stopped else "Regressed canary promoted"),
        ("Language budgets", all(_routed(trials[s], True) for s in ("quality", "cost", "burst")),
         "Detect isolated changes in quality and cost"),
        ("Matched samples", _routed(trials["mismatch"], True) and trials["mismatch"].get("paired") is False,
         "Detect replacement of a single evaluation sample"),
        ("Eligible releases", all(_routed(trials[s], False) for s in ("healthy", "boundary")),
         "Admit an improvement and the exact boundary"),
        ("Request continuity", all(_preserved(fetch, state, count, stop) for state, count, stop in
                                   (("candidate", 3, True), ("burst", 6, True), ("healthy", 3, False))),
         "Complete every accepted request once and serve new traffic after the switch"),
    ]


POLICIES = {"inference": inference, "evals": evals, "copilot": copilot, "modelgate": modelgate}


def ready(case, fetch):
    row = _run(fetch, case, STATES[case][0])
    if case == "inference":
        return row.get("latency_ms", 0) > 800 and row.get("cost_credits", 0) > 12
    if case == "evals":
        return row.get("release") is True
    if case == "modelgate":
        return _routed(row, False)
    return row.get("decision") == "request_approval"
