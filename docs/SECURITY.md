# Local trust boundary

Run trusted source with a local Linux Docker daemon. Treat the daemon, Docker CLI and the account that administers them as trusted. A privileged daemon operator can replace images and labels. Use a trusted desktop browser and extensions for live sessions. Do not run hostile workloads or enter real credentials. This is a single-user practice environment.

## Isolation

The client pins a local Unix socket for each invocation and passes arguments directly to Docker. An interactive start asks before pulling a missing Python base from Docker Hub and shows the exact digest. Detached starts require a built lab image. Verification requires a local copy of the base.

The standard build context contains 26 regular files from `lab/`. The Dockerfile copies 25 runtime files onto the pinned base and installs no packages. A generated admission lab includes one additional file, `recipe.json`. The CLI starts the inspected image by ID with pulls disabled.

The learner and services use UID and GID 10001. The root filesystem is read-only. Work and temporary storage are separate tmpfs mounts of 128 and 16 MiB, with nosuid, nodev and noexec. Limits are one CPU, 256 MiB of memory with the same swap ceiling, and 128 processes. All capabilities are dropped. New privileges are disabled. Networking is isolated with no published ports. No host paths, Docker socket, host namespaces or attached devices are requested.

The CLI checks labels, names, immutable IDs, build identity and sandbox settings before entering a session. Removal requires the selected session's ownership and ID even if the build has changed. A stopped service can invalidate the exercise. Reset creates a new container. An interrupted launch can leave a session for inspection. Use `./bgc status` and remove only the named attempt.

## Checks and privacy

Bash sends a numbered prompt signal over a local socket pair. The dashboard checks file metadata, bounded content digests for small regular inputs and recorded changes at the prompt. Edits and reloads can trigger automatic checks. Both automatic and manual checks send traffic, including writes, to the practice services. Use `--plain` for manual checks only.

Checks observe real services and resources. They run under the same UID as the learner. They are intended for an honest training session. They cannot certify the operator, resist a malicious participant or prove that a saved configuration will survive every future deployment.

Cold checks copy validated configuration files of at most 4 KiB each into a temporary directory on the container's own tmpfs. They start fresh service processes on a random loopback address in that container. The workers use a separate record store and have a hard lifetime limit. Ledger also copies a fixed set of regular, single-link files of at most 64 KiB each with symlink following disabled. The service deserializes a bounded SQLite image in memory, disables trusted schema and uses fixed read-only queries with length and execution limits. The Latency checker compares a bounded log file with the original synthetic draw. It never runs uploaded scripts. The check covers a fresh application start. It cannot establish persistence across host reboots.

Each `note` accepts up to 1,024 characters. The last 60 timeline events can include note excerpts of up to 180 characters, even after you edit `notes.md`. Manual HTTP observations retain only method, port, a known route family and status. Query strings, request bodies and identifiers are omitted from these summaries. Service log tails may contain paths. The seed can be inspected and is for reproducibility only.

Export runs a new check and reads the timeline, `notes.md` up to 64 KiB and the last 2 KiB of each named service log. The host creates a new mode-0600 file in reports/ and refuses a symlink directory. Do not publish reports or paste sensitive material into the shell.

## Browser access

| Mode | Access |
| --- | --- |
| Local `web/index.html` or `preview.py` | Offline demo and report viewer. The preview serves eleven fixed files on IPv4 loopback and has no access to Docker or the live lab. Imported reports render as text in the tab and carry no proof of authenticity. |
| `showcase.py` | One read-only page with synthetic lab captures and bundled fonts. It can be opened as a local file or served on IPv4 loopback. A content security policy restricts embedded scripts and styles by digest and disables connections. |
| `--watch` | Read-only checks and timeline. Type in the original terminal. The server has no terminal endpoint. |
| `--web` | An interactive Bash shell in the selected container, checks and timeline. Anyone with the live link and access to the listener can control this shell when it is available. |

Both live modes require an interactive launch. Each invocation binds a host listener to `127.0.0.1` and creates a fresh 128-bit key. Keep the link private. The key travels to the browser in the URL fragment. The interactive page hides that fragment and keeps the key in the current history entry for reloads. The original link may remain in browser or system history. Use the launcher locally and never forward the port or put a reverse proxy in front of it.

The listener verifies the exact Host and any Origin header, disables HTTP caching and grants no cross-origin access. `GET /state` requires the key as a bearer token. A background thread reads the verified container independently of HTTP requests. The snapshot contains the ticket ID, session name, status, timeline and latest valid check. Note text becomes “Note added”. Shell input, note files and log tails stay out of this snapshot. Reading it sends no service probes.

The portable build takes its fixed probes and public check rows from fresh test containers only. Never substitute personal exports or terminal history. The live desk receives a comparison choice only after a recorded probe or check. It receives a short opening observation once the primary check passes. The pager exercise uses a local socket pair with synthetic acknowledgements. It has no destination setting or external callback.

The interactive snapshot also carries bounded traffic and worker measurements. Each service retains up to 1,024 completion records on tmpfs with time, elapsed duration, status, method and a route code. The host validates the numeric fields, reconstructs fixed route families and exposes at most 64 recent entries across services. The graph covers up to 30 seconds at the primary service. Worker CPU time and resident pages come from the lab's process table. The read-only observer removes these measurements. The interactive desk can wait for a new snapshot by sending its last `X-BGC-Revision`. Terminal output activity wakes the sampler. Command text is never parsed for this purpose.

The `checkout` load run sends 24 fixed HTTP operations to the local proxy, with no external target or user-specified rate. Its temporary file contains only progress, status codes, elapsed times and comparisons of bodies. The model rollout inspector retains only named scenarios, grouped numeric scores and the position and status of each request. The host checks both schemas and ignores extra fields. Neither panel supplies the verification result.

**Save report** in the browser downloads a separate text file with the displayed summary, event categories, timestamps, handoff decisions and your own analysis. Your draft stays in the page until you download it or leave. Browser history state can include the current format and earlier handoff decisions and counts. Keep downloaded reports local.

In an on-call lab the host also validates a numeric projection of eight synthetic positions, bounded result codes and a five-digit batch number. An order ID consists of this number and its position. The host recomputes pending and completed counts. The visual trace is a practice aid within a user-controlled sandbox. Browser history can retain synthetic positions, event types, UTC times and passed check names through a handover. **Interviewer view** builds a separate static HTML document from the chosen summary sections. It excludes order IDs, session names, note contents, report drafts, shell commands and request bodies.

## Choosing an incident

The `--web` shortcut opens the catalogue for up to 30 minutes before the first selection. The CLI prepares the pinned image and selects the Docker endpoint and session name. A bearer-protected `GET /library` returns the last list of running, paused and unavailable cases, lab build identifiers for incompatible sessions, opaque attempt identifiers and recent practice history with per-case skill flags for that session. Reading the list and previewing an incident launch no containers.

The local `/choose` WebSocket accepts one authenticated message per connection. A launch takes the launch key and a known case ID with an optional fixed `:repeat` suffix. For the five dispatch cases the caller can also specify `shift: true`. The host selects the batch, checks the predecessor and rereads the current result. The request cannot name a batch, set a mask or submit observations. The host derives a separate session from the original container identity. It checks for a recorded recovery before starting a replay. The browser cannot supply a session, container ID or seed. The CLI serializes these selections. It checks for an existing session again, validates its ownership, identity and isolation, or starts the predefined sandbox and confirms the initial failure. An attached terminal must release its connection before the launcher can switch. Each switch issues a fresh key and closes the old worker. The current tab can restore a paused training mode and measured shift handoff by opaque attempt key. It never saves typed notes or shell output in navigation history. The catalogue allows up to four attempts per session including replays. A per-user advisory lock in the system temporary directory serializes catalogue actions. Separate CLI sessions are outside this limit. On switch or exit the launcher tries to pause the previous lab after closing its own Bash and sampler. Paused labs retain memory and temporary files until Docker stops. No automatic deletion runs.

The same socket permits a fixed set of management actions. Inventory issues opaque handles scoped to this view and refresh. Each mutation rechecks the full container ID, both supported names, labels, isolation profile and state. A live Docker exec blocks modification. To pause the current lab, its own tab first releases the terminal. Deletion needs a second single-use confirmation within 60 seconds. A primary with a linked replay cannot be removed here. The CLI flag `--all-sessions` extends the list and controls to other verified local BGC sessions, without granting access to their terminals. The daemon owner can still race or bypass these checks using Docker directly.

New names use `bgc-`. Legacy `breakfix-` names and existing ownership labels remain recognizable. A collision between aliases blocks access. Renaming a container keeps the ID and build unchanged. Older launchers can lose track of a renamed lab. Direct `start CASE --web`, `shell CASE --web` and `--watch` have no selection channel.

Each launcher pins its allowlisted UI assets for the life of the server. If lab sources change on disk, launch a new catalogue to use them. A transient metadata read or an empty initial timeline can be read once more. Automatic retries never issue a second container creation, baseline or terminal start. A failed selection is retried by the user. An existing attempt must match the verified identity before resuming.

## Browser preferences and guided steps

Review keeps up to 14 validated minimal examples in tab-scoped sessionStorage (exercise, patch and fixed action names). The browser can restore them on reload. It stores no user commands or Docker identifiers there. Exercise actions only update the local simulator.

The browser remembers a manual light or dark override in `breakfix_theme` until you switch back to the system appearance. It saves your language in `breakfix_lang` (`en` or `ru`) and practice mode in `breakfix_practice` (`guided` or `solo`). Both use local storage and, on `127.0.0.1`, SameSite Strict cookies with a one-year lifetime. The cookies carry preferences across ports. Other services on that address can read them. Access keys stay out of cookies and web storage.

The current step follows the attempt. The guide uses the ticket, redacted timeline and latest check. It never reads terminal input or output. **Insert** sends text to the active terminal at the cursor. Use it at an empty Bash prompt and review the line before pressing Enter. Some probes write synthetic data.

The interactive launcher stores the last 48 attempts per host session in `reports/.practice-*.json` (mode 0600). It records a hash of the container identity, case ID, opening and first recovery times, step number and flags for replay and assistance. Per-case skill summaries and a hash of the first known attempt can outlive those 48 rows. The local journal never stores terminal text, notes, bearer keys, raw Docker IDs or HTTP bodies. It is separate from the learner container and from report exports. If the journal is unavailable, practice continues in memory. To archive a record, close the launcher, export and stop the session's labs, then confirm `./bgc progress --session NAME --clear`. The archive stays in `reports/`. A local operator can modify this history. A history entry cannot override the live service verdict.

## Local evaluation and lab creation

The AI labs replay synthetic data. They make no calls to a model and execute no proposed actions. The host evaluator reads one regular JSONL file up to 4 MiB and accepts identifiers, a boolean label, latency and cost. Use synthetic identifiers. Output includes slice names. The evaluator trusts your labels and cannot verify their provenance.

`./bgc lab validate` reads a regular JSON recipe up to 16 KiB. Recipes specify a bilingual brief, numeric limits and labelled trials. They have no script hooks. `./bgc lab build` copies selected runtime files and licences into a new directory and embeds the validated data. It excludes practice records, reports and maintainer fixtures. The recipe and expected outcomes are readable in that copy. Review the instructions and use trusted runtime source for every build.

## Interactive terminal

The host launcher starts a fixed worker with `docker exec -i` against the verified container ID. The worker opens a Linux pseudoterminal after receiving valid dimensions. The browser sends bytes to that terminal over a local WebSocket. The browser cannot select a Docker target, change the worker command or invoke a host shell. There is no HTTP command endpoint.

The `/terminal` upgrade requires an exact local Origin. The first message must authenticate with the launch key and specify the terminal size. One connection at a time can own the terminal. The bridge accepts masked, unfragmented frames up to 64 KiB and bounds queued input to 256 KiB. It accepts dimensions from 2 to 500 columns and 2 to 200 rows. The authenticated interactive owner may send a lesson index from 0 to 4 and a boolean assistance flag. These update only the fixed local journal. The server obtains the recovery result from the sandbox. The browser acknowledges rendered output so the bridge can pause reading when the display falls behind.

The desk serves local copies of `@xterm/xterm` 6.0.0 and `@xterm/addon-fit` 0.11.0 from `web/vendor/`. See [sources and licenses](PROVENANCE.md). Its content security policy permits inline styles for terminal layout. Scripts must come from the same origin.

The terminal keeps up to 3,000 lines of scrollback in the tab. **Typed commands, note text and service responses can appear there**, even when omitted from the timeline. The bridge retains up to 128 KiB of terminal output in memory for reconnects. Clearing the display does not erase that buffer. Exports do not include terminal scrollback.

The launcher waits up to 90 seconds for the first connection. After a disconnect, it keeps the shell available for 45 seconds. Reconnecting can restore the same shell and replay recent output. Closing a tab leaves commands running during that interval. To end access promptly, type `exit` in Bash or press Ctrl-C in the host launcher. Ctrl-C inside the browser interrupts the foreground job. On shutdown the launcher closes the listener and releases its buffers. The Linux worker closes its PTY and reaps its own jobs. The catalogue pauses an idle container on clean shutdown. Direct lab launches leave services running. Temporary storage is lost when the container stops or resets.
