"""Case selection is an authenticated choice among known labs for a host-selected session."""
import json
from types import SimpleNamespace
import unittest
from unittest.mock import Mock, patch

import chooser
import engine

if __package__:
    from .test_observer import request
else:
    from test_observer import request


class Choices(unittest.TestCase):
    def setUp(self):
        self.engine = Mock()
        self.engine.sessions.return_value = ("breakfix-rates-night\trunning\n"
                                             "breakfix-stock-night\tpaused\n"
                                             "breakfix-checkout-main\trunning")
        self.lib = chooser.Library(self.engine, "night", "fixed")
        self.view = self.lib.view

    def test_exact_key_and_known_case_only(self):
        valid = dict(case="checkout", token=self.view.token)
        auth = self.view.authorization
        for case in engine.CASES:
            frame = json.dumps(dict(valid, case=case)).encode()
            self.assertEqual(chooser.selection(frame, auth), case)
        for invalid in [dict(valid, token="wrong"), dict(valid, token=1), dict(valid, case=None),
                        dict(valid, case=[]), dict(valid, case="other"), dict(valid, seed="fixed"),
                        dict(valid, session="other"), dict(valid, command="check"), {}, []]:
            self.assertRaises(ValueError, chooser.selection, json.dumps(invalid).encode(), auth)
        duplicate = json.dumps(valid)[:-1] + ', "case":"queue"}'
        self.assertRaises(ValueError, chooser.selection, duplicate.encode(), auth)

    def test_preview_scoped_to_session_without_start_or_exec(self):
        data = json.loads(self.view.listing)
        self.assertEqual(data, dict(running=["rates"], blocked=["stock"], session="night", active=None))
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
        self.assertIn(b"chooser.js", request(server, "/")[2])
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
