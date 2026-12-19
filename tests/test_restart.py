"""Cold start contracts with fake transports and processes. No host listeners."""
import contextlib
import errno
import http.client
import io
import ipaddress
import json
import os
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import Mock, patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "lab"))
import audit
import restart
import service

PROXY = b"listen=8080\nupstream=9120\nhost=orders.local\n"
ORDERS = b"listen=9120\nhost=orders.local\n"
STOCK = b"listen=8080\n"


class ReturnHeaders(unittest.TestCase):
    def test_committed_return_reaches_proxy_but_exceeds_budget(self):
        # Send a real HTTP request through the handler using in-memory streams.
        folder = self.enterContext(tempfile.TemporaryDirectory())
        self.enterContext(contextlib.chdir(folder))
        self.enterContext(patch.object(service.signal, "signal"))
        log = self.enterContext(patch.object(service, "log"))
        service.initialize("returns")
        orders, proxy = (service.Service("returns", role) for role in ("orders", "proxy"))
        orders.server, proxy.server = Mock(server_port=9120), Mock(server_port=8080)
        orders.apply()
        proxy.apply()
        body = b'{"id":"ret-42"}'
        request = Mock()
        request.makefile.return_value = io.BytesIO(
            b"POST /orders HTTP/1.1\r\nHost: orders.local\r\nContent-Length: "
            + str(len(body)).encode() + b"\r\n\r\n" + body)
        wire = io.BytesIO()
        request.sendall.side_effect = wire.write
        service.Request(request, ("127.0.0.1", 4567), Mock(app=orders))
        data = wire.getvalue()
        self.assertIn(b"X-Return-Rules: ", data)
        self.assertIn("ret-42", orders.records)
        size = len(data.split(b"\r\n", 1)[1].split(b"\r\n\r\n", 1)[0]) + 4
        self.assertTrue(1024 < size < 2048)

        def forward():
            peer = Mock()
            peer.makefile.return_value = io.BytesIO(data)
            response = http.client.HTTPResponse(peer)
            response.begin()
            with patch.object(http.client, "HTTPConnection") as client:
                client.return_value.getresponse.return_value = response
                return proxy.forward("POST", "/orders", body)

        self.assertEqual(forward(), (502, {"error": "Bad Gateway"}))
        self.assertIn(f"{size} bytes exceed budget of 512", log.call_args.args[0])
        Path("proxy.conf").write_bytes(PROXY + f"header_budget={size}\n".encode())
        proxy.apply()
        self.assertEqual(forward(), (201, {"id": "ret-42"}))

    def test_default_and_valid_range(self):
        self.assertEqual(service.header_budget({}), 4096)
        for value in (1, 512, 4096):
            self.assertEqual(service.header_budget({"header_budget": str(value)}), value)


class ColdContracts(unittest.TestCase):
    def setUp(self):
        folder = self.enterContext(tempfile.TemporaryDirectory())
        self.enterContext(contextlib.chdir(folder))
        for role, data in [("proxy", PROXY), ("orders", ORDERS), ("stock", STOCK), ("neighbor", b"listen=8082")]:
            Path(role + ".conf").write_bytes(data)
        self.enterContext(patch.object(audit, "owns", return_value=True))
        self.enterContext(patch.object(audit, "listeners", return_value=[(8080, "test"), (8082, "neighbor")]))
        self.cold = self.enterContext(patch.object(audit, "cold_start"))
        self.address = "127.42.42.42"
        self.cold.return_value = contextlib.nullcontext(self.address)
        self.calls = []
        self.records = {}
        self.enterContext(patch.object(audit, "fetch", side_effect=self.request))

    def request(self, port, path, item=None, *, host=audit.HOST):
        self.calls.append((host, port, path, item))
        if item:
            self.records[host, item["id"]] = item
            return 201, item
        if port == 8082 and path == "/health":
            return 200, {"service": "neighbor"}
        if path in ("/stock", "/orders"):
            return 200, {"service": path[1:]}
        return 200, self.records.get((host, path.split("/")[-1]))

    def test_cold_traffic_on_separate_loopback(self):
        for case in ("checkout", "returns", "stock"):
            self.calls.clear()
            self.records.clear()
            rows = audit.measure(case)
            self.assertTrue(all(row["ok"] for row in rows))
            self.assertEqual(rows[-1]["name"], "Cold start")
            copies = {"stock": STOCK, "neighbor": b"listen=8082"} if case == "stock" else {"proxy": PROXY, "orders": ORDERS}
            self.cold.assert_called_with(case, copies)
            count = 5 if case != "checkout" else 1
            self.assertEqual(len(self.records), 5 + count)
            calls = [call for call in self.calls if call[0] == self.address]
            ports = [8080, 8080] if case == "stock" else [8080, 8080, 9120]
            expected = [8082] + [8080] * 15 if case == "stock" else ports * count
            self.assertEqual([port for _, port, _, _ in calls], expected)
            for _, _, _, item in calls:
                if item:
                    self.assertNotIn((audit.HOST, item["id"]), self.records)
            if case == "returns":
                for address in (audit.HOST, self.address):
                    sizes = [len(json.dumps(item).encode()) for host, _, _, item in self.calls
                             if host == address and item]
                    self.assertEqual(sizes, [99, 100, 999, 1000, 4096])

    def test_return_boundary_must_work_in_both_processes(self):
        for target in (audit.HOST, self.address):
            for threshold in (100, 1000, 4096):
                def lose_response(port, path, item=None, *, host=audit.HOST):
                    result = self.request(port, path, item, host=host)
                    if host == target and item and len(json.dumps(item).encode()) >= threshold:
                        return 502, {}
                    return result

                with (self.subTest(target=target, threshold=threshold),
                      patch.object(audit, "fetch", side_effect=lose_response)):
                    failures = [r["name"] for r in audit.measure("returns") if not r["ok"]]
                    self.assertEqual(failures, ["Order integrity" if target == audit.HOST else "Cold start"])

    def test_checkout_accepts_consistent_hostnames_without_relaxing_returns(self):
        for name in (b"archive.local", b"internal.test"):
            Path("orders.conf").write_bytes(ORDERS.replace(b"orders.local", name))
            Path("proxy.conf").write_bytes(PROXY.replace(b"orders.local", name))
            rows = audit.measure("checkout")
            self.assertTrue(all(row["ok"] for row in rows))
            self.assertEqual(rows[-1]["name"], "Cold start")
            self.assertFalse(audit.measure("returns")[2]["ok"])
        self.cold.reset_mock()
        for orders, proxy in [(b"", b""), (b"one", b"two"), (b"sp ace", b"sp ace")]:
            Path("orders.conf").write_bytes(ORDERS.replace(b"orders.local", orders))
            Path("proxy.conf").write_bytes(PROXY.replace(b"orders.local", proxy))
            self.assertFalse(audit.measure("checkout")[2]["ok"])
        self.cold.assert_not_called()

    def test_live_success_cannot_hide_a_lost_edit(self):
        Path("proxy.conf").write_bytes(PROXY.replace(b"9120", b"9210"))
        Path("stock.conf").write_bytes(b"listen=8081")
        for case in ("checkout", "returns", "stock"):
            rows = audit.measure(case)
            self.assertTrue(rows[-1]["ok"])
            self.assertIn("5/5", rows[-1]["detail"])
            failures = [row for row in rows if not row["ok"]]
            self.assertEqual(len(failures), 1)
            self.assertIn("fresh start", failures[0]["detail"])
        self.cold.assert_not_called()

    def test_cold_echo_cannot_hide_missing_direct_read(self):
        def partial_read(port, path, item=None, *, host=audit.HOST):
            if host == self.address and port == 9120:
                return 200, {"id": "stale"}
            return self.request(port, path, item, host=host)

        with patch.object(audit, "fetch", side_effect=partial_read):
            rows = audit.measure("checkout")
        self.assertEqual([row["name"] for row in rows if not row["ok"]], ["Cold start"])

    def test_invalid_budget_is_an_incident_failure_before_cold_launch(self):
        for malformed in ("", "0", "4097", "-1", "3.5", "bad"):
            Path("proxy.conf").write_bytes(PROXY + f"header_budget={malformed}\n".encode())
            rows = audit.measure("returns")
            self.assertEqual([row["name"] for row in rows if not row["ok"]], ["Saved route"])
        self.cold.assert_not_called()

    def test_no_cold_run_until_live_checks_pass(self):
        with patch.object(audit, "owns", return_value=False):
            self.assertFalse(all(row["ok"] for row in audit.measure("checkout")))
        self.cold.assert_not_called()

    def test_snapshot_bounds_file_types_and_io_failures(self):
        Path("link.conf").symlink_to("stock.conf")
        os.mkfifo("pipe.conf")
        Path("big.conf").write_bytes(STOCK + b"#" * 4097)
        Path("invalid.conf").write_bytes(b"\xff")
        for role in ("link", "pipe", "big", "missing", "invalid"):
            self.assertEqual(audit.snapshot(role), ({}, b""))
        with patch.object(os, "read", side_effect=OSError(errno.EIO, "disk")):
            self.assertRaises(OSError, audit.snapshot, "proxy")

    def test_concurrent_check_never_scores_another_replay(self):
        with patch.object(audit.fcntl, "flock", side_effect=BlockingIOError):
            self.assertRaisesRegex(ValueError, "already running", audit.check, "checkout")
        self.cold.assert_not_called()

    def test_brief_reader_lock_does_not_block_measurement(self):
        with patch.object(audit.fcntl, "flock", side_effect=[BlockingIOError, None]), \
                patch.object(audit, "measure", return_value="ok") as measure:
            self.assertEqual(audit.check("checkout"), "ok")
            measure.assert_called_once_with("checkout")


class WorkerLifecycle(unittest.TestCase):
    def setUp(self):
        self.children = []
        self.enterContext(patch.object(restart.subprocess, "Popen", side_effect=self.spawn))
        self.select = self.enterContext(patch.object(restart.select, "select", return_value=([1], [], [])))

    def spawn(self, argv, **kwargs):
        self.assertIn("-IBS", argv)
        self.assertFalse(kwargs["env"])
        self.assertTrue(ipaddress.IPv4Address(argv[-1]).is_loopback)
        self.assertNotEqual(argv[-1], audit.HOST)
        self.folder = Path(kwargs["cwd"])
        self.assertTrue((self.folder / (argv[-2] + ".conf")).is_file())
        child = Mock(stdout=io.BytesIO(b"R"))
        child.poll.return_value = None
        self.children.append(child)
        return child

    def assert_reaped(self):
        self.assertFalse(self.folder.exists())
        for child in self.children:
            child.kill.assert_called_once_with()
            child.wait.assert_called_once_with(timeout=1)

    def test_interruption_removes_both_workers_and_snapshots(self):
        with self.assertRaises(KeyboardInterrupt):
            with restart.cold_start("checkout", {"proxy": PROXY, "orders": ORDERS}):
                self.assertEqual((self.folder / "proxy.conf").read_bytes(), PROXY)
                raise KeyboardInterrupt
        self.assertEqual(len(self.children), 2)
        self.assert_reaped()

    def test_rollout_workers_share_one_bounded_startup_window(self):
        with patch.object(restart.time, "monotonic", side_effect=[10, 10, 11, 12, 13, 14]):
            with restart.cold_start("rollout", {"rollout": b"listen=8080\n"}):
                self.assertEqual(len(self.children), 5)
                self.assertEqual([c.args[-1] for c in self.select.call_args_list], [5, 4, 3, 2, 1])
        self.assert_reaped()

    def test_startup_timeout_is_an_environment_error(self):
        self.select.return_value = ([], [], [])
        with self.assertRaises(OSError):
            with restart.cold_start("stock", {"stock": STOCK}):
                self.fail("An unconfirmed process received a probe")
        self.assert_reaped()

    def test_worker_exit_is_an_environment_error(self):
        with self.assertRaises(OSError):
            with restart.cold_start("stock", {"stock": STOCK}):
                self.children[0].poll.return_value = 1
        self.assert_reaped()
