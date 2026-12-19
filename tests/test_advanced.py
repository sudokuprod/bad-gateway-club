"""Exercise the reliability handlers without a Docker daemon or listening socket."""
import contextlib
import json
import os
from pathlib import Path
import re
import shlex
import sys
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT / "lab"), str(ROOT / "tests")]
import advanced
import advanced_cases as content
import advanced_fixtures as fixtures
import service


def settings(case, intervention):
    return dict(word.split("=") for word in fixtures.TRIALS[case][intervention].split())


class Reliability(unittest.TestCase):
    def setUp(self):
        self.enterContext(contextlib.chdir(self.enterContext(tempfile.TemporaryDirectory())))
        self.enterContext(patch.object(service.signal, "signal"))
        self.logs = []
        self.enterContext(patch.object(service, "log", side_effect=self.logs.append))

    def start(self, case, seed="trial-a"):
        self.case = case
        with patch.dict(os.environ, BF_DRAW=seed):
            self.assertEqual(service.initialize(case), [case])
        self.app = service.Service(case, case)
        self.app.opts = service.config(case)
        advanced.validate(case, self.app.opts)
        code, result = self.fetch(8080, "/" + case)
        self.assertEqual((code, result["service"]), (200, case))
        self.assertTrue(advanced.ready(case, self.fetch), case)
        return self.app.opts.copy()

    def fetch(self, port, path, item=None):
        self.assertEqual(port, 8080)
        verb = "POST" if item is not None else "GET"
        return self.app.handle(verb, path, json.dumps(item).encode(), "localhost")

    def trial(self, role="incident", key="demo"):
        code, data = self.fetch(8080, "/" + self.case, dict(id=key, trial=role))
        self.assertEqual(code, 200)
        return data

    def checks(self, **changes):
        self.app.opts.update(changes)
        advanced.validate(self.case, self.app.opts)
        return advanced.POLICIES[self.case](self.fetch, Path("."))

    def test_both_draws_have_the_same_symptom_and_reject_superficial_repairs(self):
        self.assertEqual(len(content.CASES), 27)
        for group in (content.RU, content.LESSONS, content.OPENER, fixtures.TRIALS,
                      advanced.POLICIES, advanced.RUN, advanced.FAULTS):
            self.assertEqual(group.keys(), content.CASES.keys())
        for case in content.CASES:
            snapshots = []
            for seed in ("trial-a", "trial-c"):
                with self.subTest(case=case, seed=seed):
                    snapshots.append(self.start(case, seed))
                    first = self.checks()
                    self.assertFalse(first[0][1])
                    self.assertEqual(first[0][2], fixtures.EXPECTED[case])
                    partial = self.checks(**settings(case, 0))
                    self.assertTrue(partial[0][1])
                    self.assertIn(fixtures.COUNTEREXAMPLES[case], [k for k, ok, _ in partial if not ok])
                    final = self.checks(**settings(case, 1))
                    self.assertTrue(all(ok for _, ok, _ in final), final)
                    self.assertFalse(advanced.ready(case, self.fetch))
                    for checks in (first, partial, final):
                        for label, _, detail in checks:
                            self.assertIn(label, content.TRANSLATIONS)
                            self.assertIn(detail, content.TRANSLATIONS)
            self.assertNotEqual(*snapshots)

    def test_diagnostics_read_the_advertised_signals_without_repair(self):
        for case in content.CASES:
            with self.subTest(case=case):
                self.start(case)
                self.logs.clear()
                probes = [step["command"] for step in content.LESSONS[case]]
                self.assertEqual(probes[0], content.CASES[case]["probe"])
                self.assertEqual(probes[0], content.RU[case]["probe"])
                self.assertEqual(probes[2:], ["logs", f"cat {case}.conf"])
                output = []
                for command in probes[:2]:
                    executable, verb, address, payload = shlex.split(command)
                    self.assertEqual((executable, verb, address), ("http", "POST", f"8080/{case}"))
                    code, row = self.fetch(8080, "/" + case, json.loads(payload))
                    output.append(f"HTTP {code}\n{json.dumps(row)}")
                output.extend(["\n".join(self.logs)[-2048:], Path(case + ".conf").read_text()])
                for value, (status, pattern) in zip(output, fixtures.SIGNALS[case], strict=True):
                    self.assertEqual(status, 0)
                    self.assertRegex(value, re.compile(pattern, re.S))
                self.assertFalse(self.checks()[0][1])

    def test_shop_controls_do_not_accept_shortcuts(self):
        for seed in ("trial-c", "trial-a"):
            with patch.dict(os.environ, BF_DRAW=seed):
                self.start("slo", seed)
                self.checks(**settings("slo", 1))
                self.assertEqual(self.trial("control")["report"]["app"],
                                 dict(allowed=2, used=2, left=0, page=False))
                self.assertTrue(self.trial()["report"]["app"]["page"])
                self.assertFalse(all(ok for _, ok, _ in self.checks(budget="roundup")))
                self.start("tfplan", seed)
                for choice in ("a", "b"):
                    self.assertFalse(all(ok for _, ok, _ in self.checks(select=choice)))
                self.assertFalse(all(ok for _, ok, _ in self.checks(select="inplace", reconcile="always")))
                self.start("readonly", seed)
                for name in ("erofs", "enospc", "edquot", "eacces"):
                    opts = settings("readonly", 1)
                    opts[name] = "writer" if opts[name] != "writer" else "mount"
                    self.assertFalse(all(ok for _, ok, _ in self.checks(**opts)))
                self.start("oom", seed)
                for wrong in ("largest", "last"):
                    self.assertFalse(all(ok for _, ok, _ in self.checks(track=wrong, buffers="stream")))
                self.assertNotEqual(self.trial()["initial_pids"], self.trial("control")["initial_pids"])

    def test_bad_input_and_unavailable_service_cannot_pass(self):
        for case in content.CASES:
            with self.subTest(case=case):
                self.start(case)
                for data in ([], 1, {}, {"id": "../foo"}, {"id": "ok", "trial": []}, {"id": ["foo"]},
                             {"id": "ok", "trial": "arbitrary"}, {"id": "x"*49}):
                    self.assertEqual(self.fetch(8080, "/" + case, data)[0], 400)
                self.assertEqual(self.fetch(8080, "/other", {"id": "ok"})[0], 404)
                self.assertRaises(ValueError, advanced.validate, case, {})
                for response in ((503, {}), (200, {}), (200, {"trial": "incident", "id": "old"})):
                    def missing(*_, reply=response):
                        return reply
                    self.assertFalse(advanced.ready(case, missing))
                    self.assertFalse(advanced.POLICIES[case](missing, Path("."))[0][1])

    def test_cart_cache_can_be_isolated_by_key_or_by_store(self):
        for seed in ("trial-a", "trial-c"):
            self.start("storefront", seed)
            for scheme in ("partitioned", "scoped"):
                with self.subTest(scheme=scheme, seed=seed):
                    self.assertTrue(all(ok for _, ok, _ in self.checks(route="shop", cache=scheme)))
                    trial = self.trial("control")
                    self.assertEqual(trial["reads"][3:], [
                        ["bay", "demo-pear+milk"], ["hill", "demo-tea"], ["unknown", None]])
                    self.assertEqual(trial["hits"], 2)

    def test_jobs_distinguish_the_environment_and_shutdown_phase(self):
        for case in ("digest", "flush"):
            outcomes = set()
            for seed in ("trial-a", "trial-c"):
                self.start(case, seed)
                a, b = self.trial(), self.trial("control")
                if case == "digest":
                    self.assertTrue(a["manual"])
                    self.assertEqual(a["scheduled"], [])
                    self.assertNotEqual(bool(a["probe"]), bool(b["probe"]))
                    outcomes.add(bool(a["probe"]))
                else:
                    self.assertEqual(len(set(a["workers"])), 2)
                    self.assertEqual(a["saved"], [])
                    self.assertEqual(a["accepted"], a["replay"])
                    outcomes.add(bool(b["saved"]))
            self.assertEqual(outcomes, {True, False})

    def test_reject_forged_evidence_even_with_a_passing_first_request(self):
        mutations = {
            "oom": lambda r: r["jobs"].pop(),
            "readonly": lambda r: r["volumes"][0]["readback"].pop(0),
            "slo": lambda r: r["report"]["app"].update(left=9),
            "tfplan": lambda r: r["rows"].pop(),
            "storefront": lambda r: r["reads"].__setitem__(-1, ["unknown", "tea"]),
            "blindspot": lambda r: r["pages"].append([7, "missing"]),
            "digest": lambda r: r["orders"].pop(),
            "flush": lambda r: r.update(late=True),
            "slowquery": lambda r: r["after_insert"].pop(),
            "regression": lambda r: r["probes"].clear(),
            "artifact": lambda r: r.update(promoted=True),
            "pipeline": lambda r: r.update(installed_lock="v1"),
            "backup": lambda r: r["restored"].pop(1),
            "zombies": lambda r: r.update(exits=[]),
            "starvation": lambda r: r["done"].pop(),
        }
        for case, mutate in mutations.items():
            self.start(case)
            self.assertTrue(all(ok for _, ok, _ in self.checks(**settings(case, 1))))

            def tampered(port, path, item):
                code, row = self.fetch(port, path, item)
                if item["trial"] == "control":
                    mutate(row)
                return code, row

            rows = advanced.POLICIES[case](tampered, Path("."))
            self.assertTrue(any(not ok for _, ok, _ in rows), case)

    def test_probe_order_must_bracket_the_regression_on_both_draws(self):
        for seed, first in (("trial-a", 5), ("trial-c", 9)):
            with patch.dict(os.environ, BF_DRAW=seed):
                self.start("regression", seed)
                for build in (1, 12, "7", True, [5]):
                    self.assertEqual(self.fetch(8080, "/regression", dict(id="manual", build=build))[0], 400)
                for build, status in ((first-1, "pass"), (first, "fail")):
                    code, row = self.fetch(8080, "/regression", dict(id="test", build=build))
                    self.assertEqual((code, row["probe"]), (200, [build, status]))
                self.assertFalse(self.checks(order="custom", probes="6", report="pair")[0][1])
                self.assertTrue(all(ok for _, ok, _ in self.checks(**settings("regression", 1))))
                self.assertRaises(ValueError, self.checks, probes="6,6")

    def test_controls_catch_stale_dependencies_and_overwritten_archives(self):
        self.start("pipeline")
        self.assertEqual([r[1] for r in self.checks(schedule="dag", checks="all", cache="branch")],
                         [True, True, False])
        self.start("backup")
        self.assertTrue(all(ok for _, ok, _ in self.checks(snapshot="noon", replay="merge")))
        self.assertFalse(self.checks(destination="source")[-1][1])
        self.start("zombies")
        self.assertFalse(self.checks(jobs="skip")[-1][1])
        self.assertEqual(self.trial()["started"], 0)

    def test_receipt_crosses_a_real_process_boundary(self):
        self.start("receipt")
        self.app.opts.update(settings("receipt", 1))
        data = self.trial("control")
        first, second = data["workers"]
        self.assertNotIn(os.getpid(), data["workers"])
        self.assertNotEqual(first, second)
        self.assertEqual(data["warehouse"], ["demo-A", "demo-B"])
        self.assertEqual(data["receipts"], ["ack-demo-3", "ack-demo-1"])
        self.assertTrue(data["preserved"])
        self.assertTrue(any("reply=lost exit=75" in line for line in self.logs))
        self.assertFalse(Path("warehouse.ndjson").exists())

    def test_both_same_price_overcharges_leave_different_evidence(self):
        trials = []
        for seed in ("trial-a", "trial-c"):
            self.start("billing", seed)
            trials.append(self.trial())
        self.assertEqual([x["cents"] for x in trials], [8, 8])
        self.assertEqual(sorted(len(x["charged"]) for x in trials), [2, 3])
        self.assertEqual(trials[0]["events"], trials[1]["events"])

    def test_short_drain_and_unbounded_queue_only_fix_the_first_observation(self):
        self.start("drain")
        rows = self.checks(drain="grace", join="ready")
        self.assertTrue(rows[0][1])
        self.assertFalse(rows[-1][1])
        self.start("backlog")
        rows = self.checks(consume="always", overflow="grow")
        self.assertTrue(rows[0][1])
        self.assertFalse(rows[-1][1])

    def test_two_sqlite_connections_resolve_contention_without_losing_a_credit(self):
        self.start("writers")
        self.app.opts.update(settings("writers", 1))
        row = self.trial()
        self.assertEqual(row["writer_b"], ["busy", "committed"])
        self.assertEqual(row["committed"], row["increments"])
        self.assertEqual(self.trial("control")["writer_b"], ["committed"])

    def test_two_ttls_and_quotas_satisfy_the_same_goals(self):
        self.start("cutover")
        for ttl in ("1", "2"):
            self.assertTrue(all(ok for _, ok, _ in self.checks(ttl=ttl, retire="finish")))
        self.start("storage")
        for quota in ("6", "8"):
            self.assertTrue(all(ok for _, ok, _ in self.checks(keep="pending", quota=quota)))

    def test_empty_peer_coverage_and_altered_evidence_are_rejected(self):
        self.assertFalse(advanced._clients({"sessions": []}, True))
        self.start("report")
        self.app.opts.update(settings("report", 1))
        row = self.trial()
        self.assertTrue(all(advanced._window(row, False)))
        row["window"] = row["window"][:-1]
        self.assertFalse(all(advanced._window(row, False)))

    def test_rollback_replays_both_write_orders_before_and_after_the_version_change(self):
        self.start("rollback")
        self.app.opts.update(settings("rollback", 1))
        first = self.trial()
        second = self.trial("control")
        self.assertNotEqual(first["revisions"][0], second["revisions"][0])
        for row in (first, second):
            self.assertEqual(row["revisions"][1], ["user-demo", "user-demo", "dark"])
            self.assertEqual(row["old_reader"], row["new_reader"])
            self.assertEqual(row["theme"], "dark")

    def test_a_fleet_shutdown_is_not_a_valid_canary_stop(self):
        self.start("canary")
        results = self.checks(scope="fleet", source="client")
        self.assertEqual([ok for _, ok, _ in results], [True, True, False])
        self.assertEqual(self.trial()["stable"], "offline")

    def test_canary_no_special_ids_change_the_requested_trial(self):
        self.start("canary")
        self.app.opts.update(settings("canary", 1))
        self.assertEqual(self.trial("incident", "foo_edge")["timeouts"], 2)
        self.assertEqual(self.trial("edge")["decision"], "stop")
        self.assertEqual(self.trial("control")["decision"], "promote")


if __name__ == "__main__":
    unittest.main()
