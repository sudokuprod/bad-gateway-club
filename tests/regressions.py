"""Additional live trials for alternate, partial and stale recoveries."""
from contextlib import contextmanager
import json
import re
import secrets

from terminal import checkout
from verify import CASES, D, Engine, cli, intervene, listed, require, run


@contextmanager
def exercise(client, case, *flags):
    key = "proof-" + secrets.token_hex(6)
    target = (case, "--session", key)
    cli("start", *target, "--detach", *(flags or ("--seed", "trial-c")))
    try:
        yield client.get(case, key), target
    finally:
        cli("stop", *target, "--yes")
    require(not listed(client, case, key), "Trial left a session behind")
    print(f"PASS  {case:12} additional recovery checks · removed", flush=True)


def check(target, *failures):
    data = json.loads(cli("check", *target, "--json", expected=int(bool(failures))))
    rows = data["checks"]
    require([row["name"] for row in rows if not row["ok"]] == list(failures),
            f"Wrong {target[0]} failures: {rows}")
    return rows


def legacy(client):
    case, session = "stock", "legacy-" + secrets.token_hex(6)
    current, old = f"bgc-{case}-{session}", f"breakfix-{case}-{session}"
    require(not listed(client, case, session), "Legacy trial session already exists")
    cid = client.start(case, session)
    try:
        require(listed(client, case, session) == [current], "Unexpected initial container name")
        run(client, cid, "bash", "-ec", "echo retained > legacy.txt")
        # Simulate an existing installation without creating an unrelated container.
        renamed = client._run("container", "rename", cid, old)
        require(renamed.returncode == 0 and listed(client, case, session) == [old], "Legacy setup failed")
        cli("start", case, "--session", session, "--detach", expected=2)
        require(listed(client, case, session) == [old] and client.identity(case, session) == cid,
                "A duplicate start replaced or shadowed the original lab")
        client.pause(case, session, expected=cid)
        client.rename_legacy(case, session, expected=cid)
        row = client.management(case, session)
        require((row["id"], row["name"], row["state"]) == (cid, current, "paused"),
                "Renaming a paused lab changed its identity or state")
        require(client.get(case, session, resume=True) == cid, "Resume switched attempts")
        require(run(client, cid, "cat", "legacy.txt") == "retained\n", "Lost the original lab file")
        client.pause(case, session, expected=cid)
        client.discard(case, session, expected=cid)
        require(not listed(client, case, session), "Discard left the paused lab behind")
    finally:
        if listed(client, case, session):
            client.remove(case, session, expected=cid)
    print("PASS  legacy       duplicate refused · renamed while paused · file retained · removed", flush=True)


def alternate(client):
    with exercise(client, "checkout", "--seed", "trial-a") as (cid, target):
        require("Cold start not run" in cli("check", *target, expected=1), "Replay skip missing")
        intervene(client, cid, "sed -i s/orders.local/archive.local/ orders.conf && reload orders")
        for _ in range(2):
            rows = check(target)
            require(rows[-1]["name"] == "Cold start" and "5/5" in rows[-2]["detail"],
                    "Equivalent host change skipped live or cold traffic")
        # A consistent *running* route must not mask a mismatch after restart.
        run(client, cid, "sed", "-i", "s/archive.local/orders.local/", "orders.conf")
        check(target, "Saved route")


def partial(client):
    with exercise(client, "returns") as (cid, target):
        log = run(client, cid, "cat", "proxy.log")
        match = re.search(r"response headers: (\d+) bytes", log)
        require(match, "Missing measured short response")
        # A tempting limit fits a small order, but one more digit breaks it.
        limit = int(match[1])
        for extra, completed in ((0, 1), (1, 3)):
            revise = f"sed -i 's/^header_budget=.*/header_budget={limit + extra}/' proxy.conf"
            intervene(client, cid, revise + " && reload proxy")
            rows = check(target, "Order integrity")
            require(f"{completed}/5 complete" in rows[-1]["detail"], "Boundary was not exercised")
            intervene(client, cid, "sed -i 's/^header_budget=.*/header_budget=2048/' proxy.conf && reload proxy")
            check(target)
            intervene(client, cid, revise)
            check(target, "Cold start")


def saved_settings(client):
    with exercise(client, "rates") as (cid, target):
        intervene(client, cid, CASES["rates"][1])
        check(target)
        run(client, cid, "sed", "-i", "s/8080/8091/", "rates.conf")
        check(target, "Saved settings")
        run(client, cid, "sed", "-i", "s/8091/8080/", "rates.conf")
        check(target)


def debrief(client):
    with exercise(client, "uploads") as (cid, target):
        intervene(client, cid, CASES["uploads"][0])
        intervene(client, cid, CASES["uploads"][1])
        check(target)
        run(client, cid, *D, "review")
        run(client, cid, "sed", "-i", "s/max_body=1024/max_body=512/", "uploads.conf")
        for stage in ("saved", "applied"):
            if stage == "applied":
                intervene(client, cid, "reload uploads")
            result = client.exec(cid, D + ["review"])
            require(result.returncode == 1 and "Debrief  /" not in result.stdout, "Stale debrief")
            old = cli("check", *target, "--details")
            require("Previous measurement" in old and "RESTORED" not in old, "Stale pass shown as current")
        check(target, "Customer upload", "Smaller forms")


def rotation():
    with checkout(118, workspace=True, case="space") as sh:
        sh.read(timeout=40)
        sh.command("reload space", "RESTORED  /")
        moved = sh.command("mv audit.log audit.log.1", "OPEN  /")
        probe = sh.command("""http POST 8080/space '{"id":"rotated"}'""", "HTTP 201")
        data = sh.command("grep -q rotated audit.log.1 && test ! -f audit.log && echo ROTATED-ONLY",
                          "\nROTATED-ONLY\n")
        require(sum(chunk.count("Auto-check  /") for chunk in (moved, probe, data)) == 1,
                "Expected one rotation check and no checks for appends")
        sh.command("review", "debrief opens after recovery")
        sh.command("reload space", "RESTORED  /")
        append = sh.command("""http POST 8080/space '{"id":"visible"}'""", "HTTP 201")
        require("Auto-check" not in append, "Appending a record triggered recursive verification")
    print("PASS  space        log rotation · one check · recovered · removed", flush=True)


if __name__ == "__main__":
    engine = Engine()
    legacy(engine)
    alternate(engine)
    partial(engine)
    saved_settings(engine)
    debrief(engine)
    rotation()
