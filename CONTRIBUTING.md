# Contributing to Bad Gateway Club

Describe the behavior you want to change, how to reproduce it and which checks you ran. Use synthetic data throughout. Keep session URLs and files from `reports/` and `out/` private. Exports can contain notes and log excerpts. Leave incident solutions out of public bug reports.

## Code changes

Use Python 3.11+ and the standard library for Python code. Keep the [sandbox boundaries](docs/SECURITY.md) intact. Run services inside the lab, keep host files out of the container and keep repair scripts under `tests/`.

Add a regression test for the behavior you changed. Run `make check` locally. For changes to labs, checks or live sessions, also run `make verify` with local Docker and the pinned base image. See the [verification guide](docs/VERIFY.md) for setup and browser tests.

## Adding an incident

1. Write a ticket in `lab/catalog.py`. Describe the customer impact, a measurable recovery goal and a safe first command. Keep the diagnosis out of the ticket and the initial verdict.
2. Reproduce the failure in `lab/`. Add the service and its logs, then register files that trigger automatic checks in `lab/history.py`. In `lab/audit.py`, measure the customer operation and check for a plausible regression. Accept any repair that meets the stated goal.
3. Add a case to `tests/verify.py`. Show that a fresh attempt fails, a superficial repair still fails, a working repair passes twice and reset brings the failure back.
4. Update the catalogue in `web/chooser.js`. In `web/lessons.js`, explain what to look for in the output and how to choose the next probe. Update Russian ticket text in `web/ru.js`. Check both languages in the browser. Keep commands and terminal output unchanged.

After changing tickets or recorded examples, refresh the offline demo from a successful synthetic run. Run these commands in order so the reader tests see the new data.

```sh
python3 -B tests/verify.py
python3 -B tests/samples.py
make verify
```
