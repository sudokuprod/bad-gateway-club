"""Exercise the telemetry handlers and policies without binding a socket."""
import contextlib
import csv
import json
import math
from pathlib import Path
import sys
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "lab"))
import telemetry


class Telemetry(unittest.TestCase):
    def setUp(self):
        self.enterContext(contextlib.chdir(self.enterContext(tempfile.TemporaryDirectory())))

    def start(self, case):
        self.assertEqual(telemetry.initialize(case), [case])
        lines = Path(case + ".conf").read_text().splitlines()
        opts = dict(line.split("=", 1) for line in lines if not line.startswith("#"))
        self.assertEqual(opts["listen"], "8080")
        telemetry.validate(case, opts)
        self.app = SimpleNamespace(role=case, opts=opts)
        self.assertTrue(telemetry.ready(case, self.request))
        self.assertFalse(self.check()[0])

    def request(self, port, path, item=None):
        self.assertEqual(port, 8080)
        method = "POST" if item is not None else "GET"
        return telemetry.handle(self.app, method, path, json.dumps(item).encode(), "127.0.0.1", lambda _: None)

    def check(self, **updates):
        self.app.opts.update({k: str(v) for k, v in updates.items()})
        telemetry.validate(self.app.role, self.app.opts)
        rows = telemetry.POLICIES[self.app.role](self.request, Path("."))
        return [ok for _, ok, _ in rows]

    @staticmethod
    def totals():
        with Path("access.tsv").open() as stream:
            return sorted(int(row["total_ms"]) for row in csv.DictReader(stream, delimiter="\t")
                          if row["route"] == "/orders" and 200 <= int(row["status"]) < 300
                          and row["total_ms"].isdigit())

    def test_numeric_nearest_rank_for_different_traffic_captures(self):
        tails = set()
        for seed in range(10):
            with patch.object(telemetry.secrets, "token_hex", return_value=f"{seed:016x}"):
                self.start("latency")
            values = self.totals()
            rank = math.ceil(.95 * len(values))
            tails.add(len(values) - rank)
            self.assertEqual(self.check(count=len(values)), [True, False, True])
            # Maximum, rounded-down rank, upstream column, or missing times counted as zero.
            for wrong in (values[-1], values[rank - 2], 400):
                self.assertEqual(self.check(p95_ms=wrong), [True, False, True])
            self.assertEqual(self.check(p95_ms=values[rank - 1], count=len(values) + 2), [False, True, True])
            self.assertEqual(self.check(count=len(values)), [True] * 3)
            self.assertEqual(self.check(), [True] * 3)
        self.assertEqual(tails, {1, 2})

    def test_report_must_describe_the_original_regular_file_even_after_reload(self):
        self.start("latency")
        source = Path("access.tsv")
        values = self.totals()
        self.assertTrue(all(self.check(count=len(values), p95_ms=values[math.ceil(.95 * len(values)) - 1])))
        source.write_bytes(source.read_bytes()[:-1])
        self.assertEqual(self.check(), [True, True, False])
        new_seed = f"{int(self.app.opts['seed'], 16) ^ 1:016x}"
        source.write_bytes(telemetry._access(new_seed))
        self.assertFalse(any(self.check(seed=new_seed)))
        self.start("latency")
        source.rename("other.tsv")
        self.assertFalse(self.check()[-1])
        source.symlink_to("other.tsv")
        self.assertFalse(self.check()[-1])

    def test_alert_boundaries_short_bursts_recovery_and_fresh_runs(self):
        self.start("alerts")
        self.assertEqual(json.loads(Path("trial.json").read_text()), telemetry.TRIAL)
        self.assertEqual(self.check(threshold=5)[:2], [True, False])
        for threshold in (1, 4, 5, 6, 100):
            for minutes in (1, 2, 3, 4, 60):
                passed = all(self.check(threshold=threshold, minutes=minutes))
                self.assertEqual(passed, (threshold, minutes) == (5, 3))
        self.assertTrue(all(self.check(threshold=5, minutes=3)))
        for samples, expected in (([5, 5, 5, 100], [False, False, True, True]),
                                  ([100, 4, 5, 5, 5, 4], [False, False, False, False, True, False])):
            code, data = self.request(8080, "/alerts", {"id": "test", "samples": samples})
            self.assertEqual((code, data["firing"]), (200, expected))
            self.assertTrue(data["ack"])
        for mode in ("repeat", "muted"):
            self.assertEqual(self.check(notify=mode), [True, True, False, True])

    def test_invalid_inputs_and_unrelated_responses(self):
        for case in telemetry.POLICIES:
            self.start(case)
            for key in self.app.opts.keys() - {"listen"}:
                for value in (None, True, "", "-1", "2.5", "100001", "x", "0x10"):
                    self.assertRaises(ValueError, telemetry.validate, case, {**self.app.opts, key: value})
            for payload in ([], {}, 1, {"id": "bad\nname"}, {"id": True}):
                self.assertEqual(self.request(8080, "/" + case, payload)[0], 400)
            for result in ((503, {}), (200, []), (200, {"id": "stale"})):
                rows = telemetry.POLICIES[case](lambda *_: result, Path("."))
                self.assertFalse(any(ok for _, ok, _ in rows))
        self.start("alerts")
        for samples in ([], None, "5", [True], [5.0], [101], [-1], [5] * 61):
            self.assertEqual(self.request(8080, "/alerts", {"id": "a", "samples": samples})[0], 400)
