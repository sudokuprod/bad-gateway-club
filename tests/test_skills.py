"""Skill facts outlive the detail window but never substitute for a fresh lab check."""
import contextlib
import json
from pathlib import Path
import tempfile
import unittest

from engine import EngineError
from progress import Attempt, Journal, LIMIT, key


class SkillHistory(unittest.TestCase):
    def setUp(self):
        self.enterContext(contextlib.chdir(self.enterContext(tempfile.TemporaryDirectory())))
        self.journal = Journal("test")
        self.path = Path("reports", self.journal.filename)

    def complete(self, cid, guided=False, repeat=False):
        trial = Attempt(self.journal, "checkout", cid, repeat)
        trial.lesson(0, guided)
        trial.update(dict(timeline=[], latest={"passed": True, "checkedAt": "2026-03-16T08:00:00Z"},
                          status="restored"))

    def test_bounded_summary_outlives_details(self):
        self.complete("one", guided=True)
        self.complete("two", repeat=True)
        for i in range(LIMIT):
            Attempt(self.journal, "space", str(i))
        public = Journal("test").history()
        self.assertEqual(public["skills"], {"checkout": ["guided", "recovered", "replay", "solo"], "space": []})
        self.assertNotIn(key("one"), json.dumps(public))
        self.assertEqual(len(public["attempts"]), LIMIT)

    def test_first_solo_requires_new_attempt(self):
        self.complete("first")
        self.assertIn("firstSolo", self.journal.history()["skills"]["checkout"])
        self.path.write_text(json.dumps(self.journal.rows))
        self.journal = Journal("test")
        self.complete("new")
        self.assertEqual(self.journal.history()["skills"]["checkout"], ["recovered", "solo"])

    def test_old_replay_is_not_proof_of_solving_an_alternate_cause(self):
        for case in ("probes", "delivery", "retries"):
            trial = Attempt(self.journal, case, case, repeat=True)
            trial.lesson(0, False)
            trial.update(dict(timeline=[], latest={"passed": True, "checkedAt": "2026-03-16T08:00:00Z"},
                              status="restored"))
            self.assertIn("alternate", Journal("test").history()["skills"][case])
        self.path.write_text(json.dumps(self.journal.rows))
        for facts in Journal("test").history()["skills"].values():
            self.assertNotIn("alternate", facts)
            self.assertIn("solo", facts)

    def test_archive_preserves_prior_record_and_rejects_stale_writers_and_links(self):
        self.complete("one")
        other = Journal("test")
        self.complete("two")
        self.assertRaises(EngineError, other.archive)
        data = self.path.read_bytes()
        archive = self.journal.archive()
        self.assertEqual(archive.read_bytes(), data)
        self.assertEqual(archive.stat().st_mode & 0o777, 0o600)
        self.assertEqual(Journal("test").history(), dict(attempts=[], saved=True))
        self.path.symlink_to(archive.resolve())
        self.assertRaises(EngineError, self.journal.archive)
        self.assertEqual(archive.read_bytes(), data)

    def test_malformed_summary_is_preserved(self):
        self.complete("one")
        self.path.write_text('{"skills":{"checkout":{"first":null,"facts":["arbitrary"]}},"attempts":[]}')
        self.journal = Journal("test")
        self.assertFalse(self.journal.saved)
        self.complete("two")
        self.assertFalse(self.journal.saved)
        self.assertIn("arbitrary", self.path.read_text())
