"""Passive service observations. Test with synthetic timestamps, without Docker or external traffic."""
from contextlib import ExitStack
import json
import os
from pathlib import Path
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch

from lab import pulse


class Pulse(unittest.TestCase):
    def setUp(self):
        stack = ExitStack()
        self.addCleanup(stack.close)
        self.root = Path(stack.enter_context(tempfile.TemporaryDirectory()))
        stack.enter_context(patch.object(pulse, "ROOT", self.root))
        stack.enter_context(patch.object(pulse, "_workers", return_value=[21000, 1040]))
        self.time = 1700000000000000
        stack.enter_context(patch.object(pulse.time, "time_ns", side_effect=lambda: self.time * 1000))
        self.proxy = SimpleNamespace(case="checkout", role="proxy")
        self.orders = SimpleNamespace(case="checkout", role="orders")

    def snapshot(self):
        sample = pulse.snapshot("checkout")
        self.assertIsNotNone(sample)
        result = pulse.public("checkout", sample)
        self.assertIsNotNone(result)
        return result

    def send(self, code, micros=500, service=None, path="/orders"):
        self.time += 100
        pulse.record(service or self.proxy, "POST", path, code, micros * 1000)

    def test_idle_sampling_sends_no_requests_and_does_not_count_hops_twice(self):
        initial = self.snapshot()
        self.assertEqual((initial["total"], initial["logs"], initial["p95"]), (0, [], None))
        self.assertFalse(any(self.root.iterdir()))
        self.send(0, service=self.orders)
        self.send(502)
        self.send(404)
        self.send(200, 125, path="/health")
        self.send(0)
        data = self.snapshot()
        self.assertEqual(data["bins"][-1], [1, 3])
        self.assertEqual((data["total"], data["errors"], len(data["logs"])), (4, 3, 5))
        self.assertEqual(data["logs"][-1]["role"], "orders")
        self.assertEqual(data["logs"][1]["path"], "/health")
        self.assertEqual(data, self.snapshot())
        self.time += pulse.WINDOW * pulse.SECOND
        after = self.snapshot()
        self.assertEqual((after["total"], after["errors"], after["p95"]), (0, 0, None))
        self.assertEqual(after["logs"], data["logs"])

    def test_nearest_rank_per_second_bins_and_bounded_ring(self):
        for i in range(1, 21):
            self.send(200, i)
        self.time += pulse.SECOND
        data = self.snapshot()
        self.assertEqual(data["p95"], 19)
        self.assertEqual(data["bins"][-2:], [[20, 0], [0, 0]])
        with patch.object(pulse, "CAPACITY", 68):
            for _ in range(52):
                self.send(503)
            data = self.snapshot()
            self.assertTrue(data["clipped"])
            self.assertEqual((data["total"], data["errors"]), (68, 52))
            self.assertEqual(len(data["logs"]), 64)
            self.assertEqual(next(self.root.iterdir()).stat().st_size, 68 * pulse.ENTRY.size)

    def test_only_numeric_values_and_allowlisted_route_families_leave_the_sandbox(self):
        self.send(200, path="/orders/private-id?key=private-value")
        self.send(404, path="/private-service")
        data = self.snapshot()
        self.assertEqual([x["path"] for x in data["logs"]], ["/…", "/orders"])
        self.assertNotIn("private", json.dumps(data))
        self.assertNotIn(b"private", next(self.root.iterdir()).read_bytes())
        raw = dict(pulse.snapshot("checkout"), name="private", logs_text="private")
        self.assertEqual(pulse.public("checkout", raw), data)
        for key, value in (("logs", [["bad"] * 6]), ("bins", [[1, 0]] * 30), ("workers", ["secret", 0]),
                           ("at", -1), ("errors", True), ("p95", float("inf")), ("total", "0")):
            self.assertIsNone(pulse.public("checkout", {**raw, key: value}))
        raw["logs"][0][-1] = -1
        self.assertIsNone(pulse.public("checkout", raw))

    def test_unusable_files_do_not_block_or_change_service_result(self):
        target = self.root / "private"
        target.write_bytes(b"untouched")
        ring = self.root / ".bgc-traffic-proxy"
        ring.symlink_to(target)
        self.send(200)
        self.assertIsNone(pulse.snapshot("checkout"))
        self.assertEqual(target.read_bytes(), b"untouched")
        ring.unlink()
        os.mkfifo(ring)
        self.send(200)
        self.assertIsNone(pulse.snapshot("checkout"))

    def test_role_routing(self):
        self.assertEqual(pulse.roles("rollout"), ("rollout", "blue", "mint", "gold", "rose"))
        self.assertEqual(pulse.roles("returns"), pulse.roles("checkout"))
        self.assertEqual(pulse.roles("unknown"), ("unknown",))


class Workers(unittest.TestCase):
    def test_worker_cpu_time_and_resident_pages(self):
        with tempfile.TemporaryDirectory() as directory:
            proc = Path(directory)
            children = proc / "1/task/1/children"
            children.parent.mkdir(parents=True)
            children.write_text("33 34 ")
            for pid in ("33", "34"):
                path = proc / pid
                path.mkdir()
                fields = ["0"] * 22
                fields[0], fields[11], fields[12], fields[21] = "S", "100", "20", "25"
                (path / "stat").write_text(pid + " (worker ) name) " + " ".join(fields))
            with patch.object(os, "sysconf", side_effect={"SC_CLK_TCK": 100, "SC_PAGESIZE": 4096}.__getitem__):
                self.assertEqual(pulse._workers(proc), [2400000, 200])
