"""Independent checks for transfer, data minimisation and stale snapshots."""
import json
import os
from pathlib import Path
from types import SimpleNamespace
import tempfile
import unittest
from unittest.mock import patch

import chooser
from lab import relay


class Shift(unittest.TestCase):
    def setUp(self):
        root = Path(self.enterContext(tempfile.TemporaryDirectory()))
        self.path = root / "orders"
        self.enterContext(patch.object(relay, "FILE", self.path))

    def test_rollout_needs_even_ownership_and_valid_order_records(self):
        evidence = [1, 2, 3, 4] * 2
        row = relay._write("rollout", 11111, 255, evidence)
        self.assertTrue(row["complete"])
        self.assertEqual(relay.public("rollout", row | {"body": "discard", "pending": 0}), row)
        for key, wrong in (("batch", True), ("batch", -1), ("batch", 100000), ("incoming", 3),
                           ("incoming", 255.0), ("done", 42), ("detail", [5]*8), ("detail", evidence[:-1]),
                           ("detail", [True]*8), ("detail", "private")):
            self.assertIsNone(relay.public("rollout",row | {key: wrong}),key)
        missing = relay._write("rollout", 11111, 255, [1, 2, 3, 1]*2)
        self.assertEqual(missing["done"], 255)
        self.assertFalse(missing["complete"])

    def test_pause_resume_and_exactly_the_remaining_orders(self):
        for case, downstream, n, outcome in (("drain", "backlog", 3, 3), ("retries", "receipt", 5, 2)):
            row = relay._write(case, 31000, 255, [outcome]*n+[0]*(8-n))
            self.assertEqual(relay.snapshot(case), row)
            self.assertEqual(row["pending"].bit_count(), 8-n)
            relay._write(downstream, 31000, row["pending"], [0]*8)
            with patch.object(relay, "_send", return_value=1) as send:
                after = relay.measure(downstream, None)
                self.assertEqual([r.args[2] for r in send.call_args_list],
                                 [relay.order(31000,i) for i in range(n,8)])
                self.assertEqual(after["pending"],0)
            with patch.object(relay, "_send", return_value=0):
                self.assertFalse(relay.measure(downstream, None)["complete"])

    def test_corrupt_local_manifest_is_never_an_instruction(self):
        other = self.path.with_name("other")
        other.write_text('{"batch":12345}')
        self.path.symlink_to(other)
        self.assertIsNone(relay.snapshot("rollout"))
        relay._write("rollout", 12345, 255, [0]*8)
        self.assertEqual(other.read_text(),'{"batch":12345}')
        for corrupt in ["x"*1025, "[]", "false", '{"done":255}']:
            self.path.write_text(corrupt)
            self.assertIsNone(relay.snapshot("rollout"))
        fifo = self.path.with_name("pipe")
        os.mkfifo(fifo)
        with patch.object(relay,"FILE",fifo):
            self.assertIsNone(relay.snapshot("drain"))

    def test_branch_request_cannot_supply_a_batch_or_bypass_a_failed_check(self):
        view = SimpleNamespace(bridge=True, case="rollout", cid="container", selected="selected")
        request = dict(token="synthetic", case="drain", shift=True)
        def select(**change):
            return chooser.selection(json.dumps(request | change).encode(), b"Bearer synthetic")
        self.assertEqual(select(), ("drain","shift"))
        for bad in [dict(batch=12345),dict(shift=1),dict(shift="yes"),dict(case="space"),dict(done=255)]:
            self.assertRaises(ValueError,select,**bad)
        with patch.object(chooser,"_snapshot") as read:
            self.assertIsNone(chooser._transfer(None,view,"receipt"))
            read.assert_not_called()
            for status, complete in [("open",True),("checking",True),("error",False),("restored",False)]:
                read.return_value = dict(status=status, flow=dict(complete=complete))
                self.assertIsNone(chooser._transfer(None,view,"drain"))
            read.return_value = dict(status="restored",flow=dict(complete=True,batch=54321,pending=255))
            self.assertEqual(chooser._transfer(None,view,"retries"), (54321,255))
