"""Deterministic checkout traffic checks. No sockets or real service calls."""
import contextlib
import io
import json
import os
from pathlib import Path
import signal
import tempfile
import unittest
from unittest.mock import patch

from lab import loadwave as wave


class Response:
    def __init__(self, status, body):
        self.status = status
        self.body = body
        self.length = len(body)

    def read(self, limit):
        data = self.body[:limit]
        self.length -= len(data)
        return data


class Wave(unittest.TestCase):
    def setUp(self):
        self.root = Path(self.enterContext(tempfile.TemporaryDirectory()))
        self.file = self.root / wave.STATE
        self.enterContext(patch.object(wave, "ROOT", self.root))
        self.output = self.enterContext(contextlib.redirect_stdout(io.StringIO()))
        self.sleep = self.enterContext(patch.object(wave.time, "sleep"))
        self.links = self.enterContext(patch.object(wave.http.client, "HTTPConnection"))
        self.connection = self.links.return_value
        self.connection.getresponse.side_effect = self.answer
        self.orders = {}
        self.samples = []

    def answer(self):
        args = self.connection.request.call_args.args
        sample = wave.snapshot()
        self.samples.append(sample)
        if args[0] == "POST":
            self.assertEqual(args[1], "/orders")
            item = json.loads(args[2])
            self.assertNotIn(item["id"], self.orders)
            self.orders[item["id"]] = item
            return Response(201, args[2].encode())
        self.assertEqual(args[0], "GET")
        prefix, key = args[1].rsplit("/", 1)
        self.assertEqual(prefix, "/orders")
        return Response(200, json.dumps(self.orders[key]).encode())

    def test_fixed_profile_and_numeric_live_snapshots(self):
        self.assertIsNone(wave.snapshot())
        self.assertFalse(any(self.root.iterdir()))
        self.assertEqual(wave.run(), 0)
        self.assertEqual(self.links.call_count, 24)
        self.assertEqual(self.connection.close.call_count, 24)
        for call in self.links.call_args_list:
            self.assertEqual(call.args, ("127.0.0.1", 8080))
            self.assertEqual(call.kwargs, {"timeout": 1})
        self.assertEqual(len(self.orders), 12)
        self.assertEqual([x.args[0] for x in self.sleep.call_args_list], [.6, .6, 1.2, .6])
        for i, sample in enumerate(self.samples):
            self.assertEqual(sample["state"], 0)
            self.assertEqual(len(sample["rows"]), i // 2)
        final = wave.snapshot()
        self.assertEqual((final["state"], final["passed"]), (1, 12))
        self.assertEqual([r["phase"] for r in final["rows"]], [0] * 2 + [1] * 8 + [2] * 2)
        self.assertEqual(wave.public(final), final)
        self.assertIn("12/12 orders verified", self.output.getvalue())
        for key in self.orders:
            self.assertNotIn(key, self.file.read_text() + self.output.getvalue())
        self.assertLess(self.file.stat().st_size, wave.LIMIT)

    def test_profiles_are_repeatable_and_accept_no_custom_arguments(self):
        for profile in ("ramp", "steady", "burst"):
            self.sleep.reset_mock()
            self.assertEqual(wave.run(profile), 0)
            sample = wave.snapshot()
            self.assertEqual(sample["profile"], profile)
            self.assertGreater(sample["elapsedUs"], 0)
            self.assertEqual(sample["passed"], 12)
            self.assertEqual([r.args[0] for r in self.sleep.call_args_list],
                             [n for n in wave.DELAYS[profile] if n])
            self.assertIsNone(wave.public(sample | dict(profile="unknown")))
            self.assertIsNone(wave.public(sample | dict(elapsedUs=-1)))
        self.assertRaises(ValueError, wave.run, "custom")

    def test_bad_ack_and_lost_or_wrong_orders_are_different(self):
        def changed():
            reply = self.answer()
            n = self.connection.request.call_count
            if n == 1:
                return Response(201, b'{"id":"other"}')
            if n == 4:
                return Response(200, b'{"id":"another-order"}')
            if n == 5:
                return Response(502, b'{"message":"private"}')
            if n == 8:
                raise TimeoutError("private")
            return reply

        self.connection.getresponse.side_effect = changed
        self.assertEqual(wave.run(), 1)
        result = wave.snapshot()
        self.assertEqual(result["passed"], 8)
        self.assertEqual([(r["post"], r["get"], r["ack"], r["match"]) for r in result["rows"][:4]],
                         [(201, 200, False, True), (201, 200, True, False),
                          (502, 200, False, True), (201, 0, True, False)])
        self.assertNotIn("private", self.file.read_text() + self.output.getvalue())
        self.assertIn("8/12 orders verified", self.output.getvalue())
        self.assertEqual(self.links.call_count, 24)

    def test_malformed_and_oversized_replies_do_not_count(self):
        for body in (b"[]", b"{}", b"not-json", b"[" * 1024, b"0" * 2048):
            with self.subTest(body=body[:10]):
                self.connection.getresponse.side_effect = [Response(201, body)]
                _, ok, _ = wave._request({"id": "test", "units": 2}, read=False)
                self.assertFalse(ok)

    def test_public_rebuilds_counters_and_rejects_bad_rows(self):
        row = dict(phase=0, post=201, get=200, ack=True, match=True, postUs=7, getUs=11)
        sample = dict(at=42, state=0, rows=[row], passed=10, p95=1, secret="private")
        clean = wave.public(sample)
        self.assertEqual((clean["passed"], clean["p95"]), (1, 18))
        self.assertNotIn("private", json.dumps(clean))
        for key, value in (("at", True), ("at", 2**53), ("state", 1), ("state", -1),
                           ("rows", "bad"), ("rows", [None]), ("rows", [row] * 13)):
            with self.subTest(key=key):
                self.assertIsNone(wave.public(sample | {key: value}))
        for key, value in (("phase", 1), ("post", 502), ("post", 600), ("get", False),
                           ("ack", 1), ("match", None), ("getUs", float("inf")), ("postUs", -1)):
            with self.subTest(key=key):
                self.assertIsNone(wave.public(sample | dict(rows=[row | {key: value}])))
        self.assertEqual(wave.public(sample | dict(rows=[row | dict(id="private")])), clean)

    def test_ambiguous_or_incomplete_echoes_do_not_acknowledge_writes(self):
        order = {"id": "test", "units": 2}
        truncated = Response(201, json.dumps(order).encode())
        truncated.length += 1
        self.connection.getresponse.side_effect = [
            truncated, Response(201, b'{"id":"other","id":"test","units":2}'),
            Response(201, b'{"id":"test","units":2.0}')]
        for _ in range(3):
            code, ok, _ = wave._request(order, read=False)
            self.assertEqual((code, ok), (201, False))

    def test_latency_is_measured_but_not_graded(self):
        ticks = iter([n * 1000000000 for n in range(48)])
        with patch.object(wave.time, "monotonic_ns", side_effect=ticks):
            self.assertEqual(wave.run(), 0)
        self.assertEqual(wave.snapshot()["p95"], 2_000_000)

    def test_interrupt_and_deadline_publish_partial_results_and_release_lock(self):
        original = signal.getsignal(signal.SIGALRM)
        for exc, code in ((KeyboardInterrupt, 130), (wave._Expired, 2)):
            with self.subTest(code=code):
                self.sleep.side_effect = exc
                self.assertEqual(wave.run(), code)
                self.assertEqual(wave.snapshot()["state"], 2)
                self.assertEqual(len(wave.snapshot()["rows"]), 1)
                self.assertEqual(signal.getsignal(signal.SIGALRM), original)
        self.sleep.side_effect = None
        self.assertEqual(wave.run(), 0)

    def test_no_parallel_profile_or_stale_running_marker(self):
        attempts = []
        self.sleep.side_effect = lambda _: attempts.append(wave.run())
        self.assertEqual(wave.run(), 0)
        self.assertEqual(attempts, [2] * 4)
        self.assertEqual(self.links.call_count, 24)
        self.file.write_text('{"at":1,"state":0,"rows":[]}')
        self.assertEqual(wave.snapshot()["state"], 2)

    def test_damaged_storage_cannot_block_or_redirect_writes(self):
        private = self.root / "private"
        private.write_text("unchanged")
        self.file.symlink_to(private)
        self.assertIsNone(wave.snapshot())
        self.assertEqual(wave.run(), 0)
        self.assertEqual(private.read_text(), "unchanged")
        for payload in (b"not-json", b"x" * (wave.LIMIT + 1), b"[[" * 1200):
            self.file.write_bytes(payload)
            self.assertIsNone(wave.snapshot())
        self.file.unlink()
        os.mkfifo(self.file)
        self.assertIsNone(wave.snapshot())
        (self.root / wave.LOCK).unlink()
        (self.root / wave.LOCK).symlink_to(private)
        self.assertEqual(wave.run(), 2)
        self.assertEqual(private.read_text(), "unchanged")
