"""Declarative exercises never load author-provided code."""
from copy import deepcopy
import json
from pathlib import Path
import subprocess
import tempfile
import unittest

from lab import studio
import workshop


class Workshop(unittest.TestCase):
    def setUp(self):
        self.temp = Path(self.enterContext(tempfile.TemporaryDirectory()))

    def test_package_is_minimal_and_runnable(self):
        dest = self.temp / "Practice pack"
        workshop.build(workshop.TEMPLATE, dest)
        self.assertEqual(studio.load(dest / "lab/recipe.json"), workshop.TEMPLATE)
        self.assertNotIn("reports", [p.name for p in dest.iterdir()])
        self.assertFalse((dest / ".git").exists())
        self.assertFalse((dest / "tests").exists())
        result = subprocess.run([dest / "bgc", "list"], cwd=dest, capture_output=True, text=True, timeout=10)
        self.assertIn("Small batches are rejected", result.stdout)
        self.assertRaises(FileExistsError, workshop.build, workshop.TEMPLATE, dest)

    def test_bad_recipes_never_generate_a_directory(self):
        for invalid in [dict(hook="untrusted"), dict(limits={"listen": 42}),
                        dict(limits={"rows": True, "kib": 1}), dict(version=False), dict(trials=[]),
                        dict(title={"en": "x\nbad", "ru": "неверно"}), dict(trials=[None] * 5)]:
            with self.subTest(invalid=invalid):
                self.assertRaises(ValueError, workshop.build, workshop.TEMPLATE | invalid, self.temp / "invalid")
        self.assertFalse((self.temp / "invalid").exists())
        for key in ("name", "input"):
            recipe = deepcopy(workshop.TEMPLATE)
            recipe["trials"][-1][key] = recipe["trials"][0][key]
            self.assertRaises(ValueError, studio.validate_pack, recipe)

    def test_opening_must_fail(self):
        self.assertRaises(ValueError, studio.validate_pack, workshop.TEMPLATE | dict(limits={"rows": 40, "kib": 256}))

    def test_duplicate_keys_and_symlinks(self):
        doc = self.temp / "recipe.json"
        doc.write_text('{"title":1,' + json.dumps(workshop.TEMPLATE)[1:])
        self.assertRaises(ValueError, studio.load, doc)
        doc.write_text(json.dumps(workshop.TEMPLATE))
        target = self.temp / "alias"
        target.symlink_to(doc)
        self.assertRaises(ValueError, studio.load, target)
