![Bad Gateway Club — the same port returns 502 for orders and 200 for health](docs/cover.svg)

**English** · [Русский](README.ru.md) · [Lab catalogue](docs/catalogue.png) · [Interview guide](docs/INTERVIEW.md) · [How checks work](docs/LEARNING.md) · [Roadmap](ROADMAP.md)

# Interactive DevOps training

**Bad Gateway Club** is a local DevOps trainer with **50 Linux labs and 100 incident variants**. Diagnose HTTP failures, recover SQLite data, investigate release regressions and evaluate the cost and quality of AI services.

Each lab runs in its own Docker container. Work in a browser-based Bash terminal alongside live metrics, an evolving service map and a timeline. Optional guidance helps you interpret each observation. Automated checks send new requests and verify the outcome for customers, including what happens after a retry or a restart.

## Try a lab without Docker

For the complete collection, run `python3 -B showcase.py` in the project folder. Open `out/showcase/index.html`. This single file includes 100 recordings with four probes each. Append `#lab=artifact` to investigate a release. Use the evidence to explain the mismatch, choose a repair and compare the result with the alternative. You can share the file with a colleague who only has a browser.

In that file, open **On call** or append `#watch`. Select one of eight orders and inspect the replica that confirmed it. Drain a worker or limit retries. Follow the remaining queue to dispatch. **Shift review** shows the consequences. **Interviewer** lets you select sections for a standalone HTML brief.

Open [web/index.html](web/index.html) in a browser from your local copy of the project. **Compare responses** puts the order failure next to the health check. Follow the proxy log, propose a change and try the other recording with the same symptom. Both branches use synthetic Linux sessions.

For a second exercise, search for [the model evaluation lab](docs/LEARNING.md#paths-and-transfer) by typing `evals`. Decide whether two versions with the same overall score should ship. You can also inspect recorded checks for all 50 incidents. These exercises leave your local practice history untouched.

## Quick start

Start Docker on macOS or Linux. You’ll need Python 3.11+, the Docker CLI and a local Linux engine on a Unix socket.

```sh
git clone https://github.com/sudokuprod/bad-gateway-club.git
cd bad-gateway-club
./bgc --web
```

Keep the terminal open. Choose **First shift** → **Checkout returns 502** → **Start lab**. Leave **Guided** on for your first attempt. Switch to **RU** at any time. Commands and raw output stay in their original language.

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/guided.png">
  <img src="docs/first-shift.gif" alt="From the lab catalogue to Bash. Orders return 502, health returns 200. After the repair all five orders pass.">
</picture>

*Recorded in an earlier version of the local Docker lab. The repair is cut so you can work it out yourself.* [Still image](docs/guided.png)

<details>
<summary>First download, ZIP setup and terminal-only practice</summary>

If the [pinned Python image](docs/FIELD-GUIDE.md#automation) is missing, the launcher asks before pulling it. It then builds the lab locally.

To start from a [ZIP archive](https://github.com/sudokuprod/bad-gateway-club/archive/refs/heads/main.zip), extract the files, open the project folder and run `python3 bgc --web`.

Run `./bgc` for Checkout in your terminal, or `./bgc start checkout --session night` to keep a separate attempt. Use the same `--session night` when you export or stop it. The original `./breakfix` command still works.

</details>

## Diagnosing an HTTP 502 error

1. **Reproduce the error** — select **Insert** to put `http 8080/orders` at the prompt. Press Enter and check the HTTP status in the first line of the response.
2. **Compare endpoints** — select **Next step** and run `http 8080/health`. Check which service returned the response and whether the health check covers the failing operation.
3. **Trace the request** — compare timestamps in `logs`. Select **Look closer** for help interpreting the output. Run `guide` to see the available editing tools and `check` to test the order flow.

At the last step, choose **I’m stuck**. Ask how to use a tool, what to look for after a change or how to investigate a failed check. The examples use unrelated files. **Independent** hides the steps and keeps the same shell.

## Twenty practice paths

Use **All labs** to choose a path or filter by skill and level. Search for a symptom, an HTTP code or an incident ID in either language. Each preview lists three recovery conditions. On small screens open **Search and filters**. Nineteen paths have three exercises. AI engineering has four. Between the first and last tickets you can reveal each command when you need it. The final ticket opens in Independent mode. Help remains available from the toolbar.

| Path | What you will practice |
| --- | --- |
| **First shift** | Investigate a 502, compare small and large uploads, then handle the same 502 with a different cause in a separate lab. |
| **A quiet pager** | Reconstruct the first OOM, find missing measurements and calculate the app’s error budget. |
| **Protect paid orders** | Distinguish four write failures, compare two Terraform plans and reconcile a restored archive. |
| **Linux on call** | Restore access to a file and a queue, then recover disk space while services stay up. |
| **Can you trust a 200?** | Test a price update and a profile edit, then check whether the latency report covers the right traffic. |
| **Jobs and shutdown** | Compare shift summaries, track open files between batches and verify a worker shutdown. |
| **Storefront release** | Separate two carts, detect a blind spot in the dashboard and decide whether to promote the release. |
| **Lost replies** | Follow a return, a repeated shipment and an invoice that goes missing between acceptance and delivery. |
| **Edge cases** | Test a missing endpoint, an early coupon expiry and a service that fails every fourth request. |
| **On-call signals** | Replay an alert, reconstruct p95 from a fresh access log and explain nine upstream calls for one request. |
| **Safe releases** | Test a worker during an outage, replay overlapping deployments and recover a payment ledger from real SQLite snapshots. |
| **Data integrity** | Track an order across a restart, audit a bill and investigate blocked SQLite writes. |
| **Under load** | Retire a replica, drain a queue after a burst and decide whether to stop a canary. |
| **Infrastructure** | Investigate client trust, long-lived connections and file limits. |
| **Consistency** | Read a recent update, audit a latency report and protect data during a rollback. |
| **From CI to production** | Fit a build into its time budget, verify the running artifact and find the first broken release. |
| **Shared resources** | Distinguish retained memory from open files, collect exited children and limit queue wait. |
| **Database recovery** | Read a SQL plan, investigate a lock and reconcile restored payments with a journal. |
| **A chain of failures** | Resolve a port collision while keeping reservations, protect accepted events on shutdown and compare payment snapshots. |
| **AI engineering** | Control inference costs, compare languages, roll back a model safely and review an assistant’s advice. |

In `oom`, `readonly`, `slo` and `tfplan`, take a probe and open **Study**. Compare the recorded opening with its control. Memory events, volume state, traffic windows and resource changes use bounded fixtures. They require no host pressure, mount changes, cloud access or Terraform installation.

## Six ways to practice

**Academy** offers guidance as you investigate. **Practice** starts with a bare prompt. **Challenge** draws a ticket for an independent attempt. **On-call** links three isolated labs through your handoff and a decision about the release. **Review** offers 14 proposed changes across seven topics. Compare a change with the reference after each action and trim the sequence while keeping the failure visible. **Interview** gives you a place to record a prediction and prepare a one-minute handoff.

Open **Skill map** to find your next exercise across seven skill areas. After an investigation, select **Report** to review your observations and save a text file locally. Save your draft before leaving the page.

### Follow twelve orders through a burst

In `checkout` open **Load** and insert `wave` at an empty Bash prompt. Press Enter. The client sends two spaced orders, eight in quick succession and two more after a pause. Select any bar to compare the write with the read-back. Run it again after your change. Use `check` for the full recovery test.

Switch to `wave steady` for uniform spacing or `wave ramp` for decreasing pauses. Repeat a profile to compare confirmed orders per second and p95. The first complete run of each profile is its baseline while the page is open. Metrics marks edits, reloads and service checks.

During **On-call**, use `handoff` to see the eight order IDs or open **Map → Trace an order**. Each `check` sends local requests for the batch. The drain branch processes three and sends five to backlog. The retry branch processes five and sends three to the restarting warehouse worker. The cycle sizes are modelled. Actual service responses decide which orders are confirmed. Keep the same tab for the decision history.

![Twelve order pairs with the selected write and read-back in Bash](docs/wave.png)

### Compare the service before and after a change

Run `check`, open **Metrics** and select **Pin sample**. After a change, repeat the same requests. Compare throughput, request count, errors, p95 handling time, CPU and memory. The two 30-second windows can overlap. Wait for the overlap notice to clear if you need separate samples.

![The Bash terminal and a pinned sample compared with six current measurements](docs/comparison.png)

Open **Map**, select a service and compare two requests in **Logs**. **Back to map** returns to the selected node. The timeline also lets you compare two events. Automatic checks generate traffic and appear in the measurements.

[Live metrics](docs/metrics.png) · [Service map](docs/map.png) · [Field guide](docs/FIELD-GUIDE.md#work-in-the-browser)

### Practice a different cause

In **My progress → Skill map**, revisit an earlier ticket after recovering two other services. Keep the original container, running or paused, to try a different cause in a separate lab. After `receipt`, the map can also suggest `billing` to test the same skill in a different context.

### Interview preparation

Run `./bgc start ledger --web` to practice restoring a payments database from one of three SQLite snapshots. Explain how you would verify the data in each snapshot before choosing one.

For an independent attempt, turn off **Guided mode**. Describe two possible causes of the failure and choose a test that can distinguish between them. Record the expected result with `note` in Bash. After recovery, open **Debrief** and identify any remaining risks. The lab checks service behaviour. A partner can use the [interview guide](docs/INTERVIEW.md) to review your reasoning.

In the `./bgc --web` catalogue, **My progress** separates a successful service check from use of guidance. The last 48 browser attempts stay in a private local journal per session. **Try independently** preserves your original files and opens a separate replay after recovery. After the second Checkout recovery, open **Debrief** to compare the two log signatures. See [attempt history and cleanup](docs/FIELD-GUIDE.md#save-resume-or-start-over).

### Automated recovery checks

After relevant edits or reloads, the lab sends fresh traffic when Bash returns to the prompt. For Checkout, five different orders must survive creation and readback. A fresh pair of processes must also handle an order using the saved settings. Run `check` to measure the service yourself. Once a check finishes, `check --details` shows that result without sending new traffic.

Each lab has two possible causes. After a probe, you can explain your diagnosis. When the main request works, compare the opening observation with the latest result and look for unmet recovery conditions. **Try independently** preserves your work in the original lab. To discard an existing attempt and switch its cause from the host, use `./bgc reset receipt --shuffle` and rejoin with `./bgc shell receipt --web`. A regular reset keeps the cause.

## AI engineering in DevOps

Run `./bgc start inference --web` to investigate the cost and latency of AI summaries. Continue with `evals`, `modelgate` and `copilot`. All four labs use reproducible local traces. They require no API keys and never execute model suggestions. Some other labs model distributed behaviour, including replica lag and client trust. The [field guide](docs/FIELD-GUIDE.md#choose-another-incident) describes each target.

Run `./bgc start modelgate --web` and open **Rollout**. The first replay scores 7/8 on both versions. Compare languages and follow requests already in the queue. Try a change that affects price alone, then a different sample set. Will the next request still reach the right version?

![Canary rollout with paired scores, mean cost and completed requests](docs/rollout.png)

Check labelled measurements from two releases on the same examples. Both files below score **7/8 overall**, but the candidate loses accuracy on English requests. Its p95 latency and cost also rise for that group. The first command passes the absolute budgets. The second catches the regression and returns exit code 1.

```sh
./bgc evaluate examples/regressed.jsonl --require en --require ru
./bgc evaluate examples/regressed.jsonl --baseline examples/baseline.jsonl --require en --require ru --json
```

[Compare AI releases in CI](docs/EVALUATION.md) · [Create an HTTP lab from JSON](docs/FIELD-GUIDE.md#create-an-http-admission-lab) · [Roadmap](ROADMAP.md)

## Labs by difficulty

| Level | Search by incident ID |
| --- | --- |
| Beginner · 5 | `checkout`, `rates`, `stock`, `uploads`, `digest` |
| Intermediate · 23 | `queue`, `space`, `prices`, `coupon`, `alerts`, `latency`, `probes`, `billing`, `clients`, `cutover`, `storage`, `profile`, `report`, `storefront`, `slowquery`, `regression`, `artifact`, `pipeline`, `zombies`, `starvation`, `readonly`, `inference`, `evals` |
| Advanced · 22 | `retries`, `deploy`, `ledger`, `events`, `delivery`, `rollout`, `papers`, `returns`, `receipt`, `drain`, `backlog`, `writers`, `canary`, `rollback`, `blindspot`, `flush`, `backup`, `copilot`, `modelgate`, `slo`, `oom`, `tfplan` |

Open **All labs** to choose a new ticket. See the [50 recovery targets](docs/FIELD-GUIDE.md#choose-another-incident).

## Switching labs and saving your work

Save edits before switching labs. The catalogue closes the previous shell and pauses its container. In **All labs → Containers**, choose **Pause** to take a break or **Resume** to return to your files in a new shell. **A paused container still uses RAM. Its temporary files last only until Docker shuts down.**

Each catalogue session has **four slots**, including paused labs and independent replays. If the session is full, select **Delete** on a container you no longer need, confirm, then retry the launch. Delete a replay before its original. Browsing the catalogue and using **Review** take no slots.

Type `exit` in Bash to leave the lab. The catalogue launcher tries to pause it on exit. On your host, replace `checkout` with your lab ID. For a replay, add the exact `--session rep-…` shown by the launcher to commands that take a lab ID.

| Host command | Effect |
| --- | --- |
| `./bgc status` | List local containers and check which ones are paused. |
| `./bgc pause checkout` | Pause an idle lab and keep its files in memory. |
| `./bgc shell checkout` | Open Bash in this lab, resuming it from pause if needed. |
| `./bgc unpause checkout` | Resume a paused lab before exporting. |
| `./bgc export checkout` | Run a fresh check and save a report in `reports/`. |
| `./bgc stop checkout` | Like **Delete**, remove the container and its temporary files. |
| `./bgc rename checkout` | Change the legacy `breakfix-` prefix to `bgc-` without touching the files. |
| `./bgc --web --all-sessions` | Manage containers across local sessions from the catalogue. |

In a script, `./bgc stop checkout --session night --yes` confirms deletion of that attempt without a prompt. Check the ID and session name with `./bgc status` first.

Keep session links and reports private. Use synthetic data only. The lab runs without host mounts or external networking. See [isolation and privacy](docs/SECURITY.md).

### More ways to practice

- Use `./bgc list` to see lab IDs and `./bgc start uploads` to practice another incident.
- To contribute a lab, read [Contributing](CONTRIBUTING.md) and [Verification](docs/VERIFY.md). The maintainer tests include solutions.

[MIT License](LICENSE) © 2026 sudokuprod · [Third-party notices](docs/PROVENANCE.md)
