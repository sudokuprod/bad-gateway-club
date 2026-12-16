"""Private, bounded progress is distinct from a live service verdict."""
import contextlib
import json
from pathlib import Path
import tempfile
import unittest

from progress import Attempt, Journal, LIMIT, key

FIRST = "2026-03-16T08:00:00Z"
SECOND = "2026-03-16T09:00:00Z"


def snapshot(status="restored", *, passed=True, at=FIRST, hint=False):
    return dict(status=status, latest=dict(passed=passed, checkedAt=at),
                timeline=[dict(kind="hint" if hint else "probe", text="private observation")])


class Practice(unittest.TestCase):
    def setUp(self):
        self.enterContext(contextlib.chdir(self.enterContext(tempfile.TemporaryDirectory())))
        self.journal = Journal("night")
        self.path = Path("reports", self.journal.filename)

    def test_only_a_current_measured_recovery_can_pass(self):
        attempt = Attempt(self.journal, "checkout", "original")
        attempt.lesson(4, False)
        for event in [snapshot("open", passed=False), snapshot("open"), snapshot("checking"),
                      snapshot("error"), dict(status="open", latest=None, timeline=[])]:
            row = attempt.update(event)["practice"]
            self.assertIsNone(row["passed"])
            self.assertFalse(row["solo"])
        self.assertIsNone(Journal("night").rows[0]["passed"])
        self.assertTrue(attempt.update(snapshot())["practice"]["solo"])
        # A later regression changes the live verdict without rewriting history.
        reopened = attempt.update(snapshot("open", passed=False))
        self.assertEqual(reopened["status"], "open")
        self.assertFalse(reopened["latest"]["passed"])
        attempt.update(snapshot(at=SECOND))
        self.assertEqual(Journal("night").rows[0]["passed"], FIRST)

    def test_no_solo_credit_for_unobserved_mode_or_terminal_hint(self):
        prior = Attempt(self.journal, "rates", "opened-after-recovery")
        self.assertFalse(prior.update(snapshot())["practice"]["solo"])
        prior.lesson(1, False)
        self.assertFalse(prior.update(snapshot(at=SECOND))["practice"]["solo"])
        attempt = Attempt(self.journal, "queue", "using-hint")
        attempt.lesson(0, False)
        attempt.update(snapshot("open", passed=False, hint=True))
        attempt.lesson(4, False)
        row = attempt.update(snapshot())["practice"]
        self.assertTrue(row["help"])
        self.assertFalse(row["solo"])

    def test_rejoin_preserves_help_and_step_while_reset_and_repeat_start_fresh(self):
        Attempt(self.journal, "checkout", "original").lesson(3, True)
        reopened = Attempt(Journal("night"), "checkout", "original")
        self.assertEqual(reopened.public()["step"], 3)
        reopened.lesson(2, False)
        self.assertFalse(reopened.update(snapshot())["practice"]["solo"])
        reset = Attempt(Journal("night"), "checkout", "replaced")
        self.assertEqual(reset.public()["step"], 0)
        self.assertFalse(reset.public()["help"])
        self.assertIsNone(reset.public()["passed"])
        repeat = Attempt(Journal("night"), "checkout", "repeat", repeat=True)
        repeat.lesson(0, False)
        repeat.update(snapshot(at=SECOND))
        rows = Journal("night").rows
        self.assertEqual([r["id"] for r in rows], [key("repeat"), key("replaced"), key("original")])
        self.assertTrue(rows[0]["repeat"] and rows[0]["solo"])
        self.assertFalse(rows[-1]["repeat"])
        self.assertTrue(rows[-1]["help"])
        self.assertEqual(Journal("another").rows, [])

    def test_second_launcher_merges_help_before_scoring(self):
        first = Attempt(self.journal, "queue", "shared")
        other = Attempt(Journal("night"), "queue", "shared")
        first.lesson(1, True)
        other.lesson(0, False)
        other.update(snapshot())
        [row] = Journal("night").rows
        self.assertTrue(row["help"])
        self.assertFalse(row["solo"])

    def test_limit_privacy_and_independent_writers(self):
        other = Journal("night")
        for i in range(LIMIT + 3):
            Attempt(self.journal, "events", "trial-" + str(i))
        latest = Attempt(other, "rates", "private-container")
        latest.update(snapshot())
        rows = Journal("night").rows
        self.assertEqual(len(rows), LIMIT)
        self.assertEqual(rows[1]["id"], key("trial-" + str(LIMIT + 2)))
        self.assertEqual(self.path.stat().st_mode & 0o777, 0o600)
        self.assertNotIn("night", self.path.name)
        self.assertNotIn("private", self.path.read_text())

    def test_bad_history_is_preserved_and_practice_still_works(self):
        original = Attempt(self.journal, "checkout", "original").row
        for data in [b"{", b" " * 33000, json.dumps([original] * (LIMIT + 1)).encode(),
                     *[json.dumps([{**original, **bad}]).encode() for bad in (
                         dict(case="unknown"), dict(step=True), dict(step=5), dict(help=1),
                         dict(passed="bad"), dict(solo=True), dict(note="private"))]]:
            self.path.write_bytes(data)
            temporary = Journal("night")
            self.assertFalse(temporary.saved)
            self.assertEqual(temporary.rows, [])
            attempt = Attempt(temporary, "stock", "other")
            attempt.lesson(2, False)
            self.assertEqual(attempt.update(snapshot())["practice"]["passed"], FIRST)
            self.assertFalse(attempt.public()["saved"])
            self.assertEqual(self.path.read_bytes(), data)

    def test_linked_history_cannot_be_read_or_replaced(self):
        Attempt(self.journal, "stock", "private-container")
        target = self.path.rename("original")
        data = target.read_bytes()
        for kind in ("file", "hardlink", "folder"):
            with self.subTest(kind=kind):
                if kind == "file":
                    self.path.symlink_to(target.resolve())
                elif kind == "hardlink":
                    self.path.hardlink_to(target)
                else:
                    Path("reports").rename("archive")
                    Path("reports").symlink_to("archive", target_is_directory=True)
                temporary = Journal("night")
                self.assertFalse(temporary.saved)
                self.assertEqual(temporary.rows, [])
                attempt = Attempt(temporary, "stock", "other")
                self.assertFalse(attempt.public()["saved"])
                self.assertEqual(target.read_bytes(), data)
                if kind != "folder":
                    self.assertTrue(self.path.samefile(target))
                    self.path.rename(kind)
                else:
                    self.assertFalse(self.path.exists())
