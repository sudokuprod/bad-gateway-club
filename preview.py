"""Serve only the offline reader and its translations on loopback."""
import argparse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

WEB = Path(__file__).resolve().parent / "web"
ASSETS = {"index.html": "text/html", "data.js": "text/javascript",
          "ru.js": "text/javascript", "locale.js": "text/javascript",
          "desk.js": "text/javascript", "desk.css": "text/css"}


class Reader(BaseHTTPRequestHandler):
    def do_GET(self):
        name = "index.html" if self.path == "/" else self.path[1:]
        path = WEB / name
        if name not in ASSETS or path.is_symlink() or not path.is_file():
            self.send_error(404)
            return
        data = path.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", ASSETS[name] + "; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Content-Security-Policy", "default-src 'none'; script-src 'self'; style-src 'self'; "
                         "img-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        if self.command == "GET":
            self.wfile.write(data)

    do_HEAD = do_GET

    def log_message(self, *_):
        pass


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--bind", choices=["127.0.0.1"], default="127.0.0.1")
    parser.add_argument("--port", type=int, required=True)
    arg = parser.parse_args()
    with ThreadingHTTPServer((arg.bind, arg.port), Reader) as server:
        print(f"Breakfix reader at http://127.0.0.1:{server.server_port}", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
