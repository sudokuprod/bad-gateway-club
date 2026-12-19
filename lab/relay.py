"""A small shop order queue carried between isolated on-call sandboxes.

Only the host selects a batch. Window sizes model one dispatch cycle. Each
acknowledgement comes from an actual local service, never from browser data.
"""
import json
import os
import secrets
from pathlib import Path
import stat
import sys
import tempfile

FILE = Path("/tmp/.bgc-dispatch.json")
PREVIOUS = {"drain": "rollout", "retries": "rollout", "backlog": "drain", "receipt": "retries"}
LIMIT = {"rollout": 8, "drain": 3, "retries": 5, "backlog": 5, "receipt": 3}


def order(batch, index):
    return f"B{batch:05}{index+1:02}"


def window(case, incoming):
    return [i for i in range(8) if incoming & (1 << i)][:LIMIT[case]]


def _accepted(case, value):
    return 1 <= value <= 4 if case == "rollout" else value == LIMIT_OK[case]


def public(case, sample):
    if case not in LIMIT or not isinstance(sample, dict):
        return None
    batch, incoming, done = (sample.get(k) for k in ("batch", "incoming", "done"))
    detail = sample.get("detail")
    if (not all(type(n) is int for n in (batch, incoming, done)) or not 10000 <= batch <= 99999
            or not 0 < incoming <= 255 or incoming.bit_count() != {"backlog": 5, "receipt": 3}.get(case, 8)
            or not isinstance(detail, list) or len(detail) != 8
            or not all(type(n) is int and 0 <= n <= 9 for n in detail)):
        return None
    active = window(case, incoming)
    if any(n and i not in active for i, n in enumerate(detail)):
        return None
    if done != sum(1 << i for i in active if _accepted(case, detail[i])):
        return None
    if case == "rollout" and max(detail) > 4:
        return None
    complete = done.bit_count() == LIMIT[case]
    if case == "rollout":
        complete = complete and all(detail.count(peer) == 2 for peer in range(1, 5))
    return dict(batch=batch, incoming=incoming, done=done, detail=detail,
                pending=incoming if case == "rollout" else incoming & ~done, complete=complete)


LIMIT_OK = {"rollout": 1, "drain": 3, "retries": 2, "backlog": 1, "receipt": 1}


def snapshot(case):
    if case not in LIMIT:
        return None
    try:
        fd = os.open(FILE, os.O_RDONLY | os.O_NONBLOCK | os.O_NOFOLLOW)
        try:
            info = os.fstat(fd)
            if not stat.S_ISREG(info.st_mode) or info.st_nlink != 1 or info.st_size > 1024:
                return None
            return public(case, json.loads(os.read(fd, 1024)))
        finally:
            os.close(fd)
    except (ValueError, RecursionError, OSError):
        return None


def _write(case, batch, incoming, detail):
    done = sum(1 << i for i, n in enumerate(detail) if _accepted(case, n))
    value = public(case, dict(batch=batch, incoming=incoming, done=done, detail=detail))
    if not value:
        raise ValueError("Invalid dispatch")
    with tempfile.NamedTemporaryFile(dir=FILE.parent, delete=False) as out:
        out.write(json.dumps(value).encode())
    os.replace(out.name, FILE)
    return value


def _send(fetch, case, key):
    item = dict(id=key)
    if case == "rollout":
        from scenarios import REPLICAS
        # The stable order ID can have an earlier copy. Correlate only this write.
        item.update(units=int(key[-2:]), probe=secrets.randbits(48))
        route = "/rollout/" + key
        if fetch(8080, "/rollout", item) == (201, item) and fetch(8080, route) == (200, item):
            owners = [n for n, port in enumerate(REPLICAS.values(), 1) if fetch(port, route) == (200, item)]
            return owners[0] if len(owners) == 1 else 0
        return 0
    if case == "retries":
        item["state"] = "transient"
    code, r = fetch(8080, "/" + case, item)
    if code != 200 or not isinstance(r, dict) or r.get("id") != key:
        return 0
    if case == "retries":
        status, exhausted = fetch(8080, "/retries", dict(id=key, state="overload"))
        if status != 503 or exhausted.get("id") != key or exhausted.get("state") != "overload":
            return 0
        attempts = exhausted["attempts"]
        if type(attempts) is not int or not 1 <= attempts <= 9:
            return 0
        if attempts > 2:
            return attempts
        return 2 if r["attempts"] == 2 and r["state"] == "transient" else 0
    if case == "drain":
        if r["targets"] != ["stable", "green"]:
            return 0
        return sum(r["completed"].count(key + suffix) == 1 for suffix in ("-A", "-B", "-C"))
    if case == "backlog":
        return int(r["completed"] == r["accepted"] and r["completed"].count(key + "-0-0") == 1
                   and max(r["peaks"]) <= 4 and r["depths"][-1] == 0)
    return int(r["preserved"] and len(set(r["workers"])) == 2 and
               r["warehouse"] == [key + "-A", key + "-B"] and r["receipts"] == r["tickets"])


def measure(case, fetch):
    before = snapshot(case)
    if not before:
        return
    results = [0] * 8
    for i in window(case, before["incoming"]):
        try:
            results[i] = _send(fetch, case, order(before["batch"], i))
        except (ValueError, TypeError, KeyError, AttributeError, IndexError):
            pass
    return _write(case, before["batch"], before["incoming"], results)


def show(case):
    row = snapshot(case)
    if not row:
        print("No shift attached.")
        return
    for i, n in enumerate(row["detail"]):
        bit = 1 << i
        status = ("previously cleared" if not row["incoming"] & bit else
                  "queued" if row["pending"] & bit else "cleared")
        if case == "rollout":
            evidence = f"peer={9140+n}" if n else "unconfirmed"
        elif case == "retries":
            evidence = f"upstream_attempts={n}" if n else "unconfirmed"
        else:
            evidence = f"evidence={n}/{LIMIT_OK[case]}"
        print(order(row["batch"], i), status, evidence)


if __name__ == "__main__":
    import audit
    _, stage, number, queue = sys.argv
    _write(stage, int(number), int(queue), [0] * 8)
    measure(stage, audit.fetch)
