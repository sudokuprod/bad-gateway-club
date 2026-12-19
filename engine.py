"""Small local-only Docker client. The daemon and its administrators are trusted."""
from __future__ import annotations

import hashlib
import io
import json
import os
import re
import secrets
import stat
import subprocess
import sys
import tarfile
import time
from pathlib import Path

BASE = "python:3.13-slim-bookworm@sha256:73aa5faee130c60da030e105ec971ccf57473fbd22ce73bd6fc9ba99a40b838d"
LAB = Path(__file__).resolve().parent / "lab"
FILES = ("Dockerfile", "service.py", "audit.py", "desk.py", "tools.py", "catalog.py",
         "history.py", "restart.py", "shift.py", "panel.py", "bashrc", "scenarios.py", "evidence.py",
         "telemetry.py", "resilience.py", "recovery.py",
         "advanced.py", "advanced_models.py", "advanced_receipt.py", "advanced_jobs.py", "advanced_cases.py", "operations.py", "investigations.py", "relay.py",
         "aiops.py", "aiops_cases.py", "pulse.py", "studio.py", "loadwave.py", "release_view.py")
EXPANSION = ("receipt", "billing", "drain", "backlog", "clients", "cutover", "storage", "writers",
             "profile", "report", "canary", "rollback", "inference", "evals", "copilot", "modelgate",
             "storefront", "blindspot", "digest", "flush",
             "slowquery", "regression", "artifact", "pipeline", "backup", "zombies", "starvation", "oom", "readonly", "slo", "tfplan")
CASES = ("checkout", "returns", "rates", "stock", "space", "events",
         "delivery", "uploads", "queue", "prices", "rollout", "papers", "coupon",
         "alerts", "latency", "probes", "retries", "deploy", "ledger", *EXPANSION)
DYNAMIC = frozenset(CASES)
if (LAB / "recipe.json").is_file():
    FILES += ("recipe.json",)
    CASES += ("studio",)
USER = "10001:10001"
ENTRY = ["python", "-B", "-s", "/opt/bf/service.py"]
OWNER = "org.breakfix.owner=breakfix-v1"
LOG = {"Type": "json-file", "Config": {"max-size": "1m", "max-file": "2"}}
TMPFS = {path: f"rw,nosuid,nodev,noexec,size={size}m,uid=10001,gid=10001,mode=0700"
         for path, size in (("/work", 128), ("/tmp", 16))}
# Docker may add proxy credentials from its own config even if the shell is clean.
PROXIES = tuple(key for name in ("http_proxy", "https_proxy", "all_proxy", "ftp_proxy", "no_proxy")
                for key in (name, name.upper()))


class EngineError(Exception):
    """Infrastructure errors must never be scored as an incident failure."""


class MissingImage(EngineError):
    """The revision has no local image yet."""


class SourceChanged(EngineError):
    """The CLI started before the lab sources were replaced on disk."""


def _environment():
    env = {k: os.environ[k] for k in ("PATH", "HOME", "USER", "LANG", "LC_ALL", "TERM", "TMPDIR")
           if k in os.environ}
    env["DOCKER_CLI_HINTS"] = "false"
    return env


def _invoke(args, *, data=None, tty=False, timeout=20) -> subprocess.CompletedProcess:
    env = _environment()
    if args[0] == "context" and "DOCKER_CONFIG" in os.environ:
        env["DOCKER_CONFIG"] = os.environ["DOCKER_CONFIG"]
    try:
        result = subprocess.run(["docker", *args], env=env, input=data, timeout=timeout,
                                capture_output=not tty, check=False)
    except FileNotFoundError as e:
        raise EngineError("Docker CLI missing. Install Docker and run ./bgc doctor.") from e
    except subprocess.TimeoutExpired as e:
        raise EngineError("Docker timed out. Check ./bgc status before retrying.") from e
    except OSError as e:
        raise EngineError(f"Cannot run Docker ({e.strerror}).") from e
    if not tty:
        result.stdout = result.stdout.decode("utf-8", "replace")
        result.stderr = result.stderr.decode("utf-8", "replace")
    return result


def _output(result, message):
    if result.returncode:
        # Keep daemon diagnostics out of learner output and exported evidence.
        raise EngineError(message)
    return result.stdout.strip()


def _endpoint() -> str:
    context, host = os.getenv("DOCKER_CONTEXT"), os.getenv("DOCKER_HOST")
    if context or not host:
        if context and not re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9_.-]{0,127}", context):
            raise EngineError("Invalid Docker context name.")
        args = ["context", "inspect", "--format", "{{.Endpoints.docker.Host}}"]
        host = _output(_invoke(args + ([context] if context else []), timeout=8),
                       "Cannot read the local Docker context. Check docker context ls.")
    if not re.fullmatch(r"unix:///[^?#\x00-\x1f]+", host):
        raise EngineError("Bad Gateway Club requires a local Docker Unix socket. Select a local context.")
    try:
        path = Path(host.removeprefix("unix://")).resolve(strict=True)
        if not stat.S_ISSOCK(path.stat().st_mode):
            raise OSError
    except (OSError, RuntimeError) as e:
        raise EngineError("Docker socket unavailable. Start local Docker and run ./bgc doctor.") from e
    return f"unix://{path}"


def _archive() -> bytes:
    """A deterministic build context with no directory traversal or host metadata."""
    buf = io.BytesIO()
    try:
        with tarfile.open(fileobj=buf, mode="w") as archive:
            for name in FILES:
                path = LAB / name
                if LAB.is_symlink() or not stat.S_ISREG(path.lstat().st_mode):
                    raise EngineError(f"Expected a regular file at lab/{name}.")
                data = path.read_bytes()
                if name == "Dockerfile":
                    bases = re.findall(rb"^\s*FROM\s+([^\r\n]+)", data, flags=re.I | re.M)
                    if bases != [BASE.encode()]:
                        raise EngineError("The Dockerfile must use the pinned Python base.")
                info = tarfile.TarInfo(name)
                info.size = len(data)
                archive.addfile(info, io.BytesIO(data))
    except OSError as e:
        raise EngineError(f"Cannot read lab/{name}. Check the source archive.") from e
    return buf.getvalue()


def container_names(case: str, session: str) -> tuple[str, str]:
    """The current and previous Docker names share one logical slot."""
    if case not in CASES or not re.fullmatch("[a-z0-9][a-z0-9-]{0,23}", session):
        raise EngineError("Unknown incident or invalid session name.")
    return f"bgc-{case}-{session}", f"breakfix-{case}-{session}"


def validate_start(case, session, seed):
    name, _ = container_names(case, session)
    if seed is not None and (case not in DYNAMIC or not re.fullmatch("[a-z0-9-]{1,48}", seed)):
        raise EngineError("Choose a variant-enabled lab and a seed with 1–48 lowercase letters, digits or hyphens.")
    return name


def _record(result, message):
    raw = _output(result, message)
    try:
        [row] = json.loads(raw)
        if not isinstance(row, dict):
            raise ValueError
        return row
    except (ValueError, TypeError) as e:
        raise EngineError("Invalid Docker inspect response.") from e


def _labels(case, session, image):
    return [OWNER, f"org.breakfix.case={case}", f"org.breakfix.session={session}",
            f"org.breakfix.image={image}"]


def _owned(row, case, session):
    try:
        image, cfg = row["Image"], row["Config"]
        valid = (row["Name"] in {"/" + name for name in container_names(case, session)}
                 and re.fullmatch("[a-f0-9]{64}", row["Id"])
                 and re.fullmatch("sha256:[a-f0-9]{64}", image)
                 and cfg["Image"] == image
                 and dict(item.split("=", 1) for item in _labels(case, session, image)).items()
                 <= cfg["Labels"].items())
    except (AttributeError, TypeError, KeyError):
        valid = False
    if not valid:
        raise EngineError("Container identity mismatch. Nothing was changed.")


def _profile(row, case, source):
    try:
        cfg, host = row["Config"], row["HostConfig"]
        limits = {
            "ReadonlyRootfs": True, "Privileged": False, "NetworkMode": "none",
            "CapDrop": ["ALL"], "IpcMode": "private", "CgroupnsMode": "private",
            "PidMode": "", "UTSMode": "", "PublishAllPorts": False,
            "Memory": 256 << 20, "MemorySwap": 256 << 20, "NanoCpus": 10**9,
            "PidsLimit": 128, "LogConfig": LOG,
        }
        forbidden = ("CapAdd", "GroupAdd", "Binds", "Mounts", "VolumesFrom", "Devices",
                     "DeviceRequests", "DeviceCgroupRules", "Links", "PortBindings", "ExtraHosts",
                     "Sysctls", "Dns", "DnsSearch", "DnsOptions")
        valid = (cfg["Labels"]["org.breakfix.source"] == source
                 and cfg["User"] == USER and cfg["Entrypoint"] == ENTRY and cfg["Cmd"] == [case]
                 and cfg["WorkingDir"] == "/work" and not cfg.get("Volumes")
                 and all(host[k] == value for k, value in limits.items())
                 and not any(host.get(k) for k in forbidden)
                 and host.get("UsernsMode", "") in ("", "private")
                 and host["SecurityOpt"] in (["no-new-privileges=true"], ["no-new-privileges"])
                 and set(host["Tmpfs"]) == set(TMPFS)
                 and all(set(host["Tmpfs"][k].split(",")) == set(v.split(",")) for k, v in TMPFS.items())
                 and isinstance(row["Mounts"], list)
                 and all(m["Type"] == "tmpfs" and m["Destination"] in TMPFS for m in row["Mounts"])
                 and isinstance(row["State"]["Running"], bool))
    except (AttributeError, TypeError, KeyError):
        valid = False
    if not valid:
        raise EngineError("Runtime version or isolation profile changed. Access refused. "
                          "Use stop to remove only this session.")


class Engine:
    def __init__(self):
        self.endpoint = _endpoint()
        self._active: set[str] = set()
        self._launch_source: str | None = None

    def _run(self, *args, **kwargs):
        return _invoke(["--host", self.endpoint, *args], **kwargs)

    def _read(self, *args):
        """One short retry for metadata transport only. Validate the response once."""
        if args[:2] not in {("image", "inspect"), ("container", "inspect"), ("container", "ls")}:
            raise ValueError("This operation is not a metadata read.")
        try:
            result = self._run(*args, timeout=3)
        except EngineError:
            pass
        else:
            if not result.returncode:
                return result
        time.sleep(.08)
        return self._run(*args, timeout=3)

    def version(self) -> str:
        value = _output(self._run("version", "--format",
                                  "{{.Client.Version}} {{.Server.Version}} {{.Server.Os}}/{{.Server.Arch}}",
                                  timeout=10),
                        "Docker is unavailable. Start local Docker and run ./bgc doctor.")
        fields = value.split()
        if len(fields) != 3 or not fields[2].startswith("linux/"):
            raise EngineError("A local Linux Docker engine is required.")
        return f"Docker CLI {fields[0]} · Engine {fields[1]} · {fields[2]}"

    def prepare(self, consent, announce):
        """Only an interactive start can offer the pinned first-run download."""
        # The catalogue can outlive a checkout update. Never start another
        # revision's image from the running copy of the launcher.
        self._launch_source = self._source()
        try:
            return self.image()
        except MissingImage:
            pass
        announce("Preparing the local Linux lab")
        self.version()
        if self._run("image", "inspect", BASE).returncode:
            if not consent(BASE):
                raise EngineError("Base image missing. Start again to approve the download.")
            announce("Fetching the pinned Python image")
            _output(self._run("pull", BASE, timeout=300),
                    f"Image download failed. Check your connection and retry docker pull {BASE}")
        announce("Building the sandbox from local sources")
        return self.build()

    def build(self) -> str:
        data = _archive()
        source = hashlib.sha256(data).hexdigest()
        base = _record(self._run("image", "inspect", BASE),
                       f"Pinned base absent. Fetch it once with docker pull {BASE}")
        if base.get("Os") != "linux" or not any(
                ref.endswith("@" + BASE.split("@")[1]) for ref in base.get("RepoDigests") or []):
            raise EngineError("Expected the pinned Linux base image.")
        clean = [arg for var in PROXIES for arg in ("--build-arg", f"{var}=")]
        result = self._run("build", "--pull=false", "--network=none", "--tag", f"bgc:lab-{source[:16]}",
                           "--label", f"org.breakfix.source={source}", *clean, "-", data=data, timeout=180)
        if result.returncode:
            detail = next((line[:200] for line in reversed(result.stderr.splitlines()) if line.strip()), "")
            raise EngineError(f"Docker build failed. {detail}")
        return self.image()

    def _source(self) -> str:
        source = hashlib.sha256(_archive()).hexdigest()
        if self._launch_source is not None and source != self._launch_source:
            raise SourceChanged("Lab files changed since startup. Reopen ./bgc --web or rerun your "
                                "command from the current project folder.")
        return source

    def image(self) -> str:
        source = self._source()
        inspection = self._read("image", "inspect", f"bgc:lab-{source[:16]}")
        if inspection.returncode:
            raise MissingImage("No image for this revision. Run ./bgc build.")
        row = _record(inspection, "Cannot inspect the lab image.")
        try:
            cfg = row["Config"]
            if (row["Os"] == "linux" and re.fullmatch("sha256:[0-9a-f]{64}", row["Id"])
                    and cfg["Labels"]["org.breakfix.source"] == source and cfg["User"] == USER
                    and cfg["Entrypoint"] == ENTRY and cfg["WorkingDir"] == "/work" and not cfg.get("Volumes")):
                return row["Id"]
        except (KeyError, TypeError):
            pass
        raise EngineError("Unexpected image metadata. Rebuild with ./bgc build.")

    def start(self, case: str, session: str, *, seed=None) -> str:
        name = validate_start(case, session, seed)
        image = self.image()
        if self._slot(case, session) is not None:
            raise EngineError(f"A container already occupies {case}/{session}. Check ./bgc status.")
        args = ["run", "--pull=never", "--detach", "--name", name, "--user", USER,
                "--network", "none", "--read-only", "--cap-drop", "ALL",
                "--security-opt", "no-new-privileges=true", "--ipc", "private", "--cgroupns", "private",
                "--cpus", "1", "--memory", "256m", "--memory-swap", "256m", "--pids-limit", "128",
                "--log-driver", LOG["Type"], "--stop-timeout", "2"]
        for key, value in LOG["Config"].items():
            args.extend(["--log-opt", f"{key}={value}"])
        for path, flags in TMPFS.items():
            args.extend(["--tmpfs", f"{path}:{flags}"])
        for value in _labels(case, session, image):
            args.extend(["--label", value])
        if case in DYNAMIC:
            args.extend(["--env", "BF_DRAW=" + (seed or secrets.token_hex(16))])
        for var in PROXIES:
            args.extend(["--env", f"{var}="])
        started = self._run(*args, image, case, timeout=45)
        if started.returncode and "already in use" in started.stderr:
            raise EngineError(f"{name} already exists. Use shell to resume or reset to discard it.")
        cid = _output(started, "Cannot start the isolated lab. Check ./bgc doctor and ./bgc status.")
        row = self.info(case, session)
        if row["Id"] != cid or row["Image"] != image:
            raise EngineError("The session changed during launch. Access refused.")
        return self._authorize(row)

    def _slot(self, case, session):
        # Check both names in a single read. Even a foreign name must prevent
        # creating a second container or silently choosing the other alias.
        names = container_names(case, session)
        exact = "name=^/?(" + "|".join(names) + ")$"
        rows = _output(self._read("container", "ls", "--all", "--no-trunc", "--filter", exact,
                                  "--format", "{{.ID}}\t{{.Names}}"),
                       "Cannot resolve the lab session. Check ./bgc status.").splitlines()
        if not rows:
            return None
        if len(rows) != 1:
            raise EngineError("Ambiguous lab session. Both container names exist. Check ./bgc status.")
        cid, _, name = rows[0].partition("\t")
        if not re.fullmatch("[a-f0-9]{64}", cid) or name not in names:
            raise EngineError("Unexpected session identity. Check ./bgc status.")
        return cid, name

    def _inspect(self, case, session):
        match = self._slot(case, session)
        if match is None:
            raise EngineError(f"Cannot find {case}/{session}. Check ./bgc status or start the incident.")
        cid, name = match
        row = _record(self._read("container", "inspect", cid), "Cannot inspect this lab session.")
        _owned(row, case, session)
        if row["Id"] != cid or row["Name"] != "/" + name:
            raise EngineError("Session changed during inspection. Retry from ./bgc status.")
        return row

    def compatibility(self, case, session, *, identify=False):
        """Inspect, but never activate, a candidate for the catalogue."""
        row = self._inspect(case, session)
        source = hashlib.sha256(_archive()).hexdigest()
        previous = row["Config"]["Labels"].get("org.breakfix.source", "")
        if isinstance(previous, str) and re.fullmatch(r"[a-f0-9]{64}", previous) and source != previous:
            return (previous[:12], None) if identify else previous[:12]
        _profile(row, case, source)
        return ("", row["Id"]) if identify else ""

    def info(self, case: str, session: str) -> dict:
        row = self._inspect(case, session)
        _profile(row, case, self._source())
        return row

    def _authorize(self, row):
        state = row["State"]
        if not state["Running"] or state.get("Paused") or state.get("Restarting"):
            raise EngineError("Session is not running. Reset discards its temporary files.")
        self._active.add(row["Id"])
        return row["Id"]

    def get(self, case: str, session: str, *, resume=False) -> str:
        row = self.info(case, session)
        if row["State"].get("Paused"):
            if not resume:
                raise EngineError(f"Lab paused. Resume with ./bgc unpause {case} --session {session}.")
            # Only an explicit shell entry may thaw a compatible attempt.
            cid = row["Id"]
            self.unpause(case, session, expected=cid)
            row = self.info(case, session)
            if row["Id"] != cid:
                raise EngineError("Session changed while resuming. Access refused.")
        return self._authorize(row)

    def identity(self, case: str, session: str) -> str:
        return self._inspect(case, session)["Id"]

    def management(self, case, session):
        """Read a lab's controls without authorizing an exec, even for an older build."""
        row = self._inspect(case, session)
        source = row["Config"]["Labels"].get("org.breakfix.source")
        if not isinstance(source, str) or not re.fullmatch("[a-f0-9]{64}", source):
            raise EngineError("Cannot verify the lab build.")
        _profile(row, case, source)
        state = row["State"]
        status = state.get("Status")
        if (status not in ("running", "paused", "created", "exited")
                or state["Running"] is not (status in ("running", "paused"))
                or state.get("Paused") is not (status == "paused")
                or state.get("Restarting") or state.get("Dead") or state.get("RemovalInProgress")):
            raise EngineError("Lab state is changing. Check ./bgc status.")
        # Docker reports null or an array. A missing field cannot prove the lab is idle.
        if "ExecIDs" not in row or not (row["ExecIDs"] is None or isinstance(row["ExecIDs"], list)):
            raise EngineError("Cannot verify whether a terminal is still attached.")
        name = row["Name"][1:]
        return dict(id=row["Id"], name=name, state=status, legacy=name == container_names(case, session)[1],
                    source=source[:12], busy=bool(row["ExecIDs"]))

    def _idle(self, case, session, expected):
        item = self.management(case, session)
        if item["id"] != expected:
            raise EngineError("Session changed during confirmation. No action taken.")
        if item["busy"]:
            raise EngineError("Lab in use. Close the attached terminal before retrying.")
        return item

    def rename_legacy(self, case, session, *, expected):
        item = self._idle(case, session, expected)
        if not item["legacy"]:
            raise EngineError("This lab already uses its current name.")
        name, _ = container_names(case, session)
        _output(self._run("container", "rename", item["id"], name), "Could not rename the lab. Check ./bgc status.")

    def pause(self, case, session, *, expected):
        item = self._idle(case, session, expected)
        if item["state"] != "running":
            raise EngineError("Only a running lab can be paused.")
        _output(self._run("container", "pause", item["id"]), "Could not pause the lab. Check ./bgc status.")
        self._active.discard(item["id"])

    def unpause(self, case, session, *, expected):
        item = self._idle(case, session, expected)
        if item["state"] != "paused":
            raise EngineError("Only a paused lab can be resumed.")
        _output(self._run("container", "unpause", item["id"]), "Could not resume the lab. Check ./bgc status.")

    def discard(self, case, session, *, expected):
        # The UI must refuse busy attempts, including paused ones. Force removal
        # works on paused containers without resuming their processes first.
        item = self._idle(case, session, expected)
        _output(self._run("container", "rm", "--force", item["id"]), "Could not discard the lab. Check ./bgc status.")
        self._active.discard(item["id"])

    def remove(self, case: str, session: str, *, expected=None) -> None:
        # A previous build can be retired even when its sandbox no longer passes today's checks.
        cid = self.identity(case, session)
        if expected is not None and cid != expected:
            raise EngineError("Session changed during confirmation. No session removed.")
        self._active.discard(cid)
        _output(self._run("container", "rm", "--force", cid), "Cannot remove this session. Check status.")

    def sessions(self) -> str:
        return _output(self._read("container", "ls", "--all", "--filter", f"label={OWNER}",
                                 "--format", "{{.Names}}\t{{.State}}"), "Cannot list local Bad Gateway Club sessions.")

    def terminal(self, cid, case, session):
        """Create only the fixed PTY worker for this already authorized attempt."""
        if cid not in self._active:
            raise EngineError("Open a verified running session first.")
        row = self.info(case, session)
        if row["Id"] != cid:
            raise EngineError("Session changed. Reopen the lab.")
        self._authorize(row)
        command = ["docker", "--host", self.endpoint, "exec", "-i", "--user", USER,
                   "--workdir", "/work", cid, "python", "-Bs", "/opt/bf/shift.py", "browser", session]
        return subprocess.Popen(command, env=_environment(), stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                                stderr=subprocess.DEVNULL, bufsize=0, start_new_session=True)

    def exec(self, cid: str, args: list[str], *, tty=False, timeout=20) -> subprocess.CompletedProcess:
        if cid not in self._active:
            raise EngineError("Open a verified running session first.")
        opts = ["exec", "--user", USER, "--workdir", "/work"]
        if tty:
            if not (sys.stdin.isatty() and sys.stdout.isatty()):
                raise EngineError("Shell requires an interactive terminal.")
            term = os.getenv("TERM", "xterm")
            if not re.fullmatch("[a-zA-Z0-9_.+-]{1,60}", term):
                term = "dumb"
            opts.extend(["-it", "--env", f"TERM={term}"])
            if "NO_COLOR" in os.environ:
                opts.extend(["--env", "NO_COLOR=1"])
        return self._run(*opts, cid, *args, tty=tty, timeout=timeout)
