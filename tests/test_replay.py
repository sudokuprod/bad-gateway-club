"""Replay validation using synthetic outputs from the checkout command format."""
from subprocess import CompletedProcess
import unittest

from replay import capture, capture_restored


class Fixture:
    def __init__(self, host_failure=False):
        config = "upstream=9210\nhost=orders.local"
        fault = "9210 ConnectionRefusedError [Errno 111] Connection refused"
        if host_failure:
            config = "upstream=9120\nhost=archive.local"
            fault = "9120 RemoteDisconnected Remote end closed connection without response"
        self.observed = {
            "http 8080/orders": 'HTTP 502 Bad Gateway\n{"error": "Bad Gateway"}',
            "http 8080/health": 'HTTP 200 OK\n{"service": "proxy"}',
            "http 9120/orders": 'HTTP 200 OK\n{"service": "orders", "count": 0}',
            "sockets": "  PID  LISTEN\n    7  127.0.0.1:9120\n    8  127.0.0.1:8080",
            "head -n 3 proxy.conf orders.conf": (
                f"==> proxy.conf <==\nlisten=8080\n{config}\n\n==> orders.conf <==\nlisten=9120\nhost=orders.local"),
            "tail -n 2 proxy.log": (
                f'01:02:03 GET /orders upstream=127.0.0.1:{fault}\n01:02:03 "GET /orders HTTP/1.1" 502 -'),
            'http POST 8080/orders {"id": "demo-1", "units": 2}': 'HTTP 201 Created\n{"id": "demo-1", "units": 2}',
            "http 8080/orders/demo-1": 'HTTP 200 OK\n{"id": "demo-1", "units": 2}',
        }

    def exec(self, cid, argv):
        if argv[:3] == ["python", "-I", "/opt/bf/tools.py"]:
            argv = argv[3:]
        command = " ".join(argv)
        code = 1 if command == "http 8080/orders" else 0
        return CompletedProcess(argv, code, self.observed[command] + "\n", "")


class Replay(unittest.TestCase):
    def test_same_symptom_different_traces(self):
        first = capture(Fixture(), "a")
        second = capture(Fixture(True), "b")
        self.assertEqual(set(first), {"request", "health", "direct", "listeners", "log", "config"})
        self.assertEqual({key for key in first if first[key] != second[key]}, {"log", "config"})
        self.assertIn("ConnectionRefusedError", first["log"]["output"])
        self.assertIn("RemoteDisconnected", second["log"]["output"])
        for key in first:
            self.assertEqual(set(first[key]), {"command", "output"})
            self.assertEqual(first[key]["command"], second[key]["command"])

    def test_refuse_unrelated_output_and_mismatched_traces(self):
        for command in Fixture().observed:
            with self.subTest(command=command):
                client = Fixture()
                client.observed[command] += "\nunrelated line"
                with self.assertRaisesRegex(RuntimeError, "^Unexpected checkout replay observation"):
                    capture(client, "a")
                    capture_restored(client, "a")
        client = Fixture()
        client.observed["tail -n 2 proxy.log"] = Fixture(True).observed["tail -n 2 proxy.log"]
        self.assertRaises(RuntimeError, capture, client, "a")

    def test_purchase_round_trip(self):
        trial = capture_restored(Fixture(), "a")
        self.assertIn("http POST 8080/orders '", trial["command"])
        self.assertIn("\nhttp 8080/orders/demo-1", trial["command"])
        self.assertEqual(trial["output"].count("demo-1"), 2)
        client = Fixture()
        client.observed["http 8080/orders/demo-1"] = 'HTTP 200 OK\n{"id": "demo-1", "units": 0}'
        self.assertRaises(RuntimeError, capture_restored, client, "a")
