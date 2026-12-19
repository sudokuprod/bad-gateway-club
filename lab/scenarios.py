"""Services for the rollout, document processing and coupon incidents."""

import http.client
import json
import os
from pathlib import Path
import re
import secrets
import stat
import subprocess
import sys
from datetime import datetime, timedelta, timezone

REPLICAS = {"blue": 9141, "mint": 9142, "gold": 9143, "rose": 9144}
STORES = {"east": 2, "west": -5}
TRIAL = dict(id="east", day="2028-02-29", at="2028-02-29T21:59:59Z")


def initialize(case):
    from catalog import alternate
    alt = alternate()
    if case == "rollout":
        ports = list(REPLICAS.values())
        # On each deployment one slot still points to a retired listener.
        if not alt:
            ports[secrets.randbelow(len(ports)) if "BF_DRAW" not in os.environ else 2] += 4
        policy = "# Round-robin ports in the 9141..9148 deployment range\npool=" + ",".join(map(str, ports))
    elif case == "papers":
        Path("accepted.ndjson").touch()
        Path("delivered.ndjson").touch()
        policy = "# ack: claim or commit\nack=claim\n# sink: append or unique\nsink=append"
    else:
        Path("trial.json").write_text(json.dumps(TRIAL) + "\n")
        policy = "# Clock at expiry: warehouse (+03), utc, store\nclock=warehouse"
    if alt:
        if case == "rollout":
            policy += "\n# Health check override: none or maintenance\nrose=maintenance"
        elif case == "papers":
            policy = policy.replace("ack=claim", "ack=commit") + "\n# On worker exit: retry or discard\nfailure=discard"
        else:
            policy = policy.replace("clock=warehouse", "clock=store") + "\n# End of day: midnight or last_second\nend=last_second"
    Path(case + ".conf").write_text("listen=8080\n" + policy + "\n")
    return [*REPLICAS, case] if case == "rollout" else [case]


def pool(settings):
    ports = [int(value) for value in settings.get("pool", "").split(",")]
    if not 1 <= len(ports) <= 4 or any(p not in range(9141, 9149) for p in ports):
        raise ValueError("use one to four ports in the deployment range")
    return ports


def validate(role, opts):
    if role == "rollout":
        pool(opts)
    if role == "papers" and (opts.get("ack") not in ("claim", "commit")
                             or opts.get("sink") not in ("append", "unique")):
        raise ValueError("use ack claim or commit and sink append or unique")
    if role == "coupon" and opts.get("clock") not in ("warehouse", "utc", "store"):
        raise ValueError("use clock warehouse, utc or store")


def route(app, method, path, body, host, log):
    """Route writes round-robin. Read a receipt back from its originating replica."""
    if method == "POST" and path == "/rollout":
        ports = pool(app.opts)
        port = ports[app.turn % len(ports)]
        app.turn += 1
        if port == REPLICAS["rose"] and app.opts.get("rose") == "maintenance":
            log(f"POST /rollout peer={port} excluded by maintenance override")
            return 502, {"error": "Bad Gateway"}
    elif method == "GET" and path.startswith("/rollout/"):
        port = app.records.get(path.removeprefix("/rollout/"))
        if not port:
            return 404, {"error": "Order not found"}
    else:
        return 404, {"error": "Not found"}
    link = http.client.HTTPConnection(host, port, timeout=0.4)
    try:
        link.request(method, path, body)
        response = link.getresponse()
        data = json.loads(response.read(8192))
        log(f"{method} {path} peer={port} status={response.status}")
        if response.status == 201:
            app.records[data["id"]] = port
            if len(app.records) > 1024:
                app.records.pop(next(iter(app.records)))
        return response.status, data
    except (OSError, ValueError, KeyError, TypeError, http.client.HTTPException) as exc:
        log(f"{method} {path} peer={port} {type(exc).__name__}")
        return 502, {"error": "Bad Gateway"}
    finally:
        link.close()


def append_record(path, item, unique=False):
    """A single writer processes each redelivery immediately, before the next job."""
    fd = os.open(path, os.O_RDWR | os.O_APPEND | os.O_NONBLOCK | os.O_NOFOLLOW)
    with os.fdopen(fd, "r+b") as stream:
        info = os.fstat(fd)
        if not stat.S_ISREG(info.st_mode):
            raise ValueError("expected a regular journal")
        if unique and info.st_size:
            stream.seek(max(0, info.st_size - 8192))
            if json.loads(stream.read(8192).splitlines()[-1]) == item:
                return
        stream.write((json.dumps(item) + "\n").encode())


def consume():
    """One real consumer process. A controlled exit represents a restart mid-job."""
    item, when, ack, unique = json.load(sys.stdin)
    if ack == "claim":
        print("ack", flush=True)
    if when == "before":
        return 75
    append_record("delivered.ndjson", item, unique=unique)
    if when == "after":
        return 75
    if ack == "commit":
        print("ack", flush=True)
    return 0


def documents(item, app, log):
    key, when = item["id"], item.get("interrupt", "none")
    if (when not in ("none", "before", "after") or not re.fullmatch(r"[a-zA-Z0-9_-]{1,48}", key)
            or type(item.get("pages", 1)) is not int or not 1 <= item.get("pages", 1) <= 100):
        return 400, {"error": "Use a short document id, 1..100 pages and interrupt none, before or after"}
    document = {"id": key, "pages": item.get("pages", 1)}
    try:
        if key not in app.inflight:
            if len(app.inflight) >= 1024:
                return 503, {"error": "Queue full"}
            append_record("accepted.ndjson", document)
            app.inflight[key] = document
        elif document != app.inflight[key]:
            return 409, {"error": "Document ID in use"}
        for attempt in (1, 2):
            unique = app.opts["sink"] == "unique" and attempt > 1
            run = subprocess.run([sys.executable, "-IBS", str(Path(__file__).resolve())],
                                 input=json.dumps([app.inflight[key], when, app.opts["ack"], unique]),
                                 capture_output=True, text=True, timeout=1)
            acknowledged = run.stdout.strip() == "ack"
            log(f"id={key} try={attempt} interrupt={when} exit={run.returncode} ack={acknowledged}")
            if run.returncode not in (0, 75):
                break
            if run.returncode == 75 and app.opts.get("failure") == "discard":
                log(f"id={key} discarded on worker exit")
                app.inflight.pop(key)
                return 202, {"id": key, "attempts": attempt}
            if acknowledged:
                app.inflight.pop(key)
                return 202, {"id": key, "attempts": attempt}
            when = "none"
    except (OSError, ValueError, subprocess.TimeoutExpired) as exc:
        log(f"id={key} consumer failure {type(exc).__name__}")
    return 503, {"error": "Processing unavailable"}


def discount(item, opts, log):
    """The input is a synthetic checkout instant in UTC. The host clock is irrelevant."""
    try:
        store = item["id"]
        offset = {"warehouse": 3, "utc": 0, "store": STORES[store]}[opts["clock"]]
        midnight = datetime.strptime(item["day"], "%Y-%m-%d") + timedelta(days=1)
        end = midnight.replace(tzinfo=timezone(timedelta(hours=offset))).astimezone(timezone.utc)
        if opts.get("end") == "last_second":
            end -= timedelta(seconds=1)
        now = datetime.strptime(item["at"], "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc)
    except (KeyError, OverflowError, TypeError, ValueError):
        return 400, {"error": "Use store id east or west, day YYYY-MM-DD and UTC at YYYY-MM-DDTHH:MM:SSZ"}
    log(f"store={store} at={now.isoformat()} expires={end.isoformat()} applied={now < end}")
    return 200, {"id": store, "applied": now < end}


if __name__ == "__main__":
    sys.exit(consume())
