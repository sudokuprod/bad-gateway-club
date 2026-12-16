"""Paired AI canary, admission policy and exactly-once handoff at rollback."""
import contextlib
import itertools
import json
from pathlib import Path
import sys
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "lab"))
import aiops
from service import config


class ModelGate(unittest.TestCase):
    def setUp(self):
        self.enterContext(contextlib.chdir(self.enterContext(tempfile.TemporaryDirectory())))
        opts = dict(scope="locale", compare="paired", rollback="replay")
        self.app = SimpleNamespace(role="modelgate", records={}, opts=opts)
        self.log = []

    def serve(self, port, path, item):
        self.assertEqual((port, path), (8080, "/modelgate"))
        status, body = aiops.handle(self.app, "POST", path, json.dumps(item), "", self.log.append)
        return status, json.loads(json.dumps(body))

    def post(self, state="candidate", key="replay", expected=200, **fields):
        status, reply = self.serve(8080, "/modelgate", dict(id=key, state=state, **fields))
        self.assertEqual(status, expected)
        return reply

    def checks(self, fetch=None):
        return {name: ok for name, ok, _ in aiops.modelgate(fetch or self.serve, Path("."))}

    def test_equal_opening_different_single_signal_experiments(self):
        first, observations = [], set()
        for seed in ("trial-c", "trial-a"):
            with patch.dict("os.environ", BF_DRAW=seed):
                aiops.initialize("modelgate")
            self.app.opts = config("modelgate")
            aiops.validate("modelgate", self.app.opts)
            self.assertTrue(aiops.ready("modelgate", self.serve))
            self.assertFalse(self.checks()["Canary decision"])
            first.append(self.post())
            observations.add((self.post("quality")["decision"], self.post("burst")["decision"]))
        self.assertEqual(first[0], first[1])
        self.assertEqual(observations, {("promote", "rollback"), ("rollback", "promote")})

    def test_replay_matches_public_evaluation_examples(self):
        trace = self.post()
        for version, filename in (("baseline", "baseline"), ("candidate", "regressed")):
            rows = [json.loads(line) for line in (ROOT / "examples" / (filename + ".jsonl")).read_text().splitlines()]
            for lang in ("en", "ru"):
                group = [r for r in rows if r["slice"] == lang]
                expected = [sum(r["passed"] for r in group), len(group),
                            sum(r["cost_micros"] for r in group) // len(group)]
                self.assertEqual(trace["slices"][lang][version], expected)
        self.assertTrue(trace["paired"])
        self.assertEqual(self.post("cost")["decision"], "rollback")
        self.assertEqual(self.post("boundary")["decision"], "promote")
        self.assertFalse(self.post("mismatch")["paired"])

    def test_only_safe_policies_pass_including_both_valid_handoffs(self):
        options = aiops.OPTIONS["modelgate"]
        for values in itertools.product(*options.values()):
            with self.subTest(settings=values):
                self.app.opts = dict(zip(options, values, strict=True))
                rows = self.checks()
                self.assertEqual(all(rows.values()), values[:2] == ("locale", "paired")
                                 and values[-1] in ("drain", "replay"))
                if values[1] == "freeze":
                    self.assertFalse(rows["Eligible releases"])
                if values[:2] == ("locale", "paired") and values[-1] in ("drop", "restart"):
                    self.assertEqual([k for k, ok in rows.items() if not ok], ["Request continuity"])

    def test_reload_preserves_inflight_requests_and_late_retry_is_idempotent(self):
        self.app.opts["compare"] = "absolute"
        start = self.post(phase="open")
        self.assertEqual(start["pending"], ["replay-2", "replay-3"])
        self.app.opts["compare"] = "paired"
        self.assertEqual(self.post(phase="decide")["active"], "v1")
        self.assertEqual(self.post("healthy", "next", phase="open")["decision"], "observe")
        result = self.post(phase="finish")
        self.assertEqual(result["completed"], [["replay-1", "v2"], ["replay-2", "v1"],
                                                ["replay-3", "v1"], ["replay-4", "v1"]])
        self.assertEqual(self.post("healthy", "next", phase="finish")["active"], "v2")
        self.assertEqual(self.post(phase="finish"), result)
        self.assertEqual(result["pending"], [])

    def test_rejects_malformed_evidence_and_equal_count_substitution(self):
        self.assertFalse(any(self.checks(lambda *_: (200, {})).values()))

        def tampered(port, path, item):
            status, body = self.serve(port, path, item)
            if item.get("phase") == "finish" and item["state"] == "burst":
                body["completed"][-2] = body["completed"][-1]
            return status, body

        self.assertFalse(self.checks(tampered)["Request continuity"])

    def test_full_buffer_does_not_evict_live_work(self):
        self.post(phase="wrong", expected=400)
        self.post(phase="finish", expected=409)
        for n in range(64):
            self.post(key=str(n), phase="open")
        self.post(phase="open", expected=409)
        visible = self.app.model_snapshot
        self.assertTrue(all(self.checks().values()))
        self.assertIs(self.app.model_snapshot, visible)
        self.assertEqual(len(self.app.records), 64)
        self.post("healthy", "1", phase="decide", expected=409)
        self.post(key="1", phase="finish")
        self.post(phase="open")
        self.assertEqual(len(self.app.records), 64)
        self.assertEqual(len(self.post(key="0", phase="finish")["completed"]), 4)
