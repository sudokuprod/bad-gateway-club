"""Evaluate labelled model outputs offline. No text, credentials or model calls."""
import argparse
from decimal import Decimal
import json
import os
from pathlib import Path
import re
import stat

from engine import EngineError

FIELDS = {"sample", "slice", "passed", "latency_ms", "cost_micros"}
ID = re.compile(r"[A-Za-z0-9][A-Za-z0-9_.-]{0,62}")
MAX = 4 * 1024 * 1024


def _unique(items):
    result = dict(items)
    if len(result) != len(items):
        raise ValueError()
    return result


def read(path):
    fd = os.open(path, os.O_RDONLY | os.O_NONBLOCK | os.O_NOFOLLOW)
    with os.fdopen(fd, "rb") as stream:
        info = os.fstat(fd)
        if not stat.S_ISREG(info.st_mode) or info.st_size > MAX:
            raise EngineError("Use a regular JSONL file up to 4 MiB.")
        data = stream.read(MAX + 1)
        if len(data) > MAX:
            raise EngineError("Evaluation file grew too large.")
    for index, raw in enumerate(data.splitlines(), 1):
        try:
            row = json.loads(raw.decode("utf-8"), object_pairs_hook=_unique)
            if (not isinstance(row, dict) or row.keys() != FIELDS or type(row["passed"]) is not bool
                    or any(not ID.fullmatch(row[k]) for k in ("sample", "slice"))
                    or any(type(row[k]) is not int or not 0 <= row[k] <= 10**9
                           for k in ("cost_micros", "latency_ms"))):
                raise ValueError()
        except (ValueError, TypeError, RecursionError) as exc:
            raise EngineError(f"Invalid record on line {index}. Supply only sample, slice, passed, "
                              "latency_ms and cost_micros.") from exc
        yield row


def _group(rows, source):
    groups, duplicates = {}, 0
    for row in rows:
        group = groups.setdefault(row["slice"], {})
        if len(groups) > 64:
            raise EngineError("Use at most 64 slices per report.")
        if row["sample"] in group:
            if row != group[row["sample"]]:
                raise EngineError(f"Duplicate sample with conflicting measurements in {source}. "
                                  "Use a unique sample per trial.")
            duplicates += 1
        group[row["sample"]] = row
    return groups, duplicates


def _metrics(items):
    size = len(items)
    good = sum(r["passed"] for r in items.values())
    rank = (95 * size + 99) // 100
    p95 = sorted(r["latency_ms"] for r in items.values())[rank - 1] if size else None
    total = sum(r["cost_micros"] for r in items.values())
    return dict(passed=good, samples=size, p95_ms=p95,
                mean_cost_micros=float(round(Decimal(total) / size, 2)) if size else None), total


def _compare(group, items, total, reference, limits):
    previous, old_total = _metrics(reference)
    group["baseline"] = previous
    size = len(items)
    matched = len(items.keys() & reference.keys())
    comparison = dict(matched=matched, missing=len(reference) - matched, extra=size - matched)
    group["comparison"] = comparison
    if comparison["missing"] or comparison["extra"]:
        group["failures"].append("different_samples")
        return
    if not size:
        return  # An empty required slice already fails coverage.

    # Both sides have exactly the same nonempty set of trial IDs. Evaluate the
    # differences as integers before rounding the values shown in the report.
    quality_delta = 100 * (group["passed"] - previous["passed"])
    latency_delta = group["p95_ms"] - previous["p95_ms"]
    cost_delta = total - old_total
    comparison.update(
        gained=sum(row["passed"] and not reference[k]["passed"] for k, row in items.items()),
        lost=sum(not row["passed"] and reference[k]["passed"] for k, row in items.items()),
        quality_delta_pp=round(quality_delta / size, 6),
        p95_delta_ms=latency_delta,
        mean_cost_delta_micros=round(cost_delta / size, 6))
    if quality_delta < -limits["max_quality_drop_pp"] * size:
        group["failures"].append("quality_regression")
    if latency_delta > limits["max_p95_increase_ms"]:
        group["failures"].append("latency_regression")
    if cost_delta > limits["max_cost_increase_micros"] * size:
        group["failures"].append("cost_regression")


def evaluate(rows, required, minimum, quality, latency, cost, *, baseline=None,
             max_quality_drop_pp=None, max_p95_increase_ms=None, max_cost_increase_micros=None):
    if (minimum <= 0 or not 0 <= quality <= 100 or min(latency, cost) < 0
            or not required or not all(ID.fullmatch(s) for s in required)):
        raise EngineError("Define required slices, positive sample count and valid budget thresholds.")
    limits = dict(max_quality_drop_pp=max_quality_drop_pp, max_p95_increase_ms=max_p95_increase_ms,
                  max_cost_increase_micros=max_cost_increase_micros)
    if baseline is None and any(v is not None for v in limits.values()):
        raise EngineError("Regression limits require --baseline FILE.")
    limits = {name: 0 if v is None else v for name, v in limits.items()}
    if any(type(v) is not int or v < 0 for v in limits.values()) or limits["max_quality_drop_pp"] > 100:
        raise EngineError("Use nonnegative integer limits and a quality drop of at most 100 percentage points.")

    groups, duplicates = _group(rows, "candidate")
    previous, old_duplicates = _group(baseline, "baseline") if baseline is not None else ({}, 0)
    # Include groups omitted by the candidate, even without an explicit --require.
    names = dict.fromkeys([*sorted(set(required)), *groups, *previous])
    if len(names) > 64:
        raise EngineError("Use at most 64 slices per report.")
    report = []
    for name in names:
        items = groups.get(name, {})
        metrics, total = _metrics(items)
        size = len(items)
        failures = []
        if size < minimum:
            failures.append("coverage")
        if size and metrics["passed"] * 100 < quality * size:
            failures.append("quality")
        if size and metrics["p95_ms"] > latency:
            failures.append("latency")
        if total > cost * size:
            failures.append("cost")
        group = dict(slice=name, **metrics, failures=failures)
        if baseline is not None:
            _compare(group, items, total, previous.get(name, {}), limits)
        report.append(group)
    result = dict(release=all(not group["failures"] for group in report),
                  duplicate_rows=duplicates, slices=report)
    if baseline is not None:
        result.update(baseline_duplicate_rows=old_duplicates, regression_limits=limits)
    return result


def _print_report(result):
    if "regression_limits" in result:
        print("Allowed changes  quality drop {max_quality_drop_pp} pp  p95 increase {max_p95_increase_ms} ms"
              "  mean cost increase {max_cost_increase_micros} µ".format(**result["regression_limits"]))
    for group in result["slices"]:
        flags = ", ".join(group["failures"]) or "pass"
        measurements = "{passed}/{samples}  p95 {p95_ms} ms  mean {mean_cost_micros} µ"
        current = measurements.format(**group) if group["samples"] else "no samples"
        print(f"{group['slice']}  {current}  {flags}")
        if "comparison" in group:
            pair = group["comparison"]
            baseline = group["baseline"]
            old = measurements.format(**baseline) if baseline["samples"] else "no samples"
            print(f"  Baseline  {old}")
            if "quality_delta_pp" in pair:
                print("  {matched} paired  gained {gained}  lost {lost}  quality {quality_delta_pp:+} pp"
                      "  p95 {p95_delta_ms:+} ms  mean {mean_cost_delta_micros:+} µ".format(**pair))
            else:
                print("  Comparison skipped  matched {matched}  missing {missing}  extra {extra}".format(**pair))
    print(f"Repeated rows ignored: {result['duplicate_rows']}")
    if "baseline_duplicate_rows" in result:
        print(f"Baseline repeats ignored: {result['baseline_duplicate_rows']}")
    print("PASS" if result["release"] else "HOLD")


def main(args):
    p = argparse.ArgumentParser(prog="./bgc evaluate", description="Check labelled AI traces locally by slice.")
    p.add_argument("file", type=Path)
    p.add_argument("--require", action="append", required=True, metavar="SLICE", help="repeat for every required slice")
    p.add_argument("--min-samples", type=int, default=4)
    p.add_argument("--quality", type=int, default=75, help="minimum success percentage")
    p.add_argument("--p95-ms", type=int, default=800)
    p.add_argument("--mean-cost-micros", type=int, default=12000, help="per sample, in millionths of your billing unit")
    p.add_argument("--json", action="store_true")
    paired = p.add_argument_group("paired comparison")
    paired.add_argument("--baseline", type=Path, metavar="FILE", help="require the same unique samples per slice")
    paired.add_argument("--max-quality-drop-pp", type=int, metavar="PP", help="percentage points (default 0)")
    paired.add_argument("--max-p95-increase-ms", type=int, metavar="MS", help="milliseconds (default 0)")
    paired.add_argument("--max-cost-increase-micros", type=int, metavar="MICROS", help="mean per sample (default 0)")
    a = p.parse_args(args)
    result = evaluate(read(a.file), a.require, a.min_samples, a.quality, a.p95_ms, a.mean_cost_micros,
                      baseline=read(a.baseline) if a.baseline is not None else None,
                      max_quality_drop_pp=a.max_quality_drop_pp, max_p95_increase_ms=a.max_p95_increase_ms,
                      max_cost_increase_micros=a.max_cost_increase_micros)
    if a.json:
        print(json.dumps(result, indent=2))
    else:
        _print_report(result)
    return 0 if result["release"] else 1
