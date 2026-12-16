"""One fixed checkout traffic profile. Only numeric client observations leave the lab."""
import fcntl
import http.client
import json
import math
import os
from pathlib import Path
import secrets
import signal
import stat
import tempfile
import time

ROOT = Path("/tmp")
STATE = ".bgc-wave.json"
LOCK = ".bgc-wave.lock"
LIMIT = 4096
PHASES = ("Warmup", "Burst", "Recovery")
PROFILE = (0,) * 2 + (1,) * 8 + (2,) * 2
MAX_US = 30_000_000


def _number(value, maximum):
    return type(value) is int and 0 <= value <= maximum


def public(value):
    """Treat the input as untrusted even when the file has already been checked."""
    if not isinstance(value, dict):
        return None
    at, state, rows = value.get("at"), value.get("state"), value.get("rows")
    if not (_number(at, 2**53 - 1) and at and _number(state, 2)
            and isinstance(rows, list) and len(rows) <= len(PROFILE)
            and (state != 1 or len(rows) == len(PROFILE))):
        return None
    clean, durations = [], []
    passed = 0
    for phase, row in zip(PROFILE, rows):
        if not isinstance(row, dict):
            return None
        post, get = row.get("post"), row.get("get")
        sent, received = row.get("postUs"), row.get("getUs")
        ack, match = row.get("ack"), row.get("match")
        if not (_number(row.get("phase"), 2) and row["phase"] == phase
                and all(_number(code, 599) and (code == 0 or code >= 100) for code in (post, get))
                and _number(sent, MAX_US) and _number(received, MAX_US)
                and type(ack) is bool and type(match) is bool
                and (not ack or post == 201) and (not match or get == 200)):
            return None
        passed += int(ack and match)
        durations.append(sent + received)
        clean.append(dict(phase=phase, post=post, get=get, postUs=sent, getUs=received, ack=ack, match=match))
    p95 = sorted(durations)[math.ceil(.95 * len(clean)) - 1] if clean else None
    return dict(at=at, state=state, rows=clean, passed=passed, p95=p95)


def _save(value):
    # Publish only complete snapshots. No order ID or request body enters this file.
    with tempfile.NamedTemporaryFile(dir=ROOT, prefix=".wave-", delete=False) as out:
        try:
            out.write(json.dumps(value, separators=(",", ":")).encode())
            out.flush()
            os.replace(out.name, ROOT / STATE)
        except BaseException:
            Path(out.name).unlink(missing_ok=True)
            raise


def snapshot():
    """Read the latest snapshot without locks, service traffic or writes."""
    try:
        fd = os.open(ROOT / STATE, os.O_RDONLY | os.O_NONBLOCK | os.O_NOFOLLOW)
        try:
            info = os.fstat(fd)
            # A concurrent replacement can unlink the previously opened snapshot.
            if not stat.S_ISREG(info.st_mode) or info.st_nlink > 1 or info.st_size > LIMIT:
                return None
            raw = os.read(fd, LIMIT + 1)
        finally:
            os.close(fd)
        if len(raw) != info.st_size:
            return None
        result = public(json.loads(raw))
        # Also retire a partial sample if the command was killed without cleanup.
        if result and result["state"] == 0 and time.time_ns() // 1000 - result["at"] > MAX_US:
            result["state"] = 2
        return result
    except (OSError, ValueError, RecursionError):
        return None


def _unique(fields):
    item = dict(fields)
    if len(item) != len(fields):
        raise ValueError("Ambiguous order")
    return item


def _request(order, *, read):
    """Never follow redirects. Even a failed write gets an independent read."""
    started = time.monotonic_ns()
    conn = http.client.HTTPConnection("127.0.0.1", 8080, timeout=1)
    code, ok = 0, False
    try:
        if read:
            conn.request("GET", "/orders/" + order["id"])
        else:
            conn.request("POST", "/orders", json.dumps(order), {"Content-Type": "application/json"})
        response = conn.getresponse()
        if 100 <= response.status <= 599:
            code = response.status
        body = response.read(1025)
        if code == (200 if read else 201) and len(body) <= 1024 and not response.length:
            item = json.loads(body, object_pairs_hook=_unique)
            ok = item == order and type(item["units"]) is int
    except (OSError, ValueError, RecursionError, http.client.HTTPException):
        pass
    finally:
        conn.close()
    return code, ok, min(MAX_US, (time.monotonic_ns() - started) // 1000)


def _exercise(sample):
    print("Wave  /  POST + GET via :8080")
    print(" #   POST  GET   Round trip   Order")
    for n, phase in enumerate(PROFILE):
        if n == 0 or phase != PROFILE[n - 1]:
            print(PHASES[phase])
        order = dict(id=secrets.token_hex(8), sku=secrets.token_hex(3), units=n + 2)
        post, ack, sent = _request(order, read=False)
        get, match, received = _request(order, read=True)
        sample["rows"].append(dict(phase=phase, post=post, get=get, postUs=sent, getUs=received,
                                   ack=ack, match=match))
        if n + 1 == len(PROFILE):
            sample["state"] = 1
        _save(sample)
        outcome = "OK" if ack and match else "No ACK" if not ack else "Read failed"
        print(f"{n + 1:02}   {post or '-':>3}   {get or '-':>3}   {(sent + received) / 1000:7.2f} ms   {outcome}",
              flush=True)
        if n + 1 < len(PROFILE):
            if phase != 1:
                time.sleep(.6)
            elif PROFILE[n + 1] == 2:
                time.sleep(1.2)
    result = public(sample)
    count = result["passed"]
    print(f"{count}/{len(PROFILE)} orders verified")
    print(f"Client p95 {result['p95'] / 1000:.2f} ms per pair")
    print("Run check to verify recovery.")
    return int(count != len(PROFILE))


class _Expired(Exception):
    pass


def _expire(*_):
    raise _Expired()


def run():
    """One foreground process per lab. The deadline bounds incomplete HTTP streams."""
    try:
        fd = os.open(ROOT / LOCK, os.O_RDONLY | os.O_NONBLOCK | os.O_NOFOLLOW | os.O_CREAT, 0o600)
        try:
            info = os.fstat(fd)
            if not stat.S_ISREG(info.st_mode) or info.st_nlink != 1:
                raise OSError("Unusable wave lock")
            fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
            sample = dict(at=time.time_ns() // 1000, state=0, rows=[])
            _save(sample)
            previous = signal.signal(signal.SIGALRM, _expire)
            try:
                signal.alarm(MAX_US // 1_000_000)
                return _exercise(sample)
            except (KeyboardInterrupt, _Expired) as exc:
                sample["state"] = 2
                _save(sample)
                print("Wave interrupted. Results are partial.")
                return 130 if isinstance(exc, KeyboardInterrupt) else 2
            finally:
                signal.alarm(0)
                signal.signal(signal.SIGALRM, previous)
        finally:
            os.close(fd)
    except BlockingIOError:
        print("A wave is already in progress.")
    except OSError:
        print("Wave unavailable. Check temporary storage.")
    return 2
