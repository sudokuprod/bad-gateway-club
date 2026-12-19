"""Noninteractive end-to-end trials. This file never enters the learner image."""
from concurrent.futures import ThreadPoolExecutor
import json
import os
import platform
import secrets
import subprocess
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from engine import Engine, BASE, DYNAMIC, container_names
from lab import pulse
import advanced_fixtures
import aiops_fixtures
from replay import capture, capture_restored

OUT = ROOT / "out"
SESSION = "trial-" + secrets.token_hex(5)
D = ["python", "-Bs", "/opt/bf/desk.py"]
CHECKOUT_ALT = ("sed -i s/9210/9120/ proxy.conf && reload proxy",
                "sed -i s/archive.local/orders.local/ proxy.conf && reload proxy")
CASES = {
    # The first intervention should fail. The second must recover real traffic.
    "checkout": ("sed -i s/9210/9120/ proxy.conf", "reload proxy"),
    "rates": ("chmod 644 zone.ini", "chmod 400 zone.ini"),
    "stock": ("python -I /opt/bf/tools.py edit stock.conf --replace 1 listen=8080", "reload stock"),
    "space": ("touch audit.log", "reload space"),
    "events": ("sed -i -e s/pool_size=80/pool_size=2/ -e s/yes/no/ events.conf && reload events",
               "sed -i s/write_events=no/write_events=yes/ events.conf && reload events"),
    "returns": (CHECKOUT_ALT[1], "sed -i s/header_budget=512/header_budget=2048/ proxy.conf && reload proxy"),
    "delivery": ("sed -i s/dedupe_by=attempt/dedupe_by=sku/ delivery.conf && reload delivery",
                 "sed -i s/dedupe_by=sku/dedupe_by=id/ delivery.conf && reload delivery"),
    "uploads": ("sed -i s/max_body=512/max_body=2048/ uploads.conf && reload uploads",
                "sed -i s/max_body=2048/max_body=1024/ uploads.conf && reload uploads"),
    "queue": ("chmod 777 spool", "chmod 700 spool"),
    "rollout": ("sed -i 's/^pool=.*/pool=9141,9142,9143/' rollout.conf && reload rollout",
                "sed -i 's/^pool=.*/pool=9144,9143,9142,9141/' rollout.conf && reload rollout"),
    "papers": ("sed -i s/ack=claim/ack=commit/ papers.conf && reload papers",
               "sed -i s/sink=append/sink=unique/ papers.conf && reload papers"),
    "coupon": ("sed -i s/clock=warehouse/clock=utc/ coupon.conf && reload coupon",
               "sed -i s/clock=utc/clock=store/ coupon.conf && reload coupon"),
    "alerts": ("sed -i s/threshold=10/threshold=5/ alerts.conf && reload alerts",
               "sed -i s/minutes=1/minutes=3/ alerts.conf && reload alerts"),
    "probes": ("sed -i -e s/liveness=ready/liveness=off/ -e s/readiness=live/readiness=ready/ probes.conf && reload probes",
               "sed -i s/liveness=off/liveness=live/ probes.conf && reload probes"),
    "retries": ("sed -i 's/_retries=2/_retries=0/' retries.conf && reload retries",
                "sed -i -e s/client_retries=0/client_retries=1/ -e s/retry=all/retry=safe/ retries.conf && reload retries"),
    "deploy": ("sed -i s/guard=arrival/guard=version/ deploy.conf && reload deploy",
               "sed -i -e s/guard=version/guard=start/ -e s/scope=global/scope=environment/ deploy.conf && reload deploy"),
    "ledger": ("cp backup-0900.db restored.db && sed -i s/^database=damaged.db/database=restored.db/ ledger.conf && reload ledger",
               "python -c 'import csv,glob,shutil,sqlite3; "
               "rows=[tuple(map(int,r)) for r in list(csv.reader(open(\"confirmed.csv\")))[1:]]; "
               "shutil.copyfile(next(f for f in glob.glob(\"backup-*.db\") if "
               "sqlite3.connect(f).execute(\"SELECT seq,cents FROM entries ORDER BY seq\").fetchall()==rows),"
               "\"restored.db\")' && reload ledger"),
    "latency": ('''awk '$2=="/orders" && $3~/^2/ && $5!="-" {print $5}' access.tsv | sort -n >/tmp/times
                   sed -i "s/^count=.*/count=$(wc -l </tmp/times)/; s/^p95_ms=.*/p95_ms=$(tail -1 /tmp/times)/" latency.conf
                   reload latency''',
                '''p=$(awk '{a[NR]=$1} END{print a[int((95*NR+99)/100)]}' /tmp/times)
                   sed -i "s/^p95_ms=.*/p95_ms=$p/" latency.conf && reload latency'''),
    "prices": ("sed -i s/cache=manual/cache=off/ prices.conf && reload prices",
               "sed -i s/cache=off/cache=invalidate/ prices.conf && reload prices"),
}
EXPECTED = dict(checkout="502", rates="503", stock="ConnectionRefusedError",
                space="MiB available", events="open descriptors", returns="502",
                delivery="2 shipment", uploads="HTTP 413", queue="HTTP 503", prices="HTTP 200 · 400 cents",
                rollout="6/8 orders read back · HTTP 502 × 2", papers="2/3 documents delivered",
                coupon="missing discount at 23:59:59", alerts="No page during sustained errors",
                latency="Report misses successful orders", probes="Restart requested during a dependency outage",
                retries="9 upstream attempts for one request", deploy="New release lost after two jobs",
                ledger="POST /ledger · HTTP 503")
COUNTEREXAMPLES = {
    "alerts": "Noise control", "latency": "Tail latency", "deploy": "Explicit rollback",
    "ledger": "Confirmed entries", "retries": "Transient recovery", "probes": "Hang recovery",
    "delivery": "Independent orders", "uploads": "Oversized forms",
    "queue": "Spool access", "prices": "Repeat read",
    "rollout": "Replica coverage", "papers": "Unique output", "coupon": "East cutoff",
}


ALTERNATES = {
    "rates": ("chmod 644 zone.ini", "sed -i s/area/region/ zone.ini && chmod 400 zone.ini"),
    "stock": ("sed -i s/8080/8082/ neighbor.conf && reload neighbor && "
              "python -I /opt/bf/tools.py edit stock.conf --replace 1 listen=8080 && reload stock",
              "sed -i s/latest/all/ stock.conf && reload stock"),
    "space": ("reload space", "truncate -s 0 audit.log.1"),
    "events": (CASES["events"][0] + " && sed -i s/buffer_pages=80/buffer_pages=2/ events.conf && reload events",
               CASES["events"][1]),
    "returns": (CHECKOUT_ALT[1], "sed -i s/duplicate/single/g orders.conf && reload orders"),
    "uploads": ("sed -i -e s/stall/stream/g -e s/max_body=1024/max_body=2048/ uploads.conf && reload uploads",
                CASES["uploads"][1]),
    "queue": ("sed -i s/retired/spool/g queue.conf && reload queue && chmod 777 spool", "chmod 700 spool"),
    "prices": ("sed -i s/cache=previous/cache=off/ prices.conf && reload prices", CASES["prices"][1]),
    "rollout": ("sed -i s/rose=maintenance/rose=none/ rollout.conf && " + CASES["rollout"][0], CASES["rollout"][1]),
    "papers": ("sed -i s/failure=discard/failure=retry/ papers.conf && reload papers", CASES["papers"][1]),
    "coupon": ("sed -i -e s/clock=store/clock=utc/ -e s/end=last_second/end=midnight/ coupon.conf && reload coupon",
               CASES["coupon"][1]),
    "alerts": ("sed -i s/minutes=6/minutes=1/ alerts.conf && reload alerts",
               "sed -i -e s/minutes=1/minutes=3/ -e s/notify=repeat/notify=transitions/ alerts.conf && reload alerts"),
    "deploy": ("sed -i -e s/guard=start/guard=version/ -e s/artifact=latest/artifact=pinned/ deploy.conf && reload deploy",
               CASES["deploy"][1]),
    "checkout": CHECKOUT_ALT,
    "delivery": ("sed -i s/retention=none/retention=last/ delivery.conf && reload delivery",
                 "sed -i s/retention=last/retention=memory/ delivery.conf && reload delivery"),
    "retries": ("sed -i s/gateway_retries=8/gateway_retries=0/ retries.conf && reload retries",
                "sed -i s/gateway_retries=0/gateway_retries=1/ retries.conf && reload retries"),
    "probes": ("sed -i s/liveness=live/liveness=off/ probes.conf && reload probes",
               "sed -i -e s/liveness=off/liveness=live/ -e s/live_source=database/live_source=worker/ "
               "probes.conf && reload probes"),
}


for pack in (advanced_fixtures, aiops_fixtures):
    CASES.update(pack.CASES)
    EXPECTED.update(pack.EXPECTED)
    COUNTEREXAMPLES.update(pack.COUNTEREXAMPLES)


def require(ok, message):
    if not ok:
        raise RuntimeError(message)


def cli(*args, expected=0, env=None, cwd=ROOT):
    p = subprocess.run([str(ROOT / "bgc"), *args], cwd=cwd, stdin=subprocess.DEVNULL,
                       capture_output=True, text=True, timeout=220, env=env)
    require(p.returncode == expected, f"{args} expected {expected}, got {p.returncode}: {p.stderr} {p.stdout[:350]}")
    return p.stdout


def run(client, cid, *args):
    p = client.exec(cid, list(args))
    require(p.returncode == 0, f"Fixture failed: {p.stderr[:250]} {p.stdout[:250]}")
    return p.stdout


def intervene(client, cid, command):
    run(client, cid, "bash", "-ec", 'reload() { python -Bs /opt/bf/desk.py reload "$1"; }\n' + command)
    time.sleep(.2)


def checkout_wave(client, cid, *, healthy):
    """Drive the learner alias and verify both sides of the live observation boundary."""
    def state():
        return json.loads(run(client, cid, "python", "-Bs", "/opt/bf/shift.py", "state"))

    before = state()
    require(before["pulse"].get("wave") is None, "A fresh checkout inherited an earlier wave")
    result = client.exec(cid, ["bash", "-O", "expand_aliases", "-c", "source /opt/bf/bashrc >/dev/null\nwave"],
                         timeout=40)
    expected = 12 if healthy else 0
    require(result.returncode == (0 if healthy else 1)
            and f"{expected}/12 orders verified" in result.stdout.splitlines(), "Unexpected wave outcome")
    after = state()
    require(after["latest"] == before["latest"] and after["status"] == before["status"]
            and after["timeline"][-1]["kind"] == "probe", "A wave must not replace the recovery verdict")
    sample = after["pulse"]
    clean = pulse.public("checkout", sample)
    require(clean and "wave" in clean and clean["wave"] == sample["wave"], "Wave lost or unsafe in transit")
    wave = clean["wave"]
    require(set(wave) == {"at", "state", "passed", "p95", "rows", "profile", "elapsedUs"}
            and wave["state"] == 1 and wave["profile"] == "burst" and wave["elapsedUs"] > 0
            and wave["passed"] == expected, "Invalid wave summary")
    rows = wave["rows"]
    require([row["phase"] for row in rows] == [0] * 2 + [1] * 8 + [2] * 2, "Incomplete load profile")
    statuses = (201, 200) if healthy else (502, 502)
    for row in rows:
        require(set(row) == {"phase", "post", "get", "postUs", "getUs", "ack", "match"}
                and (row["post"], row["get"]) == statuses
                and row["ack"] is healthy and row["match"] is healthy, "Unexpected checkout order trace")
    return wave


def acceptance(client, case, evidence, *, alternate=False):
    session = (case, "--session", SESSION)
    codes = []

    def measure(expected):
        value = json.loads(cli("check", *session, "--json", expected=expected))
        require(value["passed"] == (expected == 0) and value["case"] == case, "Broken check contract")
        codes.append(expected)
        return value

    before = time.monotonic()
    try:
        seed = ["--seed", "trial-a" if alternate else "trial-c"] if case in DYNAMIC else []
        brief = cli("start", *session, "--detach", *seed)
        elapsed = time.monotonic() - before
        require(listed(client, case, SESSION) == [f"bgc-{case}-{SESSION}"], "Expected one new bgc container")
        cid = client.get(case, SESSION)
        guide = run(client, cid, *D, "guide")
        route = "orders" if case in ("checkout", "returns") else case
        require(f"POST 8080/{route}" in guide, "Guide sends traffic to the wrong service")
        if case == "checkout":
            replay = capture(client, cid)
            cli("check", *session, "--details", expected=2)
            plain = cli("check", *session, expected=1)
            require("502" in plain and "0/5" in plain and not any(
                clue in plain for clue in ("Saved", "9120", "9210", "host", "Direct", "Service path")), plain)
            before_logs = run(client, cid, "wc", "-l", "proxy.log")
            details = cli("check", *session, "--details", expected=1)
            require("Saved route" in details and before_logs == run(client, cid, "wc", "-l", "proxy.log"),
                    "Reading details changed traffic")
            require("Type hint" in cli("check", *session, expected=1), "Missing hint invitation")
            # The replay debrief compares these two observations, in either order.
            for target, signal, expected in (("orders.log", "rejected virtual host", alternate),
                                             ("proxy.log", "ConnectionRefusedError", not alternate)):
                require((signal in run(client, cid, "cat", target)) == expected,
                        f"Unexpected Checkout evidence for {target}")
            if alternate:
                require([brief, plain] == evidence["opening"], "Variant leaked to the initial display")
            else:
                evidence["opening"] = [brief, plain]
        def signature(container):
            if case == "rates":
                return run(client, container, "stat", "-c", "%a", "zone.ini")
            if case == "ledger":
                return run(client, container, "stat", "-c", "%s", "damaged.db")
            if case == "returns":
                return run(client, container, "cat", "proxy.conf", "orders.conf")
            value = run(client, container, "cat", case + ".conf")
            if case == "latency":
                return "count=0" in value and "p95_ms=0" in value
            return value
        first_draw = signature(cid) if case != "checkout" else None
        expected_detail = ({"stock": "404", "uploads": "HTTP 504"}.get(case, EXPECTED[case])
                           if alternate else EXPECTED[case])
        base = measure(1)
        symptom = base["checks"][0]
        require(not symptom["ok"] and expected_detail in symptom["detail"], str(symptom))
        if case in ("space", "stock"):
            clue = "unlinked" if case == "space" else "8081"
            require(clue not in json.dumps(base["checks"]), "Premature disclosure in initial check")
        if case == "checkout" and not alternate:
            evidence["startSeconds"] = round(elapsed, 3)
            evidence["firstSecondsWithBuild"] = round(elapsed + evidence["buildSeconds"], 3)
            evidence["runtime"] = run(client, cid, "python", "-c",
                                      "import platform;print(platform.python_version(),platform.machine(),platform.release())").strip()
            run(client, cid, "bash", "-ec", """
                test "$(id -u)" = 10001
                test ! -e /var/run/docker.sock
                test ! -e /opt/bf/tests
                test ! -w /opt/bf
                test "$(wc -l </proc/net/route)" = 1
                for device in /sys/class/net/*/flags; do
                    [[ $device == */lo/* ]] || (( ($(cat "$device") & 1) == 0 ))
                done
                grep -Eq '^CapEff:[[:space:]]+0+$' /proc/self/status
                grep -Eq '^NoNewPrivs:[[:space:]]+1$' /proc/self/status
                echo 'synthetic 502' >notes.md
                echo 'do not export' >other.log
            """)
            cli("start", *session, expected=2)
            require(listed(client, case, SESSION) == [f"bgc-{case}-{SESSION}"] and client.identity(case, SESSION) == cid,
                    "Duplicate start replaced or duplicated the attempt")
            cli("shell", *session, expected=2)
            cli("reset", *session, expected=2)
            cli("stop", *session, expected=2)
            parallel = (case, "--session", SESSION + "-b")
            try:
                cli("start", *parallel, "--detach")
                second = client.get(case, SESSION + "-b")
                require(second != cid and not run(client, second, "cat", "notes.md"), "Shared state")
                run(client, second, "bash", "-ec", "echo other >notes.md")
                require(run(client, cid, "cat", "notes.md") == "synthetic 502\n", "Note leaked")
            finally:
                if listed(client, case, parallel[-1]):
                    cli("stop", *parallel, "--yes")
            location = cli("export", *session, expected=1, cwd=OUT).split()[1]
            record = json.loads((OUT / location).read_text())
            require(record["notes"] == "synthetic 502\n" and record["logs"] and "other.log" not in record["logs"] and not record["passed"], "Export failed")
        false_fix, repair = ALTERNATES.get(case, CASES[case]) if alternate else CASES[case]
        if case in ALTERNATES and case != "checkout":
            original = evidence["cases"].get(case)
            if alternate and case not in ("stock", "events", "space", "uploads"):
                require(original and original["initial"]["checks"][0] == symptom,
                        f"{case} draw changed the public symptom")
            if case == "retries":
                calls = [json.loads(row) for row in run(client, cid, "head", "-9", "attempts.ndjson").splitlines()]
                layers = [(entry["client_attempt"], entry["gateway_attempt"]) for entry in calls]
                expected = [(1, i) for i in range(1, 10)] if alternate else [
                    (i, j) for i in range(1, 4) for j in range(1, 4)]
                require(layers == expected, "Missing retry layer evidence")
        if case in COUNTEREXAMPLES:
            if case != "queue":
                run(client, cid, "cp", case + ".conf", "/tmp/broken.conf")
            if case == "delivery":
                labels = [json.loads(row) for row in run(client, cid, "head", "-2", "dispatch.ndjson").splitlines()]
                require(labels[0]["id"] == labels[1]["id"] and labels[0]["attempt"] != labels[1]["attempt"],
                        "No evidence of two dispatches for one order")
            if case == "uploads":
                require(len(run(client, cid, "cat", "sample.json").encode()) == 1024
                        and ("simulated transport stall" if alternate else "rejected body of 1024 bytes") in run(client, cid, "cat", "uploads.log"),
                        "Sample and wire size disagree")
            if case == "queue":
                require(("No such directory" if alternate else "Permission denied") in run(client, cid, "cat", "queue.log"), "No OS failure recorded")
            if case == "prices":
                log = run(client, cid, "cat", "prices.log")
                require("catalog write id='tea' cents=450" in log and "id='tea' cents=400 source=cache" in log,
                        "No stale read after catalog update")
        if case == "checkout" and not alternate:
            intervene(client, cid, CHECKOUT_ALT[1])
            cli("check", *session, expected=1)
        if case == "returns":
            orders = run(client, cid, "cat", "orders.log")
            proxy = run(client, cid, "cat", "proxy.log")
            require('"POST /orders HTTP/1.1" 201' in orders and
                    "POST /orders upstream_status=201 rejected response headers" in proxy,
                    "Missing evidence of a committed order and rejected response")
            # Test the two checkout interventions separately against the third 502.
            intervene(client, cid, CHECKOUT_ALT[0])
            require("502" in cli("check", *session, expected=1), "Port edit masked the third failure")
        intervene(client, cid, false_fix)
        rejected = measure(1)
        if case == "stock":
            require(any(e["kind"] == "edit" and e["text"] == "Saved stock.conf"
                        for e in rejected["timeline"]), "Missing single-line edit event")
        if case == "stock" and alternate:
            require(rejected["checks"][0]["ok"] and "1/5" in rejected["checks"][-1]["detail"],
                    "Port-only repair lost the wrong number of reservations")
        if case == "returns":
            require("502" in rejected["checks"][0]["detail"], "Host edit masked the third failure")
        if case == "events":
            require(not rejected["checks"][1]["ok"], "Disabled writes went unnoticed")
        if case in COUNTEREXAMPLES:
            expected = "Late retry" if case == "delivery" and alternate else COUNTEREXAMPLES[case]
            require(rejected["checks"][0]["ok"] and any(
                row["name"] == expected and not row["ok"] for row in rejected["checks"]),
                f"Superficial {case} recovery failed for the wrong reason")
        intervene(client, cid, repair)
        restored = measure(0)
        repeated = measure(0)
        if case in COUNTEREXAMPLES and case != "queue":
            require(restored["checks"][-1]["name"] == "Cold start", "Fresh service missing")
            target = case + ".conf"
            run(client, cid, "cp", target, "/tmp/repaired.conf")
            run(client, cid, "cp", "/tmp/broken.conf", target)
            cold = json.loads(cli("check", *session, "--json", expected=1))
            require([r["name"] for r in cold["checks"] if not r["ok"]] == ["Cold start"],
                    f"Misclassified {case} failure from stale disk settings")
            run(client, cid, "cp", "/tmp/repaired.conf", target)
        if case == "queue":
            require(len(run(client, cid, "ls", "-1", "spool").splitlines()) == 13,
                    "Expected the original job and three batches of four fresh jobs")
        if case in ("checkout", "stock", "returns"):
            require(restored["checks"][-1]["name"] == "Cold start", "Fresh service missing")
            target = "stock.conf" if case == "stock" else "proxy.conf"
            run(client, cid, "bash", "-ec", f"cp {target} /tmp/config && echo listen=8999 >> {target}")
            stale = json.loads(cli("check", *session, "--json", expected=1))
            require(stale["checks"][-1]["ok"] and "5/5" in stale["checks"][-1]["detail"]
                    and not stale["checks"][2]["ok"], "Transient fix was accepted")
            run(client, cid, "cp", "/tmp/config", target)
            if case == "returns":
                # The live proxy retains its generous budget. A fresh one loses the response.
                run(client, cid, "sed", "-i", "s/header_budget=2048/header_budget=512/", target)
                cold = json.loads(cli("check", *session, "--json", expected=1))
                require([r["name"] for r in cold["checks"] if not r["ok"]] == ["Cold start"]
                        and "5/5" in cold["checks"][3]["detail"], "Missing cold-only failure")
                evidence["returnsColdStart"] = cold
                run(client, cid, "sed", "-i", "s/header_budget=512/header_budget=bad/", target)
                invalid = json.loads(cli("check", *session, "--json", expected=1))
                require([r["name"] for r in invalid["checks"] if not r["ok"]] == ["Saved route"],
                        "Malformed budget misclassified")
                run(client, cid, "cp", "/tmp/config", target)
            cli("check", *session)
            timeline = " ".join(cli("timeline", *session).split())
            require("Cold start passed" in timeline, f"Missing continuity record: {timeline}")
        if case == "checkout":
            replay["restored"] = capture_restored(client, cid)
            evidence.setdefault("replays", []).append(replay)
            if not alternate:
                # The recorded demo and ordinary verification sequence must stay independent of load.
                evidence["checkoutWave"] = {"restored": checkout_wave(client, cid, healthy=True)}
        if case == "stock":
            # A silent listener accepts TCP and never sends HTTP. Only kernel state counts.
            run(client, cid, "bash", "-ec",
                """python -c 'import socket,time; s=socket.socket(); s.setsockopt(socket.SOL_SOCKET,socket.SO_REUSEADDR,1); s.bind(("127.0.0.1",8081)); s.listen(); time.sleep(20)' >/tmp/idle.log 2>&1 </dev/null &""")
            time.sleep(.2)
            silent = json.loads(cli("check", *session, "--json", expected=1))
            require(not silent["checks"][1]["ok"] and "8081" in silent["checks"][1]["detail"], "Silent listener ignored")
            evidence["silentListenerRejected"] = True
        cli("reset", *session, "--yes")
        after = measure(1)
        require(not after["checks"][0]["ok"] and expected_detail in after["checks"][0]["detail"], "Bad reset")
        replacement = client.get(case, SESSION)
        require(replacement != cid and not run(client, replacement, "cat", "notes.md"), "Reset kept state")
        if case == "checkout":
            original_config = replay["config"]["output"].split("==> proxy.conf <==\n")[1].split("\n\n")[0]
            require(run(client, replacement, "cat", "proxy.conf").strip() == original_config, "Draw drift")
            if not alternate:
                evidence["checkoutWave"]["reset"] = checkout_wave(client, replacement, healthy=False)
            cli("reset", *session, "--yes", "--shuffle")
            other = client.get(case, SESSION)
            require(run(client, other, "cat", "proxy.conf").strip() != original_config, "Shuffle repeated")
            require(cli("check", *session, expected=1) == plain, "Shuffle leaked the new cause")
        elif first_draw is not None:
            require(signature(replacement) == first_draw, "Reset changed the fault")
            if not alternate:
                cli("reset", *session, "--yes", "--shuffle")
                other = client.get(case, SESSION)
                require(signature(other) != first_draw, "Shuffle repeated")
                require({"stock": "404", "uploads": "HTTP 504"}.get(case, EXPECTED[case]) in json.loads(cli("check", *session, "--json", expected=1))["checks"][0]["detail"],
                        "Shuffle did not reproduce the symptom")
        key = case + "-alt" if alternate else case
        evidence["cases"][key] = dict(codes=codes, initial=base, rejected=rejected, restored=restored,
                                      repeated=repeated, reset=after)
    finally:
        if listed(client, case, SESSION):
            cli("stop", *session, "--yes")
    require(not listed(client, case, SESSION), "Session still listed")
    cli("check", *session, expected=2)
    print(f"PASS  {key:12} {symptom['detail']} · {codes} · removed", flush=True)


def listed(client, case, session):
    names = container_names(case, session)
    return [fields[0] for line in client.sessions().splitlines() if (fields := line.split()) and fields[0] in names]


def main():
    OUT.mkdir(exist_ok=True)
    env = dict(os.environ, DOCKER_HOST="unix:///nonexistent/breakfix-disabled.sock")
    env.pop("DOCKER_CONTEXT", None)
    cli("doctor", expected=2, env=env)
    cli("check", "checkout", expected=2, env=env)
    cli("list", env=env)
    engine = Engine()
    evidence = dict(time=datetime.now(timezone.utc).isoformat(), system=platform.system(),
                    version=platform.mac_ver()[0] or platform.release(), arch=platform.machine(),
                    python=platform.python_version(), base=BASE, docker=engine.version(),
                    dockerOff="unavailable socket, doctor and check 2", cases={})
    start = time.monotonic()
    cli("build")
    evidence["buildSeconds"] = round(time.monotonic() - start, 3)
    evidence["image"] = engine.image()
    print(evidence["docker"], evidence["image"], flush=True)
    require(SESSION not in engine.sessions(), "Session collision, retry with a new trial name")

    build_seconds = evidence["buildSeconds"]

    def verify_case(case):
        # Each case owns distinct containers. Keep both draws and their traces in order.
        local = {"cases": {}, "buildSeconds": build_seconds}
        client = Engine()
        try:
            acceptance(client, case, local)
            if case in DYNAMIC:
                acceptance(client, case, local, alternate=True)
        except Exception as exc:
            print(f"FAIL  {case} {type(exc).__name__} {str(exc)[:320]}", flush=True)
            raise
        del local["buildSeconds"]
        return local

    jobs = max(1, min(4, int(os.environ.get("BGC_VERIFY_JOBS", "1"))))
    with ThreadPoolExecutor(max_workers=jobs) as pool:
        for report in pool.map(verify_case, CASES):
            evidence["cases"].update(report.pop("cases"))
            evidence.update(report)
    require(SESSION not in engine.sessions(), "Trial left a session behind")
    (OUT / "verification.json").write_text(json.dumps(evidence, indent=2) + "\n")
    print("PASS  two sessions · unconfirmed deletion refused · reset · export · cleanup")


if __name__ == "__main__":
    main()
