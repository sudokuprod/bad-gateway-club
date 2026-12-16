"""Exercise the synthetic canary service, passive recording and host projection."""
from copy import deepcopy
import json
import os
from pathlib import Path
import sys
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch

from lab import pulse, release_view

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "lab"))
import aiops


class ReleaseView(unittest.TestCase):
    def setUp(self):
        self.root = Path(self.enterContext(tempfile.TemporaryDirectory()))
        self.file = self.root / release_view.FILE
        for module in (release_view, pulse):
            self.enterContext(patch.object(module, "ROOT", self.root))
        self.enterContext(patch.object(pulse, "_workers", return_value=None))
        self.now = 1700000000000000
        self.enterContext(patch.object(pulse.time, "time_ns", side_effect=lambda: self.now * 1000))
        opts = dict(scope="locale", compare="paired", rollback="replay")
        self.app = SimpleNamespace(role="modelgate", case="modelgate", opts=opts, records={})

    def send(self, state="candidate", key="private-id", **fields):
        self.now += 100
        body = json.dumps(dict(id=key, state=state, **fields))
        status, reply = aiops.handle(self.app, "POST", "/modelgate", body, "", lambda _: None)
        self.assertEqual(status, 200)
        pulse.record(self.app, "POST", "/modelgate?private-query", status, 100000)
        self.assertIsNone(getattr(self.app, "model_snapshot", None))
        return reply

    def host(self):
        # The desk receives JSON, not the live app object.
        sample = json.loads(json.dumps(pulse.snapshot("modelgate")))
        return pulse.public("modelgate", sample)

    def test_queue_positions_and_bilingual_scores_across_requests(self):
        self.assertNotIn("release", self.host())
        self.send(phase="open")
        opened = self.host()["release"]
        self.assertEqual((opened["at"], opened["phase"], opened["decision"]), (self.now, "open", "observe"))
        self.assertEqual(opened["flow"], [[0, 0, 1], [1, 0, 0], [1, 0, 0]])
        self.assertEqual(opened["slices"], {
            "en": dict(baseline=[4, 4, 8300], candidate=[3, 4, 8800]),
            "ru": dict(baseline=[3, 4, 8300], candidate=[4, 4, 7200]),
        })
        self.send(phase="decide")
        switched = self.host()["release"]
        self.assertEqual((switched["phase"], switched["active"], switched["decision"]),
                         ("decide", "v1", "rollback"))
        self.assertEqual(switched["flow"], opened["flow"])
        self.send(phase="finish")
        done = self.host()["release"]
        self.assertEqual(done["phase"], "finish")
        self.assertEqual(done["flow"], [[0, 0, 1]] + [[0, 1, 0]] * 3)
        self.assertEqual(self.host()["total"], 3)
        self.assertNotIn("private", json.dumps(self.host()))
        self.assertNotIn(b"private", self.file.read_bytes())
        self.assertLessEqual(self.file.stat().st_size, release_view.LIMIT)
        self.assertEqual(self.file.stat().st_mode & 0o077, 0)

    def test_automatic_checks_leave_the_learner_observation_untouched(self):
        self.send("mismatch")
        before = self.host()["release"]
        self.assertFalse(before["paired"])
        self.send("healthy", diagnostic=False)
        self.assertEqual(self.host()["release"], before)
        self.send("healthy")
        promoted = self.host()["release"]
        self.assertEqual((promoted["active"], promoted["decision"]), ("v2", "promote"))
        self.assertEqual(promoted["flow"], [[0, 0, 1]] * 4)
        self.assertNotIn("release", pulse.public("evals", pulse.snapshot("modelgate")))

    def test_burst_exposes_loss_and_duplicate_completion(self):
        for rollback, first, rest in (("drop", [0, 0, 1], [0, 0, 0]),
                                      ("restart", [0, 1, 1], [0, 1, 0]),
                                      ("drain", [0, 0, 1], [0, 1, 0])):
            with self.subTest(rollback=rollback):
                self.app.opts["rollback"] = rollback
                self.send("burst", key=rollback, phase="open")
                self.send("burst", key=rollback, phase="decide")
                switched = self.host()["release"]
                self.assertEqual(len(switched["flow"]), 6)
                self.assertEqual(switched["flow"][0][0], int(rollback == "restart"))
                self.send("burst", key=rollback, phase="finish")
                self.assertEqual(self.host()["release"]["flow"], [first] + [rest] * 5 + [[0, 1, 0]])

    def test_host_rebuilds_the_schema_and_strips_extra_fields(self):
        self.send()
        expected = self.host()
        raw = pulse.snapshot("modelgate")
        row = raw["release"]
        row.update(id="private-id", payload="private-body", logs=["private-text"])
        row["slices"]["en"]["notes"] = "private-note"
        row["slices"]["extra"] = "private"
        result = pulse.public("modelgate", raw)
        self.assertEqual(result, expected)
        row["flow"][0][0] = 100
        row["slices"]["ru"]["candidate"][0] = 0
        self.assertEqual(result, expected)

    def test_invalid_release_is_dropped_without_losing_http_metrics(self):
        self.send()
        sample = pulse.snapshot("modelgate")
        original = sample["release"]
        for field, value in (("at", True), ("at", 0), ("at", 2**53), ("decision", "approve"),
                             ("decision", "observe"), ("phase", "open"), ("phase", []),
                             ("active", "v2"), ("paired", 1), ("state", "burst"), ("state", "private"),
                             ("slices", {"en": original["slices"]["en"]}), ("flow", [])):
            with self.subTest(field=field, value=value):
                invalid = dict(original, **{field: value})
                data = pulse.public("modelgate", dict(sample, release=invalid))
                self.assertNotIn("release", data)
                self.assertEqual(data["total"], 1)
        for row in ([1, 0, 0], [0, 2, 1], [False, 0, 1], [-1, 0, 0], [0, 1], ["private", 0, 0]):
            invalid = deepcopy(original)
            invalid["flow"][0] = row
            self.assertIsNone(release_view.public(invalid), row)
        for row in ([5, 4, 1], [True, 4, 1], [3, 4.0, 1], [3, 4, -1], [3, 4, 10**9 + 1], [3, 4]):
            invalid = deepcopy(original)
            invalid["slices"]["ru"]["candidate"] = row
            self.assertIsNone(release_view.public(invalid), row)

    def test_recorder_failure_does_not_change_success_or_publish_half_a_snapshot(self):
        self.send("healthy")
        previous = self.file.read_bytes()
        files = set(self.root.iterdir())
        with patch.object(release_view.os, "replace", side_effect=OSError("storage unavailable")):
            reply = self.send("candidate")
        self.assertEqual(reply["decision"], "rollback")
        self.assertEqual(len(reply["completed"]), 4)
        self.assertEqual(self.file.read_bytes(), previous)
        self.assertEqual(set(self.root.iterdir()), files)
        self.assertEqual(self.host()["total"], 2)

    def test_file_boundaries(self):
        self.assertIsNone(release_view.snapshot())
        self.send()
        clean = self.file.read_bytes()
        for bad in (b"{", b"[]", b"\\xff", clean + b" " * release_view.LIMIT):
            self.file.write_bytes(bad)
            self.assertIsNone(release_view.snapshot())
        self.file.write_bytes(clean)
        target = self.root / "other"
        self.file.rename(target)
        self.file.symlink_to(target)
        self.assertIsNone(release_view.snapshot())
        self.file.unlink()
        self.file.hardlink_to(target)
        self.assertIsNone(release_view.snapshot())
        self.file.unlink()
        os.mkfifo(self.file)
        self.assertIsNone(release_view.snapshot())
