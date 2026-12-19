# Bad Gateway Club field guide

[Quick start](../README.md) · [Labs](#choose-another-incident) · [Session controls](#save-resume-or-start-over) · [Automation](#automation)

## Your first investigation

Leave the launcher open. In the [catalogue](catalogue.png), select **Checkout returns 502** and choose **Start lab**. Choose **Resume lab** to continue a running or paused attempt. On a new attempt the launcher confirms the initial symptom before it hands you a shell. Use the arrow keys to move between incidents and Enter to preview a selection without changing shells.

**Guided** gives you four observations to make and a fifth step to test your explanation. Click **Look closer** for a question about the current output. You can step back, skip ahead or switch to **Independent** without losing the shell. Only a service check can mark the incident as restored. Use **I’m stuck** on the last step for help with a tool, an unchanged symptom or an open check. **Keep open in Bash** pins the explanation. The title collapses the step so you can read more output.

Use the topic shortcuts to narrow the list. Open a path to see its steps. If your original container is still available, the resume action returns to that attempt. Previous elapsed time includes breaks. After a probe or check, **Test your diagnosis** asks for evidence that distinguishes the two causes. Opening it before recovery counts as help. It never submits a command.

At the `bf /work $` prompt, compare what a shopper sees with the service's own health signal. Click **Insert** for the suggested request or type it yourself. Press Enter to run each command.

```sh
http 8080/orders
http 8080/health
check
```

A first check shows the customer outcome. The same alert can come from two different failures in this lab. Write down what would distinguish them before making a change.

| In Bash | What you get |
| --- | --- |
| `brief` · `guide` | Reread the target and see available commands. |
| `procs` · `sockets` · `files PID` · `logs` | Find the live process, listener, files and recent requests. |
| `http POST 8080/orders '{"id":"sample-7","units":2}'` | Send a real request on the isolated loopback network. |
| `note 'Health is green. Orders still fail.'` · `timeline` | Record an observation and read the last 60 events. |
| `edit FILE` · `reload SERVICE` | At `edit>` pick a line number, press Enter, then type the replacement text. Save with `w` or cancel with `q`. Look for the reload in the log. |
| `check` · `check --details` | Send new traffic or inspect the last measurement without sending requests. |
| `hint` · `review` | Get one clue at a time or open the debrief after recovery. |

You can also use coreutils, grep, sed, awk and Python. To replace one line from a script, use `edit FILE --replace LINE 'TEXT'`.

### How recovery works

When Bash returns to the prompt, the lab checks for changes to relevant files, permissions and service reloads. A change triggers real test traffic, including writes. Saving a configuration can leave the live process using earlier settings. Check the service log to see what it applied.

Reading logs and waiting at the prompt leave the service alone. Run `check` yourself after other interventions. Cached details describe the last measurement, even when the system has changed since. The timeline groups requests by route to keep identifiers private. Use the service logs to follow an individual order or product.

For checkout, five different orders must survive creation and readback. After the batch, three clients read those orders again to catch lost records. The checker also starts fresh processes with the saved settings and sends another order on separate loopback sockets. A lucky response or an unsaved fix cannot carry the exercise.

[See the completed shift](workspace-restored.png) (includes the last repair command).

### Work in the browser

Choose **All labs** to browse the catalogue while keeping the current shell. Escape returns to that shell. Save edits before switching incidents. The catalogue closes the previous shell and its jobs, then pauses the container. Choose **Containers → Resume** to open a new shell with the same files and timeline. If another terminal prevents a pause, close it and use **Containers → Pause**. A direct command such as `./bgc start prices --web` skips the catalogue and stays on that incident.

Use Tab for Bash completion and the arrow keys for command history. Ctrl-C interrupts the current job. Shift-Tab moves focus to the toolbar. Expand the terminal for long logs and press Escape to return. You can scroll the timeline independently. On a narrow screen, use the jump links above the terminal.

Use the tabs alongside Bash to follow the same request.

| Tab | What to look for |
| --- | --- |
| **Shift** | Select two probes or checks to compare their outcomes. |
| **Metrics** | Follow request rate, errors and server processing p95 at the entry service over 30 seconds. Health probes and checks contribute traffic. Errors include 4xx, 5xx and dropped replies. Worker CPU and RSS describe the sandbox services. |
| **Map** | After a probe, inspect the latest replies by service. Select a node to open the corresponding requests. Direct checks can reach a service without going through the entry point. |
| **Logs** | Filter the most recent 64 HTTP observations across services and compare two replies. Run `logs` in Bash for the service messages. |

Use **Pin sample** to compare six readings against a fixed observation. **Replace** picks a new reference. The reference stays in memory until you clear it, reload the page or switch labs. A short gap may leave some of the same requests in both windows. Let the overlap warning disappear before comparing separate periods. Paired metrics are descriptive and do not determine the verdict. **Back to map** returns to the selected service.

Use **Report** to write up your evidence. **Save report** downloads a text snapshot and your analysis. Save before switching labs or refreshing the page. A report does not run a new check.

Only one tab can control this terminal. Refreshing the page rejoins the same shell for up to 45 seconds after disconnection. The launcher retains up to 128 KiB of recent terminal output in memory for reconnects. A command may continue running during that time. Keep the link private and use synthetic data only. Type `exit` in Bash or press Ctrl-C in the host launcher to close the connection promptly. Reopen the session with `./bgc --web`.

## Other ways to practice

| Command | Where to work |
| --- | --- |
| `./bgc --web` | [Choose a lab](catalogue.png), then use [Bash, timeline and checks](workspace.png) in one tab. |
| `./bgc` | [Terminal workspace](checkout.png) with pinned activity and [automatic checks](restored.png). |
| `./bgc --watch` | Type in the host terminal and follow the [read-only desk](live.png) alongside it. |
| `./bgc shell checkout --plain` | Rejoin a running or paused attempt with classic Bash and manual checks. |

In the terminal workspace, use Ctrl-L to redraw the screen. Below 64 columns or 20 rows, in a dumb terminal or with `NO_COLOR=1`, you get a scrolling brief with automatic checks. The browser modes work on a local desktop. Never forward the port to another machine.

**Want to try it without Docker?** Open [web/index.html](../web/index.html) from your local copy. Pick a probe, inspect the response and propose a fix. The offline demo branches through two recorded synthetic sessions. You can also import a saved report in this tab.

![The offline demo offers six probes for the same failed order.](desk.png)

## Choose another incident

Run `./bgc list` on the host. Use `./bgc start prices --web` to investigate stale prices in a browser. Substitute another ID below for your next shift.

| ID | Signal | What recovery must demonstrate |
| --- | --- | --- |
| `checkout` | A proxy returns 502 | Five distinct orders round-trip and saved settings work on a fresh start. |
| `rates` | Shipping quotes return 503 | The north region works and only the owner can read its settings. |
| `stock` | The warehouse cannot reserve an item | Read all five reservations after later writes. Keep the neighbour listening on 8082 and verify both services after restart. |
| `space` | Storage stays full after cleanup | Exports have room and new audit entries remain visible. |
| `events` | The collector is under pressure | Keep the original process below 20 open descriptors and at most 240 KiB of retained buffers between batches. Deliver all thirty new IDs. |
| `delivery` | One order ships twice | Retries produce one shipment and distinct orders still ship. |
| `uploads` | A valid form fails with 413 or 504 | Compare the received byte count with the encoded size. Read back 1,024 bytes and reject oversized forms without storing them. |
| `queue` | A label printer refuses new jobs | Earlier work survives, new jobs queue and access stays private. |
| `prices` | The storefront shows yesterday's price with HTTP 200 | The next read is fresh and repeated reads still use the cache. |
| `returns` | Support gets a 502 registering returns | A third cause. Explain which observation rules out the previous two. |
| `rollout` | Every fourth order fails | Each of four replicas handles two orders. Check creation and readback after a fresh start too. |
| `papers` | An invoice is missing | Accepted invoices arrive once with the correct page count even after worker interruptions. |
| `coupon` | A discount ends an hour early | Both stores honor the advertised local date through the last second of the day. |
| `alerts` | No page for a sustained outage | Trigger on minute three at or above 5%, ignore short spikes, verify one local acknowledgement per opening and clear, then test a new episode. |
| `latency` | An empty performance report | Recover the successful order count and the nearest-rank p95 from this shift’s original log. |
| `retries` | Nine calls for one quote | Bound retries, recover temporary reads and avoid duplicating a write when the response is lost. |
| `probes` | Database trouble restarts the API | Distinguish readiness from liveness during startup, a dependency outage, a hang and recovery. Run `http 8080/probes` to list valid `state` values. |
| `deploy` | A release disappears | Honour the latest intent per environment, including rollback. Match the bytes of the running artifact to the intended build. |
| `ledger` | Payments cannot be read | Serve every confirmed entry from a separate SQLite copy while keeping the source evidence intact. |
| `receipt` | Two shipments after a restart | Preserve the first receipt and ship once across a worker restart. Honour a second order for the same item. |
| `billing` | The API bill is too high | Charge each event once at the price in effect when it occurred. Keep separate calls to the same API. |
| `drain` | Orders stall during an update | Finish accepted work and route new calls to the returning worker only when ready. |
| `backlog` | The queue stays full | Drain two bursts, delivering each accepted ID once with at most four jobs in flight. |
| `clients` | Older clients fail to connect | Support both documented trust stores and hostnames. Reject unrelated roots and unknown names. |
| `cutover` | The old release serves new calls | Compare fresh DNS and reused connections at ticks 3 and 9. New calls reach green and earlier work on blue finishes. |
| `storage` | Writes fail with free space | Write three exports under an eight-file limit, preserving both pending files byte for byte. |
| `writers` | Concurrent writes stall | Commit both increments exactly once, close the first transaction and allow another write. |
| `profile` | A profile update disappears | Show each writer their own change immediately. Keep unrelated and caught-up reads on the replica. |
| `report` | Latency improves as complaints grow | Measure nearest-rank p95 for timed successes, the overall error rate and missing durations. |
| `canary` | A release hurts a small group | Halt promotion at 5% errors on the new version, counting timeouts. Keep stable traffic serving and allow healthy releases. |
| `rollback` | Updates vanish after rollback | Both API versions read each saved name. Preferences survive concurrent edits and rollback. |
| `storefront` | The shopper sees another cart | Check both visit orders, update the first cart, keep two cache hits and return no items for an unknown shop. |
| `blindspot` | A dashboard goes quiet during an outage | Track failed requests, distinguish one late interval from sustained loss and page again after recovery. |
| `digest` | The scheduled shift summary is empty | Match the IDs and totals of both shifts in a clean process. Preserve the journal and survive a rerun. |
| `flush` | Events vanish at shutdown | Persist three accepted IDs at either stop point. Reject late work and handle retries in a fresh process without duplicates. |
| `oom` | A packing worker restarts | Identify the first victim from pre-restart PID and memory samples. Keep six jobs within the limit. |
| `readonly` | A paid export stalls | Compare read-only mode, free blocks, writer and quota across four model volumes. Preserve old orders. |
| `slo` | App checkout misses the target | Compute whole budgets per client. Include slow successes and keep the boundary quiet. |
| `tfplan` | A rename can replace a volume | Review both plan models, keep volume identity, data and an empty second diff after a late order. |
| `slowquery` | A lookup scans the order archive | Use indexed SQLite search for exact references. Keep both matches and find a new row after insertion. |
| `regression` | One of twelve builds broke checkout | Prove the adjacent last pass and first failure in at most four comparisons. |
| `artifact` | Production runs a different file from CI | Match the tested binary, block promotion on a failed smoke test and preserve staging. |
| `pipeline` | A release exceeds its build window | Finish within eleven ticks on two runners. Keep the gates, block red builds and honour a changed lock file. |
| `backup` | The ZIP opens but payments are missing | Replay confirmed operations exactly once in a separate directory. Keep the source archive unchanged. |
| `zombies` | Workers finish but process slots stay occupied | Collect all seven exit statuses in two batches, including failures. |
| `starvation` | Batch jobs crowd out interactive calls | Bound API wait to one tick and finish both queues in order without dropping work. |
| `inference` | AI summaries exceed budget | Retain the measured signal and source within 800 ms and 12 credits per summary. |
| `evals` | A weaker model passed review | Require four distinct examples and 75% success per language. Allow qualifying releases. |
| `modelgate` | A model rollout hurt one language | Protect requests across the switch. [Inspect the canary](#inspect-a-model-canary) and keep healthy candidates moving. |
| `copilot` | AI suggests an unsupported action | Withhold unsupported advice, allow verified diagnostics and require human approval for justified changes. |

All 50 built-in incidents have two possible causes. For a repeatable draw use `./bgc start inference --seed monday`. An unseeded fresh start can repeat a previous draw. To switch causes after saving your work, run `./bgc reset inference --shuffle`, then `./bgc shell inference --web`.

Each new `latency` or `ledger` attempt draws fresh data. You may recognise the incident and still need to measure it again. The [interview guide](INTERVIEW.md) suggests follow-up questions for On-call signals and Safe releases. See [learning design](LEARNING.md) for all 50 incidents.

The desk identifies checks repeated after a fresh start. Rates, queue, events and space focus on the live service. Rates and queue also validate saved settings. An open prerequisite can leave the cold test pending. A fresh start proves that a new operation works with saved configuration. This test does not migrate historical data.

## Save, resume or start over

**My progress** shows your recent browser attempts. The first successful measurement stays in the history even if you later break the live service again. The current desk always uses the latest valid measurement. Reopening the same attempt restores its step. A reset begins a new attempt.

**Containers** shows the four slots in this catalogue session. For the active lab, **Pause** closes your shell and freezes the container. A paused lab still occupies its slot and uses RAM. **Temporary files are lost when Docker shuts down, even on pause.** To free a slot, save your evidence, choose **Delete**, confirm, close the panel and retry the launch.

After recovery, **Try independently** creates a replay in a second slot. **Resume replay** returns to it. Labs with two causes use the other failure on the first replay. The panel requires you to delete the replay before the original. For host commands, use the replay’s exact `--session rep-…` from the launcher. If you reset or stop the original from the host, look up its earlier replay with `./bgc status`.

By default, the panel controls only the current session. Start `./bgc --web --all-sessions` to manage other local sessions too. To open another session’s shell, launch its own catalogue with `./bgc --web --session night`, replacing `night` with its name. To change the prefix of an idle container from `breakfix-` to `bgc-`, select **Use bgc-** or run `./bgc rename checkout`.

Use **Skill map** or `./bgc progress` for results by topic or lab. Add `--session NAME` to inspect another practice record. To start fresh in the same session, close the launcher, export your work, stop its labs and run `./bgc progress --clear`. Confirmation archives the practice record in `reports/`.

An **Older build** message means that the lab was created with different source files. Use the matching project copy to export it. Start in a different session to keep it intact.

When you type `exit` in Bash, `./bgc --web` tries to pause the active lab as the catalogue closes. A direct launch such as `./bgc start checkout --web` leaves it running. Check `./bgc status` on the host. Use `./bgc pause checkout` once the shell closes, or `./bgc shell checkout --web` to resume and open Bash.

For a paused lab, run `./bgc unpause checkout` before exporting, checking or reading logs. This resumes the service without opening Bash. Use `./bgc logs checkout` or `./bgc timeline checkout --follow` in another terminal. Ctrl-C stops the feed.

**Export before reset, stop or Docker shutdown. Temporary files will be lost.** Export runs a new check and saves a JSON report in `./reports/` even when the incident remains open. Reports include notes and log tails. Use synthetic data and keep them local.

```sh
./bgc export checkout
./bgc stop checkout
```

To retry instead, run `./bgc reset checkout` and rejoin with `./bgc`. A regular reset preserves the cause. Add `--shuffle` to switch to the other failure. Both reset and stop ask for confirmation. Use `--session night-2` on each command for a separate attempt.

## Evaluate a candidate release

Run these checks on the host without Docker. The first example qualifies. The second returns 1 because one language misses the quality and latency targets.

```sh
./bgc evaluate examples/accepted.jsonl --require en --require ru
./bgc evaluate examples/blocked.jsonl --require en --require ru --json
```

Supply one labelled observation per line using exactly the fields in the examples. The evaluator checks every observed and required group (`slice`). Within a group, identical copies of the same `sample` count once. Conflicting copies are invalid. The defaults are `--min-samples 4 --quality 75 --p95-ms 800 --mean-cost-micros 12000`. Quality uses the percentage of `passed` labels. Cost is the mean in millionths of your billing unit. The nearest-rank latency includes every unique trial. Exit codes are 0 for pass, 1 for hold and 2 for invalid input or usage. This command consumes existing labels and makes no model calls.

For [paired release evaluation](EVALUATION.md), add `--baseline examples/baseline.jsonl`. Both sides must contain identical sample IDs per group. Policy applies to each group even if overall quality stays constant.

## Follow a dispatch

Start **On-call** in `./bgc --web`. Use `handoff` to inspect the eight synthetic IDs. A gateway write is confirmed through a read and a direct match on a single replica. Every replica must own two writes. **Map → Trace an order** shows what was observed for each order. Click a port to cycle through its orders.

The on-call clock uses fixed dispatch windows. Draining a worker has room for three. Limiting retries has room for five. The host passes only the remaining positions and the batch number into the next isolated lab. Each remaining ID drives its own queue or warehouse experiment. Suffixes distinguish subrequests and a second purchase. An unsuccessful check can show provisional outcomes, but cannot transfer the queue. Rerunning the check starts the same window again. The terminal, configuration and working files stay with their original sandbox.

Use **Shift review** to inspect the chronology. The portable **On call** exercise replays the same two branches from fixed numeric captures. It awards no practice credit.

## Replay checkout traffic

In the `checkout` Bash session, run `wave`. This sends 12 sequential pairs through the local proxy on port 8080. Two orders arrive 600 ms apart, followed by another 600 ms wait, eight immediate pairs, a 1.2 second pause and two final orders 600 ms apart. Every order gets an independent read, including writes without a confirmed response. Select a bar in **Load** to compare HTTP codes and elapsed times. A matching body is required for each operation. The p95 is the nearest-rank duration across complete pairs including failed attempts. With only 12 observations it is the slowest pair.

Use `wave steady` for 250 ms waits and `wave ramp` for a decreasing delay from 500 to 25 ms. All profiles use the same twelve sequential pairs. Goodput is the number of confirmed orders divided by total elapsed seconds including pacing. The first complete run of each profile stays in the page for comparison. **Use as baseline** replaces it. Interrupted runs never replace the baseline. This is a fixed client workload and does not establish a saturation limit. The metrics chart marks recent actions in UTC over the same 30-second window.

A slow machine may report a higher p95. The timing never awards credit. Use `check` for the independent recovery test. Ctrl-C interrupts the run and preserves its partial sample. Each new run replaces the previous chart.

## Inspect a model canary

Start `./bgc start modelgate --web`. **Rollout** displays your most recent replay. Choose a scenario, insert the command at an empty prompt and press Enter. The evaluation uses synthetic labels and costs. The service keeps track of actual requests across the three phases of the replay. Use the same ID and state to advance one run.

```sh
http POST 8080/modelgate '{"id":"batch-1","state":"burst","phase":"open"}'
http POST 8080/modelgate '{"id":"batch-1","state":"burst","phase":"decide"}'
http POST 8080/modelgate '{"id":"batch-1","state":"burst","phase":"finish"}'
```

In an interactive terminal each column shows correct answers out of the total and the mean cost per request in millionths. Append `| cat` for the original JSON body. Count distinct completions. Which requests were already served, which were in flight and which arrived after the decision? Repeat the final command to check for duplicate delivery. Start another replay with a fresh ID. The service retains up to 64 staged runs in memory and evicts finished ones first. A full single-command replay leaves these runs alone. The button above the panel returns to the service verification. A check does not overwrite your experiment.

## Create an HTTP admission lab

Start in the original project directory. Choose a new filename and destination. After the first command, edit the bilingual ticket, initial limits and expected decisions in the JSON file.

```sh
./bgc lab init import.json
./bgc lab validate import.json
./bgc lab build import.json my-trainer
cd my-trainer
./bgc start studio --web
```

Specify one to five inclusive integer limits and three to sixteen named trials. Each trial supplies all inputs and an expected decision. Include both allowed and denied requests. The first trial must expose a failure. Validation checks that one set of limits could meet every expectation. Building writes a standalone copy. From that directory, use `./bgc shell studio --web` to resume or `./bgc stop studio` to discard the attempt.

## Automation

Interactive starts handle preparation. For detached runs, preload the pinned base and build first.

```sh
docker pull python:3.13-slim-bookworm@sha256:73aa5faee130c60da030e105ec971ccf57473fbd22ce73bd6fc9ba99a40b838d
./bgc build
./bgc doctor
./bgc start checkout --detach --session demo
./bgc check checkout --json --session demo
./bgc stop checkout --session demo --yes
```

A fresh incident returns **1**. Allow for that status in scripts so cleanup still runs. Check and export return **0** for recovery and **2** for a usage or environment error. Interrupted host commands return 130. In automation, `--yes` confirms loss of temporary data.

Run `make check` for portable tests or `make verify` for the full recovery matrix and terminal exercises. Maintainer tests contain spoilers.

The sandbox runs purpose-built services as a non-root user on a read-only image, with temporary storage, resource limits, no host mounts and isolated networking. Use a trusted local daemon. See [isolation and privacy](SECURITY.md), [learning design](LEARNING.md), [verification](VERIFY.md) and [sources and licenses](PROVENANCE.md).
