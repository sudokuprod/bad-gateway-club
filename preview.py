"""Serve only the offline reader and its translations on loopback."""
import argparse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

WEB = Path(__file__).resolve().parent / "web"
ASSETS = {
    "index.html": "text/html", "data.js": "text/javascript",
    "ru.js": "text/javascript", "locale.js": "text/javascript",
    "training.js": "text/javascript", "desk.js": "text/javascript", "desk.css": "text/css",
    "fonts/onest-cyrillic.v1.woff2": "font/woff2",
    "fonts/onest-latin.v1.woff2": "font/woff2",
    "fonts/sofia-sans-extra-condensed-cyrillic.v1.woff2": "font/woff2",
    "fonts/sofia-sans-extra-condensed-latin.v1.woff2": "font/woff2",
}


def read_asset(root, path, assets):
    """Serve exact, allowlisted routes under web/ and its immediate subdirectories."""
    name = "index.html" if path == "/" else path.removeprefix("/")
    if not path.startswith("/") or name not in assets:
        return None
    asset = root / name
    if root.is_symlink() or asset.parent.is_symlink() or asset.is_symlink() or not asset.is_file():
        return None
    mime = assets[name]
    if mime.startswith("text/"):
        mime += "; charset=utf-8"
    return name, mime, asset.read_bytes()


class LocalServer(ThreadingHTTPServer):
    # A cold page load opens parallel connections for the desk, fonts and PTY.
    # Python 3.11–3.14 defaults to five pending accepts, below a browser burst.
    request_queue_size = 64


class Reader(BaseHTTPRequestHandler):
    def do_GET(self):
        asset = read_asset(WEB, self.path, ASSETS)
        if asset is None:
            return self.send_error(404)
        _, content_type, data = asset
        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Content-Security-Policy", "default-src 'none'; script-src 'self'; style-src 'self'; "
                         "img-src 'self'; font-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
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
    with LocalServer((arg.bind, arg.port), Reader) as server:
        print(f"Bad Gateway Club reader at http://127.0.0.1:{server.server_port}", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
