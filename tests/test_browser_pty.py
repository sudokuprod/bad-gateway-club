"""Verify the bounded pipe-to-PTY relay without Docker or a network listener."""
import contextlib
import io
import os
from pathlib import Path
import select
import struct
import subprocess
import sys
import tempfile
import time
import unittest
from unittest.mock import patch

LAB = Path(__file__).resolve().parents[1] / "lab"
sys.path.insert(0, str(LAB))
import shift


def frame(kind, data):
    return struct.pack("!cI", kind, len(data)) + data


def size(cols, rows):
    return frame(b"r", struct.pack("!HH", cols, rows))


# The only process attached to the test PTY is a local interactive Bash in
# an empty temp directory. Keep host profiles, history and environment out.
SHELL = """
import fcntl, os, termios
fcntl.ioctl(0, termios.TIOCSCTTY, 0)
os.execvp("bash", ["bash", "--noprofile", "--norc", "-i"])
"""
RELAY = """
import sys
sys.path.insert(0, sys.argv[1])
import shift
try:
    sys.exit(shift.browser_pty([sys.executable, "-B", "-c", sys.argv[2]]))
except ValueError:
    sys.exit(2)
"""


class WebTerminal(unittest.TestCase):
    def launch(self):
        folder = self.enterContext(tempfile.TemporaryDirectory())
        env = dict(PATH=os.defpath, HOME=folder, HISTFILE="/dev/null", TERM="xterm-256color",
                   PS1="bf-test $ ", LC_ALL="C")
        child = subprocess.Popen([sys.executable, "-B", "-c", RELAY, str(LAB), SHELL],
                                 stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                                 bufsize=0, cwd=folder, env=env)
        self.addCleanup(self.close, child)
        return child

    def close(self, child):
        child.stdin.close()
        try:
            child.wait(timeout=3)
        except subprocess.TimeoutExpired:
            child.kill()
            child.wait()
            self.fail("Terminal worker did not leave on EOF")
        finally:
            child.stdout.close()
            child.stderr.close()

    def read(self, child, token=b"bf-test $ "):
        output = bytearray()
        deadline = time.monotonic() + 5
        while token not in output:
            remaining = deadline - time.monotonic()
            if remaining <= 0 or not select.select([child.stdout], [], [], remaining)[0]:
                self.fail(f"Timed out waiting for {token!r}: {output[-180:]!r}")
            data = os.read(child.stdout.fileno(), 8192)
            if not data:
                self.fail(f"PTY closed early: {child.stderr.read()!r} {output[-180:]!r}")
            output.extend(data)
        return output

    def test_fragmented_and_coalesced_records(self):
        data = bytearray()
        first = size(91, 24)
        for b in first[:-1]:
            data.append(b)
            self.assertIsNone(shift._frame(data))
        data.extend(first[-1:] + frame(b"i", b"\x00\x03\r"))
        self.assertEqual(shift._dimensions(shift._frame(data)[1]), (24, 91))
        self.assertEqual(shift._frame(data), (b"i", b"\x00\x03\r"))
        self.assertFalse(data)

    def test_invalid_headers_and_dimensions(self):
        for kind, length in [(b"r", 0), (b"r", 6), (b"i", 0), (b"i", 65537), (b"x", 8)]:
            with self.assertRaises(ValueError):
                shift._frame(bytearray(struct.pack("!cI", kind, length)))
        for cols, rows in [(1, 24), (80, 1), (501, 24), (80, 201)]:
            with self.assertRaises(ValueError):
                shift._dimensions(struct.pack("!HH", cols, rows))

    def test_requires_initial_size_and_rejects_truncation(self):
        for data in (frame(b"i", b"exit 0\r"), size(80, 24)[:-1], size(80, 24) + b"i"):
            child = self.launch()
            stdout, stderr = child.communicate(data, timeout=5)
            self.assertEqual(child.returncode, 2, stderr)
            self.assertNotIn(b"exit 0", stdout)

    def test_interactive_bash_resize_ctrl_c_and_exit(self):
        child = self.launch()
        child.stdin.write(size(90, 28))
        self.read(child)
        child.stdin.write(frame(b"i", b"stty size\r"))
        self.assertIn(b"28 90", self.read(child))
        child.stdin.write(size(73, 21) + frame(b"i", b"stty size\r"))
        self.assertIn(b"21 73", self.read(child, b"21 73"))
        child.stdin.write(frame(b"i", b"printf 'READY%s\\n' now; sleep 8\r"))
        self.read(child, b"READYnow")
        time.sleep(.15)
        child.stdin.write(frame(b"i", b"\x03"))
        self.read(child)
        child.stdin.write(frame(b"i", b"echo $?\r"))
        self.read(child, b"130")
        child.stdin.write(frame(b"i", b"exit 0\r"))
        self.assertEqual(child.wait(timeout=5), 0)

    def test_eof_during_a_command(self):
        child = self.launch()
        child.stdin.write(size(90, 28))
        self.read(child)
        child.stdin.write(frame(b"i", b"printf 'READY%s\\n' now; sleep 8\r"))
        self.read(child, b"READYnow")
        child.stdin.close()
        self.assertEqual(child.wait(timeout=3), 0)

    def test_eof_with_backed_up_output(self):
        child = self.launch()
        child.stdin.write(size(90, 28))
        self.read(child)
        child.stdin.write(frame(b"i", b"printf 'READY%s\\n' now; yes test\r"))
        self.read(child, b"READYnow")
        # Stop reading from stdout. The relay must still notice the closed input.
        time.sleep(.15)
        child.stdin.close()
        self.assertEqual(child.wait(timeout=3), 0)

    @unittest.skipUnless(sys.platform == "linux", "The production relay uses Linux child supervision")
    def test_eof_reaps_background_jobs(self):
        child = self.launch()
        child.stdin.write(size(90, 28))
        self.read(child)
        child.stdin.write(frame(b"i", b"sleep 8 & echo JOB=$!\r"))
        output = self.read(child)
        pid = int(output.rsplit(b"JOB=", 1)[1].splitlines()[0])
        self.assertTrue(Path(f"/proc/{pid}").exists())
        child.stdin.close()
        self.assertEqual(child.wait(timeout=3), 0)
        self.assertFalse(Path(f"/proc/{pid}").exists())

    def test_prompt_without_a_second_ticket_still_checks_changes(self):
        self.enterContext(contextlib.chdir(self.enterContext(tempfile.TemporaryDirectory())))
        output = self.enterContext(contextlib.redirect_stdout(io.StringIO()))
        audit = self.enterContext(patch("audit.check", return_value=[
            dict(name="Customer request", ok=True, detail="HTTP 200")]))
        view = shift.Shift("prices", "unit", browser=True)
        view.refresh()
        self.assertFalse(output.getvalue())
        Path("prices.conf").touch()
        view.refresh()
        view.refresh()
        self.assertIn("RESTORED", output.getvalue())
        self.assertNotIn("SHIFT TIMELINE", output.getvalue())
        audit.assert_called_once_with("prices")
