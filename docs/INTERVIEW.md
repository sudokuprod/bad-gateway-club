# Run a troubleshooting interview

Pick a path in `./bgc --web`. The first exercise gives you an example, the second leaves commands folded and the third opens in Independent mode. To practise a single ticket, try `./bgc start deploy --web`. The same incident works in plain Bash.

Open **Report → Interviewer view** at any point. Keep the queue, action chronology, measured checks and follow-up questions you want to discuss. Preview the exact brief and choose **Save standalone HTML**. The resulting local file has no scripts or controls. A draft in the ordinary report is separate and stays out of this view. A disconnected or incomplete attempt must be reviewed as such.

Give one person the shell. The other plays the on-call engineer handing over the incident. Working alone? Use `note` to write down a prediction before running the probe. Keep the debrief closed until you have an explanation of your own.

## One practice round

1. **Establish impact.** Who is affected? Name one fact you have and one thing you still need to learn.
2. **Choose a test.** Give two plausible explanations. Predict an observation that would distinguish them. Run the smallest useful probe.
3. **Propose a change.** Explain what you would preserve and how you could reverse the change. Inspect the result of the automatic check or run `check`.
4. **Try to disprove recovery.** Construct a request that could still fail. Compare it with the check results. Use `check --details` to inspect the last measurement without adding traffic.
5. **Hand over.** Give a one-minute update with impact, decisive observation, change, verification and one remaining uncertainty. Compare your account with `review`.

## Follow-up questions

Use these after the first attempt. Let the engineer choose their own commands.

| Path | Incident | Ask the engineer |
| --- | --- | --- |
| On-call signals | `alerts` | Sketch two sequences with the same peak and different paging outcomes. What happens when errors disappear for one minute? |
| On-call signals | `latency` | Explain precisely which requests you measured. How could a lower p95 coincide with a worse customer experience? |
| On-call signals | `retries` | Trace one operation across two retrying layers. What would let you safely resend a write after losing the reply? |
| Safe releases | `probes` | What can a process tell you about itself when its database is unavailable? What would you test on a real cluster next? |
| Safe releases | `deploy` | How do you tell a rollback from a late completion? Which piece of state would have to survive a runner restart? |
| Safe releases | `ledger` | What is the strongest claim you can make about lost payments? Which evidence would you need to make a stronger claim? |

## Review the evidence

For each row, record a concrete observation or mark it **still unknown**. Keep the rows separate. A strong explanation can coexist with an incomplete recovery.

| Skill | Evidence to ask for |
| --- | --- |
| Triage | A customer outcome, its scope and a comparison with an unaffected request or state |
| Diagnosis | Two hypotheses, a prediction made before the probe and the observation that ruled one out |
| Safe change | A small reversible intervention and a named property it must preserve |
| Verification | A repeatable recovery, a counterexample and the limits of the cold check |
| Communication | A short handover separating measured results from assumptions |

The automated result covers the [recovery criteria](FIELD-GUIDE.md#choose-another-incident). Reasoning, code quality, communication and performance in a real cluster require separate assessment. No speech recording, timer or hidden interview score is involved.

## Why these exercises

These are original synthetic incidents. The public sources below informed their design. They describe particular practices and engineering constraints, not the frequency of questions across employers.

- [Yandex’s DevOps process](https://yandex.ru/jobs/interview/devops) includes console tasks on a VM. [LinkedIn’s historical SRE interview](https://www.linkedin.com/blog/engineering/culture/hiring-sres-at-linkedin) describes troubleshooting a broken service. Both informed the working shell and an observable initial failure.
- [Tinkoff’s troubleshooting rubric](https://github.com/Tinkoff/career/blob/main/interview/sections/platform-sre-find-fix-problem.md) and [Google SRE’s troubleshooting chapter](https://sre.google/sre-book/effective-troubleshooting/) motivate asking for a prediction and a discriminating experiment. [Atlassian’s SRE interview guide](https://www.atlassian.com/dam/jcr%3Ae1905487-0c80-4e6a-b64f-c11aa9279659/SRE%20Craft.pdf?cdnVersion=1309) also asks candidates to explain trade-offs.
- [SadServers](https://sadservers.com/scenario/saskatoon) uses a log investigation. [Google SRE](https://sre.google/sre-book/monitoring-distributed-systems/) separates latency for successful and failed requests. The lab uses a [discrete percentile](https://www.postgresql.org/docs/current/functions-aggregate.html) and a different population each shift.
- [Prometheus rule testing](https://prometheus.io/docs/prometheus/latest/configuration/unit_testing_rules/) checks expected alerts against input series. Bad Gateway Club uses whole-minute buckets and a local rule. Its three-bucket threshold is a practice contract, not a translation of a PromQL duration.
- [Fly.io’s distributed systems challenges](https://fly.io/dist-sys/3d/) measure the cost of an operation. [Google SRE](https://sre.google/sre-book/addressing-cascading-failures/) and [AWS](https://aws.amazon.com/builders-library/making-retries-safe-with-idempotent-APIs/) explain amplification and side effects. The retry exercise checks calls and commits as well as replies.
- [Kubernetes probe semantics](https://kubernetes.io/docs/concepts/workloads/pods/probes/) and [iximiuz Labs](https://labs.iximiuz.com/courses/kubelings-dbd840c8/module-02/liveness-vs-readiness) distinguish restarting a container from taking it out of service. The local model only observes the decisions.
- [GitLab’s deployment safety guide](https://docs.gitlab.com/ci/environments/deployment_safety/) describes outdated jobs and rollbacks. The replay makes job order and version independent.
- [GitLab’s database incident](https://about.gitlab.com/blog/postmortem-of-database-outage-of-january-31/) illustrates the cost of recovery gaps. [SQLite integrity checks](https://www.sqlite.org/pragma.html#pragma_integrity_check) test database structure. Financial completeness needs separate evidence. Here that evidence is a synthetic confirmation list.
