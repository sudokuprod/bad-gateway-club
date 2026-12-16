"""Both launcher names must use the same CLI, even outside the checkout."""
import subprocess
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


class Entrypoints(unittest.TestCase):
    def test_commands_match_from_another_directory(self):
        with tempfile.TemporaryDirectory() as work:
            for command in ("--help", "list", "invalid-command"):
                with self.subTest(command=command):
                    def run(name):
                        return subprocess.run([ROOT / name, command], cwd=work, text=True,
                                              capture_output=True, timeout=15)

                    current = run("bgc")
                    legacy = run("breakfix")
                    self.assertEqual(current.returncode, 2 if command == "invalid-command" else 0)
                    self.assertEqual((current.returncode, current.stdout, current.stderr),
                                     (legacy.returncode, legacy.stdout, legacy.stderr))
                    if command == "--help":
                        self.assertIn("./bgc --web", current.stdout)
