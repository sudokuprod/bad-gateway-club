![Breakfix — Linux incident practice](docs/cover.svg)

**Customers can’t place orders. The health check is green. Which service just answered?**

Breakfix puts you on call for ten Linux incidents. Investigate in a real Bash shell, follow the request timeline and watch the service checks respond to your changes. Everything runs locally in Docker.

[Browse the labs](docs/catalogue.png) · [Field guide](docs/FIELD-GUIDE.md) · [How checks work](docs/LEARNING.md) · [MIT](LICENSE)

## Start your first shift

On macOS or Linux, start Docker. You’ll need Python 3.11+, the Docker CLI and a local Linux engine on a Unix socket.

```sh
git clone https://github.com/sudokuprod/breakfix.git
cd breakfix
./breakfix --web
```

Keep the launcher open. It asks before pulling the [pinned Python image](docs/FIELD-GUIDE.md#automation) if it’s missing, then builds the lab. Using the [ZIP](https://github.com/sudokuprod/breakfix/archive/refs/heads/main.zip)? Extract it, open its folder and run `python3 breakfix --web`.

In the browser, leave **Guided** on, select **Checkout returns 502** and click **Start lab**. The interface starts in English. Switch to **RU** at any time. Commands, logs and terminal output stay as they are.

![Step two in a live Checkout lab. Bash shows a 502 for orders and a 200 for health. The timeline groups both probes on the right.](docs/guided.png)

## Read the evidence

1. **Reproduce the symptom.** Click **Insert** to put `http 8080/orders` at the prompt. Press Enter to run it. Look at the first line of the response.
2. **Change one thing.** Choose **Next step** and run `http 8080/health`. Same port, different path. Read the service name in the response. What does its 200 actually prove?
3. **Follow a request.** Compare timestamps in `logs`. Use **Look closer** for a question about the output. Type `guide` for editing tools and `check` to measure the customer experience.

You decide what to change. **Independent** hides the steps and keeps the same shell. On your next attempt the same 502 can have a different cause.

### What counts as fixed?

After relevant edits or reloads, Breakfix sends fresh traffic when Bash returns to the prompt. For Checkout, five different orders must survive creation and readback. A fresh pair of processes must also handle an order using the saved settings. You can inspect the last result with `check --details`.

## Pick another incident

| Level | Try investigating |
| --- | --- |
| Beginner | Checkout failures, missing shipping quotes, unreachable stock, rejected uploads |
| Intermediate | A stalled print queue, a full disk after cleanup, stale prices behind a 200 |
| Advanced | A growing file count, duplicate shipments, another 502 on returns |

Open **All labs** to choose a new ticket. Save your changes before switching. The current shell closes and its container keeps running. See the [ten recovery targets](docs/FIELD-GUIDE.md#choose-another-incident).

## Leave the lab

Type `exit` in Bash. On your host, list running sessions, optionally save a report and stop the lab. Replace `checkout` with your lab ID. Stopping discards temporary files.

```sh
./breakfix status
./breakfix export checkout
./breakfix stop checkout
```

Keep session links and reports private. Use synthetic data only. The lab runs without host mounts or external networking. See [isolation and privacy](docs/SECURITY.md).

### More ways to practice

- Prefer the terminal? Run `./breakfix` for Checkout. Use `./breakfix list` to see lab IDs and `./breakfix start uploads` to practice another incident.
- Want a preview without Docker? Open [web/index.html](web/index.html) from your local copy to explore two recorded incidents.
- Building a lab? Read [Contributing](CONTRIBUTING.md) and [Verification](docs/VERIFY.md). The maintainer tests include solutions.

[MIT License](LICENSE) © 2026 sudokuprod · [Third-party notices](docs/PROVENANCE.md)
