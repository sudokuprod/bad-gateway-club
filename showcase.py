"""Build a self-contained, read-only practice page from synthetic examples."""
import argparse
from base64 import b64encode
from hashlib import sha256
from html import escape
from http.server import BaseHTTPRequestHandler
import json
from pathlib import Path
import re

from preview import LocalServer, WEB
from lab.catalog import CASES


def encoded(data):
    return b64encode(data).decode("ascii")


def digest(source):
    return "'sha256-" + encoded(sha256(source.encode()).digest()) + "'"


def watch_data():
    from lab import relay, loadwave
    data = json.loads((WEB / "watch-data.json").read_text())
    if (set(data) != {"stages", "waves"} or set(data["stages"]) != set(relay.LIMIT)
            or set(data["waves"]) != set(loadwave.DELAYS)):
        raise ValueError("Incomplete shift")
    for case, rows in data["stages"].items():
        previous = relay.PREVIOUS.get(case)
        pending = data["stages"][previous][1]["pending"] if previous else 255
        if (len(rows) != 3 or not rows[1]["complete"] or any(
                relay.public(case, r) != r or r["batch"] != 50200 or r["incoming"] != pending for r in rows)):
            raise ValueError("Invalid order transfer")
    for pair in data["waves"].values():
        if len(pair) != 2:
            raise ValueError("Unpaired traffic sample")
        for row, expected in zip(pair, (0, 12)):
            if (set(row) != {"elapsedUs", "p95", "pairs", "passed"} or len(row["pairs"]) != 12
                    or any(type(n) is not int or not 0 <= n <= loadwave.MAX_US for n in
                           [row["elapsedUs"], row["p95"], row["passed"], *row["pairs"]])
                    or row["passed"] != expected or not row["elapsedUs"] or max(row["pairs"]) != row["p95"]):
                raise ValueError("Invalid traffic sample")
    return json.dumps(data, separators=(",", ":"))


def build():
    """Never include reports, history, a workspace path or any terminal code."""
    raw = json.loads((WEB / "recordings.json").read_text())
    if set(raw) != set(CASES):
        raise ValueError("Refresh the synthetic recordings")
    for case, draws in raw.items():
        if len(draws) != 2:
            raise ValueError("Expected two draws")
        for draw in draws:
            if (set(draw) != {"output", "reports"} or len(draw["output"]) != 4
                    or any(not isinstance(s, str) or not 0 < len(s) <= 8192 for s in draw["output"])
                    or [r["passed"] for r in draw["reports"]] != [False, True, False]):
                raise ValueError("Unexpected exercise")
            for report in draw["reports"]:
                if (set(report) != {"case", "checkedAt", "passed", "checks"} or report["case"] != case
                        or not report["checks"] or report["passed"] != all(c["ok"] for c in report["checks"])
                        or any(set(c) != {"name", "ok", "detail"} for c in report["checks"])):
                    raise ValueError("Unexpected fields in recorded results")
    page = (WEB / "index.html").read_text()
    css = (WEB / "desk.css").read_text() + "\n" + (WEB / "showcase.css").read_text()
    css += "\n" + (WEB / "watch.css").read_text()
    for font in re.findall(r'url\("(fonts/[a-z0-9.-]+\.woff2)"\)', css):
        css = css.replace(font, "data:font/woff2;base64," + encoded((WEB / font).read_bytes()))
    if re.search(r'url\((?!"data:)', css):
        raise ValueError("Non-embedded resource")
    scripts = re.findall(r'<script defer src="([\w.]+)"></script>', page)
    if scripts != ["data.js", "ru.js", "locale.js", "training.js", "desk.js"]:
        raise ValueError("Review reader scripts before packaging")
    page = re.sub(r'  <script defer src="[\w.]+"></script>\n', "", page)
    scripts[-1:] = ["lessons.js", "investigation.js", "observations.js", "repairs.js", "watch.js", "showcase.js", "desk.js"]
    data = json.dumps(raw, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
    sources = ["const FIELD = " + data + ";const WATCH = " + watch_data() + ";", *((WEB / name).read_text() for name in scripts)]
    if any("</script" in source.lower() for source in sources):
        raise ValueError("Unsafe embedded script")
    policy = ("default-src 'none'; script-src " + " ".join(map(digest, sources)) +
              "; style-src " + digest(css) + "; font-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'")
    page = page.replace('<link rel="stylesheet" href="desk.css">',
                        f'<meta http-equiv="Content-Security-Policy" content="{policy}">\n<style>{css}</style>')
    licenses = [WEB.parent / "LICENSE", WEB / "fonts/LICENSE-onest.txt", WEB / "fonts/LICENSE-sofia-sans-extra-condensed.txt"]
    notices = "\n".join(escape(path.read_text()) for path in licenses)
    code = "\n".join(f"<script>{source}</script>" for source in sources)
    return page.replace("</body>", f'<div hidden>{notices}</div>\n{code}\n</body>').encode()


class PublicReader(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path not in ("/", "/index.html"):
            return self.send_error(404)
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(self.server.page)))
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        if self.command == "GET":
            self.wfile.write(self.server.page)

    do_HEAD = do_GET

    def log_message(self, *_):
        pass


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--bind", choices=["127.0.0.1"], default="127.0.0.1")
    parser.add_argument("--port", type=int)
    args = parser.parse_args()
    page = build()
    if args.port is None:
        target = WEB.parent / "out" / "showcase" / "index.html"
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(page)
        print(f"Built {target.relative_to(WEB.parent)} · {len(page)} bytes · {len(CASES)} incidents")
    else:
        with LocalServer((args.bind, args.port), PublicReader) as server:
            server.page = page
            print(f"Bad Gateway Club · http://127.0.0.1:{server.server_port}/", flush=True)
            try:
                server.serve_forever()
            except KeyboardInterrupt:
                pass
