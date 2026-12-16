# What a shift teaches

A new page arrives during a handover. Your job is to make the customer operation work again and leave the next engineer enough evidence to challenge your explanation.

## Choose how to investigate

On your first visit, `./breakfix --web` opens the catalogue with **Guided** selected. A direct launch such as `./breakfix start checkout --web` defaults to **Independent**. The browser remembers your choice. Switch **Guided mode** on or off during an incident without restarting Bash. Switching between English and Russian keeps commands and terminal output unchanged.

**Guided** offers four observations, then a chance to test your explanation. At an empty Bash prompt, choose **Insert**, read the command and press Enter. Compare the output with the question above the terminal. Open **Look closer** for a clue, then choose **Next step** when you are ready. You can try your own commands at any point.

**Independent** leaves the investigation to you. Start with two plausible causes. Predict what one request or process observation would look like in each case. Try it and record the result with `note`. Use `hint` for one clue at a time, from a question to a comparison to a concrete tool.

In either mode, change one thing, run `check` and test a reason the failure could recur. The first failed check reports the effect on customers. Use `check --details` to inspect the result without sending more traffic. Only the service checks determine recovery. After recovery, use `review` to explain which observation ruled out the closest alternative.

## What to compare

| Ticket | Competing explanations | Observation that separates them | Evidence after a change |
| --- | --- | --- | --- |
| Checkout | No connection, or an exchange interrupted after connection | Compare the proxy log for one request to the listener table and the application log | Five distinct orders reach the application and come back through the proxy. A new order can be created and read after a cold start |
| Rates | Bad region data, an absent file or an access failure | Compare a health request with a quote and the service error | Original data remains private and the running service handles writes and reads |
| Stock | No running worker, an unreachable address or an HTTP error | Compare the expected endpoint, the process and the kernel listener table | One listener serves reservations and configuration retains the endpoint |
| Space | Ordinary visible files, a different filesystem or blocks still owned by a process | Reconcile allocated space, directory usage and open files on the same filesystem | Space returns and new export IDs reach the visible audit file |
| Events | A busier workload, retention after work completes or stalled delivery | Compare descriptors across batches with the IDs actually written | Three batches of ten produce thirty new IDs and a bounded descriptor count |
| Returns | An earlier 502 mechanism, or failure after the application has committed the order | Compare the two services’ status codes for one POST before retrying | Read each new return by both paths. Repeat the size boundaries with saved settings in fresh processes |
| Delivery | Two distinct purchases or one purchase sent twice | Compare order IDs, attempt IDs and SKUs on the warehouse instructions | Retry two orders for one SKU. Each has one matching instruction and retains the original receipt |
| Uploads | Invalid JSON, a request limit or a response limit | Send one small form and the supplied sample. Compare the body lengths and the service log | Read back forms of 128, 1023 and 1024 bytes. Confirm that forms of 1025 and 2048 bytes receive 413 and leave no stored record |
| Queue | Storage pressure, bad job data or access to the destination | Compare free space, creation errors and access to the existing job and its parent directory | Four new private files match the jobs submitted. The original job remains intact and access stays private |
| Prices | An unsuccessful write or a stale read after a successful write | Compare the catalog write, the source of the next price and a repeated read | Two products show the changed amount immediately. An unchanged read increments the cache hit counter |
| Rollout | Missing replica, partial routing or all traffic sent to a single worker | Compare an entire rotation with the live listeners and per-replica observations | Eight orders round-trip through the public endpoint. Each of four replicas accounts for two orders and serves its own records |
| Papers | Backlog, dropped job or a duplicate hiding another loss | Compare accepted and delivered IDs, page counts and worker lifecycle | Three unique invoices arrive exactly once across two controlled interruptions and one normal job |
| Coupon | Invalid campaign or wrong interpretation of the end of the local day | Compare the time in the request with local midnight in each store | Two regions, two calendar boundaries and three instants per boundary give twelve correct decisions |
| Alerts | Missed incident or excessive sensitivity | Replay the same error rate for different lengths of time | A single high minute stays quiet. Sustained errors trigger a page, clear and trigger a second time |
| Latency | Missing traffic, wrong population or wrong measurement | Compare the columns in access.tsv and account for requests without a total duration | A fresh report matches both count and nearest-rank p95 on an intact log |
| Retries | Many callers or repeated attempts | Follow one ID through the attempt journal and count provider calls and commits | An overloaded read stays within budget, a transient read recovers and an uncertain write happens once |
| Probes | Dead worker or dependency failure | Compare heartbeat and serving capability with two separate decisions | Only a hung worker requests a restart. Only healthy workers receive traffic |
| Deploy | Newer job or newer binary | Reconstruct the job order, version and environment separately | Delayed work cannot undo a new deployment or rollback. Staging and production remain independent |
| Ledger | Broken file, old snapshot or a gap in an otherwise current copy | Compare confirmed amounts and sequence numbers against each snapshot | The API summary and the restored database agree with all confirmations. Originals remain intact |

## Paths and transfer

**First shift** introduces a probe and a way to interpret it. The next exercise asks learners to choose their own command first. The replay starts without suggested probes. The other paths follow the same progression, from guided observation to an independent investigation. The two interview paths end with a question about a tempting fix and the risk it would leave. Each path is optional.

If the learner needs help, start with the actual obstacle. The fifth step distinguishes using the tool, seeing no effect and getting a partial recovery. A saved file or a rejected reload leads to a question about application of the change. A failed check leads to another observation. Diagnostic questions never submit commands. Identical route labels can describe different bodies, so the desk leaves ambiguous responses in Bash and the timeline.

**My progress** counts distinct cases with a recorded recovery across the retained attempts. The path counter uses the current attempts. The final replay of First shift requires an independent success. Opening guidance, a hint or the diagnostic table before recovery counts as help. This is a local practice record. It cannot determine whether a learner consulted a book or received outside help. Ask which observation ruled out the closest alternative.

## Transfer and review

Exit the lab shell and save the first report with `./breakfix export checkout` on the host. Run `./breakfix reset checkout --shuffle` to try the other checkout failure. Reset discards the original lab files. Resume with `./breakfix shell checkout --web` and switch off **Guided mode**. The two tickets and first checks read identically. Find the first observation that diverges.

For returns, predict what would have to be true for either earlier intervention to work. Collect one observation before editing. Explain the difference in your own words. The regression suite replays both interventions against returns and requires both to fail.

Try delivery after returns. A caller has lost the reply to its first request. Write down what the customer and the warehouse each know. Retry with a new attempt ID, then create a second order for the same product. Compare the number of receipts with the number of warehouse instructions. What should happen if the caller retries after the service has restarted?

For uploads, predict the smallest request that should fail. Show that you can change the outcome by adding a single byte. For queue, explain how a file can be readable in a directory where a new job fails. For prices, read one product twice before an update and twice after it. Use both the value and the hit counter to challenge your explanation.

The browser demo lets you choose observations in any order. It branches between recordings from the two checkout runs. A correct selection plays the captured recovery and does not award a Linux lab pass. Try an independent shell session without relying on the demo. Explain one counterexample using timestamps from the shift timeline.

A reviewer can ask for the observation that ruled out the closest alternative, the smallest safe change, a counterexample to a superficial fix and the next monitoring step. Compare the explanation to both reports. A repeat on a known fixture is useful practice. It cannot demonstrate independent diagnosis on a new production system.

## Scope of the simulation

The processes, loopback HTTP, permissions, socket table, open files and allocated tmpfs pages are real. Orders live in a bounded in-memory store. The proxy forwards small JSON messages. A return represents a new return order on that same API. The space alert is a reserve threshold on the 128 MiB filesystem. The collector caps retention at 80 handles with a process limit of 128, accepts a training queue and emits a background tick every two seconds. Checks add real traffic. Counts between batches do not measure peak usage or long-term stability.

The delivery client simulates a lost reply by sending another attempt. Each line in `dispatch.ndjson` represents one warehouse instruction. The service remembers up to 1024 recent order IDs in memory. The queue writes files to a private directory on tmpfs. There is no physical printer or delivery provider. Prices come from an in-memory catalog with a separate cache. Upload sizes count the encoded JSON body in bytes. The HTTP server caps incoming bodies at 4096 bytes.

The cold checks for delivery, uploads, prices, rollout, papers and coupon replay the same probes with fresh IDs in a separate process and directory. This exercises the saved settings. Earlier receipts, files and cached entries stay with the original service. Each live check adds its own synthetic requests and leaves their effects available for inspection.

In rollout the router distributes requests across four actual processes. The starting fault varies. Papers uses a local broker with an in-memory queue and synthetic document files. The check interrupts workers before and after the output write. It does not test the loss of the broker itself. Coupon uses fixed UTC offsets and deterministic instants around a leap day and a year boundary. Daylight saving transitions are outside its scope.

The two [interview paths](INTERVIEW.md) also repeat their checks against fresh service processes. In Latency the original capture stays in place. The checker regenerates the expected data from the pinned draw, checks the file and independently calculates the two numbers. It grades the report, never a learner script. Ledger starts with a damaged SQLite image. Its recovery test stages the standalone database and source files in a private directory. It covers snapshot reconciliation only. It does not replay a write-ahead log.

Alerts evaluates discrete one-minute buckets. A series always starts from a clear state. Probes models one supervisor decision for each supplied state. Retries journals calls to a simulated provider without wall-clock backoff. Deploy replays jobs in completion order with a unique integer start order. These exercises use ordinary HTTP and files in the sandbox. They install no cluster, alert manager or CI runner.

## Coding exercises under consideration

1. **Client retry logic** could build on delivery. Have learners implement a client that handles a lost reply, preserves the event payload across attempts and stays within a retry budget.
2. **Reusable Bash log parser** could extend Latency beyond a single shift report. Include empty and unreadable files, path quoting, ties, different sample sizes and a documented nearest-rank percentile. Compare typed JSON values.
3. **Concurrent collection** needs a deterministic test harness first. Use controlled barriers, several limits, cancellation from outside the collector and a deadline that includes queue time. Check that work stops and resources close.

None of these coding exercises ships in the learner image.
