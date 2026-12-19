"""Bounded local child processes. Only fixed code runs, in a per-trial directory."""

import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile


def _launch(task, opts, root, *, at_root=True, interactive=False):
    env = {"SHIFT_ROOT": str(root)} if interactive else {}
    child = subprocess.run(
        [sys.executable, "-IBS", str(Path(__file__).resolve())], check=True,
        cwd=root if at_root else root / "scheduler", env=env, timeout=.5,
        input=json.dumps([task, opts, str(root)]).encode(),
        stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
    )
    return json.loads(child.stdout)


def _summary(opts, root):
    folder = {"fixed": root, "cwd": Path.cwd(), "shell": os.getenv("SHIFT_ROOT")}[opts["path"]]
    if not folder or Path(folder) != root:
        return []
    orders = json.loads((Path(folder) / "orders.json").read_text())
    issued = {}
    for period in ("am", "am", "pm"):
        ids = [row for row in orders if row[0] == period]
        if opts["publish"] == "append":
            ids = issued.get(period, []) + ids
        issued[period] = ids
    return [[p, [row[1] for row in batch], sum(row[2] for row in batch)] for p, batch in issued.items()]


def digest(opts, key, control, log):
    cents = sum(key.encode()) % 90 + 10
    orders = [["am", key+"-1", cents], ["am", key+"-2", 7], ["pm", key+"-3", 9]]
    with tempfile.TemporaryDirectory() as folder:
        root = Path(folder).resolve()
        (root / "scheduler").mkdir()
        journal = root / "orders.json"
        journal.write_text(json.dumps(orders))
        start = journal.read_bytes()
        rows = {}
        for mode, home, shell in [("manual", True, True), ("scheduled", False, False),
                                  ("probe", control, not control)]:
            rows[mode] = _launch("summary", opts, root, at_root=home, interactive=shell)
            log(f"{mode} cwd={'app' if home else 'scheduler'} SHIFT_ROOT={'set' if shell else 'unset'} "
                f"periods={len(rows[mode])}")
        return dict(orders=orders, unchanged=journal.read_bytes() == start, **rows)


def _worker(task, opts, root):
    journal = root / "events"
    saved = journal.read_text().splitlines()
    batch = opts["events"]
    if task == "retry":
        for event in batch:
            if event not in saved or opts["retry"] == "append":
                saved.append(event)
        journal.write_text("".join(item + "\n" for item in saved))
        return dict(worker=os.getpid())

    # Stop at an explicit pipeline boundary, never by racing a timeout.
    staged, pending = [], []
    for event in batch:
        if opts["ack"] == "staged":
            staged.append(event)
        else:
            pending.append(event)
    if opts["phase"] == "checkpoint":
        staged.extend(pending)
        pending.clear()
    late = opts["stop"] == "open"
    if late:
        staged.append("late")
    if opts["stop"] != "discard":
        with journal.open("a") as stream:
            for event in staged:
                stream.write(event + "\n")
            stream.flush()
            os.fsync(stream.fileno())
    return dict(worker=os.getpid(), accepted=batch, pending=len(pending), staged=len(staged), late=late)


def flush(opts, key, control, log):
    phase = "checkpoint" if control else "intake"
    events = [key + suffix for suffix in ("-1", "-2", "-3")]
    with tempfile.TemporaryDirectory() as folder:
        root = Path(folder)
        journal = root / "events"
        journal.touch()
        settings = dict(opts, events=events, phase=phase)
        before = _launch("stop", settings, root)
        stored = journal.read_text().splitlines()
        log(f"stop={phase} pending={before['pending']} staged={before['staged']} committed={len(stored)}")
        after = _launch("retry", settings, root)
        replay = journal.read_text().splitlines()
        log(f"restart records={len(stored)} after_retry={len(replay)}")
        return dict(phase=phase, accepted=before["accepted"], late=before["late"], saved=stored,
                    replay=replay, workers=[before["worker"], after["worker"]])


if __name__ == "__main__":
    task, opts, directory = json.loads(sys.stdin.buffer.readline(2048))
    root = Path(directory)
    print(json.dumps(_summary(opts, root) if task == "summary" else _worker(task, opts, root)))
