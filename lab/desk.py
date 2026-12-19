"""Terminal layout shared between the host and the on-call shell."""
import json
import os
import shutil
import signal
import stat
import sys
import textwrap
import time
from datetime import datetime, timezone
from pathlib import Path

from catalog import CASES, checkout_draw
import history


def line(text="", style="", prefix="", file=None):
    out = file or sys.stdout
    width = max(18, min(76, shutil.get_terminal_size((76, 24)).columns - 1))
    color = (style and out.isatty() and "NO_COLOR" not in os.environ
             and os.environ.get("TERM") != "dumb")
    for part in str(text).splitlines() or [""]:
        visible = "".join(c if c.isprintable() else " " for c in part)
        rows = textwrap.wrap(visible, width, initial_indent=prefix,
                             subsequent_indent=" " * len(prefix), break_on_hyphens=False)
        for row in rows or [""]:
            print(f"\033[{style}m{row}\033[0m" if color else row, file=out)


def brief(case):
    ticket = CASES[case]
    line(f"BAD GATEWAY CLUB  /  {case}", "1;36")
    line(ticket["title"], "1")
    line(ticket["impact"])
    line()
    line("Recovery", "1")
    line(ticket["goal"])
    line()
    line("$ " + ticket["probe"], "1;36")
    line("guide   hint   check   note   timeline   review   exit")
    line("Temporary files. Export before reset or stop.", "33")


def outcome(rows):
    """Customer observations only. Never infer a cause from a hidden probe."""
    first = rows[0]
    parts = [first["detail"]]
    for row in rows[1:]:
        if row["name"] in ("Order integrity", "Write and read"):
            unit = "orders" if row["name"] == "Order integrity" else "transactions"
            parts.append(row["detail"].split()[0] + " " + unit + " verified")
        elif row["name"] == "Event delivery":
            parts.append("30/30 events delivered" if row["ok"] else "Event delivery incomplete")
        elif row["name"] == "Cold start":
            parts.append("Cold start passed" if row["ok"] else "Cold start failed")
    return " · ".join(parts)


def render(rows, *, details=False, streak=0, saved=False, case=None, historical=False):
    skipped = False
    if case and not any(row["name"] == "Cold start" for row in rows):
        import audit
        skipped = case in audit.PROXY or case == "stock" or case in audit.POLICIES
    if not details and not all(row["ok"] for row in rows):
        line("OPEN  /  Recovery is incomplete", "1;33")
        line(outcome(rows))
        if skipped:
            line("Cold start not run. Earlier checks must pass first.")
        line("Check sends GET and POST probes. They may appear in the service logs.")
        if rows[0]["ok"]:
            for row in rows[1:]:
                if not row["ok"]:
                    line(row["name"] + " still needs attention.", prefix="  ")
        line("check --details  ·  inspect the last result without sending traffic")
        if saved:
            line("Settings changed on disk. Did the running service pick them up?", "36")
        elif streak >= 2:
            line("Still stuck? Type hint for one clue.", "36")
        return
    for row in rows:
        line(row["name"], "32" if row["ok"] else "33", "  OK  " if row["ok"] else "FAIL  ")
        line(row["detail"], prefix="      ")
    if skipped:
        line("Cold start not run. Earlier checks must pass first.")
    if historical:
        line("Previous measurement only. Run check for a current result.", "36")
    elif all(r["ok"] for r in rows):
        line("RESTORED  /  Service checks passed. Type review to discuss the evidence.", "1;32")
    else:
        line("OPEN  /  Recovery is incomplete. Compare the failed probes.", "1;33")


def timeline(follow):
    previous = []
    try:
        while True:
            events = history.events()
            overlap = min(len(previous), len(events))
            while overlap and previous[-overlap:] != events[:overlap]:
                overlap -= 1
            for event in events[overlap:]:
                line(event["at"][11:19] + " UTC  " + event["kind"].upper(), "1;36")
                line(event["text"], prefix="  ")
            sys.stdout.flush()
            if not follow:
                return
            previous = events
            time.sleep(.5)
    except KeyboardInterrupt:
        return


def note(words):
    if not words:
        line(read_file("notes.md"))
        return
    text = " ".join(words).strip()
    if not text or len(text) > 1024:
        raise ValueError("Use 1–1024 characters per note")
    data = (text + "\n").encode()
    with os.fdopen(os.open("notes.md", os.O_WRONLY | os.O_APPEND | os.O_NOFOLLOW | os.O_NONBLOCK), "wb") as stream:
        info = os.fstat(stream.fileno())
        if not stat.S_ISREG(info.st_mode) or info.st_size + len(data) > 65536:
            raise ValueError("Expected a regular notes.md up to 64 KiB")
        stream.write(data)
    history.record("note", text)
    line("Saved to notes.md")


def read_file(path, tail=False):
    with os.fdopen(os.open(path, os.O_RDONLY | os.O_NONBLOCK | os.O_NOFOLLOW), "rb") as f:
        size = os.fstat(f.fileno())
        if not stat.S_ISREG(size.st_mode):
            raise ValueError("Expected a regular file")
        if tail:
            f.seek(max(0, size.st_size - 2048))
        elif size.st_size > 65536:
            raise ValueError("Notes exceed 64 KiB")
        return f.read(65536).decode(errors="replace")


def logs(case):
    roles = ("proxy", "orders") if case in ("checkout", "returns") else (("stock", "neighbor") if case == "stock" else (case,))
    return "\n".join(f"{role}.log\n{read_file(Path(role + '.log'), True)}" for role in roles)


def measure(case):
    import audit
    try:
        inputs = history.fingerprint(case)
        rows = audit.check(case)
        import relay
        relay.measure(case, audit.fetch)
        if inputs != history.fingerprint(case):
            raise ValueError("Files changed during verification. Run check again.")
    except (OSError, ValueError, KeyError, KeyboardInterrupt):
        history.record("error", "Check unavailable")
        raise
    passed = all(row["ok"] for row in rows)
    report = dict(case=case, checks=rows, passed=passed,
                  checkedAt=datetime.now(timezone.utc).isoformat(timespec="seconds"))
    streak = history.record("restored" if passed else "check", outcome(rows), report=report, inputs=inputs)
    return report, streak


def main(args):
    import audit
    case = Path("/proc/1/cmdline").read_bytes().rstrip(b"\0").split(b"\0")[-1].decode()
    ticket = CASES[case]
    cmd = args[0]
    os.chdir("/work")
    if cmd == "baseline":
        opening = audit.baseline(case)
        if not opening:
            return 2
        history.record("start", ticket["title"], opening=opening)
        return 0
    if cmd == "brief":
        brief(case)
    elif cmd == "handoff":
        import relay
        relay.show(case)
    elif cmd == "wave":
        import loadwave
        if case != "checkout" or len(args) > 2 or (len(args) == 2 and args[1] not in loadwave.DELAYS):
            raise ValueError("Use wave [burst|steady|ramp] in checkout")
        code = loadwave.run(args[1] if len(args) == 2 else "burst")
        history.record("probe", {0: "Load run · 12/12 orders confirmed", 1: "Load run · orders unconfirmed",
                                 130: "Load run · interrupted"}.get(code, "Load run · unavailable"))
        return code
    elif cmd == "guide":
        route = "orders" if case in audit.PROXY else case
        example = {
            "delivery": '{"id":"trial","attempt":"r1","sku":"tea"}',
            "prices": '{"id":"trial","cents":450}',
            "alerts": '{"id":"sample","samples":[5,5,5,4]}',
            "probes": '{"id":"api-7","state":"dependency"}',
            "retries": '{"id":"quote-7","state":"overload"}',
            "deploy": '{"id":"race"}',
            "papers": '{"id":"trial","interrupt":"before"}',
            "coupon": '{"id":"east","day":"2028-02-29","at":"2028-02-29T21:59:59Z"}',
        }.get(case, '{"id":"trial"}')
        line("Investigate  /  /work", "1;36")
        if case in ("rollout", "drain", "backlog", "retries", "receipt"):
            line("handoff · inspect the eight orders attached by the on-call desk", prefix="  ")
        if case == "checkout":
            line("wave [burst|steady|ramp] · create and read 12 test orders", prefix="  ")
        if case == "modelgate":
            line("http 8080/modelgate · inspect the release policy, cases and phases", prefix="  ")
            line("Append | cat to a replay command to see the raw JSON response.", prefix="  ")
        for text in (
            "brief · show the ticket again",
            "logs · compare recent service messages with your requests",
            "procs · sockets · files [PID] · inspect Linux processes, listeners and open files",
            "http 8080/health",
            f"http POST 8080/{route} '{example}'",
            "ls · cat · tail · grep · sed · edit FILE",
            "ls -ld PATH · read owner, group and other permissions. Try id to identify yourself.",
            "chmod u+x demo.sh · example only. Add execute permission for a sample script's owner.",
            "Use u/g/o for owner/group/others and r/w/x for read/write/execute. On a directory x allows traversal.",
            "Wait for edit> before typing. For one command use edit FILE --replace LINE TEXT.",
            "reload SERVICE · send SIGHUP to a named service. See procs for names.",
            "check · send test traffic and verify recovery",
            "check --details · after your first check, inspect the result without sending traffic",
            "hint [1-3] · review after recovery · timeline [--follow] for shift history",
            "note TEXT · append to notes.md. Use quotes for shell punctuation.",
            "exit · leave running. Use the host CLI to export, reset or stop.",
        ):
            line(text, prefix="  ")
    elif cmd == "hint":
        step = Path(".hint")
        index = int(args[1]) if len(args) > 1 else min(3, int(step.read_text()) + 1 if step.exists() else 1)
        if index not in (1, 2, 3):
            raise ValueError("Choose hint 1, 2 or 3")
        step.write_text(str(index))
        history.record("hint", f"Opened clue {index} of 3")
        line(ticket["hints"][index - 1], "36", f"{index}/3  ")
    elif cmd == "note":
        note(args[1:])
    elif cmd == "timeline":
        if args[1:] not in ([], ["--follow"]):
            raise ValueError("Use timeline [--follow]")
        timeline(len(args) == 2)
    elif cmd == "review":
        if history.state(case)["status"] != "restored":
            line("The debrief opens after recovery. Try hint for a clue or check to test your change.")
            return 1
        history.record("review", "Opened the debrief")
        line("Debrief  /  " + case, "1;36")
        if case == "checkout":
            line(("The proxy tried a port without an orders listener.",
                  "Orders accepted the connection and rejected the virtual host.")[checkout_draw()])
        line(ticket["review"])
        line("Record the observation that changed your mind with note.")
    elif cmd == "reload":
        role = args[1] if len(args) == 2 else ""
        p = audit.worker(role)
        if not p:
            raise ValueError("Use reload SERVICE with a name from procs")
        path = Path(role + ".log")
        if not path.is_file() or path.is_symlink():
            raise ValueError("Expected the original service log")
        with path.open("rb") as stream:
            stream.seek(0, 2)
            os.kill(int(p.name), signal.SIGHUP)
            deadline = time.monotonic() + 2
            while time.monotonic() < deadline:
                for entry in stream.read(8192).decode(errors="replace").splitlines():
                    if entry[9:].startswith("reload "):
                        history.record("reload", f"{role} · " + ("accepted" if entry[9:] == "reload accepted" else "rejected"))
                        line(f"{role} · {entry[9:]}")
                        return 0 if entry[9:] == "reload accepted" else 1
                time.sleep(.025)
        raise ValueError(f"No reload acknowledgement. Inspect {path}")
    elif cmd == "logs":
        line(logs(case))
    elif cmd in ("check", "json", "export", "latest"):
        if args[1:] and args != ["check", "--details"]:
            raise ValueError("Use check or check --details")
        cached = cmd == "latest" or len(args) == 2
        if cached:
            report = history.latest()
            if not report:
                raise ValueError("No previous check. Run check first.")
            rows, streak = report["checks"], 0
        else:
            report, streak = measure(case)
            rows = report["checks"]
        if cmd == "check":
            if cached:
                line("Last check  /  " + report["checkedAt"])
            render(rows, details=cached, streak=streak, case=case, historical=cached)
        else:
            report.update(timeline=history.events(), streak=streak)
            if cmd == "export":
                report.update(notes=read_file("notes.md"), logs=logs(case))
            print(json.dumps(report))
        return 0 if all(row["ok"] for row in rows) else 1
    else:
        raise ValueError("Unknown action")
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main(sys.argv[1:]))
    except (ValueError, KeyError, OSError, IndexError) as err:
        line(f"Cannot complete action: {err}", "33", file=sys.stderr)
        sys.exit(2)
