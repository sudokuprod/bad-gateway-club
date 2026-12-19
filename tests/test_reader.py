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
    def check_distribution(self, directory, expected):
        folder = ROOT / "web" / directory
        self.assertFalse(folder.is_symlink())
        files = list(folder.iterdir())
        self.assertFalse(any(f.is_symlink() for f in files))
        self.assertEqual({f.name: hashlib.sha256(f.read_bytes()).hexdigest() for f in files}, expected)

    def test_difficulty_tables_cover_the_live_catalogue_once(self):
        for name in ("README.md", "README.ru.md"):
            lines = (ROOT / name).read_text().splitlines()
            listed = []
            for line in lines:
                group = re.match(r"^\| [^|]+ · (\d+) \| (.+) \|$", line)
                if group:
                    ids = re.findall(r"\x60([a-z]+)\x60", group[2])
                    self.assertEqual(len(ids), int(group[1]), line)
                    listed.extend(ids)
            self.assertCountEqual(listed, CASES.keys())

    def test_read_only_showcase_uses_fixed_recordings_and_no_terminal(self):
        import showcase
        page = showcase.build().decode()
        self.assertIn("connect-src 'none'", page)
        self.assertNotIn("terminal.js", page)
        self.assertNotIn("chooser.js", page)
        self.assertNotIn("<script defer src=", page)
        self.assertNotIn(str(ROOT), page)
        self.assertFalse(hasattr(showcase.PublicReader, "do_POST"))
        for source in re.findall(r"<script>(.*?)</script>", page, re.S):
            self.assertIn(showcase.digest(source), page)
        archive = json.loads((ROOT / "web/recordings.json").read_text())
        self.assertEqual(archive.keys(), CASES.keys())
        for case, (first, second) in archive.items():
            self.assertNotEqual(first["output"], second["output"], case)
            for draw in (first, second):
                self.assertEqual([r["passed"] for r in draw["reports"]], [False, True, False])
                self.assertTrue(all(r["case"] == case for r in draw["reports"]))
                self.assertNotRegex(str(draw), r"#(?:desk|choose|live)=[a-f0-9]{32}")

    def test_terminal_distribution(self):
        self.check_distribution("vendor", {
            "LICENSE-addon-fit": "e256f01188af527e4d06d21d06fbf785ae9c50d4b328bf03cbe0ba7f0aa4228f",
            "LICENSE-xterm": "b569f629d00f2626a8100df2a1798210535621e42164dfd426a6fe5aac7b0ccd",
            "addon-fit.js": "ba3ea256ce0620a0992a197d6c9baea64823fc93d8da07a9e366ca9943c18527",
            "xterm.css": "854a7c0fb70e8b1a083c16797ab827299fb18744f5ad34f227b48337e33293c6",
            "xterm.js": "14903579ff54664cd72f8e8699e6961a6272c21863ec1c3b118cdc8af5d4a972",
        })

    def test_font_distribution(self):
        self.check_distribution("fonts", {
            "LICENSE-onest.txt": "a2a09da98a3d0d1ec79fc2d6deeac748b20a8153e26699552e7b59b5a40b63a3",
            "LICENSE-sofia-sans-extra-condensed.txt": "cf020b7bab1278de1860474f376ae80402aada1bf5e6aa18844bf0b85c33644f",
            "onest-cyrillic.v1.woff2": "68e5e01d6265bd68967746d4f5a9d18d0e6cbb5d15583c7082d6384ab1229b27",
            "onest-latin.v1.woff2": "052df74533250c2e0ca0c4bdd32de594e107d99c1648e63820ef9c6142067828",
            "sofia-sans-extra-condensed-cyrillic.v1.woff2": "6cbc13afafcec9abf6fb6678a0e3cadfff5bbb80ee69252a9d730f67e12b195e",
            "sofia-sans-extra-condensed-latin.v1.woff2": "4c0443d7e9bc0849364b498e8a0acbbafbfd21e69c504b145540df43c3828596",
        })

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

    def test_bilingual_launch_and_walkthroughs(self):
        for suffix, lang in [("", ""), (".ru", "-ru")]:
            doc = (ROOT / f"README{suffix}.md").read_text()
            self.assertIn("git clone https://github.com/sudokuprod/bad-gateway-club.git\n"
                          "cd bad-gateway-club\n./bgc --web", doc)
            self.assertIn("prefers-reduced-motion: reduce", doc)
            self.assertIn(f'srcset="docs/guided{lang}.png"', doc)
            self.assertIn(f'src="docs/first-shift{lang}.gif"', doc)
            self.assertTrue((ROOT / f"docs/guided{lang}.png").read_bytes().startswith(b"\x89PNG"))
            self.assertTrue((ROOT / f"docs/first-shift{lang}.gif").read_bytes().startswith(b"GIF89a"))

    def test_public_allowlist_and_documentation(self):
        from engine import BASE
        self.assertIn("docker pull " + BASE, (ROOT / "web/index.html").read_text())
        self.assertEqual(set(preview.ASSETS), {
            "index.html", "desk.css", "training.js", "desk.js", "data.js", "ru.js", "locale.js",
            "fonts/onest-cyrillic.v1.woff2", "fonts/onest-latin.v1.woff2",
            "fonts/sofia-sans-extra-condensed-cyrillic.v1.woff2", "fonts/sofia-sans-extra-condensed-latin.v1.woff2",
        })
        self.assertFalse(hasattr(preview.Reader, "do_POST"))
        for name in preview.ASSETS:
            asset = ROOT / "web" / name
            self.assertTrue(asset.is_file() and not asset.is_symlink())
        for doc in [ROOT / "README.md", ROOT / "README.ru.md", ROOT / "CONTRIBUTING.md", *(ROOT / "docs").glob("*.md")]:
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
