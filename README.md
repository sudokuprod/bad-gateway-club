![Breakfix — Linux incident practice](docs/cover.svg)

**Customers can’t place orders. The health check is green. Which service just answered?**

Breakfix puts you on call for 19 Linux incidents. Investigate in a real Bash shell, follow the request timeline and watch the service checks respond to your changes. Everything runs locally in Docker.

[Browse the labs](docs/catalogue.png) · [Field guide](docs/FIELD-GUIDE.md) · [How checks work](docs/LEARNING.md) · [MIT](LICENSE)

## Start your first shift

On macOS or Linux, start Docker. You’ll need Python 3.11+, the Docker CLI and a local Linux engine on a Unix socket.

```sh
git clone https://github.com/sudokuprod/breakfix.git
cd breakfix
./breakfix --web
```

Prefer a terminal? Run `./breakfix` for Checkout or `./breakfix start checkout --session night` to keep a separate attempt. Use the same `--session night` when you export or stop it.

For the browser, keep the launcher open. It asks before pulling the [pinned Python image](docs/FIELD-GUIDE.md#automation) if it’s missing, then builds the lab. Using the [ZIP](https://github.com/sudokuprod/breakfix/archive/refs/heads/main.zip)? Extract it, open its folder and run `python3 breakfix --web`.

Choose **First shift**, leave **Guided** on and start **Checkout returns 502**. The interface starts in English. Switch to **RU** at any time. Commands, logs and terminal output stay as they are.

![Step two in a live Checkout lab. Bash shows a 502 for orders and a 200 for health. The timeline groups both probes on the right.](docs/guided.png)

## Read the evidence

1. **Reproduce the symptom.** Click **Insert** to put `http 8080/orders` at the prompt. Press Enter to run it. Look at the first line of the response.
2. **Change one thing.** Choose **Next step** and run `http 8080/health`. Same port, different path. Read the service name in the response. What does its 200 actually prove?
3. **Follow a request.** Compare timestamps in `logs`. Use **Look closer** for a question about the output. Type `guide` for editing tools and `check` to measure the customer experience.

At the last step, choose **I’m stuck**. Ask how to use a tool, what to look for after a change or how to investigate a failed check. The examples use unrelated files. You decide what to change. **Independent** hides the steps and keeps the same shell.

### Practice a skill twice

Open **All labs** to choose a path. Guidance fades across three exercises. The middle ticket lets you reveal each command when you need it. The final ticket opens in Independent mode. Help remains available from the toolbar.

| Path | What you will practice |
| --- | --- |
| **First shift** | Investigate a 502, compare small and large uploads, then handle the same 502 with a different cause in a separate lab. |
| **Lost replies** | Follow a return, a repeated shipment and an invoice that goes missing between acceptance and delivery. |
| **Edge cases** | Test a missing endpoint, an early coupon expiry and a service that fails every fourth request. |
| **On-call signals** | Replay an alert, reconstruct p95 from a fresh access log and explain nine upstream calls for one request. |
| **Safe releases** | Test a worker during an outage, replay overlapping deployments and recover a payment ledger from real SQLite snapshots. |

### Practice for an interview

Try `./breakfix start ledger --web`. The payments API fails and finance has three snapshots. What evidence would you trust before putting a copy back in service?

Start in **Independent** mode. Say which two explanations fit the ticket and what you expect from one probe. Use `note` in Bash to record your prediction. After recovery, open **Debrief** and explain one remaining risk. The checker measures behaviour. A partner can use the [interview guide](docs/INTERVIEW.md) to review your reasoning.

**My progress** separates a successful service check from use of guidance. The last 48 browser attempts stay in a private local journal per session. **Try independently** preserves your original files and opens a separate replay after recovery. After the second Checkout recovery, open **Debrief** to compare the two log signatures. See [attempt history and cleanup](docs/FIELD-GUIDE.md#save-resume-or-start-over).

### What counts as fixed?

After relevant edits or reloads, Breakfix sends fresh traffic when Bash returns to the prompt. For Checkout, five different orders must survive creation and readback. A fresh pair of processes must also handle an order using the saved settings. Run `check` to measure the service yourself. Once a check finishes, `check --details` shows that result without sending new traffic.

## Pick another incident

| Level | Try investigating |
| --- | --- |
| Beginner | Checkout failures, missing shipping quotes, unreachable stock, rejected uploads |
| Intermediate | A stalled print queue, a full disk after cleanup, stale prices behind a 200, early coupon expiry, missed alerts, an empty p95 report, API restarts |
| Advanced | A growing file count, duplicate shipments, another 502 on returns, intermittent order failures, missing invoices, retry amplification, overlapping deployments, ledger recovery |

Open **All labs** to choose a new ticket. Save your changes before switching. The current shell closes and its container keeps running. See the [19 recovery targets](docs/FIELD-GUIDE.md#choose-another-incident).

## Leave the lab

Type `exit` in Bash. On your host, list running sessions, optionally save a report and stop the lab. Replace `checkout` with your lab ID. Stopping discards temporary files. Replays use a separate `rep-…` session. Use the exact `--session` shown in the launcher to export or stop one.

```sh
./breakfix status
./breakfix export checkout
./breakfix stop checkout
```

Keep session links and reports private. Use synthetic data only. The lab runs without host mounts or external networking. See [isolation and privacy](docs/SECURITY.md).

### More ways to practice

- Use `./breakfix list` to see lab IDs and `./breakfix start uploads` to practice another incident.
- Want a preview without Docker? Open [web/index.html](web/index.html) from your local copy to explore two recorded incidents.
- Building a lab? Read [Contributing](CONTRIBUTING.md) and [Verification](docs/VERIFY.md). The maintainer tests include solutions.

[MIT License](LICENSE) © 2026 sudokuprod · [Third-party notices](docs/PROVENANCE.md)
