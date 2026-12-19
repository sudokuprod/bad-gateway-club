"""Capture numeric shop traces from private test containers. No host files enter the lab."""
from contextlib import contextmanager
import json
from pathlib import Path
import secrets
import sys
import time

from verify import Engine, ROOT, CASES, D, cli, intervene, run, require
from observer import _snapshot
from lab import loadwave, relay

SESSION = "watch-" + secrets.token_hex(5)


@contextmanager
def sandbox(engine, case):
    cli("start", case, "--session", SESSION, "--detach", "--seed", "trial-c")
    cid = engine.get(case, SESSION)
    try:
        yield cid
    finally:
        engine.remove(case, SESSION, expected=cid)


def sample_wave(engine, cid, profile, expected):
    result = engine.exec(cid, [*D, "wave", profile], timeout=40)
    require(result.returncode == int(expected == 0), "Unexpected wave status")
    wave = _snapshot(engine, cid, "checkout", SESSION)["pulse"]["wave"]
    require(wave["passed"] == expected and wave["profile"] == profile and wave["state"] == 1
            and 0 < wave["elapsedUs"] <= loadwave.MAX_US, "Invalid profile")
    return dict(passed=wave["passed"], elapsedUs=wave["elapsedUs"], p95=wave["p95"],
                pairs=[row["postUs"]+row["getUs"] for row in wave["rows"]])


def main():
    engine = Engine()
    rows = {}
    batch = 50200
    for case in ("rollout", "drain", "backlog", "retries", "receipt"):
        with sandbox(engine, case) as cid:
            previous = relay.PREVIOUS.get(case)
            incoming = rows[previous][1]["pending"] if previous else 255
            run(engine, cid, *D, "baseline")
            run(engine, cid, "python", "-Bs", "/opt/bf/relay.py", case, str(batch), str(incoming))
            initial = _snapshot(engine, cid, case, SESSION)["flow"]
            rows[case] = [initial]
            for i, command in enumerate(CASES[case]):
                intervene(engine, cid, command)
                result = engine.exec(cid, [*D, "check"], timeout=35)
                require(result.returncode == 1-i, "Bad shift verification in " + case)
                sample = _snapshot(engine, cid, case, SESSION)
                flow = sample["flow"]
                require((flow["incoming"], flow["batch"]) == (incoming, batch), "Wrong orders")
                if i:
                    require(flow["complete"] and sample["status"] == "restored", case + " missing a delivery")
                rows[case].insert(1, flow)
            text = run(engine, cid, *D, "handoff")
            require(all(relay.order(batch, i) in text for i in range(8)), "Incomplete manifest")
            print("PASS", case, incoming.bit_count(), "→", flow["pending"].bit_count(), flush=True)
    require(rows["receipt"][1]["pending"] == rows["backlog"][1]["pending"] == 0, "Orders lost")
    with sandbox(engine, "checkout") as cid:
        waves = {p: [sample_wave(engine, cid, p, 0)] for p in loadwave.DELAYS}
        for command in CASES["checkout"]:
            intervene(engine, cid, command)
        run(engine, cid, *D, "check")
        for p in waves:
            waves[p].append(sample_wave(engine, cid, p, 12))
            print("PASS", p, "12 POST+GET pairs before and after repair", flush=True)
    path = ROOT / ("web/watch-data.json" if "--refresh" in sys.argv else "out/watch-data.json")
    path.write_text(json.dumps(dict(stages=rows, waves=waves), indent=2) + "\n")


if __name__ == "__main__":
    main()
