"""Exercise the live desk with in-memory HTTP and a synthetic engine."""
import contextlib
from http.client import HTTPResponse
import io
import json
import threading
from types import SimpleNamespace
import unittest
from unittest.mock import Mock, patch

import observer
import preview
from engine import EngineError

AT = "2026-01-03T02:01:00Z"
HOST = "127.0.0.1:8123"
TOKEN = "a" * 32
ERROR = dict(case="checkout", session="trial", status="error", timeline=[], latest=None)
OPEN = dict(case="checkout", status="open", timeline=[], latest=None)


def request(server, path, *, method="GET", headers=(), host=HOST, handler=observer._Reader):
    lines = [f"{method} {path} HTTP/1.1", *([f"Host: {host}"] if host else []), *headers, "", ""]
    client = Mock()
    client.makefile.return_value = io.BytesIO("\r\n".join(lines).encode("latin-1"))
    raw = io.BytesIO()
    client.sendall.side_effect = raw.write
    handler(client, ("127.0.0.1", 1), server)
    raw.seek(0)
    client.makefile.return_value = raw
    with HTTPResponse(client, method=method) as response:
        response.begin()
        return response.status, response.headers, response.read()


class Reader(unittest.TestCase):
    def setUp(self):
        self.server = SimpleNamespace(server_port=8123, stopped=threading.Event(),
                                      authorization=("Bearer " + TOKEN).encode(),
                                      snapshot=json.dumps(ERROR).encode())
        self.auth = "Authorization: Bearer " + TOKEN

    def test_running_server_keeps_its_original_assets_and_exact_routes(self):
        self.server.bridge = None
        observer.pin_assets(self.server)
        original = (preview.WEB / "index.html").read_bytes()
        with patch.object(observer, "read_asset", side_effect=AssertionError("reloaded newer file")):
            for path in ("/", "/index.html"):
                self.assertEqual(request(self.server, path)[2], original)
            for path in ("/chooser.js", "/review.js", "/desk.js?cache", "/x//desk.js", "/../index.html"):
                self.assertEqual(request(self.server, path)[0], 404, path)

    def test_catalogue_review_assets_are_pinned_to_the_launch(self):
        import chooser
        self.server.library = SimpleNamespace(view=chooser.View([], "test"))
        observer.pin_assets(self.server)
        with patch.object(observer, "read_asset", return_value=None):
            for file in ("review.js", "review-desk.js", "review.css", "containers.js", "containers.css"):
                self.assertEqual(request(self.server, "/" + file)[0], 200)
                self.assertIn(file.encode(), request(self.server, "/")[2])
        with patch.object(observer, "read_asset", return_value=None):
            self.assertRaises(EngineError, observer.pin_assets, self.server)

    def test_exact_routes_and_static_head(self):
        for path in ("/", "/index.html", "/desk.css", "/data.js", "/desk.js"):
            code, headers, body = request(self.server, path)
            self.assertEqual(code, 200)
            self.assertEqual(body, (observer.WEB / (path[1:] or "index.html")).read_bytes())
            self.assertIn("connect-src 'self'", headers["Content-Security-Policy"])
            self.assertEqual(request(self.server, path, method="HEAD")[2], b"")
        for path in ("/state?token=" + TOKEN, "/state/check", "/check", "/index.html?x", "/../engine.py"):
            self.assertEqual(request(self.server, path, headers=[self.auth])[0], 404)
        with patch.object(observer, "WEB") as folder:
            folder.is_symlink.return_value = True
            self.assertEqual(request(self.server, "/")[0], 404)

    def test_full_catalogue_load_has_room_for_pending_asset_connections(self):
        import chooser
        assets = set(preview.ASSETS) | set(observer.DESK_ASSETS) | set(observer.LIBRARY_ASSETS)
        self.assertIs(chooser.LocalServer, preview.LocalServer)
        self.assertIs(observer.LocalServer, preview.LocalServer)
        self.assertGreaterEqual(preview.LocalServer.request_queue_size, len(assets) + 2)

    def test_local_fonts_in_both_readers(self):
        for handler in (preview.Reader, observer._Reader):
            _, headers, _ = request(self.server, "/", handler=handler)
            self.assertIn("font-src 'self';", headers["Content-Security-Policy"])
            self.assertEqual(headers["Content-Type"], "text/html; charset=utf-8")
            for name in preview.ASSETS:
                if not name.startswith("fonts/"):
                    continue
                with self.subTest(handler=handler, font=name):
                    code, headers, body = request(self.server, "/" + name, handler=handler)
                    self.assertEqual(code, 200)
                    self.assertEqual(headers["Content-Type"], "font/woff2")
                    self.assertEqual(headers["X-Content-Type-Options"], "nosniff")
                    self.assertEqual(body, (preview.WEB / name).read_bytes())
                    code, headers, body = request(self.server, "/" + name, handler=handler, method="HEAD")
                    self.assertEqual((code, body), (200, b""))
                    self.assertEqual(int(headers["Content-Length"]), (preview.WEB / name).stat().st_size)

    def test_fonts_are_limited_to_exact_paths_and_regular_files(self):
        font = "/fonts/onest-latin.v1.woff2"
        for module, handler in ((preview, preview.Reader), (observer, observer._Reader)):
            for path in ("/fonts/", "/fonts/../desk.js", "/fonts/LICENSE-onest.txt", font + "?other"):
                self.assertEqual(request(self.server, path, handler=handler)[0], 404)
            with patch.object(module, "WEB") as folder:
                asset = folder.__truediv__.return_value
                folder.is_symlink.return_value = asset.is_symlink.return_value = False
                asset.parent.is_symlink.return_value = True
                self.assertEqual(request(self.server, font, handler=handler)[0], 404)
                asset.parent.is_symlink.return_value = False
                asset.is_symlink.return_value = True
                self.assertEqual(request(self.server, font, handler=handler)[0], 404)
                asset.read_bytes.assert_not_called()

    def test_only_one_bearer_and_local_host(self):
        code, headers, body = request(self.server, "/state", headers=[self.auth, "Origin: http://" + HOST])
        self.assertEqual(code, 200)
        self.assertEqual(json.loads(body), ERROR)
        self.assertEqual(headers["Content-Type"], "application/json")
        self.assertEqual(headers["Cache-Control"], "no-store")
        self.assertEqual(headers["Referrer-Policy"], "no-referrer")
        self.assertNotIn("Access-Control-Allow-Origin", headers)
        for invalid in ([], [self.auth, self.auth], [self.auth + "é"], [self.auth[:-1] + "b"],
                        ["Cookie: live=" + TOKEN], [self.auth, "Origin: https://example.test"]):
            self.assertEqual(request(self.server, "/state", headers=invalid)[0], 403)
        for path in ("/", "/state"):
            for host in (None, "localhost:8123", "example.test", "127.0.0.1:8124"):
                self.assertEqual(request(self.server, path, host=host, headers=[self.auth])[0], 400)
            self.assertEqual(request(self.server, path, headers=[self.auth, "Host: " + HOST])[0], 400)

    def test_no_control_methods_no_log_or_reflection(self):
        output = io.StringIO()
        with contextlib.redirect_stderr(output), contextlib.redirect_stdout(output):
            for method in ("POST", "PUT", "DELETE", "OPTIONS", "HEAD"):
                code, headers, body = request(self.server, "/state", method=method, headers=[self.auth])
                self.assertGreaterEqual(code, 400)
                self.assertNotIn("Access-Control-Allow-Origin", headers)
                self.assertFalse(body)
            self.assertEqual(request(self.server, "/" + TOKEN, headers=[self.auth])[2], b"")
        self.assertEqual(output.getvalue(), "")


class Snapshots(unittest.TestCase):
    def test_projection_excludes_input_and_private_fields(self):
        row = dict(name="Customer request", ok=True, detail="HTTP 200")
        latest = dict(case="checkout", checkedAt=AT, passed=True, checks=[row])
        event = dict(at=AT, kind="probe", text="GET :8080/orders · HTTP 200")
        note = dict(at=AT, kind="note", text="private")
        data = dict(case="checkout", session="other", status="restored", logs="private", notes="private",
                    timeline=[dict(event, id="private"), note],
                    latest=dict(latest, logs="private", checks=[dict(row, command="private")]))
        engine = Mock()
        engine.exec.return_value = SimpleNamespace(returncode=0, stdout=json.dumps(data))
        value = observer._snapshot(engine, "verified", "checkout", "trial")
        self.assertEqual(value, dict(case="checkout", session="trial", status="restored", latest=latest,
                                     timeline=[event, dict(note, text="Note added")]))
        engine.exec.assert_called_once_with("verified", ["python", "-Bs", "/opt/bf/shift.py", "state"], timeout=3)

    def test_diagnosis_and_opening_require_distinct_public_evidence(self):
        engine = Mock()
        def view(**fields):
            sample = dict(OPEN, **fields)
            engine.exec.return_value = SimpleNamespace(returncode=0, stdout=json.dumps(sample))
            return observer._snapshot(engine, "verified", "checkout", "trial")

        event = dict(at=AT, kind="probe", text="GET /orders")
        self.assertNotIn("contrast", view(contrast=0))
        self.assertNotIn("contrast", view(contrast=True, timeline=[event]))
        self.assertEqual(view(contrast=1, timeline=[event])["contrast"], 1)
        self.assertNotIn("opening", view(opening="HTTP 502", timeline=[event]))
        latest = dict(case="checkout", checkedAt=AT, passed=True,
                      checks=[dict(name="Customer request", ok=True, detail="HTTP 200")])
        self.assertNotIn("opening", view(opening="x" * 181, latest=latest))
        self.assertEqual(view(opening="HTTP 502", latest=latest)["opening"], "HTTP 502")

    def test_unavailable_never_preserves_a_previous_verdict(self):
        engine = Mock()
        invalid = [dict(OPEN, case="returns"), dict(OPEN, status="restored"), dict(OPEN, timeline=[{}]),
                   dict(OPEN, timeline=[dict(at=AT, kind="error", text="private")]),
                   dict(OPEN, status="error", latest={}), dict(OPEN, status="other"), dict(OPEN, latest={})]
        for raw in ["{", "null", *map(json.dumps, invalid)]:
            engine.exec.return_value = SimpleNamespace(returncode=0, stdout=raw)
            self.assertEqual(observer._snapshot(engine, "verified", "checkout", "trial"), ERROR)
        engine.exec.return_value = SimpleNamespace(returncode=1, stdout=json.dumps(OPEN))
        self.assertEqual(observer._snapshot(engine, "verified", "checkout", "trial"), ERROR)
        engine.exec.side_effect = EngineError("private")
        self.assertEqual(observer._snapshot(engine, "verified", "checkout", "trial"), ERROR)

    def test_check_error_keeps_valid_history_without_a_verdict(self):
        engine = Mock()
        for status in ("open", "checking", "error"):
            data = dict(OPEN, status=status, timeline=[dict(at=AT, kind="check", text="HTTP 502")])
            engine.exec.return_value = SimpleNamespace(returncode=0, stdout=json.dumps(data))
            self.assertEqual(observer._snapshot(engine, "verified", "checkout", "trial"),
                             dict(data, session="trial"))

    @patch("observer.LocalServer")
    @patch("observer.sys")
    def test_only_interactive_and_polling_independent_of_http(self, streams, factory):
        server = factory.return_value.__enter__.return_value
        server.server_port = 8123
        engine, started = Mock(), threading.Event()
        streams.stdin.isatty.return_value = False
        with self.assertRaises(EngineError), observer.observe(engine, "verified", "checkout", "trial"):
            self.fail("Unexpected non-interactive observer")
        factory.assert_not_called()
        engine.exec.assert_not_called()

        def delayed(*_, **kwargs):
            started.set()
            server.stopped.wait(3)
            return SimpleNamespace(returncode=0, stdout=json.dumps(dict(OPEN, status="checking")))

        engine.exec.side_effect = delayed
        streams.stdin.isatty.return_value = streams.stdout.isatty.return_value = True
        with self.assertRaises(KeyboardInterrupt):
            with observer.observe(engine, "verified", "checkout", "trial", port=8123) as url:
                factory.assert_called_once_with(("127.0.0.1", 8123), observer._Reader)
                self.assertRegex(url, r"^http://127\.0\.0\.1:8123/#live=[a-f0-9]{32}$")
                self.assertTrue(started.wait(2))
                auth = ["Authorization: Bearer " + url.split("#live=")[1]]
                for _ in range(3):
                    self.assertEqual(json.loads(request(server, "/state", headers=auth)[2]), ERROR)
                raise KeyboardInterrupt
        self.assertTrue(server.stopped.is_set())
        server.shutdown.assert_called_once()
        factory.return_value.__exit__.assert_called_once()
        engine.exec.assert_called_once()
        self.assertEqual(json.loads(server.snapshot), dict(OPEN, session="trial", status="checking"))
        self.assertEqual(request(server, "/state", headers=auth)[0], 503)


if __name__ == "__main__":
    unittest.main()
