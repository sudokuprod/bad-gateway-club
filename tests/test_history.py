"""The shell and host can inspect one bounded local history concurrently."""
import contextlib
from datetime import datetime, timedelta
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

LAB = Path(__file__).resolve().parents[1] / "lab"
sys.path.insert(0, str(LAB))
import history


def report(code=502):
    row = dict(name="Customer request", ok=code == 200, detail=f"GET /orders · {code}")
    return dict(case="checkout", checkedAt="2026-01-03T02:01:00+00:00", passed=row["ok"], checks=[row])


class History(unittest.TestCase):
    def setUp(self):
        self.enterContext(contextlib.chdir(self.enterContext(tempfile.TemporaryDirectory())))

    def test_start_signal_is_preserved_but_hidden_until_primary_recovers(self):
        history.record("start", "Request failed", opening="GET /orders · 502")
        self.assertNotIn("opening", history.state("checkout"))
        inputs = history.fingerprint("checkout")
        history.record("check", "Fail", report=report(), inputs=inputs)
        self.assertNotIn("opening", history.state("checkout"))
        for _ in range(60):
            history.record("note", "Note added")
        history.record("restored", "OK", report=report(200), inputs=inputs)
        self.assertEqual(history.state("checkout")["opening"], "GET /orders · 502")
        history.record("edit", "Settings changed")
        self.assertNotIn("opening", history.state("checkout"))

    def test_attempt_journal_allows_appends_but_invalidates_on_hard_links(self):
        journal = Path("attempts.ndjson")
        journal.touch()
        before = history.fingerprint("retries")
        journal.write_text('{"attempt":1}\n')
        self.assertEqual(before, history.fingerprint("retries"))
        Path("other").hardlink_to(journal)
        self.assertNotEqual(before, history.fingerprint("retries"))

    def test_fingerprints_do_not_read_links_special_files_or_oversized_inputs(self):
        target = Path("target")
        target.mkdir()
        (target / "pending.json").write_text("pending")
        Path("spool").symlink_to(target)
        Path("rates.conf").symlink_to(target / "pending.json")
        os.mkfifo("zone.ini")
        Path("orders.conf").write_bytes(b"x" * (history.LIMIT + 1))
        with patch.object(history.os, "read", side_effect=AssertionError("unexpected read")):
            for case in ("rates", "queue", "checkout"):
                history.fingerprint(case)

    def test_reads_have_no_side_effects_and_only_checks_affect_repeats(self):
        self.assertEqual(history.events(), [])
        self.assertIsNone(history.latest())
        self.assertEqual(list(Path(".").iterdir()), [])
        self.assertEqual(history.record("start", "New ticket"), 0)
        first = report()
        self.assertEqual(history.record("check", "Open", report=first), 1)
        history.record("note", "Field observation")
        self.assertEqual(history.latest(), first)
        later = dict(first, checkedAt="2026-01-03T02:01:20Z")
        self.assertEqual(history.record("check", "Open", report=later), 2)
        self.assertEqual(history.record("check", "Changed", report=report(503)), 1)
        self.assertEqual(history.record("restored", "OK", report=report(200)), 0)
        self.assertEqual(history.record("check", "Regressed", report=first), 1)
        self.assertEqual([x["kind"] for x in history.events()],
                         ["start", "check", "note", "check", "check", "restored", "check"])

    def test_bounded_text_and_only_allowed_fields_persist(self):
        data = dict(report(), notes="private", logs="private")
        data["checks"][0]["body"] = "private"
        history.record("check", "Open", report=data)
        for i in range(63):
            history.record("note", f"{i}\n\033" + "☂" * 999)
        items = history.events()
        self.assertEqual(len(items), 60)
        self.assertTrue(items[0]["text"].startswith("3  "))
        self.assertTrue(items[-1]["text"].startswith("62  "))
        for item in items:
            self.assertEqual(set(item), {"at", "kind", "text"})
            self.assertEqual(datetime.fromisoformat(item["at"]).utcoffset(), timedelta(0))
            self.assertEqual(len(item["text"]), 180)
            self.assertTrue(item["text"].isprintable())
        self.assertEqual(history.latest(), report())
        self.assertNotIn("private", history.STATE.read_text())
        self.assertEqual(history.STATE.stat().st_mode & 0o077, 0)
        self.assertLessEqual(history.STATE.stat().st_size, history.LIMIT)

    def test_refuse_links_and_special_files(self):
        for shape in ("symlink", "fifo", "directory", "hardlink"):
            with self.subTest(shape), tempfile.TemporaryDirectory() as d, contextlib.chdir(d):
                Path("other").write_text("unchanged")
                if shape == "symlink":
                    history.STATE.symlink_to("other")
                elif shape == "fifo":
                    os.mkfifo(history.STATE)
                elif shape == "hardlink":
                    history.STATE.hardlink_to("other")
                else:
                    history.STATE.mkdir()
                self.assertRaises((ValueError, OSError), history.record, "start", "Open")
                self.assertRaises((ValueError, OSError), history.latest)
                self.assertEqual(Path("other").read_text(), "unchanged")

    def test_fail_closed_on_invalid_or_oversized_state(self):
        for raw in (b"{", b'{"events": [{}]}', b"[" * 2000, b"0" * (history.LIMIT + 1)):
            history.STATE.write_bytes(raw)
            self.assertRaises(ValueError, history.events)
            self.assertRaises(ValueError, history.record, "check", "Open")
            self.assertEqual(history.STATE.read_bytes(), raw)

    def test_interrupted_publish_preserves_previous_measurement(self):
        history.record("check", "Open", report=report())
        with patch.object(history.os, "replace", side_effect=OSError("interrupted")):
            self.assertRaises(OSError, history.record, "restored", "OK", report=report(200))
        self.assertEqual(history.latest(), report())
        self.assertEqual(list(Path(".").iterdir()), [history.STATE])

    def test_inflight_reader_can_finish_after_atomic_replacement(self):
        history.record("check", "Open", report=report())
        old = os.open(history.STATE, os.O_RDONLY)
        history.record("restored", "OK", report=report(200))
        with patch.object(history.os, "open", return_value=old):
            self.assertEqual(history.latest(), report())
        self.assertEqual(history.latest(), report(200))

    def test_parallel_writers_leave_no_lost_updates(self):
        program = (
            "import sys; sys.path.insert(0, sys.argv[1]); import history\n"
            "for i in range(8): history.record('hint', f'{sys.argv[2]}-{i}')\n"
        )
        with contextlib.ExitStack() as stack:
            writers = [stack.enter_context(subprocess.Popen(
                [sys.executable, "-IB", "-c", program, str(LAB), str(n)])) for n in range(4)]
            for proc in writers:
                self.assertEqual(proc.wait(timeout=10), 0)
        self.assertEqual({e["text"] for e in history.events()},
                         {f"{n}-{i}" for n in range(4) for i in range(8)})


if __name__ == "__main__":
    unittest.main()
