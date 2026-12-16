"""Catalogue admission, scope, lifecycle and destructive-action boundaries."""
import contextlib
import json
import tempfile
import unittest
from unittest.mock import Mock, patch

import chooser
from container_manager import Action, admission, replay_session
from engine import EngineError
from progress import key


class Controls(unittest.TestCase):
    def setUp(self):
        path = self.enterContext(tempfile.TemporaryDirectory())
        self.enterContext(contextlib.chdir(path))
        self.enterContext(patch("tempfile.gettempdir", return_value=path))
        self.engine = Mock()
        self.engine._source.return_value = "b" * 64
        self.rows = {}
        self.add("stock", "night", "a")
        self.add("rates", "other", "c")
        self.engine.sessions.side_effect = lambda: "\n".join(
            row["name"] + "\t" + row["state"] for row in self.rows.values())
        self.engine.management.side_effect = lambda *k: dict(self.rows[k])
        self.engine.compatibility.side_effect = lambda *k, identify: ("", self.rows[k]["id"])
        self.lib = chooser.Library(self.engine, "night", None)
        self.view = self.lib.view

    def add(self, case, session, letter, *, state="paused", legacy=False):
        name = f"{'breakfix' if legacy else 'bgc'}-{case}-{session}"
        self.rows[case, session] = dict(id=letter * 64, name=name, source="b" * 12,
                                       state=state, legacy=legacy, busy=False)

    def send(self, action="inventory", handle=""):
        return self.lib.dispatch(self.view, Action(action, handle))

    def handle(self):
        return self.send()["items"][0]["handle"]

    def test_strict_actions(self):
        def read(**fields):
            return chooser.selection(json.dumps(dict(token=self.view.token, **fields)).encode(),
                                     self.view.authorization)
        self.assertEqual(read(action="inventory"), Action("inventory", ""))
        self.assertEqual(read(action="rename", handle="a"*32), Action("rename", "a"*32))
        for fields in (dict(action="unknown"), dict(action="confirm"), dict(action="pause", handle=7),
                       dict(action="discard", handle="a"*64), dict(action="inventory", handle=""),
                       dict(action="pause", handle="a"*32, session="other"),
                       dict(action="rename", handle="a"*32, name="bgc-stock-night")):
            with self.assertRaises(ValueError):
                read(**fields)

    def test_scope_and_explicit_expansion(self):
        data = self.send()
        self.assertEqual((data["used"], data["others"], len(data["items"])), (1, 1, 1))
        self.assertNotIn("rates-other", json.dumps(data))
        self.assertNotIn("a" * 64, json.dumps(data))
        self.engine.management.assert_called_once_with("stock", "night")
        self.lib.manager.all_sessions = True
        self.rows["rates", "other"]["busy"] = True
        other = self.send()["items"][1]
        self.assertTrue(other["busy"] and other["foreign"])
        self.assertEqual(self.send("unpause", other["handle"]), {"error": "busy"})
        self.engine.unpause.assert_not_called()

    def test_failed_validation_never_issues_a_handle(self):
        self.engine.management.side_effect = EngineError("private")
        result = self.send()
        self.assertEqual((result["used"], result["skipped"], result["items"]), (1, 1, []))
        self.assertNotIn("private", json.dumps(result))

    def test_previous_view_and_replaced_handle_lack_authority(self):
        old = self.handle()
        current = self.handle()
        self.assertEqual(self.send("unpause", old), {"error": "changed"})
        self.lib.view = Mock()
        self.assertEqual(self.send("unpause", current), {"error": "stale"})
        self.engine.unpause.assert_not_called()

    def test_confirm_revalidates_exact_identity_state_and_busy_status(self):
        row = self.rows["stock", "night"]
        for field, value in [("id", "d" * 64), ("name", "breakfix-stock-night"),
                             ("state", "running"), ("busy", True)]:
            proof = self.send("discard", self.handle())["confirm"]
            before, row[field] = row[field], value
            self.assertEqual(self.send("confirm", proof), {"error": "busy" if field == "busy" else "changed"})
            row[field] = before
            self.assertEqual(self.send("confirm", proof), {"error": "changed"})
        self.engine.discard.assert_not_called()

    def test_confirmation_expiry_refresh_and_single_use(self):
        proof = self.send("discard", self.handle())["confirm"]
        with patch("container_manager.time.monotonic", return_value=float("inf")):
            self.assertEqual(self.send("confirm", proof), {"error": "changed"})
        proof = self.send("discard", self.handle())["confirm"]
        self.send()
        self.assertEqual(self.send("confirm", proof), {"error": "changed"})
        self.engine.discard.assert_not_called()
        proof = self.send("discard", self.handle())["confirm"]
        self.assertIn("items", self.send("confirm", proof))
        self.assertEqual(self.send("confirm", proof), {"error": "changed"})
        self.engine.discard.assert_called_once_with("stock", "night", expected="a" * 64)

    def test_legacy_and_pause_controls_target_full_id(self):
        self.add("stock", "night", "d", legacy=True)
        for action in ("rename", "unpause", "pause"):
            if action == "pause":
                self.rows["stock", "night"]["state"] = "running"
            self.assertIn("items", self.send(action, self.handle()))
            method = getattr(self.engine, "rename_legacy" if action == "rename" else action)
            method.assert_called_once_with("stock", "night", expected="d" * 64)

    def test_replay_occupies_slot_and_blocks_parent_even_on_older_build(self):
        proof = self.send("discard", self.handle())["confirm"]
        self.add("stock", replay_session("night", key("a"*64)), "e")
        self.assertEqual(self.send("confirm", proof), {"error": "protected"})
        self.add("queue", "night", "f")
        self.add("uploads", "night", "1")
        for older in (False, True):
            if older:
                self.engine.compatibility.side_effect = lambda *k, identify: ("123456789abc", None)
            data = self.send()
            self.assertEqual((data["limit"], data["used"]), (4, 4))
            self.assertEqual(json.loads(self.view.listing)["used"], data["used"])
            self.assertEqual(sum(row["repeat"] for row in data["items"]), 1)
            primary = next(row for row in data["items"] if row["slot"] == "stock")
            self.assertTrue(primary["protected"])
            self.assertEqual(self.send("discard", primary["handle"]), {"error": "protected"})
            self.assertEqual(self.lib.dispatch(self.view, "prices"), {"error": "limit"})
        self.engine.start.assert_not_called()
        self.engine.discard.assert_not_called()

    def test_admission_lock_shared_across_launchers(self):
        with admission(), patch("container_manager.time.sleep") as delay:
            self.assertEqual(self.lib.dispatch(self.view, "prices"), {"error": "busy"})
            self.assertEqual(delay.call_count, 60)
        self.assertIn("items", self.send())
        self.engine.start.assert_not_called()

    def test_failed_resume_or_new_launch_releases_cpu(self):
        self.engine.info.return_value = {"Id": "a" * 64}
        self.engine.get.side_effect = EngineError("unavailable")
        self.assertEqual(self.lib.dispatch(self.view, "stock"), {"error": "launch"})
        self.engine.unpause.assert_called_once_with("stock", "night", expected="a"*64)
        self.engine.pause.assert_called_once_with("stock", "night", expected="a"*64)
        self.engine.start.return_value = "b"*64
        self.engine.exec.return_value.returncode = 1
        self.assertEqual(self.lib.dispatch(self.view, "prices"), {"error": "baseline"})
        self.engine.pause.assert_called_with("prices", "night", expected="b"*64)
        self.engine.remove.assert_not_called()
        self.assertIs(self.lib.view, self.view)
