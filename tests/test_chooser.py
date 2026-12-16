"""Case selection is an authenticated choice among known labs for a host-selected session."""
import contextlib
import json
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import Mock, patch

import chooser
import engine
from progress import Attempt

if __package__:
    from .test_observer import request
else:
    from test_observer import request


class Choices(unittest.TestCase):
    def setUp(self):
        self.enterContext(contextlib.chdir(self.enterContext(tempfile.TemporaryDirectory())))
        self.engine = Mock()
        self.engine.sessions.return_value = ("breakfix-rates-night\trunning\n"
                                             "breakfix-stock-night\tpaused\n"
                                             "breakfix-checkout-main\trunning")
        self.engine.compatibility.return_value = ("", "previous")
        self.engine.management.return_value = dict(id="previous", busy=False, state="running")
        self.lib = chooser.Library(self.engine, "night", "fixed")
        self.view = self.lib.view

    def test_exact_key_and_known_case_only(self):
        valid = dict(case="checkout", token=self.view.token)
        auth = self.view.authorization
        for case in (*engine.CASES, *(name + ":repeat" for name in engine.CASES)):
            frame = json.dumps(dict(valid, case=case)).encode()
            self.assertEqual(chooser.selection(frame, auth), case)
        for invalid in [dict(valid, token="wrong"), dict(valid, token=1), dict(valid, case=None),
                        dict(valid, case=[]), dict(valid, case="other"), dict(valid, seed="fixed"),
                        dict(valid, session="other"), dict(valid, command="check"),
                        dict(valid, case="checkout:repeat:repeat"), dict(valid, case="rates:other"),
                        dict(valid, case=":repeat"), dict(valid, case="checkout:repeat", seed="trial-a"), {}, []]:
            self.assertRaises(ValueError, chooser.selection, json.dumps(invalid).encode(), auth)
        duplicate = json.dumps(valid)[:-1] + ', "case":"queue"}'
        self.assertRaises(ValueError, chooser.selection, duplicate.encode(), auth)

    def test_preview_scoped_to_session_without_start_or_exec(self):
        data = json.loads(self.view.listing)
        self.assertEqual(data, dict(running=["rates"], paused=["stock"], limit=4, used=2, blocked=[], session="night", active=None,
                                    older={}, repeat=False, attempts=[], saved=True, dynamic=sorted(engine.DYNAMIC),
                                    identities={"rates": chooser.key("previous"), "stock": chooser.key("previous")}))
        self.engine.unpause.assert_not_called()
        self.engine.start.assert_not_called()
        self.engine.get.assert_not_called()
        self.engine.exec.assert_not_called()

    def test_both_names_consume_slots_without_granting_a_choice(self):
        replay = chooser.retry_name("night", chooser.key("previous"))
        for duplicate, slot in (("bgc-stock-night", "stock"), (f"bgc-rates-{replay}", "rates:repeat")):
            with self.subTest(slot=slot):
                self.engine.sessions.return_value = ("bgc-rates-night\trunning\nbreakfix-stock-night\tpaused\n"
                                                     f"breakfix-rates-{replay}\tpaused\n{duplicate}\trunning\n"
                                                     "bgc-prices-other\trunning")
                self.lib.refresh(self.view)
                server = SimpleNamespace(stopped=Mock(is_set=lambda: False), server_port=8123, library=self.lib)
                header = ["Authorization: Bearer " + self.view.token]
                listing = json.loads(request(server, "/library", headers=header)[2])
                self.assertEqual((listing["used"], listing["blocked"]), (4, [slot]))
                self.assertNotIn(slot, listing["identities"])
                self.assertEqual(self.lib.select(self.view, slot), {"error": "unavailable"})
                self.assertEqual(self.lib.select(self.view, "prices"), {"error": "limit"})
        self.engine.get.assert_not_called()
        self.engine.start.assert_not_called()
        self.engine.unpause.assert_not_called()

    def test_other_catalogue_cannot_attach_to_a_busy_or_replaced_lab(self):
        for cid, state, error in (("previous", "running", "busy"), ("other", "running", "launch"),
                                  ("previous", "paused", "launch")):
            with self.subTest(cid=cid, state=state):
                self.engine.management.return_value = dict(id=cid, busy=True, state=state)
                self.assertEqual(self.lib.select(self.view, "rates"), {"error": error})
                self.assertIs(self.lib.view, self.view)
        self.engine.management.assert_called_with("rates", "night")
        self.engine.get.assert_not_called()
        self.engine.exec.assert_not_called()
        self.engine.terminal.assert_not_called()
        self.engine.pause.assert_not_called()

    def test_active_desk_reuses_its_own_busy_worker(self):
        self.engine.management.return_value["busy"] = True
        self.view.bridge = Mock()
        self.view.case, self.view.selected, self.view.cid = "rates", "night", "previous"
        self.assertEqual(self.lib.select(self.view, "rates"), {"desk": self.view.token})
        self.assertIs(self.lib.view, self.view)
        self.view.bridge.owner.release.assert_called_once()
        self.view.bridge.finished.set.assert_not_called()
        self.engine.get.assert_not_called()
        self.engine.terminal.assert_not_called()

    def test_inactive_and_direct_views_cannot_control_other_labs(self):
        server = SimpleNamespace(stopped=Mock(is_set=lambda: False), server_port=8123, library=self.lib)
        self.assertEqual(request(server, "/library")[0], 403)
        header = ["Authorization: Bearer " + self.view.token]
        self.assertEqual(request(server, "/state", headers=header)[0], 404)
        self.assertEqual(request(server, "/terminal", headers=header)[0], 404)
        self.assertEqual(request(server, "/choose", headers=header)[0], 403)
        self.assertEqual(request(server, "/library", headers=header)[2], self.view.listing)
        page = request(server, "/")[2]
        self.assertIn(b"chooser.js", page)
        self.assertNotIn(b"vendor/xterm.js", page)
        self.assertNotIn(b"terminal.js", page)
        self.view.bridge = Mock()
        self.assertIn(b"vendor/xterm.js", request(server, "/")[2])
        for bridge in (None, Mock()):
            server.library = None
            server.bridge = bridge
            for path in ("/library", "/choose", "/chooser.js", "/chooser.css"):
                self.assertEqual(request(server, path, headers=header)[0], 404)

    @patch("chooser._snapshot", return_value={"timeline": [], "status": "open"})
    def test_failed_initial_measurement_is_rechecked_before_reattaching(self, snapshot):
        self.engine.exec.return_value.returncode = 2
        self.engine.start.return_value = self.engine.get.return_value = "lab-id"
        self.assertEqual(self.lib.select(self.view, "checkout"), {"error": "baseline"})
        self.engine.sessions.return_value = "breakfix-checkout-night\trunning"
        self.engine.compatibility.return_value = ("", "lab-id")
        self.engine.management.return_value["id"] = "lab-id"
        self.assertEqual(self.lib.select(self.view, "checkout"), {"error": "baseline"})
        self.engine.start.assert_called_once_with("checkout", "night", seed="fixed")
        self.engine.get.assert_called_once_with("checkout", "night")
        self.assertEqual(self.engine.exec.call_count, 2)
        self.engine.terminal.assert_not_called()
        self.assertIs(self.lib.view, self.view)

    @patch("chooser.View.attach")
    @patch("chooser._snapshot", return_value={"timeline": [{"kind": "note"}], "status": "open"})
    def test_resume_never_reseeds_and_stale_selection_cannot_start(self, snapshot, attach):
        self.engine.get.return_value = "previous"
        with patch("builtins.print"):
            reply = self.lib.select(self.view, "rates")
        self.assertEqual(reply, {"desk": self.lib.view.token})
        self.assertNotEqual(self.lib.view.authorization, self.view.authorization)
        self.assertEqual(json.loads(self.lib.view.listing)["used"], 2)
        attach.assert_called_once_with(self.engine, "previous", "night", snapshot.return_value)
        self.assertEqual(self.lib.select(self.view, "checkout"), {"error": "stale"})
        self.engine.start.assert_not_called()
        self.engine.exec.assert_not_called()
        self.engine.remove.assert_not_called()

    def test_missing_engine_keeps_the_view_and_does_not_expose_diagnostics(self):
        self.engine.sessions.side_effect = engine.EngineError("internal information")
        self.assertEqual(self.lib.select(self.view, "rates"), {"error": "docker"})
        self.assertIs(self.view, self.lib.view)
        self.engine.terminal.assert_not_called()

    @patch("chooser.View.attach")
    def test_first_read_recovers_without_restarting_or_remeasuring(self, attach):
        self.engine.start.return_value = "lab-id"
        state = dict(case="checkout", status="open", latest=None,
                     timeline=[dict(kind="start", at="2026-03-16T08:00:00Z", text="Checkout")])
        self.engine.exec.side_effect = [SimpleNamespace(returncode=0), engine.EngineError("busy"),
                                        SimpleNamespace(returncode=0, stdout=json.dumps(state))]
        with patch("builtins.print"):
            reply = self.lib.select(self.view, "checkout")
        self.assertEqual(reply, {"desk": self.lib.view.token})
        self.assertEqual(json.loads(self.lib.view.listing)["used"], 3)
        self.assertEqual([c.args[1][-1] for c in self.engine.exec.call_args_list], ["baseline", "state", "state"])
        self.assertTrue(all(c.args[0] == "lab-id" for c in self.engine.exec.call_args_list))
        self.engine.start.assert_called_once()
        attach.assert_called_once()
        self.engine.remove.assert_not_called()

    @patch("chooser.View.attach")
    @patch("chooser._snapshot")
    def test_retry_resumes_the_same_container_without_a_baseline(self, snapshot, attach):
        self.engine.get.return_value = "previous"
        state = dict(status="open", timeline=[dict(kind="note")])
        snapshot.side_effect = [dict(status="error", timeline=[]), state]
        with patch("builtins.print"):
            self.assertIn("desk", self.lib.select(self.view, "rates"))
        self.assertEqual(snapshot.call_count, 2)
        self.assertEqual(snapshot.call_args_list[0], snapshot.call_args_list[1])
        attach.assert_called_once_with(self.engine, "previous", "night", state)
        self.engine.start.assert_not_called()
        self.engine.exec.assert_not_called()

    @patch("chooser._snapshot", return_value=dict(status="error", timeline=[]))
    def test_unavailable_state_stops_after_two_reads_and_preserves_attempt(self, snapshot):
        self.engine.start.return_value = "lab-id"
        self.engine.exec.return_value.returncode = 0
        self.assertEqual(self.lib.select(self.view, "checkout"), {"error": "snapshot"})
        self.assertEqual(snapshot.call_count, 2)
        self.engine.exec.assert_called_once()
        self.engine.start.assert_called_once()
        self.engine.remove.assert_not_called()
        self.engine.terminal.assert_not_called()
        self.assertIs(self.lib.view, self.view)

    def test_resume_rejects_a_removed_or_replaced_slot_before_reading_any_state(self):
        for listed, inspected, opened in (("", "previous", "previous"),
                                           ("running", "other", "other"),
                                           ("running", "previous", "other")):
            with self.subTest(listed=listed, inspected=inspected, opened=opened):
                self.engine.sessions.return_value = "breakfix-rates-night\trunning" if listed else ""
                self.engine.compatibility.return_value = ("", inspected)
                self.engine.get.return_value = opened
                self.assertEqual(self.lib.select(self.view, "rates"), {"error": "launch"})
                self.assertIs(self.lib.view, self.view)
        self.engine.start.assert_not_called()
        self.engine.exec.assert_not_called()
        self.engine.terminal.assert_not_called()

    def test_failed_launch_names_only_the_stage_and_never_retries_mutations(self):
        for cause, expected in ((engine.MissingImage, "build"), (engine.SourceChanged, "build"),
                                (engine.EngineError, "launch"), (RuntimeError, "unavailable")):
            self.engine.start.side_effect = cause("private diagnostic")
            self.assertEqual(self.lib.select(self.view, "checkout"), {"error": expected})
            self.engine.start.assert_called_once()
            self.engine.start.reset_mock()
        self.engine.start.side_effect = None
        self.engine.start.return_value = "lab-id"
        self.engine.exec.side_effect = engine.EngineError("private diagnostic")
        self.assertEqual(self.lib.select(self.view, "checkout"), {"error": "baseline"})
        self.engine.exec.assert_called_once()
        self.engine.terminal.assert_not_called()
        self.engine.remove.assert_not_called()
        self.assertIs(self.lib.view, self.view)

    @patch("chooser._snapshot", return_value=dict(status="open", timeline=[dict(kind="start")], latest=None))
    def test_pty_failure_keeps_the_old_view_without_reopening_the_terminal(self, snapshot):
        self.engine.get.return_value = "previous"
        self.engine.terminal.side_effect = OSError("private diagnostic")
        self.assertEqual(self.lib.select(self.view, "rates"), {"error": "terminal"})
        self.engine.terminal.assert_called_once_with("previous", "rates", "night")
        self.assertIs(self.lib.view, self.view)
        self.engine.remove.assert_not_called()

    def test_incompatible_build_cannot_resume_or_start_implicitly(self):
        for mismatch in [True, False]:
            with self.subTest(mismatch=mismatch):
                self.engine.compatibility.side_effect = None if mismatch else engine.EngineError("internal detail")
                self.engine.compatibility.return_value = ("abc123abc123", None)
                library = chooser.Library(self.engine, "night", "fixed")
                listing = json.loads(library.view.listing)
                self.assertEqual(listing["older"], {"rates": "abc123abc123", "stock": "abc123abc123"} if mismatch else {})
                self.assertIn("rates", listing["blocked"])
                self.assertNotIn("rates", listing["running"])
                self.assertNotIn("rates", listing["identities"])
                self.assertEqual(library.select(library.view, "rates"), {"error": "unavailable"})
        self.engine.get.assert_not_called()
        self.engine.start.assert_not_called()
        self.engine.exec.assert_not_called()
        self.engine.remove.assert_not_called()
        self.engine.terminal.assert_not_called()

    def test_repeat_requires_measured_success_of_the_current_primary(self):
        self.engine.info.return_value = dict(Id="previous")
        old = Attempt(self.lib.journal, "rates", "old-container")
        old.update(dict(timeline=[], latest=dict(checkedAt="2026-03-16T08:00:00Z", passed=True),
                        status="restored"))
        current = Attempt(self.lib.journal, "rates", "previous")
        current.lesson(4, False)
        current.update(dict(timeline=[], latest=dict(checkedAt="2026-03-16T09:00:00Z", passed=False),
                            status="open"))
        self.assertEqual(self.lib.select(self.view, "rates:repeat"), {"error": "unavailable"})
        self.engine.start.assert_not_called()
        self.engine.get.assert_not_called()
        self.engine.exec.assert_not_called()
        self.engine.remove.assert_not_called()

    @patch("chooser.View.attach")
    @patch("chooser._snapshot", return_value={"timeline": [{"kind": "start"}], "status": "open"})
    def test_repeat_changes_checkout_draw_and_preserves_original(self, snapshot, attach):
        self.engine.sessions.return_value = "breakfix-checkout-night\trunning"
        self.engine.info.return_value = dict(Id="previous", Config=dict(Env=["BF_DRAW=trial-a"]))
        library = chooser.Library(self.engine, "night", "fixed")
        first = Attempt(library.journal, "checkout", "previous")
        first.update(dict(timeline=[], latest=dict(checkedAt="2026-03-16T09:00:00Z", passed=True),
                          status="restored"))
        self.engine.start.return_value = "new-container"
        self.engine.exec.return_value.returncode = 0
        with patch("builtins.print"):
            reply = library.select(library.view, "checkout:repeat")
        self.assertEqual(reply, {"desk": library.view.token})
        self.assertTrue(library.view.repeat)
        self.assertEqual(json.loads(library.view.listing)["used"], 2)
        self.engine.start.assert_called_once()
        (case, session), kwargs = self.engine.start.call_args
        self.assertEqual(case, "checkout")
        self.assertEqual(session, chooser.retry_name("night", chooser.key("previous")))
        self.assertNotEqual(session, chooser.retry_name("night", chooser.key("replaced")))
        self.assertNotEqual(session, chooser.retry_name("other", chooser.key("previous")))
        self.assertNotEqual(chooser.checkout_draw(kwargs["seed"]), chooser.checkout_draw("trial-a"))
        attach.assert_called_once_with(self.engine, "new-container", session, snapshot.return_value)
        self.engine.remove.assert_not_called()

    def test_checkout_seed_must_be_unambiguous_and_valid(self):
        for env in [[], ["BF_DRAW="], ["BF_DRAW=bad seed"], ["BF_DRAW=é"],
                    ["BF_DRAW=" + "a" * 49], ["BF_DRAW=a", "BF_DRAW=b"]]:
            self.assertRaises(engine.EngineError, chooser.opposite_seed, dict(Config=dict(Env=env)))

    def test_reset_unlinks_an_earlier_replay_without_removing_it(self):
        old = chooser.retry_name("night", chooser.key("previous"))
        self.engine.sessions.return_value = f"breakfix-rates-night\trunning\nbreakfix-rates-{old}\trunning"
        self.engine.compatibility.return_value = ("", "replacement")
        library = chooser.Library(self.engine, "night", "fixed")
        self.assertEqual(json.loads(library.view.listing)["running"], ["rates"])
        self.assertEqual(json.loads(library.view.listing)["used"], 1)
        self.assertNotIn(old, library.view.listing.decode())
        self.engine.info.return_value = dict(Id="replacement")
        self.assertEqual(library.select(library.view, "rates:repeat"), {"error": "unavailable"})
        self.engine.get.assert_not_called()
        self.engine.start.assert_not_called()
        self.engine.remove.assert_not_called()

    def test_reload_sees_the_latest_step_even_before_the_next_poll(self):
        attempt = Attempt(self.lib.journal, "rates", "previous")
        self.view.bridge = SimpleNamespace(attempt=attempt)
        self.view.snapshot = json.dumps(dict(status="open", practice=attempt.public())).encode()
        server = SimpleNamespace(stopped=Mock(is_set=lambda: False), server_port=8123, library=self.lib)
        attempt.lesson(3, True)
        self.assertEqual(request(server, "/state")[0], 403)
        header = ["Authorization: Bearer " + self.view.token]
        state = json.loads(request(server, "/state", headers=header)[2])
        self.assertEqual(state["practice"]["step"], 3)
        self.assertTrue(state["practice"]["help"])
        self.assertEqual(state["status"], "open")
        self.engine.exec.assert_not_called()
