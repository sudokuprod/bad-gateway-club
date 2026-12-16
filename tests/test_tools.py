"""Portable checks with a synthetic procfs and a stub HTTP transport."""

import contextlib
import io
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from lab import tools


class Tty(io.StringIO):
    def isatty(self):
        return True


class ToolsTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.enterContext(patch.object(tools, "PROC", self.root))
        self.conn = self.enterContext(patch("http.client.HTTPConnection"))
        self.client = self.conn.return_value

    def run_tool(self, *args, code=0, tty=False):
        out = Tty() if tty else io.StringIO()
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(out):
            actual = tools.main(list(args))
        self.assertEqual(actual, code, out.getvalue())
        return out.getvalue()

    def test_http_method_host_and_json(self):
        response = self.client.getresponse.return_value
        response.status, response.reason = 201, "Created"
        response.read.return_value = b'{"ok":true}\n'
        text = self.run_tool("http", "POST", "8080/orders?limit=1", '{"n":3}')
        self.conn.assert_called_once_with("127.0.0.1", 8080, timeout=2)
        self.client.request.assert_called_once_with(
            "POST", "/orders?limit=1", body=b'{"n":3}', headers={"Content-Type": "application/json"})
        self.assertEqual(text, 'HTTP 201 Created\n{"ok":true}\n')
        self.client.close.assert_called_once()

    def test_interactive_release_and_unmodified_pipe(self):
        response = self.client.getresponse.return_value
        response.status, response.reason = 200, "OK"
        row = dict(baseline=[4, 4, 8300], candidate=[3, 4, 8800])
        body = json.dumps(dict(id="trial", state="candidate", phase="finish", active="v2",
                               decision="promote", paired=True, slices=dict(en=row, ru=row),
                               accepted=["trial-1", "trial-2"], pending=[],
                               completed=[["trial-1", "v2"], ["trial-1", "v2"]]))
        response.read.return_value = body.encode()
        args = ("http", "POST", "8080/modelgate", '{"id":"trial"}')
        self.assertEqual(self.run_tool(*args), "HTTP 200 OK\n" + body + "\n")
        text = self.run_tool(*args, tty=True)
        self.assertRegex(text, r"EN +4/4 +8300 +3/4 +8800")
        self.assertIn("cost (micros)", text)
        self.assertEqual(text.count("trial-1:v2"), 2)
        self.assertEqual(text.count("trial-2"), 1)
        response.read.return_value = body.replace("promote", "bad\\u001b[0m").encode()
        self.assertNotIn("\x1b", self.run_tool(*args, tty=True))
        response.read.return_value = b'{"paired":true}'
        self.assertIn('{"paired":true}', self.run_tool(*args, tty=True))

    def test_http_failure_and_timeout(self):
        response = self.client.getresponse.return_value
        response.status, response.reason = 502, "Bad Gateway"
        response.read.return_value = b"unavailable\x1b"
        text = self.run_tool("http", "http://localhost:9000/info", code=1)
        self.assertIn("HTTP 502 Bad Gateway", text)
        self.assertNotIn("\x1b", text)
        self.assertEqual(self.client.request.call_args.args, ("GET", "/info"))
        self.client.request.side_effect = TimeoutError("timed out")
        self.assertIn("timed out", self.run_tool("http", "[::1]:80", code=1))
        self.conn.assert_called_with("::1", 80, timeout=2)

    def test_bad_request_never_connects(self):
        for endpoint in ("https://localhost/", "127.0.0.1@outside.invalid:80",
                         "http://user@127.0.0.1", "localhost.example:80", "[::]:80", "8080x/"):
            with self.subTest(endpoint=endpoint):
                self.run_tool("http", endpoint, code=2)
        self.run_tool("http", "POST", "8080/items", "{", code=2)
        self.run_tool("http", "POST", code=2)
        self.conn.assert_not_called()

    def test_public_observation_omits_ids_and_query_strings(self):
        self.assertEqual(tools.observe("GET", 8080, "/orders/demo-5?limit=7", "HTTP 200"),
                         "GET :8080/orders · HTTP 200")
        self.assertEqual(tools.observe("POST", 9120, "/something-else", "TimeoutError"),
                         "POST :9120/… · TimeoutError")

    def test_socket_inode_and_process_listing(self):
        process = self.root / "41"
        fd = process / "fd"
        fd.mkdir(parents=True)
        (process / "cmdline").write_bytes(b"python\0store.py\0")
        (fd / "3").symlink_to("socket:[1234]")
        self.assertIn("python store.py", self.run_tool("procs"))
        net = self.root / "net"
        net.mkdir()
        (net / "tcp").write_text("header\n0: 0100007F:1F90 peer 0A _ _ _ _ _ 1234\n"
                                 "1: 0100007F:0016 peer 01 _ _ _ _ _ 3333\n")
        (net / "tcp6").write_text("header\n0: 00000000000000000000000001000000:0050 peer 0A _ _ _ _ _ 0\n")
        sockets = self.run_tool("sockets")
        self.assertIn("41  127.0.0.1:8080", sockets)
        self.assertIn("?  [::1]:80", sockets)
        self.assertNotIn(":22", sockets)

    def test_file_details_and_unknown_pid(self):
        target = self.root / "log (deleted)"
        target.write_bytes(b"abcdef")
        fd = self.root / "8" / "fd"
        fd.mkdir(parents=True)
        (fd / "11").symlink_to(target)
        self.assertIn("log (deleted)", self.run_tool("files", "8"))
        self.assertRegex(self.run_tool("files"), r"8\s+11\s+6\s+")
        self.assertIn("no such PID", self.run_tool("files", "0", code=2))

    def test_line_editor(self):
        path = self.root / "config"
        path.write_text("first\nsecond\nthird\n")
        with patch.object(tools, "prompt", side_effect=["1", "", "2", "new", "d 3", "a", "end", "w"]):
            self.assertIn("Saved 3 lines", self.run_tool("edit", str(path)))
        self.assertEqual(path.read_text(), "first\nnew\nend\n")
        with patch.object(tools, "prompt", side_effect=["1", "wrong", "q"]):
            self.run_tool("edit", str(path))
        self.assertEqual(path.read_text(), "first\nnew\nend\n")

    def test_replace_line_without_reading_stdin(self):
        path = self.root / "example"
        path.write_text("first\nsecond\n")
        with patch.object(tools, "prompt", side_effect=AssertionError):
            for bad in (("3", "x"), ("1", "x\ny"), ("0", "y")):
                self.run_tool("edit", str(path), "--replace", *bad, code=2)
            self.run_tool("edit", str(path), "--replace", "2", "new value")
        self.assertEqual(path.read_text(), "first\nnew value\n")

    def test_editor_cancel_and_denied(self):
        path = self.root / "draft"
        with patch.object(tools, "prompt", side_effect=["a", "draft", "q"]):
            self.run_tool("edit", str(path))
        self.assertFalse(path.exists())
        path.write_text("initial")
        with patch.object(tools, "prompt", side_effect=["1", "", "w"]):
            self.run_tool("edit", str(path))
        self.assertEqual(path.read_text(), "initial")
        with patch.object(Path, "read_text", side_effect=PermissionError("permission denied")):
            self.assertIn("permission denied", self.run_tool("edit", str(path), code=1))


if __name__ == "__main__":
    unittest.main()
