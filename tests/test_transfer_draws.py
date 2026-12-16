"""Different failures behind identical tickets, exercised against the real handlers."""
import contextlib
import io
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "lab"))
import audit
import desk
import resilience
import service


class TransferDraws(unittest.TestCase):
    def setUp(self):
        self.enterContext(contextlib.chdir(self.enterContext(tempfile.TemporaryDirectory())))
        self.enterContext(patch.object(service.signal, "signal"))
        self.enterContext(patch.object(service, "log"))

    def start(self, case, seed):
        with patch.dict("os.environ", BF_DRAW=seed):
            service.initialize(case)
        self.app = service.Service(case, case)
        self.app.opts = service.config(case)
        service.validate_policy(case, self.app.opts)

    def request(self, port, path, item=None):
        self.assertEqual(port, 8080)
        method = "POST" if item is not None else "GET"
        return self.app.handle(method, path, json.dumps(item).encode(), "localhost")

    def check(self, fetch=None):
        return audit.POLICIES[self.app.role](fetch or self.request, Path("."))

    def test_customer_view_does_not_identify_the_draw(self):
        for case in ("delivery", "probes", "retries"):
            displays, configs = [], []
            for seed in ("trial-c", "trial-a"):
                self.start(case, seed)
                configs.append(self.app.opts)
                rows = [dict(name=name, ok=ok, detail=text) for name, ok, text in self.check()]
                self.assertFalse(rows[0]["ok"])
                with contextlib.redirect_stdout(io.StringIO()) as display:
                    desk.brief(case)
                    desk.render(rows, case=case)
                displays.append(display.getvalue())
            self.assertEqual(*displays, case)
            self.assertNotEqual(*configs, case)

    def test_identical_retransmission_distinguishes_forgetting_from_wrong_key(self):
        order = dict(id="order", attempt="first", sku="tea")
        for seed, same in [("trial-c", 200), ("trial-a", 201)]:
            self.start("delivery", seed)
            for item, status in [(order, 201), (order, same), (dict(order, attempt="next"), 201)]:
                self.assertEqual(self.request(8080, "/delivery", item), (status, item))
        self.app.opts.update(retention="last")
        self.assertEqual([name for name, ok, _ in self.check() if not ok], ["Late retry"])
        self.app.opts.update(retention="memory")
        self.assertTrue(all(ok for _, ok, _ in self.check()))
        with self.assertRaises(ValueError):
            service.validate_policy("delivery", dict(self.app.opts, retention="typo"))

    def test_hang_distinguishes_a_wrong_restart_rule_from_a_misplaced_sensor(self):
        for seed, hung in [("trial-c", True), ("trial-a", False)]:
            self.start("probes", seed)
            self.assertIs(resilience._probe(self.request, "hang")["restart"], hung)
        self.app.opts.update(live_source="worker")
        self.assertTrue(all(ok for _, ok, _ in self.check()))
        seen = set()

        def sticky(port, path, item):
            code, data = self.request(port, path, item)
            if item["state"] == "dependency" and item["state"] in seen:
                data["traffic"] = True
            seen.add(item["state"])
            return code, data

        self.assertEqual([name for name, ok, _ in self.check(sticky) if not ok], ["Recovery sequence"])
        with self.assertRaises(ValueError):
            service.validate_policy("probes", dict(self.app.opts, live_source="typo"))

    def test_per_request_budget_and_independent_retry_owners(self):
        for seed, writes in [("trial-c", 9), ("trial-a", 1)]:
            self.start("retries", seed)
            self.assertEqual(resilience._attempts(self.request, Path("."), "unsafe"), [504] * writes)
        self.app.opts.update(gateway_retries="1")
        self.assertTrue(all(ok for _, ok, _ in self.check()))
        seen = set()

        def depleted(port, path, item):
            if item["state"] == "transient" and item["state"] in seen:
                self.app.opts.update(gateway_retries="0")
            seen.add(item["state"])
            return self.request(port, path, item)

        self.assertEqual([name for name, ok, _ in self.check(depleted) if not ok], ["Fresh retry budget"])
        with self.assertRaises(ValueError):
            service.validate_policy("retries", dict(self.app.opts, gateway_retries="8", client_retries="1"))
