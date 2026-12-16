"""Refresh the static reader after a local synthetic matrix run."""
import json
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / "lab"))
from catalog import CASES, materials


def samples(report):
    result = {}
    for key in CASES:
        case = report["cases"][key]
        pair = []
        for phase in ("initial", "restored"):
            row = case[phase]
            sample = {k: row[k] for k in ("case", "checkedAt", "checks", "passed", "format")}
            sample["timeline"] = [e for e in row.get("timeline", []) if e["kind"] in ("start", "check", "restored", "reload")]
            pair.append(sample)
        result[key] = pair
    return result


def replays(report):
    """Only publish a trace paired with a recovery measured on that same draw."""
    result = []
    for key, trace in zip(("checkout", "checkout-alt"), report["replays"], strict=True):
        case = report["cases"][key]
        checks = case["restored"]["checks"]
        rows = {r["name"]: r for r in checks}
        if (case["codes"] != [1, 1, 0, 0, 1] or not all(r["ok"] for r in checks)
                or not rows["Order integrity"]["detail"].startswith("5/5 ")
                or not rows["Cold start"]["ok"]):
            raise ValueError(f"Unverified replay for {key}")
        result.append(dict(trace, proof=case["restored"]["timeline"][-1]["text"]))
    return result


if __name__ == "__main__":
    measurements = json.loads((root / "out/verification.json").read_text())
    data = samples(measurements)
    (root / "web/data.js").write_text(
        "// Recorded synthetic checks. Regenerate with tests/samples.py.\n"
        + "const MATERIALS = " + json.dumps(materials(), ensure_ascii=False, separators=(",", ":")) + ";\n"
        + "const INCIDENTS = " + json.dumps(CASES, indent=2) + ";\n"
        + "const SAMPLES = " + json.dumps(data, indent=2) + ";\n"
        + "const REPLAYS = " + json.dumps(replays(measurements), indent=2) + ";\n")
