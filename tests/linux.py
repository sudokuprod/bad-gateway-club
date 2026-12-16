"""Run from a fresh, trusted git archive on a dedicated Linux x86_64 host.

The operator must confirm native execution and a local daemon. Architecture,
kernel and CPU checks can reject common emulators but cannot attest hardware.
Supply the archive hash from a trusted source independently of this directory.
"""
import os
import sys

if __name__ == "__main__" and not sys.flags.isolated:
    os.execv(sys.executable, [sys.executable, "-IBS", *sys.argv])

import argparse
import hashlib
import json
import platform
import re
import subprocess
import tarfile
import time
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def require(condition, message):
    if not condition:
        raise RuntimeError(message)


def digest(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def verify_tree(path, expected, root=ROOT):
    require(digest(path) == expected, "Archive SHA-256 mismatch.")
    actual = set()
    for item in root.rglob("*"):
        require(not item.is_symlink() and (item.is_dir() or item.is_file()),
                "Unexpected link or special file in source tree.")
        actual.add("bad-gateway-club/" + item.relative_to(root).as_posix())
    actual.add("bad-gateway-club")
    with tarfile.open(path, "r:gz") as archive:
        revision = archive.pax_headers.get("comment", "")
        require(re.fullmatch(r"[a-f0-9]{40}|[a-f0-9]{64}", revision), "Missing git archive revision.")
        name = re.fullmatch(r"bad-gateway-club-([a-f0-9]{7,64})\.tar\.gz", path.name)
        require(name and revision.startswith(name[1]), "Archive filename must match its Git revision.")
        for member in archive:
            require(member.name in actual and not {".git", "AGENTS.md", "CLAUDE.md", "out"} &
                    set(Path(member.name).parts), "Missing, duplicate or unsafe archive entry.")
            actual.remove(member.name)
            item = root / member.name.removeprefix("bad-gateway-club").lstrip("/")
            if member.isdir() and item.is_dir():
                continue
            require(member.isfile() and item.is_file() and item.stat().st_nlink == 1
                    and bool(item.stat().st_mode & 0o111) == bool(member.mode & 0o111)
                    and item.read_bytes() == archive.extractfile(member).read(),
                    f"Source mismatch in {member.name}.")
    require(not actual, "Unexpected files. Extract the archive into a fresh directory.")
    return revision


def docker_text(client, *argv):
    result = client._run(*argv)
    require(result.returncode == 0, f"Docker {argv[0]} failed. Check local Engine and pinned base.")
    return result.stdout.strip()


def check_engine(client, base, report):
    report["docker"] = client.version()
    system, arch, kernel = docker_text(
        client, "info", "--format", "{{.OperatingSystem}}|{{.Architecture}}|{{.KernelVersion}}"
    ).split("|")
    report.update(engineOS=system, engineArch=arch, engineKernel=kernel, base=base)
    require(not re.search("desktop|linuxkit", system + kernel, re.I) and kernel == platform.release()
            and arch in ("x86_64", "amd64") and report["docker"].endswith("linux/amd64"),
            "A local Linux amd64 Engine sharing the host kernel is required. Desktop is unsupported.")
    require(docker_text(client, "image", "inspect", "--format", "{{.Os}}/{{.Architecture}}", base)
            == "linux/amd64", "Preload the pinned linux/amd64 base on this host.")


def check_cpu(cpu):
    require(not re.search(r"\b(?:TCG)+\b|Rosetta", cpu, re.I),
            "Emulation detected. Use a native runner.")
    if not re.search("QEMU Virtual CPU", cpu, re.I):
        return {"genericQemuModel": False}
    # KVM guests can also expose the generic QEMU CPU name.
    message = "Generic QEMU CPU. Cannot confirm KVM with systemd-detect-virt and kvm-clock."
    try:
        vm = subprocess.run(["systemd-detect-virt", "--vm"], text=True, capture_output=True, timeout=4)
        require(vm.returncode == 0 and vm.stdout.strip() == "kvm", message)
        clocks = Path("/sys/devices/system/clocksource/clocksource0/available_clocksource").read_text()
    except (OSError, subprocess.TimeoutExpired) as error:
        raise RuntimeError(message) from error
    require("kvm-clock" in clocks.split(), message)
    return {"genericQemuModel": True, "hypervisor": "kvm", "kvmClockAvailable": True}


def check_runtime(path, image, kernel):
    data = path.read_bytes()
    evidence = json.loads(data)
    require(evidence.get("image") == image, "Lab image changed during verification.")
    require(evidence.get("runtime", "").split()[1:] == ["x86_64", kernel],
            "Lab runtime must report x86_64 and the host kernel.")
    return dict(imageID=image, runtime=evidence["runtime"], verificationSHA256=hashlib.sha256(data).hexdigest())


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--archive", required=True, type=Path)
    parser.add_argument("--sha256", required=True)
    args = parser.parse_args()
    require(platform.system() == "Linux" and platform.machine() == "x86_64",
            "This acceptance run requires native Linux x86_64.")
    require(sys.version_info >= (3, 11), "Python 3.11+ required.")
    start = time.monotonic()
    report = dict(startedAt=datetime.now(timezone.utc).isoformat(), system="Linux", arch="x86_64",
                  cpuEvidence=check_cpu(Path("/proc/cpuinfo").read_text()),
                  kernel=platform.release(), python=platform.python_version(), archiveSHA256=args.sha256,
                  revision=verify_tree(args.archive, args.sha256), runs=[], passed=False,
                  native="Operator confirmation required. No hardware attestation.")
    output = ROOT / "out"
    output.mkdir()
    # Import product code only after checking every extracted file and executable bit.
    sys.path.insert(0, str(ROOT))
    from engine import Engine, EngineError, BASE
    try:
        client = Engine()
        check_engine(client, BASE, report)
        env = {k: os.environ[k] for k in ("PATH", "HOME", "USER", "LANG", "TERM", "TMPDIR") if k in os.environ}
        env.update(DOCKER_HOST=client.endpoint, PYTHONNOUSERSITE="1", PYTHONDONTWRITEBYTECODE="1")
        for argv in (["-m", "unittest", "discover", "-s", "tests"], ["tests/verify.py"],
                     ["tests/regressions.py"], ["tests/terminal.py"], ["tests/attached.py"], ["tests/desk.py"], ["tests/catalogue.py"]):
            before = time.monotonic()
            result = subprocess.run([sys.executable, "-B", *argv], cwd=ROOT, env=env)
            report["runs"].append(dict(command="python3 -B " + " ".join(argv), exit=result.returncode,
                                       seconds=round(time.monotonic() - before, 3)))
            require(result.returncode == 0, f"Failed step: {' '.join(argv)}")
            if argv[0] == "tests/verify.py":
                report.update(check_runtime(output / "verification.json", client.image(), report["kernel"]))
        report["passed"] = True
    except EngineError as error:
        raise RuntimeError(str(error)) from error
    finally:
        report["seconds"] = round(time.monotonic() - start, 3)
        (output / "linux.json").write_text(json.dumps(report, indent=2) + "\n")
    print("PASS  Retain out/linux.json and out/verification.json with the archive.")


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, RuntimeError, tarfile.TarError) as error:
        print(f"Linux acceptance stopped. {error}", file=sys.stderr)
        sys.exit(2)
