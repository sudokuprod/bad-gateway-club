"""Run a warehouse transaction twice with an actual change of worker PID.

Only this module runs as a child. Requests never specify programs, paths, flags
or addresses. Each experiment has its own temporary directory.
"""
import json
import os
from pathlib import Path
import stat
import subprocess
import sys
import tempfile


def _journal(path):
    fd = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
    try:
        info = os.fstat(fd)
        if not stat.S_ISREG(info.st_mode) or info.st_nlink != 1 or info.st_size > 4096:
            raise ValueError("Unexpected warehouse journal")
        data = os.read(fd, 4097)
        if len(data) != info.st_size:
            raise ValueError("Warehouse journal changed during read")
        return data
    finally:
        os.close(fd)


def _worker():
    data = json.loads(sys.stdin.buffer.readline(2048))
    # Memory never crosses the worker boundary. In durable mode replay the
    # warehouse's own journal, including the record saved before the lost reply.
    cache = []
    if data["journal"] == "durable":
        cache = [json.loads(line) for line in _journal("warehouse.ndjson").splitlines()]
    lookup = data["identify"]
    responses = []
    for order in data["batch"]:
        previous = next((entry for entry in cache if entry[lookup] == order[lookup]), None)
        if previous is None:
            previous = dict(order, worker=os.getpid(), ticket="ack-" + order["attempt"])
            fd = os.open("warehouse.ndjson", os.O_WRONLY | os.O_APPEND | os.O_NOFOLLOW | os.O_NONBLOCK)
            with os.fdopen(fd, "wb") as stream:
                stream.write((json.dumps(previous) + "\n").encode())
                stream.flush()
                os.fsync(stream.fileno())
            cache.append(previous)
        if data["interrupt"]:
            os._exit(75)  # Simulated failure before the buyer receives any acknowledgement.
        responses.append(previous["ticket"])
    print(json.dumps(dict(worker=os.getpid(), receipts=responses)))


def _launch(folder, opts, batch, interrupt):
    record = dict(batch=batch, identify=opts["identify"], journal=opts["journal"], interrupt=interrupt)
    child = subprocess.run(
        [sys.executable, "-IBS", str(Path(__file__).resolve())],
        cwd=folder, env={}, input=json.dumps(record).encode(),
        stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, timeout=.5,
    )
    if child.returncode != (75 if interrupt else 0):
        raise ValueError("Unexpected warehouse worker exit")
    if not interrupt:
        return json.loads(child.stdout)
    if child.stdout:
        raise ValueError("A reply escaped the interruption")


def receipt(opts, key, control, log):
    first = dict(order=key + "-A", attempt=key + "-1", sku="tea")
    other = dict(order=key + "-B", attempt=key + "-3", sku="tea")
    retry = dict(first, attempt=key + "-2")
    batch = [other, retry] if control else [retry, other]
    with tempfile.TemporaryDirectory() as root:
        path = Path(root) / "warehouse.ndjson"
        path.touch(mode=0o600)
        _launch(root, opts, [first], True)
        before = _journal(path)
        reply = _launch(root, opts, batch, False)
        after = _journal(path)
    if not before:
        raise ValueError("Missing or unreadable warehouse journal")
    original = json.loads(before)
    entries = [json.loads(line) for line in after.splitlines()]
    log(f"worker={original['worker']} order={first['order']} attempt={first['attempt']} "
        f"ticket={original['ticket']} reply=lost exit=75")
    log(f"worker={reply['worker']} index={opts['identify']} source={opts['journal']} "
        f"attempts={[order['attempt'] for order in batch]} receipts={reply['receipts']}")
    return dict(workers=[original["worker"], reply["worker"]], preserved=after.startswith(before),
                warehouse=[r["order"] for r in entries], tickets=[r["ticket"] for r in entries],
                requests=[r["order"] for r in batch], receipts=reply["receipts"])


if __name__ == "__main__":
    _worker()
