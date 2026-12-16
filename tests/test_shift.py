"""Portable checks for the one-command start and terminal without a Docker daemon."""
import contextlib
import io
import os
from pathlib import Path
import re
import runpy
import sys
import tempfile
import unittest
from unittest.mock import Mock, patch

import engine

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "lab"))
import history
import panel
import shift


class Prepare(unittest.TestCase):
    def setUp(self):
        self.client = Mock()
        self.client.image.side_effect = engine.MissingImage()
        self.client._run.return_value.returncode = 1
        self.ask = Mock(return_value=False)

    def prepare(self):
        return engine.Engine.prepare(self.client, self.ask, lambda _: None)

    def test_hot_start_and_invalid_image_never_pull(self):
        self.client.image.side_effect = None
        self.client.image.return_value = "lab"
        self.assertEqual(self.prepare(), "lab")
        self.client.image.side_effect = engine.EngineError()
        self.assertRaises(engine.EngineError, self.prepare)
        self.client._run.assert_not_called()
        self.ask.assert_not_called()

    def test_requires_opt_in_and_only_fetches_pinned_base(self):
        self.assertRaises(engine.EngineError, self.prepare)
        self.ask.assert_called_once_with(engine.BASE)
        self.client._run.assert_called_once_with("image", "inspect", engine.BASE)
        self.client.build.assert_not_called()
        self.ask.return_value = True
        self.client._run.side_effect = [Mock(returncode=1), Mock(returncode=0, stdout="ok")]
        self.prepare()
        self.client._run.assert_called_with("pull", engine.BASE, timeout=300)
        self.client.build.assert_called_once_with()

    def test_cached_base_skips_download(self):
        self.client._run.return_value.returncode = 0
        self.prepare()
        self.ask.assert_not_called()
        self.client.build.assert_called_once_with()

    def test_shortcut_runs_checkout_and_resumes_only_named_attempt(self):
        cli = runpy.run_path(str(ROOT / "bgc"))
        with patch.object(sys, "argv", ["bgc"]), patch.object(sys.stdin, "isatty", return_value=True), \
                patch.object(sys.stdout, "isatty", return_value=True), patch.object(engine, "_endpoint"), \
                patch.object(engine.Engine, "sessions", return_value="breakfix-checkout-main\trunning"), \
                patch.object(engine.Engine, "start") as start, patch.object(engine.Engine, "get") as get, \
                patch.object(engine.Engine, "exec", return_value=Mock(returncode=0)) as run:
            with contextlib.redirect_stderr(io.StringIO()), patch("builtins.print"):
                self.assertEqual(cli["main"](), 0)
            get.assert_called_once_with("checkout", "main", resume=True)
            start.assert_not_called()
            self.assertIn("/opt/bf/shift.py", run.call_args.args[1])

    def test_control_commands_pin_the_selected_id(self):
        cli = runpy.run_path(str(ROOT / "bgc"))
        for verb, method in (("rename", "rename_legacy"), ("pause", "pause"), ("unpause", "unpause")):
            with patch.object(sys, "argv", ["bgc", verb, "checkout", "--session", "night"]), \
                    patch.object(engine, "_endpoint"), patch("builtins.print"), \
                    patch.object(engine.Engine, "identity", return_value="a" * 64) as identity, \
                    patch.object(engine.Engine, method) as mutate:
                self.assertEqual(cli["main"](), 0)
                identity.assert_called_once_with("checkout", "night")
                mutate.assert_called_once_with("checkout", "night", expected="a" * 64)

    def test_all_sessions_only_for_browser_catalogue_and_only_by_request(self):
        cli = runpy.run_path(str(ROOT / "bgc"))
        for flags in ([], ["--all-sessions"]):
            with patch.object(sys, "argv", ["bgc", "--web", *flags]), patch.object(engine, "_endpoint"), \
                    patch.object(sys.stdin, "isatty", return_value=True), patch.object(sys.stdout, "isatty", return_value=True), \
                    patch.object(engine.Engine, "prepare"), patch("chooser.launch", return_value=0) as launch:
                self.assertEqual(cli["main"](), 0)
                self.assertEqual(launch.call_args.kwargs, {"all_sessions": bool(flags)})
        with patch.object(sys, "argv", ["bgc", "--web", "--all"]), contextlib.redirect_stderr(io.StringIO()):
            self.assertRaises(SystemExit, cli["parse"])
        for args in (["--watch"], ["--web", "--detach"], ["start", "checkout", "--web"],
                     ["shell", "checkout", "--web"], ["stop", "checkout"], ["status"]):
            with patch.object(sys, "argv", ["bgc", *args, "--all-sessions"]), contextlib.redirect_stderr(io.StringIO()):
                self.assertRaises(SystemExit, cli["parse"])


class LearningTools(unittest.TestCase):
    def run_tool(self, command, latest=None):
        output = io.StringIO()
        with patch.object(Path, "read_bytes", return_value=b"checkout"), patch("os.chdir"), \
                patch.object(history, "state", return_value={
                    "status": "restored" if latest and latest["passed"] else "open",
                    "latest": latest}), patch.object(history, "record"), \
                patch.object(shift.desk, "checkout_draw", return_value=0) as draw, \
                contextlib.redirect_stdout(output):
            status = shift.desk.main([command])
        return status, output.getvalue(), draw.called

    def test_guide_shows_how_to_inspect_logs(self):
        _, text, _ = self.run_tool("guide")
        self.assertIn("logs ·", text)
        self.assertIn("review after recovery", text)
        self.assertIn("ls -ld PATH", text)
        self.assertIn("chmod u+x demo.sh", text)
        self.assertNotIn("zone.ini", text)

    def test_review_withholds_diagnosis_until_recovery(self):
        for latest in (None, {"passed": False}):
            status, text, revealed = self.run_tool("review", latest)
            self.assertEqual(status, 1)
            self.assertIn("hint", text)
            self.assertFalse(revealed)
        status, text, revealed = self.run_tool("review", {"passed": True})
        self.assertEqual(status, 0)
        self.assertTrue(revealed)
        self.assertIn("Debrief", text)


class Panel(unittest.TestCase):
    def test_compact_and_wide_panels_have_constant_height_and_no_control_injection(self):
        events = [dict(kind="probe", at="2026-01-03T02:01:00Z", text="First\x1b]52;" + "A" * 140)]
        for case in panel.CASES:
            for width, height in ((64, 20), (88, 30), (106, 28), (122, 34), (200, 44)):
                sizes = set()
                for status in panel.STATUS:
                    view = dict(case=case, timeline=events, status=status)
                    top, bottom = panel.layout(view, "a" * 24, width, height)
                    sizes.add((len(top), len(bottom)))
                    self.assertGreaterEqual(height - len(top) - len(bottom), 8)
                    rows = [re.sub(r"\x1b\[[\d;]*m", "", line) for line in top + bottom]
                    self.assertTrue(all(len(line) == width and line.isprintable() for line in rows), rows)
                    self.assertIn("First", "".join(rows))
                self.assertEqual(len(sizes), 1)

    def test_fit_preserves_a_readable_prefix_and_cell_width(self):
        self.assertEqual(panel.fit("abcdefgh", 6), "abcde…")
        self.assertEqual(panel.fit("A字", 5), "A字  ")
        self.assertNotIn("\033", panel.fit("\033", 3))


class Refresh(unittest.TestCase):
    def setUp(self):
        self.enterContext(contextlib.chdir(self.enterContext(tempfile.TemporaryDirectory())))
        self.enterContext(contextlib.redirect_stdout(io.StringIO()))
        self.enterContext(patch.object(panel.Panel, "draw", return_value=True))
        self.audit = self.enterContext(patch("audit.check", return_value=[
            dict(name="Customer request", ok=True, detail="HTTP 200")]))
        history.record("start", "New ticket")

    def test_event_driven_checks_skip_observations(self):
        Path("zone.ini").touch()
        view = shift.Shift("rates", "unit")
        view.refresh()
        history.record("note", "Compare two requests")
        view.refresh()
        self.audit.assert_not_called()
        Path("zone.ini").chmod(0o400)
        view.refresh()
        self.assertEqual(shift.state("rates")["status"], "restored")
        history.record("probe", "HTTP 200")
        view.refresh()
        self.audit.assert_called_once_with("rates")
        history.record("reload", "rates")
        self.assertEqual(shift.state("rates")["status"], "open")
        view.refresh()
        self.assertEqual(self.audit.call_count, 2)

    def test_error_does_not_leave_a_stale_pass(self):
        view = shift.Shift("checkout", "unit")
        view.refresh()
        Path("proxy.conf").write_text("listen=8080")
        view.refresh()
        self.audit.side_effect = ValueError("unavailable")
        Path("proxy.conf").unlink()
        view.refresh()
        snapshot = shift.state("checkout")
        self.assertIsNone(snapshot["latest"])
        self.assertEqual(snapshot["status"], "error")
        view.refresh()
        self.assertEqual(self.audit.call_count, 2)

    def test_compare_live_settings_only_after_config_changes(self):
        config = Path("prices.conf")
        config.write_text("cache=manual")
        view = shift.Shift("prices", "unit")
        view.refresh()
        self.audit.return_value = [dict(name="Storefront price", ok=False, detail="HTTP 200")]
        shift.desk.measure("prices")
        config.write_text("cache=invalidate")
        with contextlib.redirect_stdout(io.StringIO()) as out:
            view.refresh()
            self.assertIn("Settings changed on disk", out.getvalue())
            self.assertNotIn("Still stuck?", out.getvalue())
        history.record("reload", "prices")
        with contextlib.redirect_stdout(io.StringIO()) as out:
            view.refresh()
            self.assertNotIn("Settings changed on disk", out.getvalue())
            self.assertIn("Still stuck?", out.getvalue())

    def test_verifier_error_outlives_the_event_window(self):
        shift.desk.measure("checkout")
        self.audit.side_effect = ValueError("unavailable")
        self.assertRaises(ValueError, shift.desk.measure, "checkout")
        for i in range(63):
            history.record("note", str(i))
        self.assertTrue(history.latest()["passed"])
        self.assertEqual(shift.state("checkout")["status"], "error")
        self.assertIsNone(shift.state("checkout")["latest"])

    def test_live_and_historical_results_diverge_after_an_unrecorded_edit(self):
        config = Path("rates.conf")
        config.write_text("listen=8080")
        first, _ = shift.desk.measure("rates")
        config.write_text("listen=8081")
        self.assertEqual(history.latest(), first)
        self.assertEqual(history.state("rates")["status"], "open")
        self.assertIsNone(history.state("rates")["latest"])
        self.assertNotIn("stamp", first)
        self.assertNotIn("rates.conf", history.STATE.read_text())
        view = shift.Shift("rates", "unit")
        view.refresh()
        view.refresh()
        self.assertEqual(self.audit.call_count, 2)

    def test_equal_length_rewrite_in_one_filesystem_tick_invalidates_success(self):
        config = Path("rates.conf")
        config.write_text("listen=8080")
        original, lstat = config.lstat(), os.lstat

        def same_tick(path, *args, **kwargs):
            if os.fspath(path) == config.name:
                return original
            return lstat(path, *args, **kwargs)

        with patch.object(history.os, "lstat", side_effect=same_tick):
            passed, _ = shift.desk.measure("rates")
            view = shift.Shift("rates", "unit")
            config.write_text("listen=8081")
            self.assertEqual(history.state("rates")["status"], "open")
            self.assertEqual(history.latest(), passed)
            self.assertNotIn("listen=8080", history.STATE.read_text())
            view.refresh()
            view.refresh()
            self.assertEqual(self.audit.call_count, 2)

            def concurrent_change(case):
                config.write_text("listen=8082")
                return passed["checks"]

            self.audit.side_effect = concurrent_change
            self.assertRaisesRegex(ValueError, "changed", shift.desk.measure, "rates")
            self.assertEqual(history.state("rates")["status"], "error")

    def test_reject_concurrent_edit_without_promoting_a_stale_check(self):
        def change_during_measurement(case):
            Path("rates.conf").write_text("listen=8081")
            return [dict(name="Customer request", ok=True, detail="HTTP 200")]
        self.audit.side_effect = change_during_measurement
        self.assertRaisesRegex(ValueError, "changed", shift.desk.measure, "rates")
        self.assertEqual(history.state("rates")["status"], "error")
        self.assertIsNone(history.latest())

    def test_rotation_invalidates_before_the_prompt_and_checks_once(self):
        for case, name in (("space", "audit.log"), ("papers", "delivered.ndjson")):
            with self.subTest(case=case), tempfile.TemporaryDirectory() as d, contextlib.chdir(d):
                path = Path(name)
                path.touch()
                shift.desk.measure(case)
                view = shift.Shift(case, "unit")
                self.audit.reset_mock()
                path.write_text("append")
                view.refresh()
                self.audit.assert_not_called()
                path.rename(name + ".1")
                self.assertEqual(history.state(case)["status"], "open")
                view.refresh()
                view.refresh()
                self.audit.assert_called_once_with(case)
                path.touch()
                view.refresh()
                self.assertEqual(self.audit.call_count, 2)
                Path("another").touch()
                Path("another").replace(path)
                view.refresh()
                self.assertEqual(self.audit.call_count, 3)

    def test_debrief_rechecks_freshness_even_without_a_prompt(self):
        shift.desk.measure("checkout")
        with (patch.object(Path, "read_bytes", return_value=b"checkout"), patch("os.chdir"),
              patch.object(shift.desk, "checkout_draw", return_value=0) as draw):
            self.assertEqual(shift.desk.main(["review"]), 0)
            for event in ("reload", "edit", "error"):
                history.record(event, "changed")
                self.assertEqual(shift.desk.main(["review"]), 1)
                shift.desk.measure("checkout")
            Path("proxy.conf").touch()
            self.assertEqual(shift.desk.main(["review"]), 1)
            draw.assert_called_once_with()
            with contextlib.redirect_stdout(io.StringIO()) as out:
                self.assertEqual(shift.desk.main(["check", "--details"]), 0)
                self.assertIn("Previous measurement", out.getvalue())
                self.assertNotIn("RESTORED", out.getvalue())

    def test_queue_writes_do_not_trigger_further_checks(self):
        Path("spool").mkdir()
        view = shift.Shift("queue", "unit")
        view.refresh()
        Path("spool/job.json").write_text("{}")
        view.refresh()
        self.audit.assert_not_called()
