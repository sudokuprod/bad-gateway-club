# Bad Gateway Club roadmap

[Русский](ROADMAP.ru.md) · [Quick start](README.md) · [Recovery targets](docs/FIELD-GUIDE.md#choose-another-incident)

An engineer should be able to restore an unfamiliar service and point to evidence that distinguishes two plausible causes. The lab measures service behaviour. A partner can review the reasoning in the incident report.

## Current scope and acceptance goals

There are 46 labs, 92 incident variants and eighteen paths. Two causes of the same ticket count as one lab. The middle column describes this build. The last column defines how to evaluate future work.

| Track | Available locally | Next acceptance goal |
| --- | --- | --- |
| 01 · Dynamic causes | All 46 labs support two causes. The same model release can hide two different admission errors. Replaying a single change in quality isolates them. | Test whether learners on an independent replay identify the changed cause and cite an observation that rules out the previous one. |
| 02 · Recovery checks | Checks reject duplicate or lost requests even when traffic returns to the previous model. Both valid rollback strategies pass. The desk refreshes promptly after terminal activity. | Track false passes, false rejections and time to feedback independently across all cases. |
| 03 · Live metrics | Pin a 30-second sample and compare six readings. In checkout, `wave` sends 12 pairs of writes and reads in three phases. Timings are descriptive. A correct order must match its original payload. | Compare runs by phase, retain a reference run locally and replay the same arrival pattern against a queue. |
| 04 · Service topology | Inspect each order’s POST and GET responses. Move from a service on the map to its requests and back. The model rollout inspector shows which version completed each request. | Correlate the individual hops through a proxy and an order service across a process restart using a temporary synthetic key. |
| 05 · Coaching | The coach asks about warehouse records, per-layer attempts and worker heartbeats. Guidance changes with observed results and fades along each path. | Test whether learners can choose a discriminating experiment on an unfamiliar ticket after receiving guidance. |
| 06 · Skill map | After two other recoveries, Skill map can suggest an independent replay with another cause. It also suggests applying the lesson from `receipt` to `billing`. | Measure independent transfer after a delay and extend the recommendation to additional pairs. |
| 07 · On-call and interview practice | Six formats. A shift carries decisions and measurements across three isolated environments. Review covers 14 patches in seven domains, marks the first divergence from a reference and checks whether a shorter subsequence still fails. Export a local report. | Carry individual orders and queue depth across stages. Give interviewers a separate view with participant-selected fields. |
| 08 · Engineering specializations | 12 additional exercises cover integrity, load, infrastructure and consistency. Linux processes and SQLite run locally. Some network and distributed behaviours are modelled. | Reach 60–80 distinct labs. Offer separate Nginx, PostgreSQL and Kubernetes packs with pinned dependencies and measured resource requirements. |
| 09 · Lab authoring | `./bgc lab` creates, validates and builds a separate trainer for a declarative HTTP admission policy with accepted and rejected examples. | Support ordered events and persistence assertions. Reject contradictory recipes and recipes without a reproducible failure. |
| 10 · AI engineering in DevOps | Four local labs and a [paired evaluation gate](docs/EVALUATION.md). In `modelgate` a canary must stop on a quality drop, a cost increase or incomparable samples. Every accepted request must finish once. | Connect a multi-stage rollout to measured queue depth. Test the decision against delayed feedback, a cost cap and a second deployment. |

## AI engineering path

1. **Inference economics** · `./bgc start inference --web`. Keep a summary within 800 ms and 12 credits while retaining the measured signal and source. Timings and prices come from synthetic traces.
2. **Model release evaluation** · `./bgc start evals --web`. Check per-language quality and coverage after deduplication. Eligible candidates must still pass.
3. **Canary rollback** · `./bgc start modelgate --web`. Open **Rollout**. Compare the same eight samples across versions and account for already accepted requests. Use [separate phases](docs/FIELD-GUIDE.md#inspect-a-model-canary) for a handoff.
4. **On-call assistance** · `./bgc start copilot --web`. Compare proposed actions with observed facts and the current runbook. Changes require human approval. The exercise never executes the advice.

Run `./bgc evaluate examples/regressed.jsonl --baseline examples/baseline.jsonl --require en --require ru --json` to find the regression hidden behind an unchanged overall score. Correctness labels are supplied by the evaluator. Inputs omit prompts, responses and credentials. Four samples demonstrate the decision mechanics. Choose representative sample sizes and thresholds separately for production.

## Sequence and learning outcomes

**Next** · Expand recovery fixtures and pilot transfer from shipments to billing. Give one group a repeat of a familiar fault and another a change of cause behind a similar symptom. Offer both groups the same unseen exercise under identical conditions.

**Then** · Link individual requests across a shift. Carry the remaining queue from one stage to the next and ask the next engineer to reconcile it against acknowledgements and completions.

**Expansion** · Grow authoring and specialized packs after repeatability checks on macOS and Linux. Keep extra images optional for the base install.

Track independent recovery, hint use and the ability to identify decisive evidence separately. The pilot requires consent and can run without shell history. Learning outcomes remain hypotheses until the pilot runs.
