"""Exercise policy changes against the local handlers and fresh journal entries."""
import contextlib
import itertools
import json
from pathlib import Path
import sys
import tempfile
from types import SimpleNamespace
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "lab"))
import resilience


class Resilience(unittest.TestCase):
    def setUp(self):
        self.enterContext(contextlib.chdir(self.enterContext(tempfile.TemporaryDirectory())))
        self.log = []

    def start(self, case):
        self.assertEqual(resilience.initialize(case), [case])
        lines = Path(case + ".conf").read_text().splitlines()
        opts = dict(line.split("=", 1) for line in lines if not line.startswith("#"))
        self.assertEqual(opts["listen"], "8080")
        resilience.validate(case, opts)
        self.app = SimpleNamespace(role=case, opts=opts)
        code, data = self.fetch(8080, "/" + case)
        self.assertEqual((code, data["service"]), (200, case))
        self.assertIn("Local", data["model"])
        trial = json.loads(Path("trial.json").read_text())
        self.assertIn(trial["state"], data["states"])
        self.assertTrue(resilience.ready(case, self.fetch))
        self.assertFalse(self.check()[0][1])
        return self.fetch(8080, "/" + case, trial)

    def fetch(self, port, path, item=None):
        self.assertEqual(port, 8080)
        method = "POST" if item is not None else "GET"
        return resilience.handle(self.app, method, path, json.dumps(item).encode(), "127.0.0.1", self.log.append)

    def check(self, **changes):
        self.app.opts.update(changes)
        resilience.validate(self.app.role, self.app.opts)
        return resilience.POLICIES[self.app.role](self.fetch, Path("."))

    def failures(self, **changes):
        return [name for name, ok, _ in self.check(**changes) if not ok]

    def test_restart_and_routing_are_independent(self):
        code, decision = self.start("probes")
        self.assertEqual((code, decision["restart"], decision["traffic"]), (200, True, True))
        self.assertEqual(self.failures(liveness="off", readiness="ready"), ["Hang recovery"])
        self.assertEqual(self.failures(liveness="live", readiness="live"), ["Traffic routing"])
        self.assertEqual(self.failures(readiness="ready"), [])
        self.assertFalse(resilience.ready("probes", self.fetch))
        for state in ("start", "dependency", "hang", "healthy"):
            item = {"id": "test", "state": state}
            self.assertEqual(self.fetch(8080, "/probes", item),
                             (200, dict(item, restart=state == "hang", traffic=state == "healthy")))

    def test_probe_rejects_stale_and_malformed_evidence(self):
        self.start("probes")
        self.check(liveness="live", readiness="ready")
        for field in ({"id": "old"}, {"state": "unknown"}, {"restart": []}, {"traffic": 1}):
            def forged(*args):
                code, data = self.fetch(*args)
                return code, dict(data, **field)
            self.assertFalse(all(ok for _, ok, _ in resilience.probes(forged, Path("."))))

    def test_retry_budget_counts_both_layers_and_preserves_safe_recovery(self):
        code, trial = self.start("retries")
        self.assertEqual((code, trial["attempts"]), (503, 9))
        self.assertEqual(self.failures(client_retries="0", gateway_retries="0"), ["Transient recovery"])
        self.assertEqual(self.failures(client_retries="1"), ["Permanent error", "Unsafe write"])
        for client, gateway in itertools.product(range(3), repeat=2):
            with self.subTest(client=client, gateway=gateway):
                total = (client + 1) * (gateway + 1)
                failures = self.failures(client_retries=str(client), gateway_retries=str(gateway), retry="safe")
                if total > 2:
                    self.assertEqual(failures, ["Upstream load"])
                elif total == 1:
                    self.assertEqual(failures, ["Transient recovery"])
                else:
                    self.assertEqual(failures, [])
                    self.assertFalse(resilience.ready("retries", self.fetch))

    def test_timeout_after_commit_and_forged_receipts(self):
        self.start("retries")
        self.fetch(8080, "/retries", {"id": "write", "state": "unsafe"})
        rows = [json.loads(row) for row in Path("attempts.ndjson").read_text().splitlines()]
        writes = [row for row in rows if row["id"] == "write"]
        self.assertEqual(len(writes), 9)
        self.assertTrue(all(row["status"] == 504 and row["committed"] for row in writes))
        self.assertEqual(self.failures(client_retries="1", gateway_retries="0", retry="safe"), [])

        def pretend(port, path, item):
            code, count = {"overload": (503, 2), "transient": (200, 2), "permanent": (422, 1),
                           "unsafe": (504, 1), "healthy": (200, 1)}[item["state"]]
            return code, dict(item, attempts=count)

        self.assertFalse(any(ok for _, ok, _ in resilience.retries(pretend, Path("."))))

        def undercount(*args):
            code, data = self.fetch(*args)
            return code, dict(data, attempts=data["attempts"] - 1)

        self.assertFalse(any(ok for _, ok, _ in resilience.retries(undercount, Path("."))))

    def test_cold_attempts_and_redirected_journal(self):
        self.start("retries")
        with tempfile.TemporaryDirectory() as folder, contextlib.chdir(folder):
            self.assertEqual(self.failures(client_retries="0", gateway_retries="1", retry="safe"), [])
            journal = Path("attempts.ndjson")
            archive = journal.rename("archive")
            original = archive.read_bytes()
            journal.symlink_to(archive)
            self.assertTrue(self.failures())
            self.assertEqual(self.fetch(8080, "/retries", {"id": "1", "state": "healthy"})[0], 503)
            self.assertEqual(archive.read_bytes(), original)

    def test_invalid_requests_and_unbounded_settings(self):
        for case in ("probes", "retries"):
            self.start(case)
            for key in self.app.opts.keys() - {"listen"}:
                for value in ("", "-1", "999999999", "typo"):
                    with self.assertRaises(ValueError):
                        resilience.validate(case, {**self.app.opts, key: value})
            state = resilience.STATES[case][0]
            for bad in ([], {}, {"id": [], "state": state}, {"id": "a\nb", "state": state},
                        {"id": "item", "state": {}}, {"id": "test", "state": "other"}):
                self.assertEqual(self.fetch(8080, "/" + case, bad)[0], 400)
            self.assertEqual(self.fetch(8080, "/" + case + "/extra")[0], 404)
