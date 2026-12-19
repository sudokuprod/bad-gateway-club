"""Local service probes for restore integrity and deployment ordering."""
import contextlib
import csv
import json
import os
from pathlib import Path
import shutil
import sqlite3
import sys
import tempfile
import unittest
from unittest.mock import Mock, patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "lab"))
import recovery
import service


class Recovery(unittest.TestCase):
    def setUp(self):
        self.enterContext(contextlib.chdir(self.enterContext(tempfile.TemporaryDirectory())))
        self.enterContext(patch.object(service.signal, "signal"))
        self.enterContext(patch.object(service, "log"))

    def start(self, case):
        self.case = case
        self.assertEqual(service.initialize(case), [case])
        self.launch()
        code, data = self.fetch(8080, "/" + case)
        self.assertEqual((code, data["service"]), (200, case))
        self.assertTrue(recovery.ready(case, self.fetch))
        self.assertFalse(self.check()[0][1])

    def launch(self):
        self.app = service.Service(self.case, self.case)
        self.app.server = Mock(server_port=8080)
        self.app.apply()

    def fetch(self, port, path, item=None):
        self.assertEqual(port, 8080)
        method = "POST" if item is not None else "GET"
        return self.app.handle(method, path, json.dumps(item).encode(), "127.0.0.1")

    def check(self, **changes):
        if changes:
            opts = {**self.app.opts, **changes}
            Path(self.case + ".conf").write_text("".join(f"{k}={v}\n" for k, v in opts.items()))
            self.app.apply()
        return recovery.POLICIES[self.case](self.fetch, Path("."))

    def failures(self, **changes):
        return [name for name, ok, _ in self.check(**changes) if not ok]

    def assert_cold(self):
        with tempfile.TemporaryDirectory() as folder:
            if self.case == "ledger":
                recovery.stage(folder)
                self.assertEqual(set(os.listdir(folder)), {
                    *recovery.BACKUPS, "confirmed.csv", "damaged.db", "restored.db"})
            shutil.copy(self.case + ".conf", folder)
            with contextlib.chdir(folder):
                self.launch()
                self.assertEqual(self.failures(), [])
                self.assertFalse(recovery.ready(self.case, self.fetch))

    def test_draw_changes_complete_snapshot_and_missing_entry_is_not_the_last(self):
        for draw, complete, count in ((0, "backup-1100.db", 3), (3, "backup-1000.db", 6)):
            with self.subTest(draw=draw), tempfile.TemporaryDirectory() as folder, contextlib.chdir(folder):
                with patch.object(recovery.secrets, "randbelow", return_value=draw):
                    self.start("ledger")
                with open("confirmed.csv") as f:
                    confirmed = [(int(r["seq"]), int(r["cents"])) for r in csv.DictReader(f)]
                self.assertEqual(len(confirmed), count)
                for name in recovery.BACKUPS:
                    with contextlib.closing(sqlite3.connect(f"file:{name}?mode=ro", uri=True)) as db:
                        rows = db.execute("SELECT seq,cents FROM entries ORDER BY seq").fetchall()
                    self.assertEqual(rows == confirmed, name == complete)
                    if name != "backup-0900.db":
                        self.assertEqual(rows[-1], confirmed[-1])
                    shutil.copyfile(name, "restored.db")
                    self.assertEqual(self.failures(database="restored.db"),
                                     [] if name == complete else ["Confirmed entries"])
                shutil.copyfile(complete, "restored.db")
                self.assert_cold()

    def test_equal_totals_do_not_hide_wrong_amounts_and_sources_remain_independent(self):
        self.start("ledger")
        best = max(recovery.BACKUPS, key=lambda p: len(recovery._entries(p)))
        shutil.copyfile(best, "restored.db")
        self.assertEqual(self.failures(database="restored.db"), [])
        with contextlib.closing(sqlite3.connect("restored.db")) as db:
            db.execute("UPDATE entries SET cents=cents+CASE WHEN seq=101 THEN 1 ELSE -1 END WHERE seq<=102")
            db.commit()
        self.assertEqual(self.failures(), ["Confirmed entries"])
        shutil.copyfile(best, "restored.db")
        for path in ("damaged.db", "confirmed.csv", *recovery.BACKUPS):
            original = Path(path).read_bytes()
            Path(path).write_bytes(original + b"\n")
            self.assertIn("Original files", self.failures())
            Path(path).write_bytes(original)
        self.assertEqual(self.failures(), [])

    def test_live_service_remembers_the_original_confirmation_list_across_reload(self):
        # With three entries only the complete snapshot contains row 102.
        with patch.object(recovery.secrets, "randbelow", side_effect=[0, 0, 1, 2]):
            self.assertEqual(service.initialize("ledger"), ["ledger"])
        self.case = "ledger"
        self.launch()
        self.assertTrue(recovery.ready("ledger", self.fetch))
        self.assertEqual(self.fetch(8080, "/ledger", {"id": "test"})[0], 503)
        code, initial = self.fetch(8080, "/ledger")
        self.assertEqual(code, 200)
        self.assertEqual(initial["database"], "damaged.db")
        Path("confirmed.csv").write_text("seq,cents\n101,100\n102,900\n103,102\n")
        changed = recovery._snapshot([(101, 100), (102, 900), (103, 102)])
        Path("backup-1100.db").write_bytes(changed)
        Path("restored.db").write_bytes(changed)
        self.assertEqual(self.failures(database="restored.db"), ["Original files"])
        code, now = self.fetch(8080, "/ledger")
        self.assertEqual(code, 200)
        self.assertEqual(now["confirmed_sha256"], initial["confirmed_sha256"])

    def test_restore_rejects_invalid_files_and_schema(self):
        self.start("ledger")
        for data in (b"", b"invalid", b"SQLite format 3\0" + bytes(512)):
            Path("restored.db").write_bytes(data)
            self.assertIn("Ledger read", self.failures(database="restored.db"))
        with contextlib.closing(sqlite3.connect(":memory:")) as db:
            db.execute("CREATE VIEW entries AS SELECT 101 AS seq, 200 AS cents")
            Path("restored.db").write_bytes(db.serialize())
        self.assertIn("Ledger read", self.failures())
        for name in ("../restored.db", "backup-1000.db", "file::memory:"):
            self.assertRaises(ValueError, recovery.validate, "ledger", {"database": name})

    def test_stage_rejects_links_streams_and_oversized_files(self):
        self.start("ledger")
        bad = Path("restored.db")
        for i, create in enumerate((
                lambda: bad.symlink_to("backup-1000.db"),
                lambda: os.mkfifo(bad),
                lambda: bad.write_bytes(bytes(recovery.MAX_IMAGE + 1)),
                lambda: bad.hardlink_to("backup-1000.db"))):
            with self.subTest(index=i), tempfile.TemporaryDirectory() as folder:
                create()
                self.assertIn("Ledger read", self.failures(database="restored.db"))
                self.assertRaises((OSError, ValueError), recovery.stage, folder)
                bad.rename(f"old-{i}")

    def test_late_job_rollback_and_independent_environments(self):
        self.start("deploy")
        trial = json.loads(Path("jobs.json").read_text())
        self.assertEqual(self.fetch(8080, "/deploy", trial)[1]["running"], {"prod": 41})
        self.assertEqual({k:v for k,v in self.fetch(8080, "/deploy", trial)[1].items() if k in ("active","decisions","id")},
                         dict(id="race", active={"prod": 41}, decisions=["apply", "apply"]))
        self.assertEqual(self.failures(guard="version", scope="environment"), ["Explicit rollback"])
        self.assertEqual(self.failures(guard="start", scope="global"), ["Independent environments"])
        self.assertEqual(self.failures(scope="environment"), [])
        report = self.fetch(8080, "/deploy", {"id": "test"})[1]
        self.assertEqual(report["running"], report["active"])
        self.assertEqual(report["decisions"], ["apply", "skip"])
        self.assertTrue(report["artifacts"]["prod"])
        self.assert_cold()

    def test_no_stale_receipts_or_malformed_jobs(self):
        self.start("deploy")
        self.assertEqual(self.failures(guard="start", scope="environment"), [])

        def stale(*args):
            code, data = self.fetch(*args)
            return code, dict(data, id="old")

        self.assertFalse(any(ok for _, ok, _ in recovery.deploy(stale, Path("."))))
        job = dict(env="prod", start=1, version=4)
        for jobs in ([], [job] * 13, {}, [None], [dict(job, env="other")], [dict(job, start=True)],
                     [dict(job, version="1")], [dict(job, start=-1)]):
            self.assertEqual(self.fetch(8080, "/deploy", {"id": "trial", "jobs": jobs})[0], 400)
        for bad in (None, {}, {"id": 3}, {"id": "test\nbad"}):
            body = json.dumps(bad).encode()
            self.assertEqual(self.app.handle("POST", "/deploy", body, "")[0], 400)
        for bad in ({"scope": "project"}, {"guard": "id"}):
            self.assertRaises(ValueError, recovery.validate, "deploy", {**self.app.opts, **bad})
