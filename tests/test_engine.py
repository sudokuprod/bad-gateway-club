"""Portable Docker CLI doubles. Runtime inspection is also exercised by tests/verify.py."""
import hashlib
import io
import json
import os
import subprocess
import tarfile
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import engine

CID = "b" * 64
IMAGE = "sha256:" + "a" * 64
SOURCE = hashlib.sha256(b"context").hexdigest()
ENDPOINT = "unix:///synthetic/docker.sock"


def result(value="", code=0, error=""):
    return subprocess.CompletedProcess([], code, value, error)


def inspection():
    return {
        "Id": CID, "Name": "/breakfix-checkout-night", "Image": IMAGE, "Mounts": [],
        "Config": {
            "Labels": {"org.breakfix.owner": "breakfix-v1", "org.breakfix.source": SOURCE,
                       "org.breakfix.image": IMAGE, "org.breakfix.case": "checkout",
                       "org.breakfix.session": "night"},
            "Image": IMAGE, "User": "10001:10001", "WorkingDir": "/work", "Cmd": ["checkout"],
            "Entrypoint": ["python", "-B", "-s", "/opt/bf/service.py"],
        },
        "State": {"Running": True},
        "HostConfig": {
            "NetworkMode": "none", "ReadonlyRootfs": True, "Privileged": False, "CapDrop": ["ALL"],
            "SecurityOpt": ["no-new-privileges=true"], "IpcMode": "private", "CgroupnsMode": "private",
            "UTSMode": "", "PidMode": "", "PublishAllPorts": False, "PidsLimit": 128,
            "Memory": 268435456, "MemorySwap": 268435456, "NanoCpus": 1000000000,
            "Tmpfs": {"/work": "rw,nosuid,nodev,noexec,size=128m,uid=10001,gid=10001,mode=0700",
                      "/tmp": "rw,nosuid,nodev,noexec,size=16m,uid=10001,gid=10001,mode=0700"},
            "LogConfig": {"Type": "json-file", "Config": {"max-size": "1m", "max-file": "2"}},
        },
    }


class EnvironmentTests(unittest.TestCase):
    def setUp(self):
        self.enterContext(patch.dict(os.environ, {}, clear=True))
        self.run_cmd = self.enterContext(patch("subprocess.run"))

    def test_remote_and_irregular_endpoints_never_contact_a_daemon(self):
        for host in ("ssh://test", "tcp://localhost:2375", "unix://server/path", "http://unix",
                     "unix:///dev/null", "unix:///tmp/sock?opt", "unix:///missing/breakfix"):
            with self.subTest(host=host), patch.dict(os.environ, DOCKER_HOST=host):
                self.assertRaises(engine.EngineError, engine.Engine)
        with patch.dict(os.environ, DOCKER_CONTEXT="--help"):
            self.assertRaises(engine.EngineError, engine.Engine)
        self.run_cmd.assert_not_called()
        self.run_cmd.return_value = result(b"ssh://example.invalid\n", error=b"")
        self.assertRaises(engine.EngineError, engine.Engine)
        self.assertEqual(self.run_cmd.call_args.args[0][:3], ["docker", "context", "inspect"])

    def test_context_is_pinned_and_environment_scrubbed(self):
        folder = Path(self.enterContext(tempfile.TemporaryDirectory()))
        (folder / "test").touch()
        path = folder / "d.sock"
        path.symlink_to("test")
        # A unit double keeps this test portable to environments where bind is forbidden.
        self.enterContext(patch("stat.S_ISSOCK", return_value=True))
        os.environ.update(DOCKER_HOST="tcp://example.invalid", DOCKER_CONTEXT="desk", DOCKER_TLS="1",
                          BUILDX_BUILDER="nonlocal", HTTP_PROXY="http://proxy.invalid", NO_PROXY="secret")
        self.run_cmd.side_effect = [result(f"unix://{path}\n".encode(), error=b""),
                                    result(b"29.0 28.1 linux/amd64\n", error=b"")]
        client = engine.Engine()
        self.assertIn("linux/amd64", client.version())
        context, ver = self.run_cmd.call_args_list
        self.assertEqual(context.args[0][-1], "desk")
        self.assertEqual(ver.args[0][:4], ["docker", "--host", f"unix://{path.resolve()}", "version"])
        for call in (context, ver):
            self.assertFalse(call.kwargs.get("shell"))
            self.assertFalse(call.kwargs["env"].keys() & os.environ.keys())

    def test_unavailable_cli_daemon_and_timeout_are_errors(self):
        for error in (FileNotFoundError(), subprocess.TimeoutExpired("docker", 8)):
            self.run_cmd.side_effect = error
            self.assertRaises(engine.EngineError, engine.Engine)
        self.run_cmd.side_effect = None
        self.run_cmd.return_value = result(b"", 1, b"unavailable")
        with patch.object(engine, "_endpoint", return_value=ENDPOINT):
            self.assertRaises(engine.EngineError, engine.Engine().version)

    def test_context_is_a_fixed_list_of_regular_files(self):
        lab = Path(self.enterContext(tempfile.TemporaryDirectory()))
        self.enterContext(patch.object(engine, "LAB", lab))
        files = {"Dockerfile", "service.py", "audit.py", "desk.py", "tools.py", "catalog.py",
                 "history.py", "restart.py", "panel.py", "shift.py", "bashrc", "scenarios.py", "evidence.py",
                 "telemetry.py", "resilience.py", "recovery.py",
                 "advanced.py", "advanced_models.py", "advanced_receipt.py", "advanced_cases.py",
                 "aiops.py", "aiops_cases.py", "pulse.py", "studio.py"}
        for name in files:
            (lab / name).write_text(name)
        (lab / "unrelated").write_text("excluded")
        (lab / "Dockerfile").write_text(f"FROM {engine.BASE}\n")
        original = engine._archive()
        with tarfile.open(fileobj=io.BytesIO(original)) as archive:
            self.assertEqual(set(archive.getnames()), files)
            self.assertTrue(all(m.isfile() and m.uid == m.gid == m.mtime == 0 for m in archive))
        (lab / "unrelated").touch()
        self.assertEqual(engine._archive(), original)
        (lab / "Dockerfile").write_text("FROM unpinned\n")
        self.assertRaises(engine.EngineError, engine._archive)
        (lab / "Dockerfile").write_text(f"FROM {engine.BASE}\n")
        (lab / "service.py").rename(lab / "original")
        (lab / "service.py").symlink_to("original")
        self.assertRaises(engine.EngineError, engine._archive)


class EngineTests(unittest.TestCase):
    def setUp(self):
        self.enterContext(patch.object(engine, "_endpoint", return_value=ENDPOINT))
        self.enterContext(patch.object(engine, "_archive", return_value=b"context"))
        self.invoke = self.enterContext(patch.object(engine, "_invoke"))
        self.client = engine.Engine()
        self.row = inspection()
        self.image = result(json.dumps([{"Id": IMAGE, "Config": self.row["Config"], "Os": "linux"}]))
        self.invoke.return_value = self.inspect()

    def inspect(self):
        return result(json.dumps([self.row]))

    def test_build_uses_local_pinned_base_and_passes_only_archive(self):
        self.invoke.return_value = result(code=1)
        self.assertRaises(engine.EngineError, self.client.build)
        self.assertEqual(self.invoke.call_count, 1)
        self.assertEqual(self.invoke.call_args.args[0][-3:], ["image", "inspect", engine.BASE])
        base = {"RepoDigests": ["python@" + engine.BASE.split("@")[1]], "Os": "linux"}
        self.invoke.side_effect = [result(json.dumps([base])), result(), self.image]
        self.assertEqual(self.client.build(), IMAGE)
        build = self.invoke.call_args_list[-2]
        self.assertIn("--network=none", build.args[0])
        self.assertIn("--pull=false", build.args[0])
        self.assertEqual(build.args[0][-1], "-")
        self.assertEqual(build.kwargs["data"], b"context")

    def test_invalid_identifiers_do_not_reach_docker(self):
        for case, session in (("bad", "one"), ("checkout", "a;echo"), ("checkout", "a" * 25),
                              ("checkout", ".."), ("returns", "-it"), ("../checkout", "main")):
            for action in (self.client.start, self.client.get, self.client.remove):
                self.assertRaises(engine.EngineError, action, case, session)
        self.invoke.assert_not_called()

    def test_compatibility_is_inspection_only_even_for_a_current_build(self):
        self.assertEqual(self.client.compatibility("checkout", "night"), "")
        self.assertEqual(self.client.compatibility("checkout", "night", identify=True), ("", CID))
        self.assertRaises(engine.EngineError, self.client.exec, CID, ["bash"])
        self.row["HostConfig"]["NetworkMode"] = "bridge"
        self.invoke.return_value = self.inspect()
        self.assertRaises(engine.EngineError, self.client.compatibility, "checkout", "night")
        self.assertTrue(all("inspect" in x.args[0] for x in self.invoke.call_args_list))

    def test_older_build_exposes_only_its_short_version(self):
        version = "f" * 64
        self.row["Config"]["Labels"]["org.breakfix.source"] = version
        self.invoke.return_value = self.inspect()
        self.assertEqual(self.client.compatibility("checkout", "night"), version[:12])
        self.assertEqual(self.client.compatibility("checkout", "night", identify=True), (version[:12], None))
        self.assertRaises(engine.EngineError, self.client.get, "checkout", "night")
        self.assertRaises(engine.EngineError, self.client.exec, CID, ["bash"])
        self.row["Config"]["Labels"]["org.breakfix.owner"] = "other"
        self.invoke.return_value = self.inspect()
        self.assertRaises(engine.EngineError, self.client.compatibility, "checkout", "night")
        self.assertTrue(all("inspect" in x.args[0] for x in self.invoke.call_args_list))

    def test_start_profile_and_pinned_exec(self):
        self.invoke.side_effect = [self.image, result(CID), self.inspect(), result("ok", code=1)]
        self.assertEqual(self.client.start("checkout", "night"), CID)
        args = self.invoke.call_args_list[1].args[0]
        self.assertEqual(args[:3], ["--host", ENDPOINT, "run"])
        self.assertEqual(args[-2:], [IMAGE, "checkout"])
        self.assertIn("--pull=never", args)
        self.assertIn("--read-only", args)
        self.assertNotIn("--privileged", args)
        self.assertNotIn("-v", args)
        for flag, value in (("--cpus", "1"), ("--cap-drop", "ALL"), ("--pids-limit", "128"),
                            ("--memory", "256m"), ("--memory-swap", "256m"), ("--network", "none"),
                            ("--security-opt", "no-new-privileges=true"), ("--user", "10001:10001")):
            self.assertEqual(args[args.index(flag) + 1], value)
        for key in engine.PROXIES:
            self.assertIn(f"{key}=", args)
        self.assertEqual(self.client.exec(CID, ["python", "audit.py"]).returncode, 1)
        self.assertEqual(self.invoke.call_args.args[0][-3:], [CID, "python", "audit.py"])

    def test_start_name_conflict_and_replacement_are_not_authorized(self):
        for response in ([self.image, result("", 125, "already in use")],
                         [self.image, result("f" * 64), self.inspect()]):
            self.invoke.side_effect = response
            self.assertRaises(engine.EngineError, self.client.start, "checkout", "night")
            self.assertRaises(engine.EngineError, self.client.exec, CID, ["bash"])

    def test_foreign_and_malformed_sessions_are_not_removed_or_used(self):
        for key, value in (("Name", "/other"), ("Id", "--privileged"), ("Image", "sha256:" + "e" * 64),
                           ("Config", None), ("Config.Image", "mutable"),
                           ("Config.Labels.org.breakfix.owner", "other"),
                           ("Config.Labels.org.breakfix.image", "other"),
                           ("Config.Labels.org.breakfix.case", "other"),
                           ("Config.Labels.org.breakfix.session", "other")):
            row = inspection()
            target = row
            while key.startswith(("Config.", "Labels.")):
                part, key = key.split(".", 1)
                target = target[part]
            target[key] = value
            self.invoke.return_value = result(json.dumps([row]))
            self.assertRaises(engine.EngineError, self.client.remove, "checkout", "night")
            self.assertRaises(engine.EngineError, self.client.get, "checkout", "night")
        for payload in ("null", "[]", "not-json", "[false]", "[{},{}]"):
            self.invoke.return_value = result(payload)
            self.assertRaises(engine.EngineError, self.client.remove, "checkout", "night")
        self.assertTrue(all("inspect" in call.args[0] for call in self.invoke.call_args_list))

    def test_reject_unsafe_drift_and_stopped_sessions(self):
        for key, value in {
            "NetworkMode": "bridge", "Privileged": True, "CapAdd": ["SYS_ADMIN"], "CapDrop": [],
            "ReadonlyRootfs": False, "SecurityOpt": [], "PidMode": "host", "IpcMode": "host",
            "UTSMode": "host", "UsernsMode": "host", "CgroupnsMode": "host", "GroupAdd": ["0"],
            "Devices": [{}], "DeviceRequests": [{}], "Binds": ["/:/host"], "VolumesFrom": ["other"],
            "PortBindings": {"80/tcp": [{}]}, "PublishAllPorts": True, "Tmpfs": {},
            "PidsLimit": -1, "Memory": 0, "MemorySwap": -1, "NanoCpus": 0, "LogConfig": {},
        }.items():
            with self.subTest(key=key):
                self.row = inspection()
                self.row["HostConfig"][key] = value
                self.invoke.return_value = self.inspect()
                self.assertRaises(engine.EngineError, self.client.get, "checkout", "night")
        for parent, key, value in ((None, "Mounts", [{"Type": "bind"}]), ("State", "Running", False),
                                   ("Config", "User", "root"), ("State", "Paused", True),
                                   ("Config", "Entrypoint", ["sh"]), ("Config", "Volumes", {"/data": {}})):
            self.row = inspection()
            (self.row[parent] if parent else self.row)[key] = value
            self.invoke.return_value = self.inspect()
            self.assertRaises(engine.EngineError, self.client.get, "checkout", "night")
        self.assertRaises(engine.EngineError, self.client.exec, CID, ["sh"])

    def test_shell_requires_tty_and_propagates_no_color(self):
        self.client.get("checkout", "night")
        with patch("sys.stdin.isatty", return_value=False):
            self.assertRaises(engine.EngineError, self.client.exec, CID, ["bash"], tty=True)
        with patch("sys.stdin.isatty", return_value=True), patch("sys.stdout.isatty", return_value=True), \
                patch.dict(os.environ, NO_COLOR="1"):
            self.client.exec(CID, ["bash"], tty=True, timeout=None)
        self.assertIn("NO_COLOR=1", self.invoke.call_args.args[0])
        self.assertEqual(self.invoke.call_args.args[0][-2:], [CID, "bash"])

    def test_confirmation_does_not_follow_replacement(self):
        self.invoke.return_value = self.inspect()
        self.assertRaises(engine.EngineError, self.client.remove, "checkout", "night", expected="c" * 64)
        self.assertEqual(self.invoke.call_count, 1)
        self.assertIn("inspect", self.invoke.call_args.args[0])

    def test_old_build_can_only_be_retired_by_verified_id(self):
        self.row["Config"]["Labels"]["org.breakfix.source"] = "old"
        self.invoke.return_value = self.inspect()
        self.assertRaises(engine.EngineError, self.client.get, "checkout", "night")
        self.client.remove("checkout", "night")
        self.assertEqual(self.invoke.call_args.args[0][-4:], ["container", "rm", "--force", CID])


if __name__ == "__main__":
    unittest.main()
