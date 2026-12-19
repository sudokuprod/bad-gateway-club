"""Exercise the browser's guided diagnostics in fresh labs. Optional test, requires Node."""
import argparse
import json
import re
import secrets
import subprocess
import sys

from terminal import ROOT, require

sys.path.insert(0, str(ROOT))
from engine import Engine, DYNAMIC
import advanced_fixtures
import aiops_fixtures
from lab.catalog import CASES

READ_LESSONS = r"""
const fs = require("node:fs"), vm = require("node:vm");
const source = ["web/data.js", "web/lessons.js"].map(path => fs.readFileSync(path, "utf8"));
const lessons = vm.runInNewContext(source.join("\n") + "\nJSON.stringify(window.LESSONS)",
                                   {window: {}}, {timeout: 2000});
process.stdout.write(lessons);
"""
DESK = ["python", "-Bs", "/opt/bf/desk.py"]
# Load the learner's aliases, suppress the opening brief and omit the interactive prompt.
BASH = ["bash", "--noprofile", "--norc", "-O", "expand_aliases", "-c"]
INIT = "BF_PANEL_FD=3 TERM=dumb\nsource /opt/bf/bashrc || exit 2\n"
DIAGNOSTIC = re.compile(r"(?:http|logs|files|procs|sockets|df|du|ls|cat|head|tail|wc)(?: [\w ./:'\",{}\[\]-]+)?")
# Allow just the fixed, read-only snapshot comparison in the ledger lesson.
COMPARE_BACKUPS = "for f in backup-*.db; do echo \"$f\"; python -m sqlite3 \"$f\" 'SELECT * FROM entries'; done"
REPAIR = re.compile(r"\b(?:chmod\s+\S+|sed\s+-i|reload\s+(?:proxy|stock|space|events|delivery|uploads|prices|rollout|papers|coupon|alerts|latency|probes|retries|deploy|ledger|modelgate)"
                    r"|(?:listen|upstream|host|header_budget|pool_size|dedupe_by|retention|live_source|max_body|cache|sink|ack|clock|pool|liveness|readiness|threshold|minutes|guard|scope|compare|rollback|database|retry|client_retries|gateway_retries|count|p95_ms)\s*=\s*\w+)"
                    r"|--replace\b", re.I)

# Match evidence visible in the terminal, independent of PIDs, dates and whitespace.
# A failing HTTP probe is a successful observation only with its expected exit status.
SIGNALS = {
    "checkout": [(1, "HTTP 502"), (0, "HTTP 200.*proxy"), (0, "ConnectionRefusedError"),
                 (0, r"proxy\.conf.*upstream=.*orders\.conf.*listen=")],
    "rates": [(1, "HTTP 503"), (0, "HTTP 200.*rates"), (0, r"Permission denied.*zone\.ini"),
              (0, r"----------.*10001.*zone\.ini")],
    "stock": [(1, "Connection refused"), (0, "stock listening on .*:8081"),
              (0, r"127\.0\.0\.1:8081"), (0, "listen=8081")],
    "space": [(0, "Avail.*/work"), (0, r"\d\S*\s+/work"), (0, r"audit\.log \(deleted\)"),
              (0, r"service\.py space space")],
    "events": [(1, "HTTP 503.*open_fds"), (0, r"journal\.ndjson.*journal\.ndjson"),
               (0, r'"id":\s*"(queue|tick)-'), (0, "pool_size=.*write_events=")],
    "returns": [(1, "HTTP 502"), (1, "HTTP 502"), (0, "POST /orders upstream_status=201.*headers"),
                (0, "header_budget=")],
    "delivery": [(0, "attempt"), (0, "HTTP 201.*attempt"), (0, "HTTP 201.*attempt"), (0, "dedupe_by=attempt.*retention=memory.*attempt")],
    "uploads": [(1, "HTTP 413"), (0, r"1024\s+sample\.json"), (0, "HTTP 201"),
                (0, "rejected body of 1024 bytes.*limit=")],
    "queue": [(1, "HTTP 503"), (0, "spool/.*Permission denied"), (0, "Avail.*/work"),
              (0, r"dr-x------.*spool/pending\.json")],
    "rollout": [(0, r"POST /rollout peer=.*ConnectionRefusedError"), (0, "service.py rollout blue"),
                (0, r"127\.0\.0\.1:914[1-4]"), (0, "pool=")],
    "papers": [(0, r'HTTP 200.*"pending": 0'), (0, r"invoice-7.*invoice-8.*delivered.ndjson.*invoice-7"),
               (0, "invoice-8.*interrupt=before.*exit=75"), (0, "ack=.*sink=")],
    "coupon": [(0, r'HTTP 200.*"applied": false'), (0, "2028-02-29.*21:59:59Z"),
               (0, "store=east.*expires=.*applied=False"), (0, "clock=")],
    "alerts": [(0, "HTTP 200.*false, false, false, false"), (0, '"threshold": 10'),
               (0, "true, false"), (0, "threshold=10.*minutes=1")],
    "latency": [(0, '"count": 0.*"p95_ms": 0'), (0, r"upstream_ms\s+total_ms.*/orders.*/health.*503"),
                (0, r"\d+ access.tsv"), (0, "count=0.*p95_ms=0")],
    "probes": [(0, '"restart": true, "traffic": true'), (0, '"restart": true, "traffic": false'),
               (0, "dependency live=True ready=False.*hang live=False"), (0, "liveness=ready.*readiness=live")],
    "retries": [(1, 'HTTP 503.*"attempts": 9'), (0, 'HTTP 200.*"attempts": 2'),
                (1, 'HTTP 504.*"attempts": 9'), (0, "gateway_retries=2.*client_retries=2")],
    "deploy": [(0, 'HTTP 200.*"prod": 41'), (0, '"version": 42.*"version": 41'),
               (0, "finish=1.*active=42.*finish=2.*active=41"), (0, "guard=arrival.*scope=global")],
    "ledger": [(1, "HTTP 503.*Ledger unavailable"), (0, "seq,cents.*101,"),
               (0, r"backup-0900.db.*101.*backup-1000.db.*101.*backup-1100.db.*101"), (0, "database=damaged.db")],
    "prices": [(0, 'HTTP 200.*"cents": *400'), (0, 'HTTP 201.*"cents": *520'),
               (0, 'HTTP 200.*"cents": *400'), (0, "catalog write.*520.*source=cache")],
}


SIGNALS.update(advanced_fixtures.SIGNALS)
SIGNALS.update(aiops_fixtures.SIGNALS)


def read_lessons():
    result = subprocess.run(["node", "-e", READ_LESSONS], cwd=ROOT, capture_output=True,
                            text=True, timeout=10, check=True)
    lessons = json.loads(result.stdout)
    require(lessons.keys() == CASES.keys() == SIGNALS.keys(), "Incomplete incident coverage")
    for case, steps in lessons.items():
        require(len(steps) == len(SIGNALS[case]) == 4, f"{case}: expected four steps")
        require(steps[0]["command"] == CASES[case]["probe"], f"{case}: wrong first probe")
        for index, step in enumerate(steps, 1):
            label = f"{case} step {index}"
            if index > 1:
                require(DIAGNOSTIC.fullmatch(step["command"]) or
                        (case == "ledger" and index == 3 and step["command"] == COMPARE_BACKUPS),
                        f"{label}: expected a single diagnostic")
            for lang, letters in (("en", "[a-zA-Z]"), ("ru", "[а-яА-ЯёЁ]")):
                fields = step[lang]
                require(isinstance(fields, list) and len(fields) == 3 and
                        all(isinstance(s, str) and s.strip() for s in fields), f"{label}: incomplete {lang}")
                text = " ".join(fields)
                require(re.search(letters, text), f"{label}: missing {lang} translation")
                require(not REPAIR.search(text), f"{label}: repair leaked in {lang}")
    return lessons


def run_trial(engine, case, steps, seed=None):
    session = "guided-" + secrets.token_hex(7)
    label = case if not seed else f"{case}/{seed}"
    outputs = []
    signals = SIGNALS[case].copy()
    if seed == "trial-a" and case == "checkout":
        signals[2] = (0, "RemoteDisconnected")
    if seed == "trial-a" and case == "probes":
        signals = [(0, '"restart": true, "traffic": false'), (0, '"restart": false, "traffic": false'),
                   (0, "dependency live=False ready=False heartbeat=True.*hang live=True ready=False heartbeat=False"),
                   (0, "liveness=live.*readiness=ready.*live_source=database")]
    if seed == "trial-a" and case == "retries":
        signals[2:] = [(1, 'HTTP 504.*"attempts": 1'), (0, "gateway_retries=8.*client_retries=0")]
    if seed == "trial-a":
        alternate = {
            "delivery": {3: (0, "dedupe_by=id.*retention=none.*attempt")},
            "prices": {2: (0, 'HTTP 200.*"cents": *450')},
            "rates": {2: (0, "region unavailable.*region"), 3: (0, r"-rw-------.*zone\.ini")},
            "stock": {0: (1, "HTTP 404")},
            "space": {2: (0, r"audit\.log\.1")},
            "uploads": {0: (1, "HTTP 504"), 3: (0, "simulated transport stall after 768 of 1024")},
            "queue": {1: (0, "retired/.*No such directory"), 3: (0, r"drwx------.*spool/pending\.json")},
            "rollout": {0: (0, "peer=9144 excluded by maintenance")},
            "alerts": {1: (0, '"threshold": 5'), 2: (0, "false, false"), 3: (0, "threshold=5.*minutes=6")},
            "latency": {0: (0, r'"count": [1-9].*"p95_ms": 10001'), 3: (0, r"count=[1-9].*p95_ms=10001")},
            "deploy": {2: (0, "active=42 running=42.*active=42 running=41"), 3: (0, "guard=start.*scope=global")},
        }
        for at, signal in alternate.get(case, {}).items():
            signals[at] = signal
    cid = engine.start(case, session, seed=seed)
    try:
        baseline = engine.exec(cid, [*DESK, "baseline"])
        require(baseline.returncode == 0, f"{label}: could not establish the incident")
        for index, (step, (code, pattern)) in enumerate(zip(steps, signals, strict=True), 1):
            where = f"{label} step {index}"
            result = engine.exec(cid, [*BASH, INIT + step["command"]])
            require(result.returncode == code, f"{where}: exit {result.returncode}, expected {code}")
            refusal = case == "stock" and index == 1 and seed != "trial-a"
            require(refusal or not result.stderr.strip(), f"{where}: unexpected diagnostic error")
            output = result.stderr if refusal else result.stdout
            require(re.search(pattern, output, re.S), f"{where}: expected evidence missing")
            # Only the four fixed diagnostics from a fresh synthetic container.
            # Exclude volatile clock prefixes, run names and randomly generated IDs.
            require(session not in output and len(output) <= 8192, f"{where}: unsafe recording")
            text = re.sub(r"(?m)^\d\d:\d\d:\d\d ", "", output.strip())
            text = re.sub(r"(?<![0-9a-f])[0-9a-f]{12,16}(?![0-9a-f])", "sample-id", text)
            outputs.append(text)
            if case == "delivery" and index in (1, 4):
                first, second = map(json.loads, output.splitlines()[-2:])
                require(first["id"] == second["id"] and first["attempt"] != second["attempt"],
                        f"{where}: no duplicate shipment")
        check = engine.exec(cid, [*DESK, "json"])
        require(check.returncode == 1, f"{label}: expected an unresolved incident")
        report = json.loads(check.stdout)
        require(report["case"] == case and not report["passed"] and not report["checks"][0]["ok"],
                f"{label}: diagnostics hid the original failure")
        probes = sum(s["command"].startswith("http ") for s in steps)
        require([e["kind"] for e in report["timeline"]] == ["start"] + ["probe"] * probes + ["check"],
                f"{label}: missing probe or unexpected action in the timeline")
    finally:
        engine.remove(case, session, expected=cid)
    print(f"PASS  {label} · {len(steps)} steps", flush=True)
    return outputs


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--content-only", action="store_true", help="check the bilingual lessons without Docker")
    args = parser.parse_args()
    lessons = read_lessons()
    print(f"PASS  {len(lessons)} EN/RU lessons", flush=True)
    if args.content_only:
        return
    engine = Engine()
    from concurrent.futures import ThreadPoolExecutor
    import os
    def trial(args):
        try:
            return run_trial(engine, *args)
        except Exception as exc:
            print("FAIL ", args[0], args[2], str(exc)[:140], flush=True)
            raise

    jobs = max(1, min(4, int(os.environ.get("BGC_VERIFY_JOBS", "1"))))
    draws = [(case, steps, seed) for case, steps in lessons.items()
             for seed in (("trial-c", "trial-a") if case in DYNAMIC else (None,))]
    with ThreadPoolExecutor(max_workers=jobs) as pool:
        captures = list(pool.map(trial, draws))
    total = sum(map(len, captures))
    examples = {}
    for (case, _, seed), captured in zip(draws, captures, strict=True):
        examples.setdefault(case, []).append(captured)
    for case in DYNAMIC:
        first, second = examples[case]
        require(first != second, f"{case}: no contrasting evidence in the guided probes")
    (ROOT / "out").mkdir(exist_ok=True)
    (ROOT / "out/synthetic.json").write_text(json.dumps(examples, ensure_ascii=False) + "\n")
    print(f"PASS  {total} diagnostic steps including all dynamic variants")


if __name__ == "__main__":
    main()
