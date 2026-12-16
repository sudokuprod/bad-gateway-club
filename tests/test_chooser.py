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
        self.assertEqual(data, dict(running=["rates"], blocked=["stock"], session="night", active=None,
                                    older={}, repeat=False, attempts=[], saved=True, dynamic=sorted(engine.DYNAMIC),
                                    identities={"rates": chooser.key("previous")}))
        self.assertEqual(self.lib.select(self.view, "stock"), {"error": "unavailable"})
        self.engine.start.assert_not_called()
        self.engine.get.assert_not_called()
        self.engine.exec.assert_not_called()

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
        attach.assert_called_once_with(self.engine, "previous", "night", snapshot.return_value)
        self.assertEqual(self.lib.select(self.view, "checkout"), {"error": "stale"})
        self.engine.start.assert_not_called()
        self.engine.exec.assert_not_called()
        self.engine.remove.assert_not_called()

    def test_missing_engine_keeps_the_view_and_does_not_expose_diagnostics(self):
        self.engine.sessions.side_effect = engine.EngineError("internal information")
        self.assertEqual(self.lib.select(self.view, "rates"), {"error": "unavailable"})
        self.assertIs(self.view, self.lib.view)
        self.engine.terminal.assert_not_called()

    def test_incompatible_build_cannot_resume_or_start_implicitly(self):
        for mismatch in [True, False]:
            with self.subTest(mismatch=mismatch):
                self.engine.compatibility.side_effect = None if mismatch else engine.EngineError("internal detail")
                self.engine.compatibility.return_value = ("abc123abc123", None)
                library = chooser.Library(self.engine, "night", "fixed")
                listing = json.loads(library.view.listing)
                self.assertEqual(listing["older"], {"rates": "abc123abc123"} if mismatch else {})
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
