"""Small incident tools for an isolated Linux shell, backed by HTTP and procfs."""

import argparse
import contextlib
import http.client
import json
import os
import socket
import stat
import struct
import sys
from pathlib import Path
from urllib.parse import urlsplit

PROC = Path("/proc")
LIMIT = 64 * 1024
LAB_ROUTES = ("receipt", "billing", "drain", "backlog", "clients", "cutover", "storage", "writers",
             "profile", "report", "canary", "rollback", "inference", "evals", "copilot", "modelgate",
             "storefront", "blindspot", "digest", "flush",
             "slowquery", "regression", "artifact", "pipeline", "backup", "zombies", "starvation", "oom", "readonly", "slo", "tfplan", "studio")


def visible(text):
    return "".join(c if c.isprintable() else repr(c)[1:-1] for c in text)


def observe(method, port, path, result):
    """Keep only a known route and status. Exclude IDs, query strings and payloads."""
    route = path.split("?", 1)[0].split("/")[1]
    if route not in ("health", "orders", "rates", "stock", "space", "events",
                     "delivery", "uploads", "queue", "prices", "rollout", "papers", "coupon",
                     "latency", "alerts", "probes", "retries", "deploy", "ledger", *LAB_ROUTES):
        route = "…"
    return f"{method} :{port}/{route} · {result}"


def remember(summary, kind="probe"):
    if Path(__file__).absolute().parent != Path("/opt/bf"):
        return
    sys.path.insert(0, "/opt/bf")
    import history
    try:
        with contextlib.chdir("/work"):
            history.record(kind, summary)
    except (ValueError, OSError):
        print("Timeline unavailable. The action result is unchanged.", file=sys.stderr)


def release_lines(payload):
    """Readable local replay for a TTY. Leave the HTTP response intact in pipelines."""
    try:
        run = json.loads(payload)
        if not isinstance(run, dict) or type(run.get("paired")) is not bool:
            return None
        lines = [f"{run['id']}  /  {run['state']}  /  {run['phase']}",
                 f"decision  {run['decision']}    active  {run['active']}    paired  {str(run['paired']).lower()}",
                 "", "    baseline                  candidate",
                 "    correct   cost (micros)   correct   cost (micros)"]

        def score(row):
            correct, total, cost = row
            return f"{correct}/{total}       {cost:>5d}"

        for lang in ("en", "ru"):
            group = run["slices"][lang]
            lines.append(f"{lang.upper()}  {score(group['baseline']):<26}{score(group['candidate'])}")
        lines.extend(["", "accepted   " + "  ".join(run["accepted"]),
                      "pending    " + ("  ".join(run["pending"]) or "-"),
                      "completed  " + ("  ".join(f"{key}:{version}" for key, version in run["completed"]) or "-")])
        return lines
    except (ValueError, KeyError, TypeError, RecursionError):
        return None


def request(args):
    method = args.pop(0).upper() if args[0].upper() in ("GET", "POST") else "GET"
    if not args or len(args) > (2 if method == "POST" else 1):
        raise ValueError("use http [GET|POST] [HOST:]PORT/path [JSON]")
    endpoint = args[0]
    if endpoint.split("/", 1)[0].isdigit():
        endpoint = "127.0.0.1:" + endpoint
    url = urlsplit(endpoint if "://" in endpoint else "http://" + endpoint)
    host = {"localhost": "127.0.0.1", "127.0.0.1": "127.0.0.1", "::1": "::1"}.get(url.hostname)
    if not host or url.scheme != "http" or url.username is not None or url.fragment or url.port == 0:
        raise ValueError("use a loopback HTTP address, e.g. 8080/path")
    body = None
    headers = {}
    if len(args) == 2:
        json.loads(args[1])
        body = args[1].encode()
        headers["Content-Type"] = "application/json"
    path = (url.path or "/") + ("?" + url.query if url.query else "")
    conn = http.client.HTTPConnection(host, url.port, timeout=2)
    try:
        conn.request(method, path, body=body, headers=headers)
        response = conn.getresponse()
        print(f"HTTP {response.status} {visible(response.reason)}")
        payload = response.read(LIMIT + 1)
        lines = None
        if (method == "POST" and url.path == "/modelgate" and response.status == 200
                and len(payload) <= LIMIT and sys.stdout.isatty()):
            lines = release_lines(payload)
        for line in lines or payload[:LIMIT].decode(errors="replace").splitlines():
            print(visible(line))
        if len(payload) > LIMIT:
            print("[response truncated at 64 KiB]")
        remember(observe(method, url.port or 80, path, f"HTTP {response.status}"))
        return int(response.status >= 400)
    except (OSError, http.client.HTTPException) as exc:
        remember(observe(method, url.port or 80, path, type(exc).__name__))
        raise
    finally:
        conn.close()


def processes():
    return sorted(PROC.glob("[0-9]*"), key=lambda p: int(p.name))


def procs():
    print("  PID   UID  COMMAND")
    for p in processes():
        try:
            cmd = p.joinpath("cmdline").read_bytes().rstrip(b"\0").replace(b"\0", b" ")
            name = cmd.decode(errors="replace") or p.joinpath("comm").read_text().strip()
            print(f"{p.name:>5} {p.stat().st_uid:5}  {visible(name)}")
        except OSError:
            continue  # Short-lived processes can disappear during the scan.


def handles(process):
    for fd in sorted((process / "fd").glob("[0-9]*"), key=lambda p: int(p.name)):
        try:
            yield fd, os.readlink(fd)
        except OSError:
            continue


def files(pid):
    if pid is not None and (pid <= 0 or not (PROC / str(pid)).is_dir()):
        raise ValueError("no such PID, run procs to list running processes")
    print("  PID   FD       BYTES  TARGET")
    for p in processes() if pid is None else [PROC / str(pid)]:
        for fd, target in handles(p):
            try:
                info = fd.stat()
                size = info.st_size if stat.S_ISREG(info.st_mode) else "-"
            except OSError:
                size = "?"
            print(f"{p.name:>5} {fd.name:>4} {size:>11}  {visible(target)}")


def sockets():
    owners = {}
    for p in processes():
        for _, target in handles(p):
            if target.startswith("socket:["):
                owners.setdefault(target, set()).add(p.name)
    print("  PID  LISTEN")
    for name, family in (("tcp", socket.AF_INET), ("tcp6", socket.AF_INET6)):
        table = PROC / "net" / name
        if name == "tcp6" and not table.exists():
            continue
        for line in table.read_text().splitlines()[1:]:
            row = line.split()
            if row[3] != "0A":  # TCP_LISTEN
                continue
            host, port = row[1].split(":")
            # Linux prints each 32-bit word of the address in native byte order.
            raw = b"".join(struct.pack("=I", int(host[i:i + 8], 16)) for i in range(0, len(host), 8))
            address = socket.inet_ntop(family, raw)
            if family == socket.AF_INET6:
                address = f"[{address}]"
            for pid in sorted(owners.get(f"socket:[{row[9]}]", {"?"})):
                print(f"{pid:>5}  {address}:{int(port, 16)}")


GUIDE = """N    replace line N (Enter keeps it)
a    append a line    d N  delete line N
p    print            ?    help
w    save and exit    q    discard and exit"""


def prompt(label):
    # Avoid consuming commands pasted for the shell after the save line.
    if not sys.stdin.isatty():
        return input(label)
    print(label, end="", flush=True)
    data = os.read(sys.stdin.fileno(), LIMIT)
    if not data:
        raise EOFError
    return data.decode().rstrip("\n")


def edit(path, replace=None):
    if path.is_symlink() or path.exists() and not path.is_file():
        raise ValueError("edit accepts regular text files only")
    exists = path.exists()
    if exists and path.stat().st_size > LIMIT:
        raise ValueError("file exceeds 64 KiB, use tail to inspect large logs")
    original = path.read_text(encoding="utf-8") if exists else ""
    lines = original.splitlines()
    if replace is not None:
        number, value = replace
        if not number.isdecimal() or not 1 <= int(number) <= len(lines) or "\n" in value or "\r" in value:
            raise ValueError("use an existing line number and a single replacement line")
        lines[int(number) - 1] = value
        cmd = "w"
    else:
        print(f"Editing {visible(str(path))}\n{GUIDE}")
        cmd = "p"
    while True:
        if cmd == "p":
            for n, line in enumerate(lines, 1):
                print(f"{n:>3}  {visible(line)}")
        elif cmd == "w":
            text = "".join(line + "\n" for line in lines)
            if len(text.encode()) > LIMIT:
                if replace is not None:
                    raise ValueError("Too large to save (64 KiB limit).")
                print("Too large to save (64 KiB limit).")
            elif exists and lines == original.splitlines():
                print("No changes.")
                return
            else:
                with path.open("r+" if exists else "x+", encoding="utf-8") as f:
                    if f.read() != original:
                        raise ValueError("the file changed during editing, reopen it to retry")
                    f.seek(0)
                    f.write(text)
                    f.truncate()
                print(f"Saved {len(lines)} lines.")
                known = {"orders.conf", "proxy.conf", "zone.ini", "rates.conf",
                         "events.conf", "space.conf", "stock.conf", "neighbor.conf", "delivery.conf",
                         "uploads.conf", "queue.conf", "prices.conf", "rollout.conf", "papers.conf", "coupon.conf",
                         "latency.conf", "alerts.conf", "probes.conf", "retries.conf", "deploy.conf", "ledger.conf"}
                known.update(name + ".conf" for name in LAB_ROUTES)
                if path.name in known and path.absolute().parent == Path("/work"):
                    remember("Saved " + path.name, "edit")
                return
        elif cmd == "q":
            print("Discarded changes.")
            return
        elif cmd == "a":
            lines.append(prompt("+ "))
        elif cmd.removeprefix("d ").isdecimal() and len(cmd) < 10:
            n = int(cmd.removeprefix("d "))
            if not 1 <= n <= len(lines):
                print("No such line. Use p to list lines.")
            elif cmd.startswith("d "):
                del lines[n - 1]
            else:
                print(visible(lines[n - 1]))
                lines[n - 1] = prompt(f"{n}> ") or lines[n - 1]
        else:
            print(GUIDE)
        cmd = prompt("edit> ").strip()


def main(argv=None):
    cli = argparse.ArgumentParser(prog="tools", description=__doc__)
    sub = cli.add_subparsers(dest="tool", required=True, metavar="COMMAND")
    http_cmd = sub.add_parser("http", help="send a loopback HTTP request",
                              usage="http [GET|POST] [HOST:]PORT/path [JSON]",
                              description="""Examples: http 8080/items  |  http POST 8080/items '{"n":1}'""")
    http_cmd.add_argument("args", nargs="+", metavar="ARG")
    sub.add_parser("procs", help="list processes and their owners")
    sub.add_parser("sockets", help="list listening TCP sockets and their PIDs")
    sub.add_parser("files", help="list open descriptors").add_argument("pid", nargs="?", type=int, metavar="PID")
    editor = sub.add_parser("edit", help="edit a small text file", description=GUIDE,
                            formatter_class=argparse.RawTextHelpFormatter)
    editor.add_argument("file", type=Path, metavar="FILE")
    editor.add_argument("--replace", nargs=2, metavar=("LINE", "TEXT"), help="replace one numbered line and save")
    opts = cli.parse_args(argv)
    try:
        if opts.tool == "http":
            return request(opts.args)
        if opts.tool == "procs":
            procs()
        elif opts.tool == "sockets":
            sockets()
        elif opts.tool == "files":
            files(opts.pid)
        elif opts.tool == "edit":
            edit(opts.file, opts.replace)
    except (OSError, http.client.HTTPException, ValueError) as exc:
        print(f"{opts.tool}: {visible(str(exc))}", file=sys.stderr)
        return 2 if isinstance(exc, ValueError) else 1
    except (KeyboardInterrupt, EOFError):
        print("\nCancelled.", file=sys.stderr)
        return 130
    return 0


if __name__ == "__main__":
    sys.exit(main())
