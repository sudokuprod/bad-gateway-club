"""Small single-threaded services. All requests cross real loopback sockets."""
import http.client
import json
import os
import re
import resource
import signal
import subprocess
import sys
import time
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

from catalog import alternate as second_draw, checkout_draw
import recovery
import advanced
import aiops
import studio
import resilience
import scenarios
import telemetry

DRILLS = {case: module for module in (telemetry, resilience, recovery, advanced, aiops, studio) for case in module.POLICIES}

HOST = "127.0.0.1"
RETURN_RULES = ", ".join(f"rule-{n:03}" for n in range(100))


def log(message):
    print(time.strftime("%H:%M:%S", time.gmtime()), message, flush=True)


def config(role, suffix=".conf"):
    return parse_config(Path(role + suffix).read_text())


def parse_config(text):
    values = {}
    for line in text.splitlines():
        if line.strip() and not line.startswith("#"):
            key, value = line.split("=", 1)
            values[key.strip()] = value.strip()
    return values


def header_budget(opts):
    value = opts.get("header_budget", "4096")
    if not value.isascii() or not value.isdecimal() or not 1 <= int(value) <= 4096:
        raise ValueError("header_budget must be 1..4096 bytes")
    return int(value)


def validate_policy(role, opts):
    if role in DRILLS:
        return DRILLS[role].validate(role, opts)
    scenarios.validate(role, opts)
    if role == "delivery":
        if opts.get("dedupe_by") not in ("attempt", "id", "sku"):
            raise ValueError("use dedupe_by attempt, id or sku")
        if opts.get("retention", "memory") not in ("memory", "last", "none"):
            raise ValueError("use retention memory, last or none")
    if role == "prices" and opts.get("cache") not in ("manual", "off", "invalidate", "write_through", "previous"):
        raise ValueError("use cache manual, off, invalidate or write_through")
    if role == "stock" and opts.get("retain", "all") not in ("all", "latest"):
        raise ValueError("use retain all or latest")
    if role == "uploads" and opts.get("transport", "stream") not in ("stream", "stall"):
        raise ValueError("use transport stream or stall")
    if role == "uploads" and not 1 <= int(opts.get("max_body", 0)) <= 4096:
        raise ValueError("max_body must be 1..4096 bytes")


def enqueue(item):
    # A printer job is a new, private file. Never replace a pending job.
    key = item["id"]
    if not re.fullmatch(r"[A-Za-z0-9_-]{1,48}", key):
        return 400, {"error": "Use 1..48 letters, digits, underscores or hyphens"}
    try:
        folder = os.open("spool", os.O_DIRECTORY | os.O_NOFOLLOW)
        try:
            fd = os.open(key + ".json", os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600, dir_fd=folder)
            with os.fdopen(fd, "w") as stream:
                json.dump(item, stream)
        finally:
            os.close(folder)
    except FileExistsError:
        return 409, {"error": "Job already queued"}
    except OSError as err:
        log(f"cannot create job in spool/: {err}")
        return 503, {"error": "Queue unavailable"}
    return 201, item


def initialize(case):
    Path("notes.md").touch()
    alt = second_draw()
    if case in DRILLS:
        return DRILLS[case].initialize(case)
    if case in ("rollout", "papers", "coupon"):
        return scenarios.initialize(case)
    if case in ("checkout", "returns"):
        if case == "returns":
            settings = "upstream=9120\nhost=orders.local\nheader_budget=" + ("2048\n" if alt else "512\n")
        elif checkout_draw() == 0:
            settings = "upstream=9210\nhost=orders.local\n"
        else:
            settings = "upstream=9120\nhost=archive.local\n"
        Path("proxy.conf").write_text("listen=8080\n" + settings)
        extra = "# Rule headers: single or duplicate\nrules=duplicate\n" if alt and case == "returns" else ""
        Path("orders.conf").write_text("listen=9120\nhost=orders.local\n" + extra)
        return ["orders", "proxy"]
    if case == "rates":
        Path("zone.ini").write_text("area=north\n" if alt else "region=north\n")
        Path("zone.ini").chmod(0o600 if alt else 0)
    if case == "stock":
        Path("neighbor.conf").write_text("listen=" + ("8080" if alt else "8082") + "\n")
        policy = "# Reserve every order: all or latest\nretain=latest\n" if alt else ""
        Path("stock.conf").write_text("listen=8081\n" + policy)
        return ["neighbor", "stock"]
    if case == "queue":
        Path("spool").mkdir(mode=0o700)
        enqueue({"id": "pending", "copies": 3})
        Path("spool").chmod(0o700 if alt else 0o500)
    if case == "uploads":
        sample = {"id": "customs", "form": ""}
        sample["form"] = "x" * (1024 - len(json.dumps(sample)))
        Path("sample.json").write_text(json.dumps(sample))
    port = 8080
    extra = {
        "events": ("pool_size=2\nbuffer_pages=80\n" if alt else "pool_size=80\n") +
                  "# buffer_pages defaults to pool_size. Each retained page is 16 KiB, max 80.\nwrite_events=yes\n",
        "space": "# The expired archive audit.log.1 may be truncated once rotation finishes.\n" if alt else "",
        "queue": "# Target directory: spool or retired\ndirectory=retired\n" if alt else "",
        "uploads": "# Bytes 1..4096. Simulated transport: stream or stall\n" +
                   ("max_body=1024\ntransport=stall\n" if alt else "max_body=512\ntransport=stream\n"),
        "prices": "# Cache: manual, previous, off, invalidate or write_through\ncache=" +
                  ("previous\n" if alt else "manual\n"),
    }.get(case, "")
    if case == "delivery":
        alternate = "BF_DRAW" in os.environ and checkout_draw()
        key, retention = ("id", "none") if alternate else ("attempt", "memory")
        extra = (f"# Duplicate key: attempt, id or sku\ndedupe_by={key}\n"
                 "# Duplicate lookup: memory (recent orders), last (latest dispatch) or none\n"
                 f"retention={retention}\n")
    Path(case + ".conf").write_text(f"listen={port}\n{extra}")
    return [case]


def supervise(case):
    children = []
    for role in initialize(case):
        with open(role + ".log", "ab") as out:
            children.append(subprocess.Popen(
                [sys.executable, "-B", "-s", __file__, case, role],
                stdout=out, stderr=subprocess.STDOUT))
    while True:
        for child in children.copy():
            if child.poll() is not None:
                # A dead service is observable from the remaining shell.
                log(f"{child.args[-1]} exited with {child.returncode}")
                children.remove(child)
        time.sleep(0.2)


class Service:
    def __init__(self, case, role):
        self.case, self.role = case, role
        self.route = "/rollout" if role in scenarios.REPLICAS else "/" + role
        self.turn = 0
        self.inflight = {}
        self.records = {}
        self.last_dispatch = None
        self.cache = {}
        self.hits = 0
        self.server = None
        self.logfile = None
        self.pool = []
        self.buffers = []
        self.pending = True
        self.next_event = 0
        if role == "events":
            resource.setrlimit(resource.RLIMIT_NOFILE, (128, 128))
        signal.signal(signal.SIGHUP, self.refresh)

    def refresh(self, *_):
        self.pending = True

    def apply(self):
        opts = ({"listen": scenarios.REPLICAS[self.role]} if self.role in scenarios.REPLICAS
                else config(self.role))
        validate_policy(self.role, opts)
        port = int(opts["listen"])
        if not 1024 <= port <= 65535:
            raise ValueError("listen must be a port in 1024..65535")
        if self.role in ("proxy", "orders") and not opts["host"].isascii():
            raise ValueError("expected an ASCII host name")
        if self.role == "proxy":
            if not 1024 <= int(opts["upstream"]) <= 65535:
                raise ValueError("upstream must be a port in 1024..65535")
            opts["header_budget"] = header_budget(opts)
        if self.role == "events":
            limit = int(opts["pool_size"])
            if not 0 <= limit <= 80 or opts["write_events"] not in ("yes", "no"):
                raise ValueError("use pool_size 0..80, write_events yes/no")
            pages = int(opts.get("buffer_pages", limit))
            if not 0 <= pages <= 80:
                raise ValueError("use buffer_pages 0..80")
            del self.buffers[pages:]
            for handle in self.pool[limit:]:
                handle.close()
            del self.pool[limit:]
        if self.role == "space":
            previous = self.logfile
            self.logfile = open("audit.log", "ab", buffering=0)
            if previous:
                previous.close()
                log("reopened audit.log")
            else:
                block = b"2026-01-01 export audit entry   " * 32768
                for _ in range(48):
                    self.logfile.write(block)
                if second_draw():
                    os.rename("audit.log", "audit.log.1")
                    log("rotation complete, expired audit.log.1 still allocated")
                else:
                    os.unlink("audit.log")
                    log("rotation complete")
        if not self.server or self.server.server_port != port:
            listener = HTTPServer((HOST, port), Request)
            listener.app = self
            listener.timeout = 0.1
            if self.server:
                self.server.server_close()
            self.server = listener
        self.opts = opts
        self.cache.clear()
        log(f"{self.role} listening on {HOST}:{port} pid={os.getpid()}")

    def event(self, key):
        if self.opts["write_events"] == "yes":
            if len(self.buffers) < int(self.opts.get("buffer_pages", self.opts["pool_size"])):
                self.buffers.append(bytearray(16384))
            stream = open("journal.ndjson", "a")
            stream.write(json.dumps({"id": key}) + "\n")
            stream.flush()
            if len(self.pool) < int(self.opts["pool_size"]):
                self.pool.append(stream)
            else:
                stream.close()

    def serve(self):
        while True:
            if self.pending:
                self.pending = False
                reloading = self.server is not None
                try:
                    self.apply()
                    if reloading:
                        log("reload accepted")
                except (OSError, ValueError, KeyError) as err:
                    if not self.server:
                        raise
                    log(f"reload rejected: {err}")
            if self.role == "events" and time.monotonic() >= self.next_event:
                if not self.next_event:
                    for n in range(28):
                        self.event(f"queue-{n}")
                self.event(f"tick-{time.monotonic_ns()}")
                self.next_event = time.monotonic() + 2
            self.server.handle_request()

    def forward(self, method, path, body):
        port = int(self.opts["upstream"])
        link = http.client.HTTPConnection(HOST, port, timeout=0.5)
        try:
            link.request(method, path, body, {"Host": self.opts["host"]})
            response = link.getresponse()
            # Count field lines and the final CRLF, excluding the status line.
            size = 2 + sum(len(f"{key}: {value}\r\n".encode("latin-1"))
                           for key, value in response.getheaders())
            limit = self.opts["header_budget"]
            if size > limit:
                log(f"{method} {path} upstream_status={response.status} "
                    f"rejected response headers: {size} bytes exceed budget of {limit}")
                response.read(8192)
                return 502, {"error": "Bad Gateway"}
            return response.status, json.loads(response.read(8192))
        except (OSError, ValueError, http.client.HTTPException) as err:
            log(f"{method} {path} upstream={HOST}:{port} {type(err).__name__} {err}")
            return 502, {"error": "Bad Gateway"}
        finally:
            link.close()

    def dispatch(self, item):
        field = self.opts["dedupe_by"]
        value = item.get(field, item["id"])
        retention = self.opts.get("retention", "memory")
        # Shipping receipts and the retry lookup have different lifetimes.
        candidates = self.records.values()
        if retention == "none":
            candidates = ()
        elif retention == "last":
            candidates = [self.records[self.last_dispatch]] if self.last_dispatch in self.records else ()
        for previous in candidates:
            if previous.get(field, previous["id"]) == value:
                log(f"duplicate {field}={value!r} · shipment skipped")
                if previous["id"] != item["id"]:
                    return 409, {"error": "Duplicate key belongs to a different order"}
                return 200, previous
        try:
            fd = os.open("dispatch.ndjson", os.O_WRONLY | os.O_CREAT | os.O_APPEND |
                         os.O_NOFOLLOW | os.O_NONBLOCK, 0o600)
            with os.fdopen(fd, "a") as stream:
                stream.write(json.dumps(item) + "\n")
        except OSError as err:
            log(f"cannot dispatch shipment: {err}")
            return 503, {"error": "Dispatch unavailable"}
        self.last_dispatch = item["id"]
        log(f"sent shipment for id={item['id']!r} using {field}={value!r} retention={retention}")
        return 201, item

    def price(self, key):
        if key in self.cache:
            self.hits += 1
            item = self.cache[key]
            source = "cache"
        else:
            item = self.records[key]
            source = "catalog"
            if self.opts["cache"] != "off":
                self.cache[key] = item
        log(f"read id={key!r} cents={item.get('cents')!r} source={source}")
        return item

    def handle(self, method, path, body, host):
        if path == "/health":
            return 200, {"service": self.role}
        if self.role == "proxy":
            return self.forward(method, path, body)
        if self.role in DRILLS:
            return DRILLS[self.role].handle(self, method, path, body, HOST, log)
        if self.role == "orders" and not (host == self.opts["host"] or host.startswith(HOST + ":")):
            log(f"rejected virtual host {host!r}, closing before response")
            return None
        status = {"service": self.role, "count": len(self.records)}
        if self.role == "rollout" and (method == "POST" or path != self.route):
            return scenarios.route(self, method, path, body, HOST, log)
        if self.role == "papers":
            status["pending"] = len(self.inflight)
        if self.role == "coupon":
            status["offset_hours"] = scenarios.STORES
        if self.role == "prices":
            status["cache_hits"] = self.hits
        if self.role == "queue" and method == "GET" and path == self.route:
            status["count"] = sum(1 for _ in Path("spool").glob("*.json"))
        if self.role == "rates":
            try:
                status["region"] = config("zone", ".ini")["region"]
            except (OSError, KeyError, ValueError) as err:
                log(f"region unavailable: {err}")
                return 503, {"error": "Region unavailable"}
        if self.role == "events":
            status["open_fds"] = len(os.listdir("/proc/self/fd")) - 1
            status["retained_kib"] = sum(map(len, self.buffers)) // 1024
            if (method == "GET" and path == self.route and
                    (status["open_fds"] > 20 or status["retained_kib"] > 240)):
                return 503, status
        if method == "GET" and path == self.route:
            return 200, status
        if method == "GET" and path.startswith(self.route + "/"):
            key = path[len(self.route) + 1:]
            if key in self.records:
                return 200, self.price(key) if self.role == "prices" else self.records[key]
        if method == "POST" and path == self.route:
            if self.role == "uploads" and self.opts.get("transport") == "stall" and len(body) >= 1024:
                log(f"simulated transport stall after 768 of {len(body)} bytes, upstream not reached")
                return 504, {"error": "Simulated transport timeout", "received": 768}
            if self.role == "uploads" and len(body) > int(self.opts["max_body"]):
                log(f"rejected body of {len(body)} bytes · limit={self.opts['max_body']}")
                return 413, {"error": "Payload too large"}
            try:
                item = json.loads(body)
                if not isinstance(item, dict) or not isinstance(item.get("id"), str):
                    raise ValueError()
            except ValueError:
                return 400, {"error": "Supply a JSON object with a string id"}
            key = item["id"]
            if self.role == "papers":
                return scenarios.documents(item, self, log)
            if self.role == "coupon":
                return scenarios.discount(item, self.opts, log)
            if self.role == "delivery":
                result = self.dispatch(item)
                if result[0] != 201:
                    return result
            if self.role == "queue":
                if self.opts.get("directory", "spool") != "spool":
                    log("cannot create job in retired/: No such directory")
                    return 503, {"error": "Queue unavailable"}
                result = enqueue(item)
                if result[0] != 201:
                    return result
            if self.role == "prices":
                log(f"catalog write id={key!r} cents={item.get('cents')!r}")
                if self.opts["cache"] == "previous" and key in self.records:
                    self.cache[key] = self.records[key]
                    log(f"refresh before write id={key!r} old_cents={self.records[key].get('cents')}")
                if self.opts["cache"] == "invalidate":
                    self.cache.pop(key, None)
                elif self.opts["cache"] == "write_through":
                    self.cache[key] = item
            if self.role == "events":
                self.event(key)
            if self.role == "space":
                self.logfile.write((json.dumps(item) + "\n").encode())
            if self.role == "stock" and self.opts.get("retain") == "latest":
                self.records.clear()
            self.records[key] = item
            if len(self.records) > 1024:
                oldest = next(iter(self.records))
                self.records.pop(oldest)
                self.cache.pop(oldest, None)
            return 201, item
        return 404, {"error": "Not found"}


class Request(BaseHTTPRequestHandler):
    def setup(self):
        super().setup()
        self.connection.settimeout(1)

    def do_GET(self):
        # Record completed calls only on the primary sandbox listeners. Cold checks
        # run on other loopback addresses with separate, disposable process trees.
        if HOST != "127.0.0.1" or os.getppid() != 1 or __file__ != "/opt/bf/service.py":
            return self._respond()
        import pulse
        started = time.monotonic_ns()
        status = 0
        try:
            status = self._respond() or 0
        finally:
            pulse.record(self.server.app, self.command, self.path, status, time.monotonic_ns() - started)

    def _respond(self):
        size = int(self.headers.get("Content-Length", 0))
        if not 0 <= size <= 4096:
            self.send_error(413)
            return 413
        result = self.server.app.handle(self.command, self.path, self.rfile.read(size),
                                        self.headers.get("Host", ""))
        if result is None:
            return
        status, value = result
        data = json.dumps(value).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        if self.server.app.case == "returns" and self.server.app.role == "orders" and self.path != "/health":
            self.send_header("X-Return-Rules", RETURN_RULES)
            if self.server.app.opts.get("rules") == "duplicate":
                self.send_header("X-Return-Rules", RETURN_RULES)
                log("duplicate rules appended to response")
        self.end_headers()
        self.wfile.write(data)
        return status

    do_POST = do_GET

    def log_message(self, fmt, *args):
        log(fmt % args)


if __name__ == "__main__":
    if len(sys.argv) == 2:
        supervise(sys.argv[1])
    else:
        Service(*sys.argv[1:]).serve()
