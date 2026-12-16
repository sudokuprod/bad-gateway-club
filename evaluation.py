"""Evaluate labelled model outputs offline. No text, credentials or model calls."""
import argparse
from decimal import Decimal
import json
import math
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


def evaluate(rows, required, minimum, quality, latency, cost):
    if (minimum <= 0 or not 0 <= quality <= 100 or min(latency, cost) < 0
            or not required or not all(ID.fullmatch(s) for s in required)):
        raise EngineError("Define required slices, positive sample count and valid budget thresholds.")
    groups = {name: {} for name in sorted(set(required))}
    duplicates = 0
    for row in rows:
        group = groups.setdefault(row["slice"], {})
        if row["sample"] in group:
            if row != group[row["sample"]]:
                raise EngineError("Duplicate sample with conflicting measurements. Use a unique sample per trial.")
            duplicates += 1
        group[row["sample"]] = row
    if len(groups) > 64:
        raise EngineError("Use at most 64 slices per report.")
    report = []
    for name, items in groups.items():
        size = len(items)
        good = sum(r["passed"] for r in items.values())
        p95 = sorted(r["latency_ms"] for r in items.values())[math.ceil(.95 * size) - 1] if size else None
        total = sum(r["cost_micros"] for r in items.values())
        failures = []
        if size < minimum:
            failures.append("coverage")
        if size and good * 100 < quality * size:
            failures.append("quality")
        if size and p95 > latency:
            failures.append("latency")
        if total > cost * size:
            failures.append("cost")
        report.append(dict(slice=name, passed=good, samples=size, p95_ms=p95,
                           mean_cost_micros=float(round(Decimal(total) / size, 2)) if size else None,
                           failures=failures))
    return dict(release=all(not group["failures"] for group in report),
                duplicate_rows=duplicates, slices=report)


def main(args):
    p = argparse.ArgumentParser(prog="./bgc evaluate", description="Check labelled AI traces locally by slice.")
    p.add_argument("file", type=Path)
    p.add_argument("--require", action="append", required=True, metavar="SLICE", help="repeat for every required slice")
    p.add_argument("--min-samples", type=int, default=4)
    p.add_argument("--quality", type=int, default=75, help="minimum success percentage")
    p.add_argument("--p95-ms", type=int, default=800)
    p.add_argument("--mean-cost-micros", type=int, default=12000, help="per sample, in millionths of your billing unit")
    p.add_argument("--json", action="store_true")
    a = p.parse_args(args)
    result = evaluate(read(a.file), a.require, a.min_samples, a.quality, a.p95_ms, a.mean_cost_micros)
    if a.json:
        print(json.dumps(result, indent=2))
    else:
        for group in result["slices"]:
            flags = ", ".join(group["failures"]) or "pass"
            print("{slice}  {passed}/{samples}  p95 {p95_ms} ms  mean {mean_cost_micros} µ  ".format(**group) + flags)
        print(f"Repeated rows ignored: {result['duplicate_rows']}")
        print("PASS" if result["release"] else "HOLD")
    return 0 if result["release"] else 1
