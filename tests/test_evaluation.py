import json
from pathlib import Path
import subprocess
import sys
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


ROOT = Path(__file__).resolve().parents[1]


class PairedEvaluation(unittest.TestCase):
    def setUp(self):
        self.base = [dict(sample=str(i), slice="en", passed=True, cost_micros=0, latency_ms=720)
                     for i in range(4)]

    def compare(self, rows, baseline=None, **limits):
        return evaluate(rows, ["en"], 4, 75, 800, 12000,
                        baseline=self.base if baseline is None else baseline, **limits)

    def test_sample_set_must_match_even_at_equal_counts(self):
        candidate = self.base[:-1] + [self.base[-1] | {"sample": "replacement"}]
        report = self.compare(candidate)
        self.assertFalse(report["release"])
        group = report["slices"][0]
        self.assertEqual(group["failures"], ["different_samples"])
        self.assertEqual(group["comparison"], dict(matched=3, missing=1, extra=1))

    def test_missing_and_new_groups_are_checked_even_when_not_required(self):
        extra = [r | {"slice": "ru"} for r in self.base]
        report = self.compare(self.base, self.base + extra)
        self.assertFalse(report["release"])
        omitted = report["slices"][1]
        self.assertEqual(omitted["failures"], ["coverage", "different_samples"])
        self.assertEqual(omitted["comparison"]["missing"], 4)
        added = self.compare(self.base + extra)["slices"][1]
        self.assertEqual(added["failures"], ["different_samples"])
        self.assertEqual(added["comparison"]["extra"], 4)
        self.assertFalse(self.compare(self.base, [])["release"])
        self.assertEqual(self.compare([], [])["slices"][0]["failures"], ["coverage"])

    def test_pairing_uses_ids_and_ignores_repetition_on_either_side(self):
        baseline = self.base + [self.base[1]] * 3
        report = self.compare(reversed(self.base + [self.base[0]]), baseline)
        self.assertTrue(report["release"])
        self.assertEqual(report["baseline_duplicate_rows"], 3)
        self.assertEqual(report["duplicate_rows"], 1)
        self.assertEqual(report["slices"][0]["comparison"]["matched"], 4)
        with self.assertRaisesRegex(EngineError, "baseline"):
            self.compare(self.base, baseline + [self.base[2] | {"passed": False}])

    def test_zero_cost_and_unrounded_deltas_use_exact_comparisons(self):
        baseline = [self.base[0] | {"sample": str(i)} for i in range(400)]
        rows = [*baseline[1:], baseline[0] | {"cost_micros": 1}]
        group = self.compare(rows, baseline)["slices"][0]
        self.assertEqual(group["mean_cost_micros"], 0)
        self.assertEqual(group["comparison"]["mean_cost_delta_micros"], .0025)
        self.assertEqual(group["failures"], ["cost_regression"])
        self.assertTrue(self.compare(rows, baseline, max_cost_increase_micros=1)["release"])

    def test_losses_and_gains_are_paired_even_if_aggregate_quality_is_flat(self):
        baseline = self.base[:-1] + [self.base[-1] | {"passed": False}]
        rows = [*self.base[1:], self.base[0] | {"passed": False}]
        group = self.compare(rows, baseline)["slices"][0]
        self.assertEqual(group["failures"], [])
        self.assertEqual(group["comparison"]["quality_delta_pp"], 0)
        self.assertEqual(group["comparison"]["lost"], 1)
        self.assertEqual(group["comparison"]["gained"], 1)

    def test_regression_limits_are_inclusive_without_overriding_absolute_budgets(self):
        rows = self.base[:-1] + [self.base[-1] | {"passed": False, "cost_micros": 4, "latency_ms": 800}]
        limits = dict(max_quality_drop_pp=25, max_p95_increase_ms=80, max_cost_increase_micros=1)
        self.assertTrue(self.compare(rows, **limits)["release"])
        self.assertFalse(self.compare(rows, **{**limits, "max_quality_drop_pp": 24})["release"])
        rows[-1]["latency_ms"] += 1
        self.assertEqual(self.compare(rows, **limits)["slices"][0]["failures"], ["latency", "latency_regression"])
        limits["max_p95_increase_ms"] += 1
        self.assertEqual(self.compare(rows, **limits)["slices"][0]["failures"], ["latency"])

    def test_invalid_limits_and_more_than_64_distinct_groups(self):
        with self.assertRaises(EngineError):
            self.compare(self.base, max_quality_drop_pp=101)
        with self.assertRaises(EngineError):
            self.compare(self.base, max_p95_increase_ms=-1)
        with self.assertRaises(EngineError):
            self.compare(self.base, max_cost_increase_micros=-1)
        baseline = [self.base[0] | {"slice": str(i)} for i in range(64)]
        with self.assertRaises(EngineError):
            self.compare(self.base, baseline)

    def cli(self, file, *flags, expected=0):
        result = subprocess.run([sys.executable, "-B", "bgc", "evaluate", "examples/" + file + ".jsonl",
                                 "--require", "en", "--require", "ru", *flags],
                                cwd=ROOT, timeout=10, text=True, capture_output=True)
        self.assertEqual(result.returncode, expected, result.stderr)
        return result.stdout

    def test_cli_examples_expose_per_slice_decision(self):
        flags = ["--baseline", "examples/baseline.jsonl"]
        self.assertIn("PASS", self.cli("accepted", *flags))
        simple = json.loads(self.cli("regressed", "--json"))
        self.assertTrue(simple["release"])
        self.assertEqual(set(simple), {"release", "slices", "duplicate_rows"})
        paired = json.loads(self.cli("regressed", *flags, "--json", expected=1))
        self.assertFalse(paired["release"])
        self.assertEqual(paired["slices"][0]["failures"],
                         ["quality_regression", "latency_regression", "cost_regression"])
        self.assertEqual(paired["slices"][1]["failures"], [])
        self.assertIn("PASS", self.cli("regressed", *flags, "--max-quality-drop-pp", "25",
                                      "--max-p95-increase-ms", "80", "--max-cost-increase-micros", "500"))
        self.assertEqual(self.cli("accepted", "--max-p95-increase-ms", "0", expected=2), "")
