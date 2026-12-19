# Reproduce the checks

Python 3.11+ and a local Docker Engine with Linux containers are required for the full suite. Fetch the exact [multi-architecture Python base](FIELD-GUIDE.md#automation) once. The registry pull needs a network. The build requires the base in the local image store and uses `--pull=false --network=none`. Some builder configurations can still contact a registry for metadata. No runtime network beyond loopback is needed.

Run `node tests/review.cjs` for the seven deterministic review models and all 14 patches. The Chrome suite `node tests/modes.cjs` also checks disabled-button contrast, review progress, retry after failed catalogue reads and preserving the selected mode across a launch failure.

## Local

```sh
make check
make verify
```

`make check` runs unit tests and the offline incident list without Docker. It needs Bash and a working Unix PTY. The background-job cleanup test runs only on Linux. `make verify` runs seven groups with the Python standard library, Docker and no desktop browser.

1. Run `make check`.
2. Build the image and exercise 100 variants across 50 incidents with `tests/verify.py`. Run each incident twice with different seeds. The checkout trial also records `checkoutWave` before and after a reset, with all 12 confirmed orders followed by 12 failures.
3. Exercise alternate routes, boundary sizes, changed settings, early review and journal rotation with `tests/regressions.py`.
4. Drive five real Bash sessions with `tests/terminal.py`. Two manual sessions cover pasted input, timeline updates, edits and reloads at 42 and 88 columns. Three automatic sessions cover checkout at 118 columns and after resize, queue permissions at 42 columns and Ctrl-C during an events check at 88 columns.
5. Run `tests/attached.py` against `--watch`. Verify read-only access, note redaction, absence of idle service traffic, recovery and shutdown.
6. Run `tests/desk.py` against `--web`. Connect a WebSocket client to the container PTY. Reject invalid credentials, wrong origins and a second controlling tab. Verify the non-root UID, resize, a foreground job interrupted with Ctrl-C (status 130) and reconnection with shell state intact. Edit a file, check that the saved change alone fails, reload the service and verify automatic recovery. Confirm that the listener closes after Bash exits, then remove the test session.
7. Run `tests/catalogue.py` with the browser shortcut. Verify selection before launch, rejection of invalid choices, key rotation, the active-tab guard, isolated files and a round trip between two real labs.

The live tests substitute the desktop opener and pass the private link through a pipe. By default the OS selects a loopback port. To use a reserved port, run `make verify BREAKFIX_TEST_PORT=8123`, replacing 8123 with your port. Each live test also accepts `--port N` when run individually.

Each variant in `out/verification.json` must record **1, 1, 0, 0, 1** for the initial failure, a rejected fix, recovery, repeat check and reset. For `check` and `export`, 0 means measured recovery, 1 means an open incident and 2 means a usage or environment error. A simulated unavailable socket exercises the error path without stopping Docker. The suite also checks concurrent sessions, duplicate names, unconfirmed deletion, a silent listener, exports and cleanup. An interactive shell's exit status describes the shell, so use `check` for the incident verdict.

A result is current only while its inputs match the ones measured. For small regular inputs (up to 128 KiB), the desk also checks content so an equal-length rewrite within a single filesystem tick invalidates a pass. Tests simulate identical timestamps during and after a measurement. Append-only activity from the checks themselves must not trigger more checks.

The two checkout variants must give identical briefs and plain first checks. Tests cross the repairs, exercise reset and shuffle, and verify that cached diagnostics send no traffic. For the other 49 labs, a regular reset must preserve the cause. The input values in ledger and latency can change. A shuffled reset changes the cause. The customer operation still fails, although stock and uploads can give different status codes. Checkout, returns, rates and stock reread earlier records with three concurrent clients after the live batch. All cases except rates, space, events and queue require fresh requests after a cold start from saved settings. The returns trial includes five successful live orders and a deliberately failed cold check.

By default the matrix runs sequentially. For a faster local run, set `BGC_VERIFY_JOBS=3` before `make verify`. The limit is four distinct incidents in parallel. Each pair of draws stays together and runs in order. The checkout comparison and evidence collection therefore use the same case history.

The matrix requires named counterexamples in 44 cases, including the four dispatch investigations. The first customer-facing measurement must recover while a named second measurement still fails. For all of these except queue, after recovery replace the saved configuration with the initial one while the running process retains the fix. Only the cold check should fail. Dedicated unit tests also cover altered logs, coordinated snapshot changes, invalid job payloads, stale responses and false reports of upstream work.

The test interventions stay under tests/. The image contains no repair fixtures. To refresh the static reader after a trusted full synthetic run, use `python3 -B tests/samples.py`. The generator uses the synthetic matrix, including validated probe output and two matching lines from each synthetic proxy log. It excludes user reports, notes and free-form logs.

## Offline evaluation and lab builder

The portable tests cover matched sample IDs, per-group regressions, duplicate samples, missing slices, threshold boundaries, malformed records, invalid admission rules and the contents of generated directories. To exercise the CLI directly, run the two commands separately. Expect exit 0 for the first example, then exit 1 for the second with a quality and latency failure in one slice.

```sh
./bgc evaluate examples/accepted.jsonl --require en --require ru --json
./bgc evaluate examples/blocked.jsonl --require en --require ru --json
```

Follow [Create an HTTP admission lab](FIELD-GUIDE.md#create-an-http-admission-lab) to exercise a generated lab with Docker. Check the initial failure, a partial change that repairs only the opening request and a recovery that handles both allowed and denied inputs. Repeat the check, reset the lab and confirm the original failure returns. Stop the generated session from its own directory.

## Optional guided practice checks

These checks use an existing Node.js installation to read the lesson files. Run them separately from `make verify`. Neither requires Chrome.

```sh
python3 -B tests/lessons.py --content-only
python3 -B tests/lessons.py
```

The first command checks all 50 English and Russian lessons without Docker. It checks the opening probe against each ticket, validates the other commands and scans the text for known repair instructions.

The second repeats those checks and needs the local lab image built by `make verify` or `./bgc build`. It runs four Bash diagnostics in each of 100 fresh containers, including both draws for every lab. Each of the 400 commands must produce the expected exit status and evidence. Each run checks the timeline, confirms that the original incident remains open and removes its container.

Once both suites pass, refresh the portable recordings and exercise the whole page.

```sh
python3 -B tests/samples.py --showcase
python3 -B tests/watch.py --refresh
python3 -B showcase.py
node tests/showcase.cjs
node tests/watch.cjs
```

The first command reads only the two synthetic outputs in `out/verification.json` and `out/synthetic.json`. The browser test checks both causes of every incident, the diagnostic probe, both repair choices, the interactive release search, full recovery, all three conditions, direct links, the AI exercise, small screens and accessibility. It flags unexpected requests.

The watch capture runs both branches with the same synthetic order IDs and three paired traffic profiles. Without `--refresh` the script writes only to `out/`. The standalone test checks the replica selector, queue handover, early repairs, restart evidence, private HTML and accessibility at narrow widths.

## Optional Chrome checks

Use an existing Node.js, Playwright and Chrome installation after the lab image is built.

```sh
python3 -B tests/desk.py --chrome
python3 -B tests/attached.py --chrome
python3 -B tests/catalogue.py --chrome
```

The first command runs the WebSocket exercise, then opens a direct lab in Chrome. It switches from Independent to Guided, checks that an inserted probe waits for Enter and compares the timeline and verdict with terminal output. It tests keyboard controls and layouts, records `out/desk-*.png` and measures time to visible recovery. The second command checks the read-only browser view. The third checks the Guided default in the catalogue, language changes during an unfinished command, step position after reload and switching between labs. It also checks both interview paths, a partial alert fix, automatic recovery and a SQLite comparison in real Bash. It then completes First shift in three real lab containers, checks the opposite draw, preserved files and historical outcome, and measures the final row and cursor at ten window and text sizes. Run just this part with `python3 -B tests/catalogue.py --practice`. The non-browser timings measure the HTTP snapshot. Browser rendering can add latency.

Run these browser checks separately for the diagnostics and practice formats.

```sh
python3 -B tests/desk.py --pulse
python3 -B tests/catalogue.py --on-call
BGC_BRANCH=retries python3 -B tests/catalogue.py --on-call
python3 -B tests/desk.py --investigations
python3 -B tests/catalogue.py --spaced
node tests/modes.cjs
```

The first checks live measurements, a pinned comparison, window overlap, session changes, growth of the map after a probe, filters, comparisons, language changes, redaction and disconnection. The second completes a three-case shift in Bash and checks its handoff, report, review and skill summary. The third completes three labs in Chrome, checks when the replay becomes available and confirms that the first repair fails in a separate attempt with a different cause. The last uses synthetic browser state without Docker to test all six formats, guidance, delayed practice, transfer and progress. To capture these screens, set `BGC_PULSE_OUTPUT` and `BGC_MODES_OUT` to existing output directories.

Run `python3 -B tests/desk.py --experiments` to exercise the checkout and model rollout panels in real Chrome sessions. The script verifies command insertion, per-order results, an interrupted rollout with a queued burst, a duplicate after a partial repair and a clean rollback. It checks column alignment, narrow screens and the offline state.

Run `python3 -B tests/containers.py --port N` on an unused loopback port to exercise the catalogue manager in Chrome with real Docker containers. The test checks a retained file after manual pause and switching, refuses a fifth lab, cancels and confirms deletion, retries the selected case, then verifies automatic pause on exit. Set `BGC_MODES_OUT` to an existing output directory to capture the synthetic states.

With axe-core installed, set `BREAKFIX_AXE=1` for the desk and catalogue checks to scan for accessibility issues. The separate `node tests/browser.cjs` check requires axe-core and exercises the offline demo, report imports and simulated live states. Its optional argument `http://127.0.0.1:PORT/` points to a static `preview.py` server. Never pass a private live URL on the command line. Bad Gateway Club serves its pinned browser assets locally. Learners need none of these test tools.

## Independent Linux acceptance

Use a separate native Linux x86_64 machine or runner with local Docker Engine, Python 3.11+ and the pinned amd64 base already loaded. Confirm the daemon is local and no emulation or Desktop is involved. Use a fresh directory, a trusted source archive and its independently supplied SHA-256. No Git checkout or Mac files are required.

The release archive comes from this command in a clean checkout.

```sh
git archive --prefix=bad-gateway-club/ --format=tar.gz HEAD > "bad-gateway-club-$(git rev-parse --short HEAD).tar.gz"
```

On the independent machine, set `ARCHIVE` to the archive filename and `SHA256` to its expected hash. Verify the archive before extraction.

```sh
printf '%s  %s\n' "$SHA256" "$ARCHIVE" | sha256sum -c - &&
tar -xzf "$ARCHIVE" &&
cd bad-gateway-club &&
python3 tests/linux.py --archive "../$ARCHIVE" --sha256 "$SHA256"
```

The runner validates the Git archive revision and every extracted path, file and executable bit. It checks system and daemon identity and runs seven groups without Chrome — unit tests, the recovery matrix, regression checks, terminal sessions, the read-only observer, the interactive WebSocket client and the catalogue. It also compares the running lab's architecture and kernel with the host and verifies the image ID against the matrix.

An x86_64 KVM guest can report a generic `QEMU Virtual CPU` model. For that model the runner requires both `systemd-detect-virt --vm` reporting `kvm` and `kvm-clock` in the kernel's available clocksources. Explicit TCG and Rosetta markers still stop the run. Guest observations help detect mistakes but cannot attest physical hardware.

Preserve out/linux.json and out/verification.json together with the archive hash and operator confirmation. A Desktop run, an emulated run or portable tests alone cannot close this gate.
