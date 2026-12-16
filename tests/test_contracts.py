"""Portable probes for the checker and its evidence boundaries."""
import contextlib
import io
import json
import os
from pathlib import Path
import runpy
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "lab"))
import audit
from catalog import CASES
import desk
import engine

CLI = runpy.run_path(str(ROOT / "bgc"))


class Contracts(unittest.TestCase):
    def test_explicit_help_never_launches_the_engine(self):
        for topic in ([], ["start"], ["lab"], ["evaluate"]):
            result = subprocess.run([sys.executable, "-B", str(ROOT / "bgc"), "help", *topic],
                                    text=True, capture_output=True, timeout=10)
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertIn("usage:", result.stdout)

    def test_every_engine_ticket_has_a_brief_and_three_hints(self):
        self.assertEqual(set(CASES), set(engine.CASES))
        for ticket in CASES.values():
            self.assertTrue(all(ticket.values()))
            self.assertEqual(len(ticket["hints"]), 3)

    def test_every_ticket_has_an_end_to_end_trial_and_a_visible_route(self):
        import verify
        import tools
        self.assertEqual(CASES.keys(), verify.CASES.keys())
        self.assertEqual(CASES.keys(), verify.EXPECTED.keys())
        for case in CASES:
            route = "/orders" if case in audit.PROXY else "/" + case
            self.assertIn(route, tools.observe("POST", 8080, route, "HTTP 200"))
            if case in audit.DRILLS:
                self.assertIn(case, verify.COUNTEREXAMPLES)

    def test_listener_without_failure_is_not_ready(self):
        with patch.object(audit, "owns", return_value=True), patch.object(audit, "fd_count", return_value=6), \
                patch.object(audit, "fetch", return_value=(200, {})):
            for case in ("checkout", "returns", "rates", "events"):
                self.assertFalse(audit.ready(case))

    def test_draw_survives_reset_and_shuffle_changes_the_cause(self):
        for seed in ["trial-c", "trial-a"]:
            row = {"Config": {"Env": ["BF_DRAW=" + seed]}}
            self.assertEqual(CLI["reset_draw"](row, False), seed)
            other = CLI["reset_draw"](row, True)
            self.assertNotEqual(desk.checkout_draw(seed), desk.checkout_draw(other))
        for bad in [[], ["BF_DRAW="], ["BF_DRAW=a", "BF_DRAW=b"]]:
            self.assertRaises(engine.EngineError, CLI["reset_draw"], {"Config": {"Env": bad}}, False)

    def test_diagnostics_stay_hidden_on_customer_failure(self):
        rows = [dict(name="Customer request", ok=False, detail="HTTP 502"),
                dict(name="Saved route", ok=False, detail="internal marker"),
                dict(name="Order integrity", ok=False, detail="0/5 complete · internal marker")]
        for details in (False, True):
            output = io.StringIO()
            with contextlib.redirect_stdout(output):
                desk.render(rows, details=details)
            text = output.getvalue()
            self.assertIn("0/5", text)
            self.assertIn("502", text)
            self.assertEqual("internal marker" in text, details)
            self.assertEqual("Saved route" in text, details)
        rows[0].update(ok=True, detail="HTTP 200")
        output = io.StringIO()
        with contextlib.redirect_stdout(output):
            desk.render(rows)
        self.assertIn("Saved route still needs attention", output.getvalue())

    def test_timeouts_are_not_refusals(self):
        with patch.object(audit, "owns", return_value=True), patch.object(audit, "listeners", return_value=[]), \
                patch.object(audit, "fetch", side_effect=[(200, {}), ("TimeoutError", {})]):
            self.assertFalse(audit.ready("stock"))

    def test_health_and_echo_without_readback_fail(self):
        def pretend(port, path, item=None):
            return (201, item) if item else (200, {"ok": True})
        with patch.object(audit, "fetch", side_effect=pretend):
            self.assertFalse(audit.journey("/orders", 9120, 5)[0])

    def test_delayed_reads_reject_last_write_only_storage(self):
        records = {}

        def ephemeral(port, path, item=None):
            if item:
                records.clear()
                records[item["id"]] = item.copy()
                return 201, item
            return 200, records.get(path.split("/")[-1])

        self.assertTrue(audit.journey("/orders", 9120, 5, ephemeral)[0])
        ok, message = audit.journey("/orders", 9120, 5, ephemeral, revisit=True)
        self.assertFalse(ok)
        self.assertTrue(message.startswith("1/5"))

    def test_json_and_exit_must_agree(self):
        args = type("Args", (), dict(case="checkout", action="check", json=True, session="test"))
        sample = dict(case="checkout", passed=True, checks=[dict(name="read", detail="503", ok=False)])
        for body, code in (("nothing", 1), (json.dumps(sample), 0), ("{}", 125)):
            with patch.object(engine.Engine, "exec", return_value=subprocess.CompletedProcess([], code, body)):
                self.assertRaises(engine.EngineError, CLI["measured"], engine.Engine.__new__(engine.Engine),
                                  "trial", args)

    def test_probe_errors_do_not_report_export_requirements_or_leak_stderr(self):
        failure = subprocess.CompletedProcess([], 2, "", "private fixture")
        with patch.object(engine.Engine, "exec", return_value=failure):
            for action in ("check", "export"):
                args = type("Args", (), dict(action=action))
                with self.assertRaises(engine.EngineError) as error:
                    CLI["measured"](engine.Engine.__new__(engine.Engine), "trial", args)
                self.assertNotIn("private fixture", str(error.exception))
                self.assertEqual("notes.md" in str(error.exception), action == "export")

    def test_export_rejects_symlink_and_never_replaces(self):
        with tempfile.TemporaryDirectory() as d, contextlib.chdir(d):
            report = dict(case="checkout", session="main")
            first = CLI["save"](report)
            second = CLI["save"](report)
            self.assertNotEqual(first, second)
            self.assertEqual(first.stat().st_mode & 0o077, 0)
            Path("reports").rename("saved")
            Path("reports").symlink_to("saved")
            self.assertRaises(OSError, CLI["save"], report)
            self.assertRaises(OSError, desk.read_file, Path("reports"))
            self.assertEqual(len(list(Path("saved").iterdir())), 2)

    def test_wrapped_plain_log(self):
        stream = io.StringIO()
        with patch.dict(os.environ, {"COLUMNS": "34", "NO_COLOR": "1"}), contextlib.redirect_stdout(stream):
            desk.line("long-log-" * 100 + "\x1b[31m")
        self.assertNotIn("\x1b", stream.getvalue())
        self.assertLessEqual(max(map(len, stream.getvalue().splitlines())), 34)


if __name__ == "__main__":
    unittest.main()
