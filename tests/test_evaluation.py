import json
from pathlib import Path
import tempfile
import unittest

from evaluation import evaluate, read
from engine import EngineError


class Evaluation(unittest.TestCase):
    def setUp(self):
        self.rows = [dict(sample=str(i), slice="ru", passed=i < 3, cost_micros=100, latency_ms=800) for i in range(4)]

    def check(self, rows, required=("ru",)):
        return evaluate(rows, required, 4, 75, 800, 100)

    def test_exact_thresholds_and_missing_slices(self):
        self.assertTrue(self.check(self.rows)["release"])
        result = self.check(self.rows, ["ru", "en"])
        self.assertFalse(result["release"])
        self.assertEqual(result["slices"][0]["failures"], ["coverage"])
        self.assertFalse(self.check([])["release"])

    def test_duplicate_rows_cannot_inflate_quality(self):
        self.rows[1]["passed"] = False
        report = self.check(self.rows + [self.rows[0]] * 40)
        self.assertEqual(report["duplicate_rows"], 40)
        self.assertEqual(report["slices"][0]["failures"], ["quality"])
        self.assertRaises(EngineError, self.check, self.rows + [self.rows[0] | {"passed": False}])

    def test_nearest_rank_and_unrounded_cost(self):
        rows = [self.rows[0] | {"sample":str(i)} for i in range(20)]
        rows[1].update(latency_ms=999, cost_micros=101)
        self.assertEqual(self.check(rows)["slices"][0]["failures"], ["cost"])
        rows[3]["latency_ms"] = 801
        self.assertEqual(self.check(rows)["slices"][0]["failures"], ["latency", "cost"])

    def test_reject_text_extra_fields_and_wrong_types(self):
        with tempfile.TemporaryDirectory() as d:
            path = Path(d) / "rows.jsonl"
            for fields in ({"latency_ms": True}, {"passed": 1}, {"prompt": "not accepted"}, {"slice":"bad\nid"}):
                path.write_text(json.dumps(self.rows[0] | fields))
                with self.assertRaises(EngineError):
                    list(read(path))
