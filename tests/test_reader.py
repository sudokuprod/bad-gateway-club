"""Static reader invariants. No network or browser dependency."""
from pathlib import Path
import hashlib
import json
import re
import sys
import unittest

import preview

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "lab"))
from catalog import CASES


class Reader(unittest.TestCase):
    def test_terminal_distribution(self):
        expected = {
            "LICENSE-addon-fit": "e256f01188af527e4d06d21d06fbf785ae9c50d4b328bf03cbe0ba7f0aa4228f",
            "LICENSE-xterm": "b569f629d00f2626a8100df2a1798210535621e42164dfd426a6fe5aac7b0ccd",
            "addon-fit.js": "ba3ea256ce0620a0992a197d6c9baea64823fc93d8da07a9e366ca9943c18527",
            "xterm.css": "854a7c0fb70e8b1a083c16797ab827299fb18744f5ad34f227b48337e33293c6",
            "xterm.js": "14903579ff54664cd72f8e8699e6961a6272c21863ec1c3b118cdc8af5d4a972",
        }
        files = list((ROOT / "web/vendor").iterdir())
        self.assertFalse(any(f.is_symlink() for f in files))
        self.assertEqual({f.name: hashlib.sha256(f.read_bytes()).hexdigest() for f in files}, expected)

    def test_examples_are_synthetic_measurements(self):
        data = (ROOT / "web/data.js").read_text()
        tickets, records = data.split("const INCIDENTS = ")[1].split(";\nconst SAMPLES = ")
        self.assertEqual(json.loads(tickets), CASES)
        raw, replays = records.split(";\nconst REPLAYS = ")
        reports = json.loads(raw)
        runs = json.loads(replays.strip().removesuffix(";"))
        self.assertEqual(len(runs), 2)
        self.assertEqual(runs[0]["request"], runs[1]["request"])
        self.assertNotEqual(runs[0]["config"], runs[1]["config"])
        self.assertIn("ConnectionRefusedError", runs[0]["log"]["output"])
        self.assertIn("RemoteDisconnected", runs[1]["log"]["output"])
        for run in runs:
            self.assertIn("5/5 orders verified · Cold start passed", run["proof"])
            self.assertIn("HTTP 502", run["request"]["output"])
            self.assertIn("HTTP 201", run["restored"]["output"])
            self.assertIn("HTTP 200", run["restored"]["output"])
        self.assertEqual(set(reports), set(CASES))
        for key, pair in reports.items():
            self.assertEqual([x["passed"] for x in pair], [False, True])
            self.assertFalse(pair[0]["checks"][0]["ok"])
            for sample in pair:
                self.assertEqual(set(sample), {"case", "checkedAt", "passed", "format", "checks", "timeline"})
                self.assertTrue(sample["timeline"])
                self.assertTrue(all(event["kind"] in {"start", "check", "restored", "reload"}
                                    for event in sample["timeline"]))
                self.assertEqual(sample["case"], key)
                self.assertEqual(sample["passed"], all(row["ok"] for row in sample["checks"]))

    def test_public_allowlist_and_documentation(self):
        from engine import BASE
        self.assertIn("docker pull " + BASE, (ROOT / "web/index.html").read_text())
        self.assertEqual(set(preview.ASSETS), {"index.html", "desk.css", "desk.js", "data.js", "ru.js", "locale.js"})
        self.assertFalse(hasattr(preview.Reader, "do_POST"))
        for name in preview.ASSETS:
            asset = ROOT / "web" / name
            self.assertTrue(asset.is_file() and not asset.is_symlink())
        for doc in [ROOT / "README.md", ROOT / "CONTRIBUTING.md", *(ROOT / "docs").glob("*.md")]:
            for link in re.findall(r"\]\(([^)]+)\)", doc.read_text()):
                if link.startswith("https://"):
                    continue
                path, _, anchor = link.partition("#")
                target = doc.parent / path if path else doc
                self.assertTrue(target.is_file(), link)
                if anchor:
                    headings = re.findall(r"^#+ (.+)$", target.read_text(), re.M)
                    self.assertIn(anchor, [re.sub(r"[^\w -]", "", h.lower()).replace(" ", "-")
                                           for h in headings], link)


if __name__ == "__main__":
    unittest.main()
