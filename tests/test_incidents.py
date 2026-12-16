"""Exercise the actual request handlers with a local transport double."""
import contextlib
import json
import os
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import Mock, patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "lab"))
import audit
import desk
import evidence
import scenarios
import service
import tools


class Incidents(unittest.TestCase):
    def setUp(self):
        self.enterContext(contextlib.chdir(self.enterContext(tempfile.TemporaryDirectory())))
        self.enterContext(patch.object(service.signal, "signal"))
        self.enterContext(patch.object(service, "log"))
        self.enterContext(patch.object(audit, "owns", return_value=True))
        self.enterContext(patch.object(audit, "fetch", self.request))
        self.enterContext(patch.object(audit, "cold_start", self.cold_start))

    def worker(self, case):
        app = service.Service(case, case)
        app.server = Mock(server_port=8080)
        app.apply()
        return app

    def request(self, port, path, item=None, *, host=audit.HOST):
        self.assertEqual(port, 8080)
        app = self.live if host == audit.HOST else self.cold
        method = "POST" if item is not None else "GET"
        return app.handle(method, path, json.dumps(item).encode(), host)

    @contextlib.contextmanager
    def cold_start(self, case, copies, *, include_folder):
        self.assertTrue(include_folder)
        with tempfile.TemporaryDirectory() as folder, contextlib.chdir(folder):
            Path(case + ".conf").write_bytes(copies[case])
            self.cold = self.worker(case)
            yield "127.8.8.8", Path(folder)

    def start(self, case):
        self.case = case
        service.initialize(case)
        self.config = Path(case + ".conf")
        self.initial = self.config.read_bytes()
        self.live = self.worker(case)
        self.assertTrue(audit.ready(case))
        rows = audit.measure(case)
        self.assertFalse(rows[0]["ok"])
        self.assertEqual(desk.outcome(rows), rows[0]["detail"])
        self.assertEqual(desk.outcome(rows), desk.outcome(audit.measure(case)))

    def change(self, value):
        if self.case == "queue":
            Path("spool").chmod(value)
        else:
            self.config.write_text("listen=8080\n" + value + "\n")
            self.live.apply()
        return audit.measure(self.case)

    def recover(self, superficial, missing, repair):
        rows = self.change(superficial)
        self.assertTrue(rows[0]["ok"])
        self.assertIn(missing, [row["name"] for row in rows if not row["ok"]])
        for rows in (self.change(repair), audit.measure(self.case)):
            self.assertTrue(all(row["ok"] for row in rows), rows)
        with patch.object(audit, "owns", return_value=False):
            self.assertIn("Service continuity", self.failures())
        if self.case != "queue":
            self.config.write_bytes(self.initial)
            self.assertEqual(self.failures(), ["Cold start"])
            self.config.write_text("listen=8080\n")
            self.assertEqual(self.failures(), ["Saved settings"])

    def failures(self):
        return [r["name"] for r in audit.measure(self.case) if not r["ok"]]

    def test_delivery_preserves_effects_across_retries_and_same_product(self):
        self.start("delivery")
        self.recover("dedupe_by=sku", "Independent orders", "dedupe_by=id")
        instructions = Path("dispatch.ndjson")
        initial = [json.loads(row) for row in instructions.read_text().splitlines()]
        self.assertEqual(sum(row["id"] == "parcel-7" for row in initial), 2)
        # A convincing HTTP receipt without a corresponding warehouse record must fail.
        with patch.object(self.live, "dispatch", lambda item: (201, item) if item["id"] not in self.live.records
                          else (200, self.live.records[item["id"]])):
            rows = audit.delivery(self.request, Path("."))
            self.assertFalse(rows[0][1])
            self.assertTrue(rows[2][1])

    def test_uploads_measure_body_bytes_and_rejected_writes(self):
        self.start("uploads")
        self.assertEqual(Path("sample.json").stat().st_size, 1024)
        self.recover("max_body=2048", "Oversized forms", "max_body=1024")
        body = json.dumps({"id": "test", "data": "é" * 510}, ensure_ascii=False)
        self.assertLess(len(body), 1024)
        self.assertEqual(self.live.handle("POST", "/uploads", body.encode(), "")[0], 413)
        self.assertNotIn("test", self.live.records)
        for value in (0, 4097, "nan", "64.5"):
            self.assertRaises(ValueError, service.validate_policy, "uploads", {"max_body": value})

    def test_prices_require_freshness_and_hits_and_allow_two_cache_policies(self):
        self.start("prices")
        self.assertEqual(self.request(8080, "/prices/tea")[1]["cents"], 400)
        self.live.apply()
        self.assertEqual(self.request(8080, "/prices/tea")[1]["cents"], 450)
        self.assertIn("Storefront price", self.failures())
        self.recover("cache=off", "Repeat read", "cache=invalidate")
        self.assertTrue(all(row["ok"] for row in self.change("cache=write_through")))

    def test_queue_requires_new_private_jobs_and_preserved_backlog(self):
        # A privileged test account may bypass the missing write bit.
        if os.geteuid() == 0:
            with patch.object(service.os, "open", side_effect=self.unprivileged_open(os.open)):
                self.start("queue")
        else:
            self.start("queue")
        self.recover(0o777, "Spool access", 0o700)
        self.assertEqual(service.enqueue({"id": "../outside"})[0], 400)
        self.assertEqual(service.enqueue({"id": "pending", "copies": 1})[0], 409)
        pending = Path("spool/pending.json")
        self.assertEqual(json.loads(pending.read_bytes()), {"id": "pending", "copies": 3})
        pending.write_text("{}")
        self.assertEqual(self.failures(), ["Earlier job"])

    @staticmethod
    def unprivileged_open(original):
        def guarded(name, flags, *args, **kwargs):
            if "dir_fd" in kwargs and not Path("spool").stat().st_mode & 0o200:
                raise PermissionError("missing directory write permission")
            return original(name, flags, *args, **kwargs)
        return guarded

    def test_rollout_moves_the_fault_and_rejects_non_deployment_ports(self):
        for slot in range(4):
            with patch.object(scenarios.secrets, "randbelow", return_value=slot):
                service.initialize("rollout")
                ports = scenarios.pool(service.config("rollout"))
            live = set(scenarios.REPLICAS.values())
            self.assertNotIn(ports[slot], live)
            self.assertEqual(len(set(ports) & live), 3)
        for setting in ("", "0", "9141,8080", "9149", "9141,9141,9141,9141,9141"):
            self.assertRaises(ValueError, service.validate_policy, "rollout", {"pool": setting})

    def test_rollout_rejects_echoes_missing_work_and_duplicate_owners(self):
        records = {}

        def check(ports, duplicate=False):
            def ask(port, path, item=None):
                if item:
                    records[item["id"]] = (item, ports[len(records) % len(ports)])
                    return 201, item
                order, owner = records[path.split("/")[-1]]
                if duplicate or port in (8080, owner):
                    return 200, order
                return 404, {}
            records.clear()
            return [ok for _, ok, _ in evidence.rollout(ask, Path("."))]

        ports = list(scenarios.REPLICAS.values())
        self.assertEqual(check(ports[::-1]), [True, True])
        self.assertEqual(check(ports[:3]), [True, False])
        self.assertEqual(check(ports, duplicate=True), [True, False])
        self.assertEqual(check([None]), [True, False])

    def test_papers_requires_real_effects_after_both_interruption_points(self):
        service.initialize("papers")
        self.live = self.worker("papers")
        self.assertTrue(audit.ready("papers"))
        self.assertEqual(self.request(8080, "/papers")[1]["pending"], 0)

        def probe(setting):
            Path("papers.conf").write_text("listen=8080\n" + setting)
            self.live.apply()
            return [ok for _, ok, _ in evidence.papers(self.request, Path("."))]

        self.assertEqual(probe("ack=commit\nsink=append"), [True, False, True])
        self.assertEqual(probe("ack=commit\nsink=unique"), [True, True, True])
        # Fresh checks cannot reuse records from the successful attempt.
        def pretend(port, path, item=None):
            if item is None:
                return 200, {"pending": 0}
            return 202, {"id": item["id"], "attempts": 1 if item["interrupt"] == "none" else 2}

        self.assertFalse(any(ok for _, ok, _ in evidence.papers(pretend, Path("."))))
        Path("delivered.ndjson").rename("archive")
        Path("delivered.ndjson").symlink_to("archive")
        self.assertFalse(any(ok for _, ok, _ in evidence.papers(self.request, Path("."))))

    def test_coupon_measures_each_side_of_local_midnight_and_rejects_bad_dates(self):
        self.start("coupon")
        self.recover("clock=utc", "East cutoff", "clock=store")
        for store, before, midnight in (
                ("east", "2028-02-29T21:59:59Z", "2028-02-29T22:00:00Z"),
                ("west", "2028-03-01T04:59:59Z", "2028-03-01T05:00:00Z")):
            item = dict(id=store, day="2028-02-29")
            self.assertIs(self.request(8080, "/coupon", dict(item, at=before))[1]["applied"], True)
            self.assertIs(self.request(8080, "/coupon", dict(item, at=midnight))[1]["applied"], False)
        for invalid in (dict(day="2027-02-29"), dict(id="nowhere"), dict(day="9999-12-31"),
                        dict(at="2028-02-29T21:59:59"), dict(at=0)):
            self.assertEqual(self.request(8080, "/coupon", dict(scenarios.TRIAL, **invalid))[0], 400)

    def test_new_routes_exclude_identifiers_from_timeline(self):
        for case in ("queue", "delivery", "uploads", "prices", "rollout", "papers", "coupon"):
            self.assertEqual(tools.observe("GET", 8080, f"/{case}/example?mode=test", "HTTP 200"),
                             f"GET :8080/{case} · HTTP 200")
