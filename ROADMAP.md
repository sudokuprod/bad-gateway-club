# Bad Gateway Club roadmap

[Русский](ROADMAP.ru.md) · [Quick start](README.md) · [Recovery targets](docs/FIELD-GUIDE.md#choose-another-incident)

An engineer should be able to restore an unfamiliar service and point to evidence that distinguishes two plausible causes. The lab measures service behaviour. A partner can review the reasoning in the incident report.

## Current scope and acceptance goals

There are 34 labs, 53 incident variants and ten paths. Two causes of the same ticket count as one lab. The middle column describes this build. The last column defines how to evaluate future work.

| Track | Available locally | Next acceptance goal |
| --- | --- | --- |
| 01 · Dynamic causes | 19 labs support a change of cause. The latest additions cover duplicate shipments, excessive retries and API restarts. The ticket stays the same. | Give the remaining 15 labs distinct causes. Prove each can be distinguished through a specific observation. |
| 02 · Recovery checks | A delayed shipment retry, a second database outage and a fresh retry budget catch repairs that work once. Saved configuration must also survive a fresh start. | Keep fixtures for alternative valid repairs and false fixes in every lab. Report false passes, false rejections and time to feedback independently. |
| 03 · Live metrics | Pin a 30-second sample and compare six readings with live traffic. The desk identifies overlapping windows and incomplete data. | Add controlled phases of load and verify that machines with different speeds reach the same verdict. |
| 04 · Service topology | Follow an observed route to filtered requests, compare two responses and return to the same node. The timeline supports paired events. | Follow an order across several processes and a restart using only a synthetic identifier. |
| 05 · Coaching | The coach asks about warehouse records, per-layer attempts and worker heartbeats. Guidance changes with observed results and fades along each path. | Test whether learners can choose a discriminating experiment on an unfamiliar ticket after receiving guidance. |
| 06 · Skill map | After two other recoveries, Skill map can suggest an independent replay with another cause. It also suggests applying the lesson from `receipt` to `billing`. | Measure independent transfer after a delay and extend the recommendation to additional pairs. |
| 07 · On-call and interview practice | Six formats. A shift carries decisions and measurements across three isolated environments. Review replays the same sequence against a reference and a changed model. Export a local report. | Carry individual orders and queue depth across stages. Give interviewers a separate view with participant-selected fields. |
| 08 · Engineering specializations | 12 additional exercises cover integrity, load, infrastructure and consistency. Linux processes and SQLite run locally. Some network and distributed behaviours are modelled. | Reach 60–80 distinct labs. Offer separate Nginx, PostgreSQL and Kubernetes packs with pinned dependencies and measured resource requirements. |
| 09 · Lab authoring | `./bgc lab` creates, validates and builds a separate trainer for a declarative HTTP admission policy with accepted and rejected examples. | Support ordered events and persistence assertions. Reject contradictory recipes and recipes without a reproducible failure. |
| 10 · AI engineering in DevOps | Three offline labs and a [paired evaluation gate](docs/EVALUATION.md). Compare quality, p95 and cost on identical samples in each group. | Stop a canary on cost or quality drift. Roll back without losing requests and prove that service recovered. |

## AI engineering path

1. **Inference economics** · `./bgc start inference --web`. Keep a summary within 800 ms and 12 credits while retaining the measured signal and source. Timings and prices come from synthetic traces.
2. **Model release evaluation** · `./bgc start evals --web`. Check per-language quality and coverage after deduplication. Eligible candidates must still pass.
3. **On-call assistance** · `./bgc start copilot --web`. Compare proposed actions with observed facts and the current runbook. Changes require human approval. The exercise never executes the advice.

Run `./bgc evaluate examples/regressed.jsonl --baseline examples/baseline.jsonl --require en --require ru --json` to find the regression hidden behind an unchanged overall score. Correctness labels are supplied by the evaluator. Inputs omit prompts, responses and credentials. Four samples demonstrate the decision mechanics. Choose representative sample sizes and thresholds separately for production.

## Sequence and learning outcomes

**Next** · Expand recovery fixtures and pilot transfer from shipments to billing. Give one group a repeat of a familiar fault and another a change of cause behind a similar symptom. Offer both groups the same unseen exercise under identical conditions.

**Then** · Link service state across a shift and use a paired model comparison to decide whether to pause a canary. Report customer impact, output quality, cost and the rollback decision separately.

**Expansion** · Grow authoring and specialized packs after repeatability checks on macOS and Linux. Keep extra images optional for the base install.

Track independent recovery, hint use and the ability to identify decisive evidence separately. The pilot requires consent and can run without shell history. Learning outcomes remain hypotheses until the pilot runs.
