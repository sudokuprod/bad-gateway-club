# Comparing AI releases

[Field guide](FIELD-GUIDE.md#evaluate-a-candidate-release) · [Roadmap](../ROADMAP.md)

A release can meet its absolute budgets and still get worse for one group of requests. Use `./bgc evaluate` with `--baseline` to check each group against the previous version on the same examples. The comparison runs offline with Python 3.11+. It consumes labels supplied by the evaluator. It never calls a model or deploys a release.

## Try a paired comparison

Run these commands from the repository root. The [first candidate](../examples/accepted.jsonl) is faster and cheaper than the [baseline](../examples/baseline.jsonl) with the same quality in both languages.

```sh
./bgc evaluate examples/accepted.jsonl --baseline examples/baseline.jsonl --require en --require ru
```

The [second candidate](../examples/regressed.jsonl) passes the absolute budgets. Run it twice to see why the comparison changes the release decision. The second command should return exit code 1.

```sh
./bgc evaluate examples/regressed.jsonl --require en --require ru
./bgc evaluate examples/regressed.jsonl --baseline examples/baseline.jsonl --require en --require ru --json
```

| Group | Correct answers | p95 latency | Mean cost in millionths | Decision |
| --- | --- | --- | --- | --- |
| English | 4/4 → 3/4 | 700 → 780 ms | 8,300 → 8,800 | Hold |
| Russian | 3/4 → 4/4 | 700 → 610 ms | 8,300 → 7,200 | Pass |

Overall accuracy stays at 7/8. The gain in Russian masks a loss in English. A hold in any group blocks the release.

## Prepare measurements

Use a frozen set of examples, stable sample IDs, the same scoring rubric and comparable measurement conditions. Each line in each JSONL file contains exactly five fields.

```json
{"sample":"request-1","slice":"en","passed":true,"latency_ms":410,"cost_micros":8000}
```

- `sample` and `slice` are opaque identifiers of 1–63 ASCII letters, digits, underscores, dots or hyphens. Start each with a letter or digit. Keep prompts, answers, personal data and secrets out of both files.
- `passed` is a Boolean label. Latency and cost are integers from 0 to 1,000,000,000. Use the same billing unit throughout. Each file can be up to 4 MiB. The report can contain up to 64 distinct groups.
- Within each file, identical copies of the same `(slice, sample)` count once. Conflicting copies invalidate the input. Row order is irrelevant.
- Each required or observed group must have the same set of unique IDs in both versions. Missing, added or substituted examples trigger `different_samples`. The report counts missing and extra IDs and skips the deltas for that group. An empty required group fails coverage.

## Choose a release policy

Absolute budgets apply to the candidate in every group. Defaults are at least four unique samples, at least 75% success, p95 at most 800 ms and mean cost at most 12,000 millionths per sample. Four samples illustrate the logic. Use a representative sample size for production decisions.

With `--baseline FILE`, each of these optional limits defaults to zero. A change exactly at a limit passes. Use nonnegative integer values.

| Flag | Maximum allowed regression |
| --- | --- |
| `--max-quality-drop-pp` | Decrease in success rate in percentage points, from 0 to 100 |
| `--max-p95-increase-ms` | Increase in nearest-rank p95 latency in milliseconds |
| `--max-cost-increase-micros` | Increase in mean cost per sample in millionths of your billing unit |

The limits measure absolute differences, so a baseline cost of zero is valid. The decision uses unrounded values. Each p95 comes from the full set of unique samples in that version and group, including failed examples. The reported difference subtracts baseline p95 from candidate p95.

## Read results in CI

Use `--json` to emit the decision and per-group measurements. Exit 0 means pass, 1 means hold and 2 means invalid input or usage. Stop a deployment on any nonzero code. Diagnostics for invalid input go to standard error.

`comparison` includes matched, missing and extra counts. On comparable groups, positive deltas mean the candidate's value increased. `gained` counts previously failed examples that now pass. `lost` counts the reverse. Both are reported even when their effects on the success rate cancel. The quality rule evaluates the change in the group success rate. The report includes duplicate counts for each file and the applied `regression_limits`.

These checks measure observations from the supplied data. Review sample selection, label quality and uncertainty separately before deciding whether a change is safe to deploy.
