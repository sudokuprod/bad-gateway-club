"""Small RFC 6455 subset for a local terminal. One message per frame."""
import base64
import hashlib
import re
import struct

GUID = b"258EAFA5-E914-47DA-95CA-C5AB0DC85B11"
LIMIT = 65536


def _header(headers, name):
    values = headers.get_all(name, [])
    if len(values) != 1 or not values[0].isascii():
        raise ValueError("Expected a single ASCII header")
    return values[0].strip(" \t")


def _accept(headers):
    if ("Transfer-Encoding" in headers or "Expect" in headers or "Sec-WebSocket-Protocol" in headers
            or headers.get_all("Content-Length") not in (None, ["0"])):
        raise ValueError("Unexpected body or subprotocol")
    connection = _header(headers, "Connection").lower().split(",")
    tokens = [part.strip(" \t") for part in connection]
    if (sorted(tokens) not in (["upgrade"], ["keep-alive", "upgrade"])
            or _header(headers, "Upgrade").lower() != "websocket"
            or _header(headers, "Sec-WebSocket-Version") != "13"):
        raise ValueError("Unsupported upgrade")
    # Browsers may offer compression. Never negotiate it or accept RSV bits.
    if "Sec-WebSocket-Extensions" in headers:
        offer = _header(headers, "Sec-WebSocket-Extensions")
        if not re.fullmatch(r"permessage-deflate(?:[ \t]*;[ \t]*[a-z_]+(?:=[0-9]+)?)*", offer):
            raise ValueError("Unexpected extension offer")
    key = _header(headers, "Sec-WebSocket-Key").encode("ascii")
    nonce = base64.b64decode(key, validate=True)
    if len(nonce) != 16 or base64.b64encode(nonce) != key:
        raise ValueError("Invalid nonce")
    digest = hashlib.sha1(key + GUID, usedforsecurity=False).digest()
    return base64.b64encode(digest).decode("ascii")


def upgrade(handler):
    """Caller must check path, Host and Origin and authenticate before using the PTY."""
    handler.close_connection = True
    try:
        if handler.command != "GET" or handler.request_version != "HTTP/1.1":
            raise ValueError("Expected GET over HTTP/1.1")
        accept = _accept(handler.headers)
    except ValueError:
        handler.send_error(400)
        return False
    handler.protocol_version = "HTTP/1.1"
    handler.send_response(101)
    handler.send_header("Upgrade", "websocket")
    handler.send_header("Connection", "Upgrade")
    handler.send_header("Sec-WebSocket-Accept", accept)
    handler.end_headers()
    return True


def _read(stream, size):
    result = bytearray()
    while len(result) < size:
        chunk = stream.read(size - len(result))
        if not chunk:
            raise EOFError("WebSocket closed")
        result.extend(chunk)
    return result


def _check_header(opcode, size):
    if opcode not in (1, 2, 8, 9, 10):
        raise ValueError("Unexpected opcode")
    if size > (125 if opcode >= 8 else LIMIT) or (opcode == 8 and size == 1):
        raise ValueError("Invalid frame size")


def _check_payload(opcode, payload):
    if opcode == 1:
        payload.decode("utf-8")
    elif opcode == 8 and payload:
        code = int.from_bytes(payload[:2], "big")
        if not (1000 <= code <= 1003 or 1007 <= code <= 1014 or 3000 <= code <= 4999):
            raise ValueError("Invalid close code")
        payload[2:].decode("utf-8")


def read_frame(stream):
    """Read exactly one masked client frame without consuming the next one."""
    first, second = _read(stream, 2)
    if (first & 0xF0) != 0x80 or not second & 0x80:
        raise ValueError("Expected a final masked frame without extensions")
    opcode, size = first & 0x0F, second & 0x7F
    if size >= 126:
        width, minimum = (2, 126) if size == 126 else (8, 65536)
        size = int.from_bytes(_read(stream, width), "big")
        if size < minimum:
            raise ValueError("Non-minimal payload length")
    _check_header(opcode, size)
    mask = _read(stream, 4)
    raw = _read(stream, size)
    payload = bytes(byte ^ mask[i % 4] for i, byte in enumerate(raw))
    _check_payload(opcode, payload)
    return opcode, payload


def frame(opcode, payload):
    """Encode an unmasked server frame."""
    size = len(payload)
    _check_header(opcode, size)
    _check_payload(opcode, payload)
    if size < 126:
        header = bytes((0x80 | opcode, size))
    elif size < 65536:
        header = struct.pack("!BBH", 0x80 | opcode, 126, size)
    else:
        header = struct.pack("!BBQ", 0x80 | opcode, 127, size)
    return header + payload
