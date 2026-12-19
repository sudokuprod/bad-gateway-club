"""Refresh the static reader after a local synthetic matrix run."""
import argparse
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


def opening_probes():
    # A static companion to the original evidence. Never embed repair commands,
    # terminal traces, live configuration or a user's own experiment output.
    source = json.loads((root / "web/recordings.json").read_text())
    fields = {"oom": ("initial_pids", "limit_mib", "history"), "readonly": ("volumes",),
              "slo": ("clients",), "tfplan": ("resource_changes", "checksum", "rows")}
    def extract(case, raw):
        row = json.loads(raw.split("\n", 1)[1])
        values = {k: row[k] for k in fields[case]}
        if case == "readonly":
            values["volumes"] = [dict(before=v["before"], errno=v["errno"]) for v in values["volumes"]]
        return values
    return {case: [[extract(case, raw) for raw in run["output"][:2]] for run in source[case]] for case in fields}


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


def recordings(report, runs):
    """Pair only fixed synthetic diagnostic output and sanitized measurements."""
    examples = {}
    if set(runs) != set(CASES):
        raise ValueError("Missing guided captures")
    for case in CASES:
        draws = []
        for output, suffix in zip(runs[case], ("", "-alt"), strict=True):
            rows = report["cases"][case + suffix]
            if rows["codes"] != [1, 1, 0, 0, 1] or len(output) != 4:
                raise ValueError("Incomplete verification")
            checks = [{k: rows[stage][k] for k in ("case", "checkedAt", "passed", "checks")}
                      for stage in ("initial", "restored", "rejected")]
            draws.append(dict(output=output, reports=checks))
        examples[case] = draws
    return examples


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--showcase", action="store_true", help="also package the synthetic guided captures")
    args = parser.parse_args()
    measurements = json.loads((root / "out/verification.json").read_text())
    if args.showcase:
        captures = json.loads((root / "out/synthetic.json").read_text())
        archive = recordings(measurements, captures)
        (root / "web/recordings.json").write_text("{\n" + ",\n".join(
            f'  "{key}":' + json.dumps(rows, ensure_ascii=False, separators=(",", ":"))
            for key, rows in archive.items()) + "\n}\n")
    data = samples(measurements)
    (root / "web/data.js").write_text(
        "// Recorded synthetic checks. Regenerate with tests/samples.py.\n"
        + "const MATERIALS = " + json.dumps(materials() | {"SNAPSHOTS": opening_probes()}, ensure_ascii=False, separators=(",", ":")) + ";\n"
        + "const INCIDENTS = " + json.dumps(CASES, indent=2) + ";\n"
        + "const SAMPLES = " + json.dumps(data, indent=2) + ";\n"
        + "const REPLAYS = " + json.dumps(replays(measurements), indent=2) + ";\n")
