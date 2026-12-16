# Bad Gateway Club roadmap

[Русский](ROADMAP.ru.md) · [Quick start](README.md) · [Recovery targets](docs/FIELD-GUIDE.md#choose-another-incident)

An engineer should be able to restore an unfamiliar service and point to evidence that distinguishes two plausible causes. The lab measures service behaviour. A partner can review the reasoning in the incident report.

## Current scope and acceptance goals

There are 34 labs and ten paths. Two causes of the same ticket count as one lab. The middle column describes this build. The last column defines how to evaluate future work.

| Track | Available locally | Next acceptance goal |
| --- | --- | --- |
| 01 · Dynamic causes | 16 labs have two causes for the same ticket. Reset preserves the current draw. A fresh replay changes the investigation. | Give the remaining 18 labs a second cause. Show how a probe distinguishes the two while keeping the ticket identical. |
| 02 · Recovery checks | Fresh requests, observable effects and restarts from saved configuration. In `receipt` a lost reply, worker restart and retry belong to one test. | Keep fixtures for alternative valid repairs and false fixes in every lab. Report false passes, false rejections and time to feedback independently. |
| 03 · Live metrics | A rolling 30-second window shows request rate, errors and p95 handling time alongside process CPU and memory. | Add controlled phases of load and verify that machines with different speeds reach the same verdict. |
| 04 · Service topology | The map grows as you send requests. Compare two timeline events or two HTTP records. | Follow an order across several processes and a restart using only a synthetic identifier. |
| 05 · Coaching | Optional prompts adapt to observations and the last recovery check. Help fades along each path. | Test whether learners can choose a discriminating experiment on an unfamiliar ticket after receiving guidance. |
| 06 · Skill map | A seven-area summary distinguishes completed labs, assisted work and independent attempts. It survives container cleanup and journal rotation. | Schedule a delayed retry and measure transfer to another service with the same failure property. |
| 07 · On-call and interview practice | Six formats. A shift carries decisions and measurements across three isolated environments. Review replays the same sequence against a reference and a changed model. Export a local report. | Carry individual orders and queue depth across stages. Give interviewers a separate view with participant-selected fields. |
| 08 · Engineering specializations | 12 additional exercises cover integrity, load, infrastructure and consistency. Linux processes and SQLite run locally. Some network and distributed behaviours are modelled. | Reach 60–80 distinct labs. Offer separate Nginx, PostgreSQL and Kubernetes packs with pinned dependencies and measured resource requirements. |
| 09 · Lab authoring | `./bgc lab` creates, validates and builds a separate trainer for a declarative HTTP admission policy with accepted and rejected examples. | Support ordered events and persistence assertions. Reject contradictory recipes and recipes without a reproducible failure. |
| 10 · AI engineering in DevOps | Three local replay labs and `./bgc evaluate` for a CI decision from labelled measurements. | Compare a candidate with a baseline on matched samples. Test stopping a canary on budget drift and rolling back without losing requests. |

## AI engineering path

1. **Inference economics** · `./bgc start inference --web`. Keep a summary within 800 ms and 12 credits while retaining the measured signal and source. Timings and prices come from synthetic traces.
2. **Model release evaluation** · `./bgc start evals --web`. Check per-language quality and coverage after deduplication. Eligible candidates must still pass.
3. **On-call assistance** · `./bgc start copilot --web`. Compare proposed actions with observed facts and the current runbook. Changes require human approval. The exercise never executes the advice.

Run `./bgc evaluate examples/blocked.jsonl --require en --require ru --json` to see which groups held a release. Correctness labels are supplied by the evaluator. Inputs omit prompts, responses and credentials. Four samples demonstrate the decision mechanics. Choose representative sample sizes and thresholds separately for production.

## Sequence and learning outcomes

**Next** · Expand recovery fixtures and pilot transfer from shipments to billing. Give one group a repeat of a familiar fault and another a change of cause behind a similar symptom. Offer both groups the same unseen exercise under identical conditions.

**Then** · Link service state across a shift and add paired model comparisons. Report customer impact, output quality, cost and the rollback decision separately.

**Expansion** · Grow authoring and specialized packs after repeatability checks on macOS and Linux. Keep extra images optional for the base install.

Track independent recovery, hint use and the ability to identify decisive evidence separately. The pilot requires consent and can run without shell history. Learning outcomes remain hypotheses until the pilot runs.
