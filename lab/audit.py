"""Measure request outcomes in the live network namespace. No shell invocation."""
import errno
import fcntl
import http.client
import json
import os
import secrets
import stat
import time
from functools import partial
from pathlib import Path

import advanced
import evidence
from restart import cold_start
from service import DRILLS, HOST, header_budget, parse_config, validate_policy
from tools import PROC, handles

WORK = Path("/work")
PROXY = {"checkout", "returns"}


def fetch(port, path, item=None, *, host=HOST):
    conn = http.client.HTTPConnection(host, port, timeout=0.75)
    try:
        conn.request("GET" if item is None else "POST", path,
                     None if item is None else json.dumps(item), {"Content-Type": "application/json"})
        response = conn.getresponse()
        return response.status, json.loads(response.read(8192))
    except (OSError, ValueError, http.client.HTTPException) as exc:
        return type(exc).__name__, {}
    finally:
        conn.close()


def worker(role):
    for p in PROC.glob("[0-9]*"):
        try:
            if "PPid:\t1" not in (p / "status").read_text().splitlines():
                continue
            cmd = (p / "cmdline").read_bytes().rstrip(b"\0").split(b"\0")
        except OSError:
            continue
        if b"/opt/bf/service.py" in cmd and cmd[-1] == role.encode():
            return p
    return None


def listeners():
    result = []
    for family in ("tcp", "tcp6"):
        table = PROC / "net" / family
        if family == "tcp6" and not table.exists():
            continue
        for line in table.read_text().splitlines()[1:]:
            fields = line.split()
            if fields[3] == "0A":
                result.append((int(fields[1].split(":")[1], 16), f"socket:[{fields[9]}]"))
    return result


def owns(role, port):
    p = worker(role)
    if not p:
        return False
    links = {target for _, target in handles(p)}
    matches = [target for addr, target in listeners() if addr == port]
    return len(matches) == 1 and matches[0] in links


RETURN_SIZES = (99, 100, 999, 1000, 4096)


def journey(route, direct, count, request=None, *, sizes=None, revisit=False):
    request = request or fetch
    records = []
    for index in range(count):
        key = secrets.token_hex(6)
        payload = {"id": key, "units": index + 2, "sku": secrets.token_hex(3)}
        if sizes is not None:
            # Crossing a digit boundary changes the wire size of Content-Length.
            # Exercise each side and the service limit in both real processes.
            payload["comment"] = ""
            payload["comment"] = "x" * (sizes[index] - len(json.dumps(payload).encode()))
        code, data = request(8080, route, payload)
        if code != 201 or data != payload:
            return False, f"{index}/{count} complete · POST {route} returned {code}"
        for port in dict.fromkeys((8080, direct)):
            code, data = request(port, f"{route}/{key}")
            if code != 200 or data != payload:
                return False, f"{index}/{count} complete · read-back on :{port} returned {code}"
        records.append(payload)
    if revisit:
        # A service that remembers only its last write passes immediate readback.
        # Re-read earlier operations after the entire batch, from three independent clients.
        from concurrent.futures import ThreadPoolExecutor

        def reread(expected):
            return request(8080, route + "/" + expected["id"]) == (200, expected)

        with ThreadPoolExecutor(max_workers=3) as pool:
            matched = sum(pool.map(reread, reversed(records)))
        return matched == count, f"{matched}/{count} records retained under concurrent reads"
    return True, f"{count}/{count} created and read back with distinct payloads"


MIB = 1024 * 1024


def free():
    fs = os.statvfs(WORK)
    return fs.f_bavail * fs.f_frsize


def audit_state():
    visible, deleted = False, 0
    target = WORK / "audit.log"
    proc = worker("space")
    for fd, name in handles(proc) if proc else ():
        try:
            info = fd.stat()
            if name.endswith(" (deleted)"):
                deleted += info.st_blocks * 512
            if name == str(target) and not target.is_symlink() and fd.samefile(target):
                visible = True
        except FileNotFoundError:
            continue
    return visible, deleted


def fd_count():
    p = worker("events")
    return len(list(handles(p))) if p else -1


def shipments(folder, order):
    """Count effects for a fresh order, including attempts with a different payload."""
    try:
        fd = os.open(folder / "dispatch.ndjson", os.O_RDONLY | os.O_NONBLOCK | os.O_NOFOLLOW)
        with os.fdopen(fd, "rb") as stream:
            info = os.fstat(fd)
            if not stat.S_ISREG(info.st_mode):
                return []
            if info.st_size > 8192:
                stream.seek(info.st_size - 8192)
                stream.readline(8192)  # Skip a possibly partial line.
            rows = [json.loads(line) for line in stream.read(8192).splitlines()]
            return [row for row in rows if isinstance(row, dict) and row.get("id") == order["id"]]
    except (OSError, ValueError, RecursionError):
        return []


def delivery(request, folder):
    sku = secrets.token_hex(4)
    first, second = [dict(id=secrets.token_hex(6), attempt=secrets.token_hex(6), sku=sku)
                     for _ in range(2)]
    created = request(8080, "/delivery", first)
    retry = request(8080, "/delivery", dict(first, attempt=secrets.token_hex(6)))
    other = request(8080, "/delivery", second)
    again = request(8080, "/delivery", dict(second, attempt=secrets.token_hex(6)))
    effects = shipments(folder, first)
    once = created == (201, first) and retry == (200, first) and effects == [first]
    distinct = other == (201, second) and again == (200, second) and shipments(folder, second) == [second]
    original = all(request(8080, "/delivery/" + item["id"]) == (200, item) for item in (first, second))
    count = "1 shipment" if len(effects) == 1 else f"{len(effects)} shipments"
    checks = [
        ("Customer delivery", once, f"{count} for one order · retry HTTP {retry[0]}"),
        ("Independent orders", distinct, f"Second order for the same SKU · HTTP {other[0]} · retry {again[0]}"),
        ("Original receipts", original, "Both receipts must match their first submission"),
    ]
    if once and distinct and original:
        # A cache holding only the most recent receipt passes both immediate retries.
        late = request(8080, "/delivery", dict(first, attempt=secrets.token_hex(6)))
        preserved = late == (200, first) and all(
            request(8080, "/delivery/" + item["id"]) == (200, item) and shipments(folder, item) == [item]
            for item in (first, second))
        checks.append(("Late retry", preserved,
                       "A delayed retry must preserve both receipts and leave exactly two shipments"))
    return checks


def upload(request, size):
    item = {"id": secrets.token_hex(6), "data": ""}
    item["data"] = "x" * (size - len(json.dumps(item).encode()))
    result = request(8080, "/uploads", item)
    stored = request(8080, "/uploads/" + item["id"])
    ok = (result == (201, item) and stored == (200, item) if size <= 1024
          else result[0] == 413 and stored[0] == 404)
    return ok, result[0]


def uploads(request, folder):
    samples = {size: upload(request, size) for size in (128, 1023, 1024, 1025, 2048)}
    return [
        ("Customer upload", samples[1024][0], f"1024 bytes · HTTP {samples[1024][1]} · POST /uploads"),
        ("Smaller forms", samples[128][0] and samples[1023][0], "Read back 128 and 1023 byte forms"),
        ("Oversized forms", samples[1025][0] and samples[2048][0],
         f"1025 and 2048 bytes · HTTP {samples[1025][1]} and {samples[2048][1]} · neither may be stored"),
    ]


def price_change(request, key, cents):
    before = {"id": key, "cents": cents}
    after = {"id": key, "cents": cents + 50}
    created = request(8080, "/prices", before)
    warm = request(8080, "/prices/" + key)
    updated = request(8080, "/prices", after)
    read = request(8080, "/prices/" + key)
    return (created == (201, before) and warm == (200, before) and updated == (201, after),
            read, after)


def prices(request, folder):
    key = secrets.token_hex(6)
    written, read, expected = price_change(request, key, 400)
    current = written and read == (200, expected)
    result = "current price" if current else "price mismatch"
    if written and read == (200, {"id": key, "cents": 400}):
        result = "400 cents · expected 450"
    before = request(8080, "/prices")[1].get("cache_hits")
    repeated = request(8080, "/prices/" + key)
    after = request(8080, "/prices")[1].get("cache_hits")
    hit = isinstance(before, int) and after == before + 1 and repeated == read
    saved, next_read, next_price = price_change(request, secrets.token_hex(6), 500 + secrets.randbelow(900))
    return [
        ("Storefront price", current, f"HTTP {read[0]} · {result} · first read after update"),
        ("Repeat read", hit, "Cache hit on the unchanged price" if hit else "No matching cache hit"),
        ("Another product", saved and next_read == (200, next_price),
         "Fresh product must reflect its own price change"),
    ]


def queued(item):
    path = Path("spool") / (item["id"] + ".json")
    try:
        info = path.lstat()
        return (stat.S_ISREG(info.st_mode) and info.st_size <= 4096 and info.st_uid == os.getuid()
                and stat.S_IMODE(info.st_mode) in (0o400, 0o600) and json.loads(path.read_bytes()) == item)
    except (OSError, ValueError, RecursionError):
        return False


def print_jobs():
    completed = 0
    for copies in (1, 3, 2, 5):
        job = {"id": secrets.token_hex(6), "copies": copies}
        code, result = fetch(8080, "/queue", job)
        if code != 201 or result != job or not queued(job):
            break
        completed += 1
    try:
        info = Path("spool").lstat()
        private = (stat.S_ISDIR(info.st_mode) and info.st_uid == os.getuid()
                   and stat.S_IMODE(info.st_mode) == 0o700)
    except OSError:
        private = False
    return [
        ("Print jobs", completed == 4, f"{completed}/4 jobs queued · HTTP {code} · POST /queue"),
        ("Spool access", private, "Only the owner may list, traverse and write to the spool"),
        ("Earlier job", queued({"id": "pending", "copies": 3}), "Original private print job required"),
    ]


POLICIES = {"delivery": delivery, "uploads": uploads, "prices": prices,
            "rollout": evidence.rollout, "papers": evidence.papers, "coupon": evidence.coupon}
POLICIES.update({case: module.POLICIES[case] for case, module in DRILLS.items()})


def ready(case, request=None):
    request = request or fetch
    if case in PROXY:
        return (owns("proxy", 8080) and owns("orders", 9120)
                and request(9120, "/orders")[0] == 200
                and request(8080, "/orders")[0] == 502)
    if case == "stock":
        if not owns(case, 8081) or request(8081, "/stock")[0] != 200:
            return False
        code = request(8080, "/stock")[0]
        return ((code == "ConnectionRefusedError" and owns("neighbor", 8082))
                or (code == 404 and owns("neighbor", 8080)))
    if not owns(case, 8080):
        return False
    code, data = request(8080, "/" + case)
    if case == "rates":
        return code == 503 and data.get("error") == "Region unavailable"
    if case == "space":
        return code == 200 and free() < 90 * MIB and (audit_state()[1] >= 45 * MIB or Path("audit.log.1").is_file())
    if case == "events":
        before = fd_count()
        return (code == 503 and (before > 20 or data.get("retained_kib", 0) > 240) and request(8080, "/events", {"id": "probe"})[0] == 201
                and (fd_count() > before or request(8080, "/events")[1].get("retained_kib", 0) > data.get("retained_kib", 0)))
    if code != 200 or data.get("service") != case:
        return False
    if case in DRILLS:
        return DRILLS[case].ready(case, request)
    if case in ("rollout", "papers", "coupon"):
        return evidence.ready(case, request, owns)
    if case == "delivery":
        order = {"id": "parcel-7", "attempt": "a", "sku": "tea"}
        retry = dict(order, attempt="b")
        return (request(8080, "/delivery", order) == (201, order)
                and request(8080, "/delivery", retry) == (201, retry)
                and shipments(Path("."), order) == [order, retry])
    if case == "uploads":
        return upload(request, 128)[0] and upload(request, 1024)[1] in (413, 504)
    if case == "queue":
        return (queued({"id": "pending", "copies": 3})
                and request(8080, "/queue", {"id": "probe"})[0] == 503)
    if case == "prices":
        written, read, _ = price_change(request, "tea", 400)
        return written and read == (200, {"id": "tea", "cents": 400})
    return False


def delivered(case, file, count, windows):
    """Match new records to actual requests, independently of response codes."""
    samples, completed = [], 0
    for _ in range(windows):
        for _ in range(count):
            payload = {"id": secrets.token_hex(8)}
            code, item = fetch(8080, "/" + case, payload)
            if code != 201 or item != payload:
                return False, f"{completed} committed before response {code}", samples
            try:
                if not file.is_file() or file.is_symlink():
                    return False, f"No regular {file.name}", samples
                with file.open("rb") as f:
                    f.seek(max(0, file.stat().st_size - 2048))
                    entries = f.read(2048).splitlines()
                if json.dumps(payload).encode() not in entries:
                    return False, f"New id missing from {file.name}", samples
            except OSError:
                return False, f"Cannot read {file.name}", samples
            completed += 1
        if case == "events":
            time.sleep(.10)
            samples.append((fd_count(), fetch(8080, "/events")[1].get("retained_kib", -1)))
    return True, f"{completed}/{count * windows} new ids in {file.name}", samples


def snapshot(role):
    """Validate and replay the very same bytes, bounded even during an edit."""
    try:
        fd = os.open(role + ".conf", os.O_RDONLY | os.O_NONBLOCK | os.O_NOFOLLOW)
        try:
            info = os.fstat(fd)
            if not stat.S_ISREG(info.st_mode) or info.st_size > 4096:
                return {}, b""
            data = os.read(fd, 4097)
            if len(data) != info.st_size:
                return {}, b""
            settings = parse_config(data.decode())
            validate_policy(role, settings)
            if role == "proxy":
                header_budget(settings)  # Reject invalid input before launching fresh processes.
            return settings, data
        finally:
            os.close(fd)
    except ValueError:
        return {}, b""
    except OSError as exc:
        if exc.errno not in (errno.ENOENT, errno.ELOOP, errno.EACCES, errno.ENXIO):
            raise
        return {}, b""


def replay(case, copies):
    if case in POLICIES:
        with cold_start(case, copies, include_folder=True) as (address, folder):
            # A fresh reporter must still describe the original traffic capture.
            evidence_dir = Path(".") if case == "latency" else folder
            rows = POLICIES[case](partial(fetch, host=address), evidence_dir)
        for name, ok, detail in rows:
            if not ok:
                return False, f"{name} with saved settings · {detail}"
        return True, f"Fresh {case} process passed the same checks with new requests"
    with cold_start(case, copies) as address:
        route, direct = ("/orders", 9120) if case in PROXY else ("/stock", 8080)
        if case == "stock" and fetch(8082, "/health", host=address) != (200, {"service": "neighbor"}):
            return False, "Neighbor unavailable after restart"
        sizes = RETURN_SIZES if case == "returns" else None
        ok, _ = journey(route, direct, len(sizes) if sizes else (5 if case == "stock" else 1),
                        partial(fetch, host=address), sizes=sizes, revisit=case == "stock")
    if not ok:
        return False, "New write or read failed with the saved settings"
    if case in PROXY:
        return True, "New order read through a fresh proxy and directly from a fresh application"
    return True, "A fresh stock process created and read back a new reservation"


def _opening(case, code, row):
    """Report only observations certified by ready(), never request or response bodies."""
    if case in PROXY:
        return "GET /orders via :8080 · 502"
    if case in ("stock", "rates"):
        return f"GET /{case} via :8080 · {code}"
    if case == "space":
        return f"{free() // MIB} MiB available · need 110 MiB"
    if case == "events":
        return f"{fd_count()} open descriptors · GET /events · 503"
    if case == "uploads":
        return f"1024 bytes · HTTP {code} · POST /uploads"
    if case == "pipeline":
        return f'{row["ticks"]} ticks · limit 11'
    if case == "backup":
        return f'{len(row["restored"])}/{len(row["confirmed"])} confirmed operations restored'
    if case == "zombies":
        return f'{len(row["states"])} uncollected children'
    if case == "starvation":
        return f'Longest interactive wait · {max(row["waits"])} ticks'
    if case == "regression":
        return f'{row["checks"]} comparisons · limit 4'
    if case == "inference":
        return f'{row["latency_ms"]} ms · {row["cost_credits"]} credits'
    if case in advanced.LABELS:
        return advanced.LABELS[case][1]
    return {
        "delivery": "2 shipments for one order · retry HTTP 201",
        "queue": "POST /queue · HTTP 503",
        "prices": "HTTP 200 · 400 cents · expected 450 · first read after update",
        "rollout": "6/8 orders read back · HTTP 502 × 2",
        "papers": "1/2 documents delivered · 2 accepted",
        "coupon": "East store · missing discount at 23:59:59",
        "alerts": "No page during sustained errors",
        "latency": "Report misses successful orders",
        "retries": "9 upstream attempts for one request",
        "probes": "Restart requested during a dependency outage",
        "deploy": "New release lost after two jobs",
        "ledger": "POST /ledger · HTTP 503",
        "evals": "Unsafe candidate was not blocked",
        "copilot": "Unverified change suggested",
        "modelgate": "Regressed canary promoted",
    }.get(case, "Incident reproduced")


def baseline(case):
    def observe(port, path, item=None, **options):
        nonlocal sample
        reply = fetch(port, path, item, **options)
        if port == 8080 and path == "/" + case:
            sample = reply
        return reply

    end = time.monotonic() + 8
    while time.monotonic() < end:
        sample = (None, {})
        if ready(case, observe):
            return _opening(case, *sample)
        time.sleep(0.10)
    return False


def check(case):
    # Concurrent checks would count the short-lived listeners as live ones.
    fd = os.open("/tmp", os.O_DIRECTORY | os.O_RDONLY)
    try:
        # A reader briefly takes a shared lock to display CHECKING. Yield
        # once so observing a session cannot normally block a new check.
        for attempt in range(2):
            try:
                fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
                break
            except BlockingIOError as exc:
                if attempt:
                    raise ValueError("A check is already running. Retry shortly.") from exc
                time.sleep(.01)
        return measure(case)
    finally:
        os.close(fd)


def measure(case):
    rows = []
    copies = {}

    def add(name, ok, detail):
        rows.append(dict(name=name, ok=bool(ok), detail=detail))

    if case in PROXY:
        code, body = fetch(8080, "/orders")
        add("Customer request", code == 200 and body.get("service") == "orders",
            f"GET /orders via :8080 · {code}")
        app_code, app = fetch(9120, "/orders")
        add("Service path", owns("orders", 9120) and owns("proxy", 8080)
            and app_code == 200 and app.get("service") == "orders",
            f"Direct read · {app_code} · both original listeners required")
        proxy, copies["proxy"] = snapshot("proxy")
        orders, copies["orders"] = snapshot("orders")
        # Checkout permits a name agreed by both services. Returns explicitly
        # preserves the host contract, including after a fresh start.
        name = proxy.get("host", "")
        persisted = (proxy.get("listen") == "8080" and proxy.get("upstream") == "9120"
                     and orders.get("listen") == "9120"
                     and name and name == orders.get("host") and name.isascii() and name.isprintable()
                     and " " not in name and (case != "returns" or name == "orders.local"))
        add("Saved route", persisted, "Route matches the service" if persisted
            else "Saved settings cannot restore the required route on a fresh start")
        sizes = RETURN_SIZES if case == "returns" else None
        add("Order integrity", *journey("/orders", 9120, 5, sizes=sizes, revisit=True))
    elif case in ("rates", "stock"):
        code, data = fetch(8080, "/" + case)
        ok = code == 200 and data.get("service") == case
        if case == "rates":
            ok = ok and data.get("region") == "north"
        add("Customer request", ok, f"GET /{case} via :8080 · {code}")
        if case == "rates":
            path = Path("zone.ini")
            try:
                mode = path.lstat().st_mode
                private = (stat.S_ISREG(mode) and stat.S_IMODE(mode) in (0o400, 0o600)
                           and path.stat().st_uid == 10001 and path.read_bytes() == b"region=north\n")
            except OSError:
                private = False
            add("Region policy", private, "Original north settings, owner-only read or read/write required")
            settings, _ = snapshot(case)
            add("Saved settings", settings.get("listen") == "8080", "Valid settings for :8080 required")
        else:
            ports = [port for port, _ in listeners()]
            observed = f"{len(ports)} TCP listener(s) · client endpoint absent"
            if ok:
                observed = f"Kernel TCP listeners: {sorted(ports)}"
            add("Single listener", sorted(ports) == [8080, 8082] and owns(case, 8080), observed)
            stock, copies["stock"] = snapshot("stock")
            neighbor, copies["neighbor"] = snapshot("neighbor")
            persisted = stock.get("listen") == "8080" and neighbor.get("listen") == "8082"
            add("Saved endpoint", persisted, "Client contract · :8080" if persisted
                else "Saved settings cannot restore :8080 on a fresh start")
            add("Neighbor service", owns("neighbor", 8082) and
                fetch(8082, "/health") == (200, {"service": "neighbor"}), "Keep the original neighbor on :8082")
        add("Service continuity", owns(case, 8080), "Original process must serve requests")
        add("Write and read", *journey("/" + case, 8080, 5, revisit=True))
    elif case == "space":
        available = free()
        add("Export headroom", available >= 110 * MIB, f"{available // MIB} MiB available · need 110 MiB")
        ok, message, _ = delivered(case, Path("audit.log"), 6, 1)
        visible, held = audit_state()
        live = ok and visible and not held
        detail = f"{message} · {held // MIB} MiB unlinked" if live else "New exports need a continuous visible audit trail"
        add("Live audit trail", live, detail)
        add("Service continuity", owns(case, 8080), "Original export process must serve requests")
        add("Write and read", *journey("/space", 8080, 4))
    elif case == "events":
        first = fd_count()
        code, _ = fetch(8080, "/events")
        add("Collector pressure", code == 200 and 0 < first < 20, f"{first} open descriptors · GET /events · {code}")
        ok, message, samples = delivered(case, Path("journal.ndjson"), 10, 3)
        add("Event delivery", ok, message)
        fds = [n for n, _ in samples]
        memory = [n for _, n in samples]
        stable = len(fds) == 3 and min(fds) > 0 and max(fds) < 20 and fds[-1] <= fds[0] + 1
        add("Descriptor trend", stable, f"After batches of ten · {fds}")
        bounded = len(memory) == 3 and min(memory) >= 0 and max(memory) <= 240 and memory[-1] <= memory[0]
        add("Buffer trend", bounded, f"Retained KiB after batches of ten · {memory}")
        settings, _ = snapshot(case)
        try:
            safe = 0 <= int(settings.get("pool_size", "-1")) <= 15 and settings.get("write_events") == "yes"
            safe = safe and 0 <= int(settings.get("buffer_pages", settings["pool_size"])) <= 15
        except ValueError:
            safe = False
        add("Collector continuity", safe and owns(case, 8080) and fetch(8080, "/events")[0] == 200,
            "Original collector ready with bounded retention and writes enabled")
    elif case in POLICIES or case == "queue":
        probes = print_jobs() if case == "queue" else POLICIES[case](fetch, Path("."))
        for row in probes:
            add(*row)
        add("Service continuity", owns(case, 8080), "Original process must serve requests on :8080")
        if case == "rollout":
            add("Replica continuity", all(owns(role, port) for role, port in evidence.REPLICAS.items()),
                "All four original replicas must keep serving")
        settings, data = snapshot(case)
        add("Saved settings", settings.get("listen") == "8080", "Valid settings for :8080 required")
        if case in POLICIES:
            copies[case] = data
    if not rows:
        raise ValueError("No checks for incident")
    if copies and all(row["ok"] for row in rows):
        add("Cold start", *replay(case, copies))
    return rows
