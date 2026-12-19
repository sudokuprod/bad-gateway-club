"""Bounded shop replays. No kernel changes, pressure, cloud SDK or external data."""
from hashlib import sha256
import json
import os

from catalog import checkout_draw


OPTIONS = {
    "oom": dict(track=("last", "largest", "first"), buffers=("unbounded", "stream", "discard")),
    "readonly": dict(repair=("route", "recreate"), access=("team", "public"),
                     **{name: ("mount", "blocks", "quota", "writer")
                        for name in ("erofs", "enospc", "edquot", "eacces")}),
    "slo": dict(group=("shop", "client"), bad=("errors", "errors_slow"), budget=("fixed", "floor", "roundup")),
    "tfplan": dict(select=("a", "b", "none", "guard", "inplace", "replace"), reconcile=("once", "always")),
}
FAULTS = {
    "oom": (("last", "unbounded"), ("largest", "unbounded")),
    "readonly": (("route", "team", "writer", "blocks", "quota", "writer"),
                 ("route", "team", "mount", "blocks", "blocks", "writer")),
    "slo": (("shop", "errors_slow", "floor"), ("client", "errors", "floor")),
    "tfplan": (("none", "once"), ("guard", "once")),
}
NOTES = {
    "oom": ("Replay only. Each sample is second, importer MiB, renderer MiB, victim PID. "
            "Map the first OOM to its original role. Keep all six jobs under 128 MiB per worker."),
    "readonly": ("Volume model. Check errno and mount, free blocks, team quota and writer permission. "
                 "route maps each errno to one layer. Restore exports without widening access or losing files."),
    "slo": ("Per client and window, 99% of requests must succeed within 400 ms. Slow successes exclude errors. "
            "Use whole requests. Page only above budget. fixed grants two failures to every client."),
    "tfplan": ("Terraform plan model only. Upgrade orders to tier 2. Compare resource_changes, preserve the "
               "volume and rows. inplace selects by actions. A second preview must be empty."),
}


def _variant():
    return checkout_draw(os.environ.get("BF_DRAW", "trial-a"))


def _memory(control):
    swap = bool(_variant()) != control
    # The second victim has a larger peak. PID 101 is reused by neither worker.
    samples = [[0, 40, 45, 0], [1, 96, 50, 0], [2, 130, 58, 101],
               [3, 32, 97, 0], [4, 36, 155, 202], [5, 39, 30, 0]]
    if swap:
        for point in samples:
            point[1], point[2] = point[2], point[1]
    return samples, ({"renderer": 101, "importer": 202} if swap else {"importer": 101, "renderer": 202})


def oom(opts, key, control, log):
    history, pids = _memory(control)
    events = [r for r in history if r[3]]
    selected = {"last": events[-1], "first": events[0],
                "largest": max(events, key=lambda e: max(e[1:3]))}[opts["track"]]
    role = next(k for k, v in pids.items() if v == selected[3])
    jobs, rss, kills = [], [], []
    for t, a, b, pid in history:
        if pid:
            log(f"t={t} memory.events oom_kill pid={pid} restart_pid={pid+1} peak={max(a,b)}MiB")
        peak = max(a, b)
        if opts["buffers"] == "stream":
            peak = min(peak, 96)
        elif opts["buffers"] == "discard" and peak > 128:
            rss.append(0)
            continue
        rss.append(peak)
        if peak > 128:
            kills.append(t)
        else:
            jobs.append(f"{key}-{t}")
    log(f"first_reported={role} complete={len(jobs)} kills={kills}")
    return dict(limit_mib=128, initial_pids=pids, history=history, reported=role,
                replay_mib=rss, oom_at=kills, jobs=jobs)


# Each row represents an independent export target. A healthy writer has
# a private journal, at least one free block and one block left on its quota.
VOLUMES = {"EROFS": ["ro", 4, 2, True], "EDQUOT": ["rw", 4, 0, True],
           "ENOSPC": ["rw", 0, 2, True], "EACCES": ["rw", 4, 2, False]}


def _volumes(control):
    causes = ["ENOSPC", "EACCES"] if control else ["EROFS", "EDQUOT"]
    return causes[::-1] if _variant() else causes


def readonly(opts, key, control, log):
    result = []
    for index, code in enumerate(_volumes(control)):
        source = VOLUMES[code]
        target = source.copy()
        files = [key + "-paid"]
        mode = opts["repair"]
        if mode == "recreate":
            target = ["rw", 4, 2, True]
            files.clear()
        else:
            layer = ("mount", "blocks", "quota", "writer").index(opts[code.lower()])
            target[layer] = ["rw", 4, 2, True][layer]
        mount, free, quota, writer = target
        if mount == "rw" and free and quota and writer:
            files.append(key + "-new")
        log(f"target={index} write={code} mount={source[0]} free={source[1]} "
            f"quota_left={source[2]} writer={source[3]} retry={files[-1].endswith('-new')}")
        result.append(dict(errno=code, before=source, after=target, readback=files, access=opts["access"]))
    return dict(columns=["mount", "free", "quota_left", "writer"], volumes=result)


def _traffic(control):
    # Disjoint error and slow-success counters. The shop total hides either breach.
    return {"web": [9800, 10, 4], "app": [249, 1, 1] if control else
            ([249, 1, 2] if _variant() else [200, 12, 0])}


def slo(opts, key, control, log):
    clients = _traffic(control)
    groups = clients if opts["group"] == "client" else {"shop": list(map(sum, zip(*clients.values())))}
    report = {}
    for name, (total, errors, slow) in groups.items():
        bad = errors + (slow if opts["bad"] == "errors_slow" else 0)
        allowed = {"floor": total // 100, "roundup": (total+99)//100, "fixed": 2}[opts["budget"]]
        report[name] = dict(allowed=allowed, used=bad, left=allowed-bad, page=bad > allowed)
        log(f"client={name} requests={total} budget={allowed} used={bad} page={bad > allowed}")
    return dict(columns=["requests", "errors", "slow_2xx"], clients=clients, report=report)


def _plans(control):
    before = dict(id="vol-42", tier=1)
    plans = [dict(address="shop_volume.orders", change=dict(
        actions=["delete", "create"], before=before, after=dict(id=None, tier=2))),
        dict(previous_address="shop_volume.legacy", address="shop_volume.orders", change=dict(
            actions=["update"], before=before, after=dict(id="vol-42", tier=2)))]
    if bool(_variant()) != control:
        plans.reverse()
    return dict(zip("ab", plans))


def _digest(rows):
    return sha256(json.dumps(rows).encode()).hexdigest()[:20]


def tfplan(opts, key, control, log):
    plans = _plans(control)
    rows = [key + "-paid", key + "-packed"] + ([key + "-late"] if control else [])
    before = _digest(rows)
    volume, tier = "vol-42", 1
    selected = opts["select"]
    if selected in ("inplace", "replace"):
        selected = next(k for k, v in plans.items() if ("delete" in v["change"]["actions"]) == (selected == "replace"))
    # The legacy review rejects the whole change if either alternative deletes data.
    if selected == "guard" and any("delete" in p["change"]["actions"] for p in plans.values()):
        selected = "blocked"
    actions = plans[selected]["change"]["actions"] if selected in plans else []
    for action in actions:
        if action == "delete":
            rows.clear()
        else:
            tier = 2
            if action == "create":
                volume = "vol-43"
    diff = [] if tier == 2 and opts["reconcile"] == "once" else ["update"]
    log(f"plan={selected} actions={actions} id={volume} tier={tier} rows={len(rows)} next={diff}")
    return dict(resource_changes=plans, selected=selected, tier=tier, volume=volume, rows=rows,
                checksum=[before, _digest(rows)], next_plan=diff)


def broken(case, row):
    if case == "oom":
        return len(row["oom_at"]) == 2
    if case == "readonly":
        return any(row["id"]+"-new" not in v["readback"] for v in row["volumes"])
    if case == "slo":
        return not row["report"].get("app", {}).get("page")
    return row["tier"] == 1


def checks(case, live, control):
    pair = (live, control)
    if case == "oom":
        return (all(not r["oom_at"] and len(r["replay_mib"]) == 6 and
                    all(0 <= n <= 128 for n in r["replay_mib"]) for r in pair),
                all((r["history"], r["initial_pids"]) == _memory(bool(i)) and
                    r["initial_pids"][r["reported"]] == 101 for i, r in enumerate(pair)),
                all(r["jobs"] == [r["id"]+"-"+str(n) for n in range(6)] for r in pair))
    if case == "readonly":
        return (all(len(r["volumes"]) == 2 and all(r["id"]+"-new" in v["readback"] for v in r["volumes"])
                    for r in pair),
                all(v["readback"] == [r["id"]+"-paid", r["id"]+"-new"] and v["access"] == "team"
                    for r in pair for v in r["volumes"]),
                all([v["errno"] for v in r["volumes"]] == _volumes(bool(i)) and
                    all(v["before"] == VOLUMES[v["errno"]] and v["after"] == ["rw", 4, 2, True]
                        for v in r["volumes"]) for i, r in enumerate(pair)))
    if case == "slo":
        return (live["report"].get("app", {}).get("page") is True,
                all(r["clients"] == _traffic(bool(i)) and set(r["report"]) == {"web", "app"} and
                    all(r["report"][name] == dict(allowed=n//100, used=e+s, left=n//100-e-s, page=e+s > n//100)
                        for name, (n, e, s) in r["clients"].items()) for i, r in enumerate(pair)),
                control["report"].get("app", {}).get("page") is False and
                all(r["report"]["web"]["page"] is False for r in pair))
    def preserved(r, late):
        expected = [r["id"]+"-paid", r["id"]+"-packed"] + ([r["id"]+"-late"] if late else [])
        plans = _plans(late)
        return (r["resource_changes"] == plans and plans.get(r["selected"], {}).get("previous_address")
                == "shop_volume.legacy" and r["volume"] == "vol-42" and r["rows"] == expected
                and r["checksum"] == [_digest(expected)] * 2)
    return (all(r["tier"] == 2 for r in pair), preserved(live, False) and preserved(control, True),
            all(r["next_plan"] == [] for r in pair))
