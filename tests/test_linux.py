"""Independent Linux acceptance gates with synthetic guest and lab data."""
import hashlib
import json
import subprocess
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

import linux

GENERIC = "model name : QEMU Virtual CPU version 8.2.0"


class CpuTests(unittest.TestCase):
    def setUp(self):
        self.detect = self.enterContext(patch.object(subprocess, "run"))
        self.detect.return_value = subprocess.CompletedProcess([], 0, "kvm\n")
        self.clocks = self.enterContext(patch.object(Path, "read_text", return_value="tsc kvm-clock\n"))

    def test_native_model_needs_no_guest_tools(self):
        self.assertEqual(linux.check_cpu("model name : Example x86"), {"genericQemuModel": False})
        self.detect.assert_not_called()
        self.clocks.assert_not_called()

    def test_generic_model_accepts_both_kvm_signals(self):
        self.assertEqual(linux.check_cpu(GENERIC), {
            "genericQemuModel": True, "hypervisor": "kvm", "kvmClockAvailable": True})
        self.detect.assert_called_once_with(["systemd-detect-virt", "--vm"], text=True,
                                            capture_output=True, timeout=4)

    def test_explicit_emulation_overrides_kvm(self):
        for marker in ("TCG", "TCGTCGTCGTCG", "Rosetta"):
            with self.subTest(marker=marker), self.assertRaisesRegex(RuntimeError, "Emulation"):
                linux.check_cpu(GENERIC + "\n" + marker)
        self.detect.assert_not_called()

    def test_generic_model_needs_successful_kvm_detection(self):
        for code, name in ((0, "qemu"), (1, "kvm"), (0, "not-kvm"), (0, "")):
            self.detect.return_value = subprocess.CompletedProcess([], code, name)
            with self.subTest(code=code, name=name), self.assertRaisesRegex(RuntimeError, "confirm KVM"):
                linux.check_cpu(GENERIC)

    def test_clock_must_be_available(self):
        self.clocks.return_value = "tsc not-kvm-clock"
        with self.assertRaisesRegex(RuntimeError, "confirm KVM"):
            linux.check_cpu(GENERIC)

    def test_missing_or_unresponsive_probes_stop_acceptance(self):
        for probe, error in ((self.detect, FileNotFoundError()), (self.detect, subprocess.TimeoutExpired([], 4)),
                             (self.clocks, PermissionError())):
            probe.side_effect = error
            with self.subTest(error=error), self.assertRaisesRegex(RuntimeError, "confirm KVM"):
                linux.check_cpu(GENERIC)
            probe.side_effect = None


class RuntimeTests(unittest.TestCase):
    def test_report_binds_runtime_and_image_to_verified_bytes(self):
        path = Mock()
        data = b'{"image":"lab","runtime":"3.13 x86_64 kernel"}'
        path.read_bytes.return_value = data
        self.assertEqual(linux.check_runtime(path, "lab", "kernel"), {
            "runtime": "3.13 x86_64 kernel", "imageID": "lab",
            "verificationSHA256": hashlib.sha256(data).hexdigest()})

    def test_wrong_image_architecture_kernel_or_missing_runtime(self):
        path = Mock()
        for image, runtime in (("other", "3.13 x86_64 kernel"), ("lab", "3.13 aarch64 kernel"),
                               ("lab", "3.13 x86_64 other"), ("lab", "")):
            path.read_bytes.return_value = json.dumps(dict(image=image, runtime=runtime)).encode()
            with self.subTest(image=image, runtime=runtime), self.assertRaises(RuntimeError):
                linux.check_runtime(path, "lab", "kernel")
