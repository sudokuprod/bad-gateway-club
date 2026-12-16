"""Capture only known synthetic probes from a fresh checkout acceptance run."""
import re
import shlex


def _record(client, cid, *command, expected, code=0):
    argv = list(command)
    if argv[0] in ("http", "sockets"):
        argv = ["python", "-I", "/opt/bf/tools.py", *argv]
    result = client.exec(cid, argv)
    # Never publish an unrecognised response, warning or log line.
    output = result.stdout.removesuffix("\n")
    if result.returncode != code or result.stderr or not re.fullmatch(expected, output):
        raise RuntimeError(f"Unexpected checkout replay observation for {command[0]}")
    return {"command": shlex.join(command), "output": output}


def capture(client, cid):
    """Run after startup but before the first check or intervention."""
    request = _record(client, cid, "http", "8080/orders", code=1,
                      expected='HTTP 502 Bad Gateway\n{"error": "Bad Gateway"}')
    config = _record(client, cid, "head", "-n", "3", "proxy.conf", "orders.conf", expected=(
        r"==> proxy\.conf <==\nlisten=8080\n"
        r"(?:upstream=9210\nhost=orders\.local|upstream=9120\nhost=archive\.local)"
        r"\n\n==> orders\.conf <==\nlisten=9120\nhost=orders\.local"))
    if "upstream=9210" in config["output"]:
        failure = r"9210 ConnectionRefusedError \[Errno 111\] Connection refused"
    else:
        failure = r"9120 RemoteDisconnected Remote end closed connection without response"
    # Read the request's two log entries before /health adds another one.
    clock = r"[0-9]{2}:[0-9]{2}:[0-9]{2} "
    log = _record(client, cid, "tail", "-n", "2", "proxy.log", expected=(
        clock + r"GET /orders upstream=127\.0\.0\.1:" + failure + "\n"
        + clock + r'"GET /orders HTTP/1\.1" 502 -'))
    health = _record(client, cid, "http", "8080/health", expected='HTTP 200 OK\n{"service": "proxy"}')
    listeners = _record(client, cid, "sockets", expected=(
        r"  PID  LISTEN(?:\n *[0-9]+  127\.0\.0\.1:(?:8080|9120)){2}"))
    if not all(f":{port}" in listeners["output"] for port in (8080, 9120)):
        raise RuntimeError("Missing checkout replay listener")
    direct = _record(client, cid, "http", "9120/orders", expected=(
        'HTTP 200 OK\n{"service": "orders", "count": 0}'))
    return dict(request=request, health=health, listeners=listeners, log=log, direct=direct, config=config)


def capture_restored(client, cid):
    """Replay one purchase after verify.py has established measured recovery."""
    item = '{"id": "demo-1", "units": 2}'
    create = _record(client, cid, "http", "POST", "8080/orders", item,
                     expected="HTTP 201 Created\n" + re.escape(item))
    read = _record(client, cid, "http", "8080/orders/demo-1", expected="HTTP 200 OK\n" + re.escape(item))
    return {key: create[key] + "\n" + read[key] for key in ("command", "output")}
