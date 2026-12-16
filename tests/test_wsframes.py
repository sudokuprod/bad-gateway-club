"""WebSocket upgrade and framing tests with synthetic in-memory streams."""
from http.client import HTTPResponse
from http.server import BaseHTTPRequestHandler
import io
import struct
import unittest
from unittest.mock import Mock

import wsframes


HEADERS = {
    "Upgrade": "websocket",
    "Connection": "Upgrade",
    "Sec-WebSocket-Key": "dGhlIHNhbXBsZSBub25jZQ==",
    "Sec-WebSocket-Version": "13",
}


class Handler(BaseHTTPRequestHandler):
    rbufsize = 0

    def log_message(self, *_):
        pass

    def do_GET(self):
        self.accepted = wsframes.upgrade(self)

    do_HEAD = do_GET


def handshake(headers=HEADERS, extra=(), request="GET /terminal HTTP/1.1"):
    lines = [request, "Host: 127.0.0.1:8123", *(f"{k}: {v}" for k, v in headers.items()), *extra, "", ""]
    client, raw = Mock(), io.BytesIO()
    client.makefile.return_value = io.BytesIO("\r\n".join(lines).encode("latin-1"))
    client.sendall.side_effect = raw.write
    handler = Handler(client, ("127.0.0.1", 1), Mock())
    raw.seek(0)
    client.makefile.return_value = raw
    with HTTPResponse(client) as response:
        response.begin()
        return handler, response


class Upgrade(unittest.TestCase):
    def test_browser_offer_receives_exact_accept_without_compression(self):
        for connection in ("Upgrade", "keep-alive, Upgrade", "UPGRADE, keep-alive"):
            headers = dict(HEADERS, Connection=connection, Upgrade="WebSocket")
            offer = "Sec-WebSocket-Extensions: permessage-deflate; client_max_window_bits"
            handler, reply = handshake(headers, [offer])
            self.assertTrue(handler.accepted)
            self.assertTrue(handler.close_connection)
            self.assertEqual((reply.status, reply.version), (101, 11))
            self.assertEqual(reply.headers["Upgrade"], "websocket")
            self.assertEqual(reply.headers["Connection"], "Upgrade")
            self.assertEqual(reply.headers["Sec-WebSocket-Accept"], "s3pPLMBiTxaQ9kYGzzhZRbK+xOo=")
            self.assertNotIn("Sec-WebSocket-Extensions", reply.headers)
            self.assertNotIn("Sec-WebSocket-Protocol", reply.headers)

    def reject(self, *args, **kwargs):
        handler, reply = handshake(*args, **kwargs)
        self.assertFalse(handler.accepted)
        self.assertTrue(handler.close_connection)
        self.assertEqual(reply.status, 400)
        self.assertNotIn("Sec-WebSocket-Accept", reply.headers)

    def test_reject_incomplete_or_duplicate_handshake(self):
        for name, value in HEADERS.items():
            with self.subTest(name=name):
                self.reject({k: v for k, v in HEADERS.items() if k != name})
                self.reject(extra=[name.lower() + ": " + value])
        self.reject(request="GET /terminal HTTP/1.0")
        self.reject(request="HEAD /terminal HTTP/1.1")

    def test_reject_body_ambiguous_values_and_unsupported_options(self):
        for header in ("Transfer-Encoding: chunked", "Content-Length: 1", "Expect: 100-continue",
                       "Sec-WebSocket-Protocol: custom", "Sec-WebSocket-Extensions: custom",
                       "Sec-WebSocket-Extensions: permessage-deflate, custom"):
            with self.subTest(header=header):
                self.reject(extra=[header])
        self.reject(extra=["Content-Length: 0", "Content-Length: 0"])
        for name, values in {
            "Connection": ["close", "Upgrade, close", "NoUpgrade", "Upgrade, Upgrade"],
            "Upgrade": ["websocket2", "websocket, h2"],
            "Sec-WebSocket-Version": ["12", "13, 12"],
            "Sec-WebSocket-Key": ["AAA=", "invalid", "é", "dGhlIHNhbXBsZSBub25jZR=="],
        }.items():
            for value in values:
                with self.subTest(name=name, value=value):
                    self.reject({**HEADERS, name: value})


class ShortReads(io.BytesIO):
    def read(self, size):
        return super().read(min(size, 3))


def masked(opcode, payload, length=None):
    key = b"\x37\xfa\x21\x3d"
    if length is None:
        length = bytes([len(payload)])
    prefix = bytes((0x80 | opcode, 0x80 | length[0])) + length[1:]
    return prefix + key + bytes(b ^ key[i % 4] for i, b in enumerate(payload))


class Frames(unittest.TestCase):
    def test_partial_reads_preserve_frame_boundaries(self):
        data = [(1, "café".encode()), (2, b"\x00\xff"), (9, b""), (10, b"\xff"),
                (8, b"\x03\xe8ok"), (8, b""), (8, struct.pack("!H", 4001))]
        stream = ShortReads(b"".join(masked(*item) for item in data))
        for item in data:
            self.assertEqual(wsframes.read_frame(stream), item)
            self.assertEqual(wsframes.frame(*item), bytes((0x80 | item[0], len(item[1]))) + item[1])
        self.assertRaises(EOFError, wsframes.read_frame, stream)

    def test_canonical_lengths_and_binary_limit(self):
        for count, length in ((0, b"\x00"), (125, b"\x7d"), (126, b"\x7e\x00\x7e"),
                              (65535, b"\x7e\xff\xff"), (65536, b"\x7f" + struct.pack("!Q", 65536))):
            payload = b"\xfe" * count
            stream = ShortReads(masked(2, payload, length))
            self.assertEqual(wsframes.read_frame(stream), (2, payload))
            self.assertEqual(wsframes.frame(2, payload), b"\x82" + length + payload)
        self.assertRaises(ValueError, wsframes.frame, 2, bytes(65537))

    def test_reject_bad_headers_before_payload_read(self):
        for header in (b"\x82\x01", b"\x02\x80", b"\xc2\x80", b"\x80\x80", b"\x83\x80",
                       b"\x8f\x80", b"\x8a\xfe\x00\x7e", b"\x82\xfe\x00\x7d",
                       b"\x82\xff" + struct.pack("!Q", 65535),
                       b"\x82\xff" + struct.pack("!Q", 65537), b"\x82\xff" + b"\xff" * 8):
            with self.subTest(header=header):
                self.assertRaises(ValueError, wsframes.read_frame, ShortReads(header))
        for opcode in (0, 3, 11):
            self.assertRaises(ValueError, wsframes.frame, opcode, b"")
        self.assertRaises(ValueError, wsframes.frame, 9, bytes(126))

    def test_reject_bad_text_and_invalid_close_payloads(self):
        invalid = [(1, b"\x80"), (8, b"\x00"), (8, b"\x03\xe8\xff")]
        invalid += [(8, struct.pack("!H", n)) for n in (999, 1004, 1005, 1006, 1015, 2999, 5000)]
        for item in invalid:
            self.assertRaises(ValueError, wsframes.read_frame, ShortReads(masked(*item)))
            self.assertRaises(ValueError, wsframes.frame, *item)

    def test_eof_during_header_mask_or_data(self):
        packet = masked(2, bytes(126), b"\x7e\x00\x7e")
        for cut in (0, 1, 2, 3, 4, 5, 7, 8, 9, len(packet) - 1):
            self.assertRaises(EOFError, wsframes.read_frame, ShortReads(packet[:cut]))


if __name__ == "__main__":
    unittest.main()
