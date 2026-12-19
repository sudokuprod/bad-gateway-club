# What a shift teaches

A new page arrives during a handover. Your job is to make the customer operation work again and leave the next engineer enough evidence to challenge your explanation.

## Choose how to investigate

On your first visit, `./bgc --web` opens the catalogue with **Guided** selected. A direct launch such as `./bgc start checkout --web` defaults to **Independent**. The browser remembers your choice. Switch **Guided mode** on or off during an incident without restarting Bash. Switching between English and Russian keeps commands and terminal output unchanged.

**Guided** offers four observations, then a chance to test your explanation. At an empty Bash prompt, choose **Insert**, read the command and press Enter. Compare the output with the question above the terminal. Open **Look closer** for a clue, then choose **Next step** when you are ready. You can try your own commands at any point.

**Independent** leaves the investigation to you. Start with two plausible causes. Predict what one request or process observation would look like in each case. Try it and record the result with `note`. Use `hint` for one clue at a time, from a question to a comparison to a concrete tool.

In either mode, change one thing, run `check` and test a reason the failure could recur. The first failed check reports the effect on customers. Use `check --details` to inspect the result without sending more traffic. Only the service checks determine recovery. After recovery, use `review` to explain which observation ruled out the closest alternative.

### Formats in the catalogue

| Format | How to use it |
| --- | --- |
| **Academy** | Choose a case with guidance. Predict the result of the next probe before revealing it. |
| **Practice** | Start independently. Use a second measurement to challenge your first explanation. |
| **Interview** | Record two hypotheses and a prediction before the experiment. After the check give a one-minute handoff. Review the explanation yourself or with a partner. The service verdict covers behaviour only. |
| **On-call** | Complete three incidents. After the rollout, decide which consequence to investigate first. This sets the next two cases. Each stage has its own sandbox. The next stage receives the synthetic batch ID and the outstanding orders from the last successful check. |
| **Challenge** | Draw an unopened incident in this session. When those run out, the launcher looks for a fresh cause on an eligible replay. Bash hints still count as help. |
| **Review** | Design a sequence of operations that distinguishes a proposed change from the reference behaviour. Both run in the browser. Review earns no Linux recovery credit. |

### Find a counterexample

Review opens a related exercise for the selected lab. Switch between order receipts, model rollout, probes, queue delivery, replica reads, alerting and deployments. Each topic has two short proposals and a reference model. Each proposal contains a defect. The pseudocode is for inspection only. The Linux link selects a related exercise in the catalogue. For instance, the invoice simulation leads to `papers`, where you trace a real worker’s deliveries.

Predict what will change, compose one to eight operations, then compare the states at each step. An equal result is evidence about that particular run. A mismatch shows its first effect on a customer or an operator. Remove steps in any order. The tab records an example only when no nonempty proper subsequence still exposes a difference. Other sequences may be shorter. A separate Linux attempt can test whether the same intuition transfers to a working service.

## What to compare

| Ticket | Competing explanations | Observation that separates them | Evidence after a change |
| --- | --- | --- | --- |
| Checkout | No connection, or an exchange interrupted after connection | Compare the proxy log for one request to the listener table and the application log | Five distinct orders reach the application and come back through the proxy. A new order can be created and read after a cold start |
| Rates | Bad region data, an absent file or an access failure | Compare a health request with a quote and the service error | Original data remains private and the running service handles writes and reads |
| Stock | No running worker, an unreachable address or an HTTP error | Compare the expected endpoint, the process and the kernel listener table | All five reservations remain readable. The neighbouring process keeps its own endpoint |
| Space | Ordinary visible files, a different filesystem or blocks still owned by a process | Reconcile allocated space, directory usage and open files on the same filesystem | Space returns and new export IDs reach the visible audit file |
| Events | A busier workload, retention after work completes or stalled delivery | Compare open descriptors and retained buffers between batches with the IDs actually written | Three batches of ten produce thirty new IDs within both file and memory limits |
| Returns | An earlier 502 mechanism, or failure after the application has committed the order | Compare the two services’ status codes for one POST before retrying | Read each new return by both paths. Repeat the size boundaries with saved settings in fresh processes |
| Delivery | Two distinct purchases or one purchase sent twice | Compare order IDs, attempt IDs and SKUs on the warehouse instructions | Retry two orders for one SKU. Each has one matching instruction and retains the original receipt |
| Uploads | Invalid JSON, a request limit or an interrupted transfer | Send one small form and the supplied sample. Compare the body lengths and the service log | Read back forms of 128, 1023 and 1024 bytes. Confirm that forms of 1025 and 2048 bytes receive 413 and leave no stored record |
| Queue | Storage pressure, bad job data or access to the destination | Compare free space, creation errors and access to the existing job and its parent directory | Four new private files match the jobs submitted. The original job remains intact and access stays private |
| Prices | An unsuccessful write or a stale read after a successful write | Compare the catalog write, the source of the next price and a repeated read | Two products show the changed amount immediately. An unchanged read increments the cache hit counter |
| Rollout | Missing replica, partial routing or all traffic sent to a single worker | Compare an entire rotation with the live listeners and per-replica observations | Eight orders round-trip through the public endpoint. Each of four replicas accounts for two orders and serves its own records |
| Papers | Backlog, dropped job or a duplicate hiding another loss | Compare accepted and delivered IDs, page counts and worker lifecycle | Three unique invoices arrive exactly once across two controlled interruptions and one normal job |
| Coupon | Invalid campaign or wrong interpretation of the end of the local day | Compare the time in the request with local midnight in each store | Two regions, two calendar boundaries and three instants per boundary give twelve correct decisions |
| Alerts | Missed incident or excessive sensitivity | Replay the same error rate for different lengths of time | A single high minute stays quiet. A local pager acknowledges each new episode and its recovery exactly once |
| Latency | Missing traffic, wrong population or wrong measurement | Compare the columns in access.tsv and account for requests without a total duration | A fresh report matches both count and nearest-rank p95 on an intact log |
| Retries | Many callers or repeated attempts | Follow one ID through the attempt journal and count provider calls and commits | An overloaded read stays within budget, a transient read recovers and an uncertain write happens once |
| Probes | Dead worker or dependency failure | Compare heartbeat and serving capability with two separate decisions | Only a hung worker requests a restart. Only healthy workers receive traffic |
| Deploy | Newer job or newer binary | Reconstruct the job order, version and environment separately | Delayed work cannot undo a new deployment or rollback. Staging and production remain independent. Check the actual running file |
| Ledger | Broken file, old snapshot or a gap in an otherwise current copy | Compare confirmed amounts and sequence numbers against each snapshot | The API summary and the restored database agree with all confirmations. Originals remain intact |

### Follow-up questions for the reliability and AI labs

Try each question before the first change. After passing, ask what another draw could expose. See the [recovery criteria](FIELD-GUIDE.md#choose-another-incident) for specific limits.

| Ticket | What would distinguish the causes? | What else needs to work? |
| --- | --- | --- |
| Slowquery | Does the query plan show a table scan or an indexed search? | Newly inserted and duplicate references remain visible. |
| Regression | How many candidates does each observation rule out? | Both neighbours have a verified outcome. |
| Artifact | Where did the selected revision and the tested bytes first diverge? | A failed smoke test leaves the running file unchanged. |
| Pipeline | Which dependency prevents two jobs from running together? | A changed lock file still triggers fresh installation. |
| Backup | Can a current maximum sequence hide a gap? | Each confirmed payment matches once and the ZIP is unchanged. |
| Zombies | Which child exits were observed and which were collected? | The parent records unsuccessful exits too. |
| Starvation | When did the oldest API job arrive and start? | Batch jobs still finish once in order. |
| Receipt | Which facts survive a lost reply and a worker restart? | A second order for the same item ships separately. |
| Billing | Does the overcharge follow the event count or its position near a price change? | Distinct calls at the same price each count. |
| Writers | Which connection still has an open transaction when the other writes? | The next writer can acquire the database. |
| Drain | Which requests started before the rollout and which arrived during warmup? | The returning worker serves traffic again. |
| Backlog | Does each refusal correspond to a missing delivery, or to a later retry? | A second burst stays bounded. |
| Canary | What fraction of the failing client group reached the new version? | A healthy build still advances. |
| Clients | Would changing only the hostname or only the trust store change the outcome? | Unrelated clients still fail. |
| Cutover | Do a fresh lookup and a pooled connection still agree at ticks three and nine? | Existing work finishes through the transition. |
| Storage | Which resource runs out while bytes remain available? | Pending contents remain intact. |
| Profile | Which version did the writer last see and which can the replica serve? | Other users can still read from the replica. |
| Report | Which requests disappeared from the percentile population? | Account for errors and incomplete timing separately. |
| Rollback | Which field does each client understand before and after the rollback? | A write preserves the other client's preferences. |
| Storefront | Does the wrong item follow the first visit or the backend? | A write changes only one cart. Cache reuse still matters. |
| Blindspot | Which minute has a gap, and which one has no failures? | One page covers a continuous episode. Recovery arms the next alert. |
| Digest | Which launch still finds the source when you change only one condition? | Count every ID once when the same shift runs twice. |
| Flush | Did a retry conceal loss before the second worker started? | Compare the journal immediately after shutdown and again after retry. |
| Inference | Which part of the trace accounts for time and cost? | A shorter response still identifies the signal and its source. |
| Evals | Do repeated examples or a large language group change the release verdict? | A candidate exactly on the threshold qualifies. |
| Modelgate | Which language regressed, and which requests were in flight when the release changed? | Every request gets exactly one answer, even during rollback. |
| Copilot | Is the cited procedure current, and what observation supports it? | Distinguish an inspection from a proposed change awaiting approval. |

## Review the shop’s evidence

| Incident | First question | Control |
| --- | --- | --- |
| `oom` | Which PID disappeared first? Contrast the first crossing with the largest peak. | Change the role belonging to each PID. Check all six jobs after recovery. |
| `readonly` | Compare mount mode, writer permission, remaining team quota and free blocks. | Diagnose two more volumes. Check previous payments and the new write on all four. |
| `slo` | Split requests by client. The number of allowed failures is the whole part of requests divided by 100. Count errors and successful responses over 400 ms once each. | 249 requests allow two misses. The second miss uses the last of the budget. The third breaches it. |
| `tfplan` | Compare resource actions, prior address and volume ID across the two plans. | Reverse plan labels and insert a late row. Confirm the volume, row digest, storage tier and empty second diff. |

These exercises use deterministic teaching models behind HTTP. A memory history is a replay of two worker limits. Only the application workload changes. The disk exercise models errno and file contents without changing a host mount. The SLO exercise uses disjoint counters in each window. Its multiplier compares bad fraction to the 1% allowance. The plans model Terraform changes on a fictional shop resource. They never run a provider.

## Paths and transfer

All 50 built-in incidents appear in at least one of the 20 paths. The example sequences below can also be played individually from the catalogue. After recovery, the skill map can suggest an unseen exercise for independent practice. A due replay takes priority.

| Path | Sequence | Question for the next incident |
| --- | --- | --- |
| A quiet pager | oom → blindspot → slo | Can a healthy final sample hide a lost worker or an exhausted client budget? |
| Protect paid orders | readonly → tfplan → backup | What would prove an old payment survived the migration? |
| From CI to production | pipeline → artifact → regression | Which evidence ties a green build to the bytes a customer actually received? |
| Shared resources | events → zombies → starvation | Which resource is still occupied when work appears complete? |
| Database recovery | slowquery → writers → backup | How would you detect one missing payment in the middle of a sequence? |
| A chain of failures | stock → flush → ledger | What independent evidence proves the earlier operation survived? |
| Linux on call | rates → queue → space | In events, which resource survives between batches? |
| Can you trust a 200? | prices → profile → report | In canary, whose requests decide whether the release is safe? |
| Jobs and shutdown | digest → events → flush | In billing, what should remain unchanged when an event arrives again? |
| Storefront release | storefront → blindspot → canary | In prices, how do you tell an old value from a value belonging to another shopper? |

In `regression`, try `http POST 8080/regression '{"id":"search","build":6}'` in Bash. Decide which part of the interval remains possible. Choose `order=custom` and write an ordered list such as `probes=6,3` in the configuration. The service skips probes outside the remaining interval. The four-comparison limit applies to the submitted search. Ad hoc exploration is unrestricted.

In the portable version, select builds between the two known endpoints. The exercise reconstructs the single transition from the adjacent passing and failing probes in that recording. The same build costs no additional probe because the interval can only shrink. Select **Full command output** to see the original trace.

The portable collection requires a distinguishing probe before the diagnosis question opens. Choose between two proposed changes. Check whether the intervention restores every condition, compare the alternative and try the second cause. These are synthetic recordings. Only the interactive Docker lab accepts arbitrary Bash commands.

The offline 502 demo alternates between two recorded causes. Its comparison uses the recorded HTTP responses. The separate `evals` exercise uses two illustrative sets of 20 distinct examples, with 10 in each language. Both pass 16 cases overall. A release must meet the threshold in each language. The Linux lab also tests repeated examples, incomplete evidence and a boundary case. Offline decisions never count as completed labs.

**First shift** introduces a probe and a way to interpret it. The next exercise asks learners to choose their own command first. The replay starts without suggested probes. The other paths follow the same progression, from guided observation to an independent investigation. The two interview paths end with a question about a tempting fix and the risk it would leave. Each path is optional.

If the learner needs help, start with the actual obstacle. The fifth step distinguishes using the tool, seeing no effect and getting a partial recovery. A saved file or a rejected reload leads to a question about application of the change. A failed check leads to another observation. Diagnostic questions never submit commands. Identical route labels can describe different bodies, so the desk leaves ambiguous responses in Bash and the timeline.

**Skill map** groups distinct cases into seven topics. **Solo** counts cases solved without built-in help before the first pass of an attempt. **New** counts independent first attempts and independent replays with a different cause. A case may appear in several columns. The summary survives rotation of the 48 recent attempts. Older records can lack first-attempt evidence.

**My progress** shows recent attempts. The path counter uses the current attempts. The final replay of First shift requires an independent success. Opening guidance, a hint or the diagnostic table before recovery counts as help. This is a local practice record. It cannot determine whether a learner consulted a book or received outside help. Ask which observation ruled out the closest alternative.

## Transfer and review

Skill map offers a delayed replay once two other distinct labs have passed since the original recovery. It considers the 48 recent attempts, prioritizes earlier work with help, and requires a running or paused original with an available alternate cause and no existing replay. Starting a replay takes a second [container slot](FIELD-GUIDE.md#save-resume-or-start-over). Older same-cause replays of Delivery, Probes and Retries do not count as alternate recoveries. A successful Receipt attempt can lead to Billing as a separate transfer exercise if it has not been opened yet.

To test a shipment fix, try a late retry after a second purchase. For API restarts, repeat a database outage after recovery. For retries, check whether a new request has its own budget after the first request exhausts its allowance.

Exit the lab shell and run `./bgc status` on the host. If the catalogue paused the lab, run `./bgc unpause checkout`. Save the first report with `./bgc export checkout`. Run `./bgc reset checkout --shuffle` to try the other checkout failure. Reset discards the original lab files. Resume with `./bgc shell checkout --web` and switch off **Guided mode**. The two tickets and first checks read identically. Find the first observation that diverges.

For returns, predict what would have to be true for either earlier intervention to work. Collect one observation before editing. Explain the difference in your own words. The regression suite replays both interventions against returns and requires both to fail.

Try delivery after returns. A caller has lost the reply to its first request. Write down what the customer and the warehouse each know. Retry with a new attempt ID, then create a second order for the same product. Compare the number of receipts with the number of warehouse instructions. What should happen if the caller retries after the service has restarted?

For uploads, predict the smallest request that should fail. Show that you can change the outcome by adding a single byte. For queue, explain how a file can be readable in a directory where a new job fails. For prices, read one product twice before an update and twice after it. Use both the value and the hit counter to challenge your explanation.

The browser demo lets you choose observations in any order. It branches between recordings from the two checkout runs. A correct selection plays the captured recovery and does not award a Linux lab pass. Try an independent shell session without relying on the demo. Explain one counterexample using timestamps from the shift timeline.

A reviewer can ask for the observation that ruled out the closest alternative, the smallest safe change, a counterexample to a superficial fix and the next monitoring step. Compare the explanation to both reports. A repeat on a known fixture is useful practice. It cannot demonstrate independent diagnosis on a new production system.

## Scope of the simulation

The processes, loopback HTTP, permissions, socket table, open files and allocated tmpfs pages are real. Orders live in a bounded in-memory store. The proxy forwards small JSON messages. A return represents a new return order on that same API. The space alert is a reserve threshold on the 128 MiB filesystem. The collector caps retention at 80 handles with a process limit of 128, accepts a training queue and emits a background tick every two seconds. Checks add real traffic. Counts between batches do not measure peak usage or long-term stability.

The query lab uses SQLite and its real query planner. The backup exercise restores ZIP files in temporary directories. The artifact and deployment labs compare local file contents. A private socket pair models an acknowledging pager. The zombie exercise uses bounded child processes in a helper and reaps them even for a failed run. Build scheduling, interactive queues, DNS cutover and the upload stall are deterministic models. A tick measures simulated time. The release search uses twelve synthetic build outcomes.

The delivery client simulates a lost reply by sending another attempt. Each line in `dispatch.ndjson` represents one warehouse instruction. The service remembers up to 1024 recent order IDs in memory. The queue writes files to a private directory on tmpfs. There is no physical printer or delivery provider. Prices come from an in-memory catalog with a separate cache. Upload sizes count the encoded JSON body in bytes. The HTTP server caps incoming bodies at 4096 bytes.

The cold checks for delivery, uploads, prices, rollout, papers and coupon replay the same probes with fresh IDs in a separate process and directory. This exercises the saved settings. Earlier receipts, files and cached entries stay with the original service. Each live check adds its own synthetic requests and leaves their effects available for inspection.

In rollout the router distributes requests across four actual processes. The starting fault varies. Papers uses a local broker with an in-memory queue and synthetic document files. The check interrupts workers before and after the output write. It does not test the loss of the broker itself. Coupon uses fixed UTC offsets and deterministic instants around a leap day and a year boundary. Daylight saving transitions are outside its scope.

The two [interview paths](INTERVIEW.md) also repeat their checks against fresh service processes. In Latency the original capture stays in place. The checker regenerates the expected data from the pinned draw, checks the file and independently calculates the two numbers. It grades the report, never a learner script. Ledger starts with a damaged SQLite image. Its recovery test stages the standalone database and source files in a private directory. It covers snapshot reconciliation only. It does not replay a write-ahead log.

Alerts evaluates discrete one-minute buckets. A series always starts from a clear state. Probes models one supervisor decision for each supplied state. Retries journals calls to a simulated provider without wall-clock backoff. Deploy replays jobs in completion order with a unique integer start order. These exercises use ordinary HTTP and files in the sandbox. They install no cluster, alert manager or CI runner.

Receipt interrupts a real worker between writing to a local journal and replying. Writers controls the order of statements on two SQLite connections. Storage writes temporary files and enforces a simulated file-count limit. The limit does not exhaust host inodes.

Billing, Drain, Backlog, Clients, Cutover, Profile, Report, Canary and Rollback use reproducible event sequences or decision models behind a local HTTP service. Clients models trust and name checks without a TLS handshake. Cutover uses discrete ticks. Profile models replica lag without a replication cluster. Compare the scenario data with the live **Metrics** tab carefully. The latter measures local HTTP processing, including checks.

Storefront and Blindspot run deterministic request sequences in a local Python service. Cache isolation can use either separate stores or scoped keys. The telemetry windows use synthetic minutes and an independent ingress count. Digest starts child processes in different directories and environments with a synthetic shift journal. Flush asks a bounded child to stop at a known point, inspects the file left by that process and starts another worker for redelivery. This models cooperative shutdown. It makes no claim about crash or power-loss durability.

The four AI exercises replay synthetic inputs locally. Inference models serial time and credits from token counts. Evals checks distinct labelled samples per language. Modelgate measures each release against its predecessor and accounts for individual requests across a rollback. A missing or duplicate answer can fail recovery even when the controller chose the expected version. Copilot classifies a proposed action against evidence and a runbook. No suggestion executes and no model is called. The separate [release evaluator](FIELD-GUIDE.md#evaluate-a-candidate-release) accepts your own labelled measurements. Its costs use millionths of a billing unit, independent of the lab's credit formula.

## Coding exercises under consideration

1. **Client retry logic** could build on delivery. Have learners implement a client that handles a lost reply, preserves the event payload across attempts and stays within a retry budget.
2. **Reusable Bash log parser** could extend Latency beyond a single shift report. Include empty and unreadable files, path quoting, ties, different sample sizes and a documented nearest-rank percentile. Compare typed JSON values.
3. **Concurrent collection** needs a deterministic test harness first. Use controlled barriers, several limits, cancellation from outside the collector and a deadline that includes queue time. Check that work stops and resources close.

None of these coding exercises ships in the learner image.
