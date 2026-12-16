"""Independent failure, counterexample and recovery for each AI operations draw."""
import contextlib
import json
from pathlib import Path
import tempfile
import sys
import unittest
from unittest.mock import patch
from types import SimpleNamespace

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "lab"))
import aiops
from service import config


class Ops(unittest.TestCase):
    def setUp(self):
        self.enterContext(contextlib.chdir(self.enterContext(tempfile.TemporaryDirectory())))

    def serve(self, port, path, item):
        self.assertEqual(port, 8080)
        return aiops.handle(self.app, "POST", path, json.dumps(item), "", lambda *_: None)

    def test_draws(self):
        remedies = {
            "inference": (("empty", "1", "short"), ("relevant", "1", "full")),
            "evals": (("each", "unique", "freeze"), ("each", "unique", "quality")),
            "copilot": (("current", "require", "disable"), ("current", "require", "review")),
        }
        for case, (bad, good) in remedies.items():
            configs = []
            for seed in ("trial-a", "trial-c"):
                with self.subTest(case=case, seed=seed), patch.dict("os.environ", BF_DRAW=seed):
                    aiops.initialize(case)
                    opts = config(case)
                    configs.append(opts)
                    aiops.validate(case, opts)
                    self.app = SimpleNamespace(role=case, opts=opts)
                    check = lambda: [ok for _, ok, _ in aiops.POLICIES[case](self.serve, Path("."))]
                    self.assertTrue(aiops.ready(case, self.serve))
                    self.assertFalse(check()[0])
                    self.app.opts = dict(zip(aiops.OPTIONS[case], bad, strict=True))
                    self.assertTrue(check()[0])
                    self.assertFalse(all(check()))
                    self.app.opts = dict(zip(aiops.OPTIONS[case], good, strict=True))
                    self.assertTrue(all(check()) and all(check()))
                    self.assertFalse(any(ok for _, ok, _ in aiops.POLICIES[case](lambda *_: (200, {}), Path("."))))
            self.assertNotEqual(*configs)

    def test_unknown_payloads_cannot_trigger_advice(self):
        for case in aiops.POLICIES:
            app = SimpleNamespace(role=case)
            for raw in ('[]', '{"id":"demo","state":"unlisted"}', '{"id":[]}', '{}', ''):
                self.assertEqual(aiops.handle(app, "POST", "/" + case, raw, "", None)[0], 400)
            self.assertRaises(ValueError, aiops.validate, case, {})
