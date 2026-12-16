![Bad Gateway Club — the same port returns 502 for orders and 200 for health](docs/cover.svg)

**English** · [Русский](README.ru.md) · [Lab catalogue](docs/catalogue.png) · [Interview guide](docs/INTERVIEW.md) · [How checks work](docs/LEARNING.md)

# Interactive DevOps training

**Bad Gateway Club** helps you practice diagnosing and fixing Linux service failures. The 19 hands-on labs range from tracing the cause of an HTTP 502 error to restoring a payments database from SQLite snapshots.

Each lab runs locally in an isolated Docker container. A browser-based Bash terminal lets you inspect logs, send requests and edit configuration files. Optional hints help you interpret the output. After you make changes, the lab automatically checks whether the service has recovered.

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

*Recorded in a local Docker lab. The repair is cut so you can work it out yourself.* [Still image](docs/guided.png)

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

## Five practice paths

Open **All labs** to choose a path. Guidance fades across three exercises. The middle ticket lets you reveal each command when you need it. The final ticket opens in Independent mode. Help remains available from the toolbar.

| Path | What you will practice |
| --- | --- |
| **First shift** | Investigate a 502, compare small and large uploads, then handle the same 502 with a different cause in a separate lab. |
| **Lost replies** | Follow a return, a repeated shipment and an invoice that goes missing between acceptance and delivery. |
| **Edge cases** | Test a missing endpoint, an early coupon expiry and a service that fails every fourth request. |
| **On-call signals** | Replay an alert, reconstruct p95 from a fresh access log and explain nine upstream calls for one request. |
| **Safe releases** | Test a worker during an outage, replay overlapping deployments and recover a payment ledger from real SQLite snapshots. |

### Interview preparation

Run `./bgc start ledger --web` to practice restoring a payments database from one of three SQLite snapshots. Explain how you would verify the data in each snapshot before choosing one.

For an independent attempt, turn off **Guided mode**. Describe two possible causes of the failure and choose a test that can distinguish between them. Record the expected result with `note` in Bash. After recovery, open **Debrief** and identify any remaining risks. The lab checks service behaviour. A partner can use the [interview guide](docs/INTERVIEW.md) to review your reasoning.

In the `./bgc --web` catalogue, **My progress** separates a successful service check from use of guidance. The last 48 browser attempts stay in a private local journal per session. **Try independently** preserves your original files and opens a separate replay after recovery. After the second Checkout recovery, open **Debrief** to compare the two log signatures. See [attempt history and cleanup](docs/FIELD-GUIDE.md#save-resume-or-start-over).

### Automated recovery checks

After relevant edits or reloads, the lab sends fresh traffic when Bash returns to the prompt. For Checkout, five different orders must survive creation and readback. A fresh pair of processes must also handle an order using the saved settings. Run `check` to measure the service yourself. Once a check finishes, `check --details` shows that result without sending new traffic.

## Labs by difficulty

| Level | Try investigating |
| --- | --- |
| Beginner | Checkout failures, missing shipping quotes, unreachable stock, rejected uploads |
| Intermediate | A stalled print queue, a full disk after cleanup, stale prices behind a 200, early coupon expiry, missed alerts, an empty p95 report, API restarts |
| Advanced | A growing file count, duplicate shipments, another 502 on returns, intermittent order failures, missing invoices, retry amplification, overlapping deployments, ledger recovery |

Open **All labs** to choose a new ticket. Save your changes before switching. The current shell closes and its container keeps running. See the [19 recovery targets](docs/FIELD-GUIDE.md#choose-another-incident).

## Saving a report and stopping a lab

Type `exit` in Bash. On your host, list running sessions, optionally save a report and stop the lab. Replace `checkout` with your lab ID. Stopping discards temporary files. Replays use a separate `rep-…` session. Use the exact `--session` shown in the launcher to export or stop one.

```sh
./bgc status
./bgc export checkout
./bgc stop checkout
```

Keep session links and reports private. Use synthetic data only. The lab runs without host mounts or external networking. See [isolation and privacy](docs/SECURITY.md).

### More ways to practice

- Use `./bgc list` to see lab IDs and `./bgc start uploads` to practice another incident.
- To preview the labs without Docker, open [web/index.html](web/index.html) from your local copy to explore two recorded incidents.
- To contribute a lab, read [Contributing](CONTRIBUTING.md) and [Verification](docs/VERIFY.md). The maintainer tests include solutions.

[MIT License](LICENSE) © 2026 sudokuprod · [Third-party notices](docs/PROVENANCE.md)
