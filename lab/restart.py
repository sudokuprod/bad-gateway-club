"""Replay a saved configuration on short-lived, separate loopback listeners."""
import ipaddress
import os
import secrets
import select
import signal
import subprocess
import sys
import tempfile
import time
from contextlib import contextmanager, ExitStack
from pathlib import Path


# One shared deadline per batch. Rollout starts five interpreters on one CPU.
STARTUP_SECONDS = {"rollout": 5}
DEFAULT_STARTUP = 3


def _worker(case, role, address):
    # Isolated Python deliberately excludes both the working and script folders.
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    import service

    if not ipaddress.IPv4Address(address).is_loopback or role not in (
            "proxy", "orders", "stock", "neighbor", "delivery", "uploads", "prices",
            "rollout", "papers", "coupon", *service.scenarios.REPLICAS, *service.DRILLS):
        raise ValueError("Invalid cold start target")
    # Bound orphaned workers but leave time for traffic after all listeners bind.
    signal.alarm(STARTUP_SECONDS.get(case, DEFAULT_STARTUP) + 4)
    service.HOST = address
    service.log = lambda *_: None
    app = service.Service(case, role)
    app.apply()
    app.pending = False
    os.write(1, b"R")  # This process read its settings and bound its own socket.
    app.serve()


def _reap(child):
    child.stdout.close()
    child.kill()
    try:
        child.wait(timeout=1)
    except subprocess.TimeoutExpired as exc:
        raise OSError("Cold start worker did not exit") from exc


@contextmanager
def cold_start(case, copies, *, include_folder=False):
    """Run the actual services from snapshots, never the fault initializer."""
    address = "127." + ".".join(str(1 + secrets.randbelow(254)) for _ in range(3))
    children = []
    with tempfile.TemporaryDirectory(dir="/tmp") as folder, ExitStack() as stack:
        deadline = time.monotonic() + STARTUP_SECONDS.get(case, DEFAULT_STARTUP)
        if case == "ledger":
            import recovery
            recovery.stage(Path(folder))
        if case == "papers":
            for name in ("accepted.ndjson", "delivered.ndjson"):
                (Path(folder) / name).touch()
        if case == "rollout":
            from scenarios import REPLICAS
            copies = {**{role: b"" for role in REPLICAS}, **copies}
        for role, data in copies.items():
            path = Path(folder) / (role + ".conf")
            with path.open("xb") as stream:
                stream.write(data)
            child = subprocess.Popen(
                [sys.executable, "-IBS", str(Path(__file__).resolve()), case, role, address],
                cwd=folder, env={"BF_DRAW": os.environ["BF_DRAW"]} if "BF_DRAW" in os.environ else {},
                stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                stderr=subprocess.DEVNULL,
            )
            stack.callback(_reap, child)
            children.append(child)
        for child in children:
            remaining = max(0, deadline - time.monotonic())
            readable, _, _ = select.select([child.stdout], [], [], remaining)
            if not readable:
                raise OSError("Cold start timed out")
            if child.stdout.read(1) != b"R":
                raise OSError("Cold start worker unavailable")
        yield (address, Path(folder)) if include_folder else address
        if any(child.poll() is not None for child in children):
            raise OSError("Cold start worker exited during verification")


if __name__ == "__main__":
    _worker(*sys.argv[1:])
