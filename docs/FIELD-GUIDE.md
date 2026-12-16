# Bad Gateway Club field guide

[Quick start](../README.md) · [Labs](#choose-another-incident) · [Session controls](#save-resume-or-start-over) · [Automation](#automation)

## Your first investigation

Leave the launcher open. In the [catalogue](catalogue.png), select **Checkout returns 502** and choose **Start lab**. Choose **Resume lab** to continue a running attempt. On a new attempt the launcher confirms the initial symptom before it hands you a shell. Use the arrow keys to move between incidents and Enter to preview a selection. Only the launch button opens Bash.

**Guided** gives you four observations to make and a fifth step to test your explanation. Click **Look closer** for a question about the current output. You can step back, skip ahead or switch to **Independent** without losing the shell. Only a service check can mark the incident as restored. Use **I’m stuck** on the last step for help with a tool, an unchanged symptom or an open check. **Keep open in Bash** pins the explanation. The title collapses the step so you can read more output.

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

For checkout, five different orders must survive creation and readback. The checker also starts fresh processes with the saved settings and sends another order on separate loopback sockets. A lucky response or an unsaved fix cannot carry the exercise.

[See the completed shift](workspace-restored.png) (includes the last repair command).

### Work in the browser

Choose **All labs** to browse the catalogue while keeping the current shell. Escape returns to that shell. Switching to a different incident closes this shell and its jobs. Save any edits first. Files and timeline stay in the original running container. To free its resources, export your work and stop that incident on the host. A direct command such as `./bgc start prices --web` skips the catalogue and stays on that incident.

Use Tab for Bash completion and the arrow keys for command history. Ctrl-C interrupts the current job. Shift-Tab moves focus to the toolbar. Expand the terminal for long logs and press Escape to return. You can scroll the timeline independently. On a narrow screen, use the jump links above the terminal.

Only one tab can control this terminal. Refreshing the page rejoins the same shell for up to 45 seconds after disconnection. The launcher retains up to 128 KiB of recent terminal output in memory for reconnects. A command may continue running during that time. Keep the link private and use synthetic data only. Type `exit` in Bash or press Ctrl-C in the host launcher to close the connection promptly. Reopen the session with `./bgc --web`.

## Other ways to practice

| Command | Where to work |
| --- | --- |
| `./bgc --web` | [Choose a lab](catalogue.png), then use [Bash, timeline and checks](workspace.png) in one tab. |
| `./bgc` | [Terminal workspace](checkout.png) with pinned activity and [automatic checks](restored.png). |
| `./bgc --watch` | Type in the host terminal and follow the [read-only desk](live.png) alongside it. |
| `./bgc shell checkout --plain` | Rejoin a running attempt with classic Bash and manual checks. |

In the terminal workspace, use Ctrl-L to redraw the screen. Below 64 columns or 20 rows, in a dumb terminal or with `NO_COLOR=1`, you get a scrolling brief with automatic checks. The browser modes work on a local desktop. Never forward the port to another machine.

**Want to try it without Docker?** Open [web/index.html](../web/index.html) from your local copy. Pick a probe, inspect the response and propose a fix. The offline demo branches through two recorded synthetic sessions. You can also import a saved report in this tab.

![The offline demo offers six probes for the same failed order.](desk.png)

## Choose another incident

Run `./bgc list` on the host. Use `./bgc start prices --web` to investigate stale prices in a browser. Substitute another ID below for your next shift.

| ID | Signal | What recovery must demonstrate |
| --- | --- | --- |
| `checkout` | A proxy returns 502 | Five distinct orders round-trip and saved settings work on a fresh start. |
| `rates` | Shipping quotes return 503 | The north region works and only the owner can read its settings. |
| `stock` | Clients cannot connect | Reservations succeed at the original address with a single listener. |
| `space` | Storage stays full after cleanup | Exports have room and new audit entries remain visible. |
| `events` | Open file counts keep climbing | The collector stays below its limit and writes every event. |
| `delivery` | One order ships twice | Retries produce one shipment and distinct orders still ship. |
| `uploads` | Valid forms return 413 | A 1,024-byte form survives readback. Oversized bodies leave no record. |
| `queue` | A label printer refuses new jobs | Earlier work survives, new jobs queue and access stays private. |
| `prices` | The storefront shows yesterday's price with HTTP 200 | The next read is fresh and repeated reads still use the cache. |
| `returns` | Support gets a 502 registering returns | A third cause. Explain which observation rules out the previous two. |
| `rollout` | Every fourth order fails | Each of four replicas handles two orders. Check creation and readback after a fresh start too. |
| `papers` | An invoice is missing | Accepted invoices arrive once with the correct page count even after worker interruptions. |
| `coupon` | A discount ends an hour early | Both stores honor the advertised local date through the last second of the day. |
| `alerts` | No page for a sustained outage | Trigger on the third consecutive minute at or above 5%, ignore short spikes and clear promptly. |
| `latency` | An empty performance report | Recover the successful order count and the nearest-rank p95 from this shift’s original log. |
| `retries` | Nine calls for one quote | Bound retries, recover temporary reads and avoid duplicating a write when the response is lost. |
| `probes` | Database trouble restarts the API | Distinguish readiness from liveness during warmup, a dependency outage, a hang and recovery. |
| `deploy` | A release disappears | Honour the latest rollout intent per environment, including an explicit rollback. |
| `ledger` | Payments cannot be read | Serve every confirmed entry from a separate SQLite copy while keeping the source evidence intact. |

Each new `latency` or `ledger` attempt draws fresh data. You may recognise the incident and still need to measure it again. The [interview guide](INTERVIEW.md) suggests a follow-up question for each exercise.

The desk identifies checks repeated after a fresh start. Rates, queue, events and space focus on the live service. Rates and queue also validate saved settings. An open prerequisite can leave the cold test pending. A fresh start proves that a new operation works with saved configuration. This test does not migrate historical data.

For a repeatable checkout draw, start with `./bgc start checkout --seed monday`. An unseeded fresh start can repeat a previous draw. The checker measures service behavior. Your explanation of the evidence is part of the debrief.

## Save, resume or start over

**My progress** shows your recent browser attempts. The first successful measurement stays in the history even if you later break the live service again. The current desk always uses the latest valid measurement. Reopening the same attempt restores its step. A reset begins a new attempt.

To try again without overwriting work, choose **Try independently** in the catalogue after recovery. **Resume replay** returns to that separate attempt. Checkout selects the other failure on the first replay. The original and the replay each consume a running container. Return through the same `./bgc --web` session to keep the practice record together. If you reset or stop the original, its older replay stays available through `./bgc status` and the host CLI. To start another independent replay, stop its previous `rep-…` container after saving any evidence.

An **Older build** message means that the running lab was created with different source files. Use the matching project copy to export it. Start in a different session to keep it intact.

`exit` leaves the container running. From the host, use `./bgc status` to list sessions and `./bgc shell checkout --web` to rejoin one. You can also run `./bgc logs checkout` or `./bgc timeline checkout --follow` in another terminal. Ctrl-C stops the feed.

**Export before reset, stop or Docker shutdown. Temporary files will be lost.** Export runs a new check and saves a JSON report in `./reports/` even when the incident remains open. Reports include notes and log tails. Use synthetic data and keep them local.

```sh
./bgc export checkout
./bgc stop checkout
```

To retry instead, run `./bgc reset checkout` and rejoin with `./bgc`. Add `--shuffle` to reset to the other checkout failure. Both reset and stop ask for confirmation. Use `--session night-2` on each command for a separate attempt.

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
