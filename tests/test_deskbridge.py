"""Verify the browser terminal boundary with in-memory HTTP, streams and process doubles."""
import json
import os
import socket
import struct
import subprocess
import threading
from types import SimpleNamespace
import unittest
from unittest.mock import Mock, call, patch

import deskbridge
import engine
import observer
from wsframes import frame

if __package__:
    from .test_observer import HOST, TOKEN, request
else:
    from test_observer import HOST, TOKEN, request

AUTH = ("Bearer " + TOKEN).encode()
HELLO = dict(token=TOKEN, cols=80, rows=24)
SIZE = struct.pack("!cIHH", b"r", 4, 80, 24)
ORIGIN = "Origin: http://" + HOST
UPGRADE = ["Connection: Upgrade", "Upgrade: websocket", "Sec-WebSocket-Version: 13",
           "Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ=="]


class Hello(unittest.TestCase):
    def hello(self, fields, opcode=1):
        body = fields if isinstance(fields, bytes) else json.dumps(fields).encode()
        with patch.object(deskbridge, "read_frame", return_value=(opcode, body)):
            return deskbridge._handshake(None, AUTH)

    def test_only_dimensions_are_forwarded_to_the_worker(self):
        self.assertEqual(self.hello(HELLO), (SIZE, False))
        for cols, rows in ((2, 2), (500, 200)):
            record, flow = self.hello(dict(HELLO, cols=cols, rows=rows, flow=True))
            self.assertTrue(flow)
            self.assertEqual(struct.unpack("!cIHH", record), (b"r", 4, cols, rows))

    def test_reject_invalid_hello_before_granting_control(self):
        for value in (b"{", b"\xff", b" " * 220 + json.dumps(HELLO).encode(), [], None, {},
                      dict(cols=80, rows=24), dict(token=TOKEN, cols=80), dict(token=TOKEN, rows=24)):
            self.assertRaises(ValueError, self.hello, value)
        for opcode in (2, 8, 9):
            self.assertRaises(ValueError, self.hello, HELLO, opcode)
        for repeated in (b'"token":"ignored"', b'"cols":36', b'"rows":48'):
            self.assertRaises(ValueError, self.hello, b"{" + repeated + b"," + json.dumps(HELLO).encode()[1:])
        for key, invalid in {
            "token": [None, TOKEN[:-1], TOKEN + "a", "ñ", 1, []], "flow": [0, "true", None],
            "cols": [True, 1, 501, 80.0, "80"], "rows": [False, 1, 201, 24.0, "24"],
            "session": ["other"], "cid": ["other"], "command": ["whoami"], "ack": [1],
        }.items():
            for value in invalid:
                with self.subTest(field=key, type=type(value)):
                    self.assertRaises(ValueError, self.hello, {**HELLO, key: value})


class Routes(unittest.TestCase):
    def setUp(self):
        self.desk = SimpleNamespace(server_port=8123, stopped=threading.Event(), authorization=AUTH,
                                    bridge=deskbridge.Bridge(Mock()))
        self.watch = SimpleNamespace(server_port=8123, stopped=threading.Event(), bridge=None)

    def test_terminal_requires_exact_origin_path_and_mode(self):
        for origins in ([], ["Origin: null"], ["Origin: http://localhost:8123"], [ORIGIN, ORIGIN],
                        [ORIGIN, "Origin: https://example.test"], ["Origin: https://" + HOST]):
            self.assertEqual(request(self.desk, "/terminal", headers=origins + UPGRADE)[0], 403)
        headers = [ORIGIN, *UPGRADE]
        self.assertEqual(request(self.watch, "/terminal", headers=headers)[0], 404)
        self.assertEqual(request(self.desk, "/terminal", headers=headers, host="localhost")[0], 400)
        self.assertEqual(request(self.desk, "/terminal?", headers=headers)[0], 404)
        self.assertEqual(request(self.desk, "/terminal", headers=headers, method="HEAD")[0], 400)
        self.assertEqual(request(self.desk, "/terminal", headers=[ORIGIN])[0], 400)
        with patch.object(self.desk.bridge, "_stream") as stream:
            self.assertEqual(request(self.desk, "/terminal", headers=headers)[0], 101)
            stream.assert_not_called()  # Upgrade alone does not grant PTY access.
        self.desk.stopped.set()
        self.assertEqual(request(self.desk, "/terminal", headers=headers)[0], 503)

    def test_only_the_active_desk_waits_for_a_new_snapshot(self):
        desk = self.desk
        desk.updates = observer._Updates()
        desk.updates.publish(desk, b"first")
        auth = "Authorization: Bearer " + TOKEN
        cursor = "X-BGC-Revision: 1"
        with patch.object(desk.updates.published, "wait_for") as wait:
            self.assertEqual(request(desk, "/state", headers=[cursor])[0], 403)
            for extra in ([], ["X-BGC-Revision: 0"]):
                status, headers, body = request(desk, "/state", headers=[auth, *extra])
                self.assertEqual((status, body, headers["X-BGC-Revision"]), (200, b"first", "1"))
            self.watch.snapshot = b"watch"
            self.watch.authorization = AUTH
            _, headers, body = request(self.watch, "/state", headers=[auth, cursor])
            self.assertEqual((body, headers["X-BGC-Revision"]), (b"watch", None))
            wait.assert_not_called()

            def publish(predicate, timeout):
                self.assertFalse(predicate())
                self.assertLess(timeout, 2)
                desk.updates.publish(desk, b"second")
                self.assertTrue(predicate())

            wait.side_effect = publish
            status, headers, body = request(desk, "/state", headers=[auth, cursor])
            self.assertEqual((status, body, headers["X-BGC-Revision"]), (200, b"second", "2"))
            wait.assert_called_once()
            wait.side_effect = lambda *a, **k: desk.stopped.set()
            self.assertEqual(request(desk, "/state", headers=[auth, "X-BGC-Revision: 2"])[0], 503)

    def test_output_wakes_a_single_sampler_without_accelerating_idle_reads(self):
        desk = self.desk
        desk.stopped = Mock()
        desk.stopped.is_set.side_effect = [False, False, False, False, False, False, True]
        desk.bridge.output = Mock()
        desk.bridge.output.wait.side_effect = [False, True, True]
        with patch.object(observer, "_snapshot", return_value={}) as snapshot, \
                patch.object(observer.time, "monotonic", side_effect=[0, 1, 1.125, 2, 2.5]):
            observer._poll(desk, None, "synthetic", "checkout", "trial")
        self.assertEqual(snapshot.call_count, 3)
        self.assertEqual(desk.bridge.output.clear.call_count, 3)
        self.assertEqual(desk.bridge.output.wait.call_args_list, [call(.75)] * 3)
        self.assertEqual(desk.stopped.wait.call_args_list, [call(.125), call(.06)])

    def test_assets_and_socket_policy_are_limited_to_web(self):
        self.assertEqual(set(observer.DESK_ASSETS), {
            "modes.js", "modes.css", "watch.js", "watch.css", "investigation.js", "pulse.js", "pulse.css", "experiments.js", "experiments.css",
            "lessons.js", "walkthrough.js", "walkthrough.css",
            "terminal.js", "terminal.css", "vendor/xterm.js", "vendor/xterm.css", "vendor/addon-fit.js"})
        with patch.object(observer, "WEB") as folder:
            asset = folder.__truediv__.return_value
            folder.is_symlink.return_value = asset.parent.is_symlink.return_value = False
            asset.is_symlink.return_value = False
            asset.read_bytes.return_value = b"synthetic asset"
            for name, mime in observer.DESK_ASSETS.items():
                self.assertEqual(request(self.watch, "/" + name)[0], 404)
                status, headers, body = request(self.desk, "/" + name)
                self.assertEqual((status, body, headers.get_content_type()), (200, b"synthetic asset", mime))
            for path in ("/vendor/", "/vendor/../terminal.js", "/vendor/xterm.js?other", "/vendor/LICENSE-xterm"):
                self.assertEqual(request(self.desk, path)[0], 404)
            asset.parent.is_symlink.return_value = True
            self.assertEqual(request(self.desk, "/vendor/xterm.js")[0], 404)
        _, headers, _ = request(self.desk, "/")
        policy = headers["Content-Security-Policy"]
        self.assertIn(f"connect-src 'self' ws://{HOST}/terminal;", policy)
        self.assertIn("script-src 'self';", policy)
        self.assertNotIn("ws://", request(self.watch, "/")[1]["Content-Security-Policy"])


class Worker(unittest.TestCase):
    @patch("engine.subprocess.Popen")
    @patch("engine._endpoint", return_value="unix:///synthetic/docker.sock")
    def test_reinspect_immutable_target_and_launch_only_fixed_worker(self, endpoint, launch):
        client = engine.Engine()
        cid = "b" * 64
        args = (cid, "checkout", "night")
        with patch.object(client, "info") as info:
            self.assertRaises(engine.EngineError, client.terminal, *args)
            info.assert_not_called()
            client._authorize(dict(Id=cid, State={"Running": True}))
            info.return_value = dict(Id="c" * 64, State={"Running": True})
            self.assertRaises(engine.EngineError, client.terminal, *args)
            for state in (dict(Running=False), dict(Running=True, Paused=True), dict(Running=True, Restarting=True)):
                info.return_value = dict(Id=cid, State=state)
                self.assertRaises(engine.EngineError, client.terminal, *args)
            launch.assert_not_called()
            info.return_value = dict(Id=cid, State={"Running": True})
            with patch.dict(os.environ, {"LANG": "C", "DOCKER_HOST": "ignored", "SECRET": "private"}, clear=True):
                self.assertIs(client.terminal(*args), launch.return_value)
            info.assert_called_with("checkout", "night")
        launch.assert_called_once_with(
            ["docker", "--host", endpoint.return_value, "exec", "-i", "--user", "10001:10001",
             "--workdir", "/work", cid, "python", "-Bs", "/opt/bf/shift.py", "browser", "night"],
            env={"LANG": "C", "DOCKER_CLI_HINTS": "false"}, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL, bufsize=0, start_new_session=True)


class Bridge(unittest.TestCase):
    def setUp(self):
        self.process, self.conn = Mock(), Mock()
        self.bridge = deskbridge.Bridge(self.process)

    def test_authentication_precedes_owner_lock_and_history(self):
        self.bridge.history.extend(b"earlier output")
        handler = SimpleNamespace(connection=self.conn, rfile=None, server=SimpleNamespace(authorization=AUTH))
        with patch.object(deskbridge, "upgrade", return_value=True), \
                patch.object(deskbridge, "read_frame", return_value=(1, b'{}')), \
                patch.object(self.bridge, "_stream") as stream, self.bridge.owner:
            self.bridge.serve(handler)
            stream.assert_not_called()
            self.conn.sendall.assert_called_once_with(frame(8, struct.pack("!H", 1008)))
        self.assertIsNone(self.bridge.client)
        self.assertFalse(self.bridge.pending)

    def test_lost_tab_releases_owner_and_starts_grace_period(self):
        handler = SimpleNamespace(connection=self.conn, rfile=None, server=SimpleNamespace(authorization=AUTH))
        with patch.object(deskbridge, "upgrade", return_value=True), \
                patch.object(deskbridge, "read_frame", return_value=(1, json.dumps(HELLO).encode())), \
                patch.object(deskbridge.time, "monotonic", return_value=200), \
                patch.object(self.bridge, "_stream", side_effect=EOFError) as stream:
            self.bridge.serve(handler)
            stream.assert_called_once_with(self.conn, None, SIZE, False)
        self.assertFalse(self.bridge.owner.locked())
        self.assertFalse(self.bridge.finished.is_set())
        self.assertIsNone(self.bridge.client)
        self.assertEqual(self.bridge.deadline, 200 + deskbridge.GRACE)

    def test_timeout_before_first_connection_and_after_detach(self):
        self.bridge.deadline = 0
        self.process.poll.return_value = None
        with patch.object(self.bridge.finished, "wait", return_value=False):
            self.assertRaises(engine.EngineError, self.bridge.wait)
            self.bridge.history.extend(b"prompt")
            self.assertEqual(self.bridge.wait(), 0)
        self.bridge.finished.set()
        self.process.wait.side_effect = subprocess.TimeoutExpired("synthetic", 4)
        self.assertRaises(engine.EngineError, self.bridge.wait)

    @patch("deskbridge.os.set_blocking")
    def test_cleanup_signals_eof_and_reaps_only_the_stuck_worker(self, blocking):
        self.process.wait.side_effect = [subprocess.TimeoutExpired("synthetic", 4), 0]
        with self.assertRaises(KeyboardInterrupt), self.bridge:
            self.bridge.history.extend(b"private")
            self.bridge.pending.extend(b"input")
            self.bridge.client = self.conn
            raise KeyboardInterrupt
        blocking.assert_called_once_with(self.process.stdin.fileno(), False)
        self.conn.shutdown.assert_called_once_with(socket.SHUT_RDWR)
        self.process.stdin.close.assert_called_once_with()
        self.process.stdout.close.assert_called_once_with()
        self.assertEqual(self.process.wait.call_args_list, [call(timeout=4), call()])
        self.process.kill.assert_called_once_with()
        self.assertTrue(self.bridge.finished.is_set())
        self.assertFalse(self.bridge.pending or self.bridge.history)

    def test_invalid_ack_or_command_object_cannot_reach_stdin(self):
        for fields in ({"ack": True}, {"ack": 0}, {"ack": 4}, {"ack": -1}, {"command": "ls"}):
            self.bridge.pending.clear()
            self.bridge.history[:] = b"abc"
            with patch.object(deskbridge.select, "select", side_effect=[([self.conn], [], [])]), \
                    patch.object(deskbridge, "read_frame", return_value=(1, json.dumps(fields).encode())):
                self.assertRaises(ValueError, self.bridge._stream, self.conn, None, SIZE, True)
            self.assertEqual(self.bridge.pending, SIZE)

    def test_lesson_metadata_only_reaches_the_current_attempt(self):
        self.bridge.attempt = Mock()
        packets = [(1, b'{"step":0,"assisted":false}'), (1, b'{"step":4,"assisted":true}'), (8, b"")]
        with patch.object(deskbridge.select, "select", side_effect=[([self.conn], [], [])] * len(packets)), \
                patch.object(deskbridge, "read_frame", side_effect=packets):
            self.bridge._stream(self.conn, None, SIZE, True)
        self.assertEqual(self.bridge.attempt.lesson.call_args_list, [call(0, False), call(4, True)])
        self.assertEqual(self.bridge.pending, SIZE)

    def test_lesson_metadata_cannot_change_target_pass_or_inject_input(self):
        lesson = dict(step=0, assisted=False)
        self.bridge.attempt = Mock()
        invalid = [dict(lesson, step=n) for n in (True, -1, 5, "1", 2.0, None)]
        invalid += [dict(lesson, assisted=a) for a in (0, 1, None, "true")]
        invalid += [dict(lesson, passed=True), dict(lesson, case="rates"),
                    dict(lesson, command="help"), dict(step=1), dict(assisted=True)]
        for flow, message in [(True, value) for value in invalid] + [(False, lesson)]:
            self.bridge.pending.clear()
            with patch.object(deskbridge.select, "select", side_effect=[([self.conn], [], [])]), \
                    patch.object(deskbridge, "read_frame", return_value=(1, json.dumps(message).encode())):
                self.assertRaises(ValueError, self.bridge._stream, self.conn, None, SIZE, flow)
            self.assertEqual(self.bridge.pending, SIZE)
        self.bridge.attempt.lesson.assert_not_called()

    def test_limit_covers_reconnect_resize_and_binary_record_header(self):
        with patch.object(deskbridge, "WINDOW", len(SIZE) + 5), \
                patch.object(deskbridge.select, "select", side_effect=[([self.conn], [], [])] * 2):
            for packet in [(1, b'{"cols":80,"rows":24}'), (2, b"x")]:
                self.bridge.pending.clear()
                with patch.object(deskbridge, "read_frame", return_value=packet):
                    self.assertRaises(ValueError, self.bridge._stream, self.conn, None, SIZE, True)
                self.assertEqual(self.bridge.pending, SIZE)
            self.bridge._queue(b"12345")
            self.assertRaises(ValueError, self.bridge._stream, self.conn, None, SIZE, True)
            self.assertEqual(self.bridge.pending, SIZE + b"12345")

    def test_replay_is_bounded_and_flow_waits_for_rendered_output(self):
        source = self.process.stdout
        self.bridge.history.extend(b"old")
        packets = [([source], [], []), ([self.conn], [], []), ([source], [], [])]
        with patch.object(deskbridge, "REPLAY", 4), patch.object(deskbridge, "WINDOW", len(SIZE)), \
                patch.object(deskbridge.select, "select", side_effect=packets) as select, \
                patch.object(deskbridge.os, "read", side_effect=[b"abcdef", b""]), \
                patch.object(deskbridge, "read_frame", return_value=(1, b'{"ack":3}')):
            self.bridge._stream(self.conn, None, SIZE, True)
        self.assertEqual([source in c.args[0] for c in select.call_args_list], [True, False, True])
        self.assertTrue(self.bridge.output.is_set())
        self.assertEqual(self.bridge.history, b"cdef")
        self.assertTrue(self.bridge.finished.is_set())
        self.conn.sendall.assert_has_calls([
            call(frame(1, b"ready")), call(frame(2, b"old")), call(frame(2, b"abcdef")),
            call(frame(1, b"exit") + frame(8, b""))])


if __name__ == "__main__":
    unittest.main()
