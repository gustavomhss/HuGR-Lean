"""Offline tests of P12 launcher guards and exception stop; no OpenCode/provider."""
import contextlib
import importlib.util
import json
import os
from pathlib import Path
import signal
import subprocess
import sys
import tempfile
import time
import unittest
from unittest.mock import patch

SOURCE = Path(__file__).with_name("launch.py")
SPEC = importlib.util.spec_from_file_location("p12_launch", SOURCE)
launch = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(launch)


class LauncherGuards(unittest.TestCase):
    def arguments(self, check=False):
        return [str(SOURCE), "--expected-head", "a" * 40, "--plan", "unused.json", "--plan-sha", "b" * 64] + (["--check"] if check else [])

    def test_guard_failure_has_no_credential_or_native_spawn(self):
        with patch.object(sys, "argv", self.arguments()), patch.object(launch, "validate", side_effect=ValueError("guard rejected")), \
                patch.object(launch.getpass, "getpass") as credential, patch.object(launch.subprocess, "Popen") as spawn:
            with self.assertRaisesRegex(ValueError, "guard rejected"):
                launch.main()
            credential.assert_not_called()
            spawn.assert_not_called()

    def test_check_path_has_no_credential_or_native_spawn(self):
        with tempfile.TemporaryDirectory(prefix="p12-launch-check-") as directory:
            reserved = Path(directory) / "not-created"
            with patch.object(sys, "argv", self.arguments(True)), patch.object(launch, "validate", return_value=({}, "a" * 40, {"qualified": True}, {})), \
                    patch.object(launch, "NEW_LAUNCHER", str(reserved)), patch.object(launch.getpass, "getpass") as credential, \
                    patch.object(launch.subprocess, "Popen") as spawn, patch("builtins.print"):
                self.assertEqual(launch.main(), 0)
                credential.assert_not_called()
                spawn.assert_not_called()
                self.assertFalse(reserved.exists())

    def test_published_file_rejects_untracked_or_changed_bytes(self):
        with tempfile.TemporaryDirectory(prefix="p12-launch-git-") as directory:
            root = Path(directory)
            subprocess.run(["git", "init", "--quiet", str(root)], check=True)
            tracked = root / "tracked.json"
            tracked.write_text('{"published":true}\n')
            subprocess.run(["git", "-C", str(root), "add", "tracked.json"], check=True)
            subprocess.run(["git", "-C", str(root), "-c", "user.name=Offline test", "-c", "user.email=test@example.invalid", "commit", "--quiet", "-m", "Offline fixture"], check=True)
            head = subprocess.check_output(["git", "-C", str(root), "rev-parse", "HEAD"], text=True).strip()
            launch.published_file(root, head, tracked)
            untracked = root / "untracked.json"
            untracked.write_text('{}\n')
            with self.assertRaises(subprocess.CalledProcessError):
                launch.published_file(root, head, untracked)
            tracked.write_text('{"changed":true}\n')
            with self.assertRaisesRegex(ValueError, "exact published bytes"):
                launch.published_file(root, head, tracked)

    def test_post_spawn_print_error_stops_child_once(self):
        with tempfile.TemporaryDirectory(prefix="p12-launch-stop-") as directory:
            root = Path(directory)
            ready, stopped = root / "ready", root / "stopped"
            code = "import pathlib,signal,time,sys\nready,stopped=map(pathlib.Path,sys.argv[1:])\ndef stop(sig,frame):\n stopped.write_text('SIGTERM');sys.exit(0)\nsignal.signal(signal.SIGTERM,stop)\nready.write_text('ready')\nwhile True: time.sleep(.02)\n"
            plan = {"methodSourceSHA": "c" * 40, "campaignPlanSHA256": "d" * 64, "authorizationSHA256": "e" * 64,
                "command": [sys.executable, "-c", code, str(ready), str(stopped)]}
            def fail_print(*args, **kwargs):
                deadline = time.monotonic() + 3
                while not ready.exists() and time.monotonic() < deadline:
                    time.sleep(.01)
                self.assertTrue(ready.exists(), "Synthetic child failed to initialize")
                raise BrokenPipeError("synthetic post-spawn output failure")
            real_popen = subprocess.Popen
            original_handlers = {sig: signal.getsignal(sig) for sig in (signal.SIGINT, signal.SIGTERM, signal.SIGHUP)}
            try:
                with patch.object(sys, "argv", self.arguments()), patch.object(launch, "validate", return_value=(plan, "a" * 40, {"qualified": True}, {})), \
                        patch.object(launch, "check_git", return_value="a" * 40), patch.object(launch, "NEW_LAUNCHER", str(root / "launcher")), \
                        patch.object(launch, "NEW_OUTPUT", str(root / "unused-output")), patch.object(launch.os, "environ", {"PATH": os.defpath}), \
                        patch.object(launch.getpass, "getpass", return_value="sk-or-v1-" + "0" * 64), \
                        patch.object(launch.subprocess, "Popen", wraps=real_popen) as spawn, patch("builtins.print", side_effect=fail_print):
                    with self.assertRaises(BrokenPipeError):
                        launch.main()
                    self.assertEqual(spawn.call_count, 1)
                receipt = json.loads((root / "launcher/launcher.json").read_text())["exceptionStop"]
                self.assertEqual(receipt["requestedSignal"], "SIGTERM")
                self.assertTrue(receipt["exitObserved"])
                self.assertFalse(receipt["forcedKill"])
                self.assertFalse(receipt["qualifiedCleanup"])
                self.assertFalse(receipt["relaunchAttempted"])
                self.assertEqual(stopped.read_text(), "SIGTERM")
            finally:
                for sig, handler in original_handlers.items():
                    signal.signal(sig, handler)

    def test_forced_exception_stop_remains_unqualified(self):
        with tempfile.TemporaryDirectory(prefix="p12-launch-forced-") as directory:
            ready = Path(directory) / "ready"
            code = "import signal,pathlib,sys,time\nsignal.signal(signal.SIGTERM,signal.SIG_IGN)\npathlib.Path(sys.argv[1]).write_text('ready')\nwhile True:time.sleep(.02)\n"
            child = subprocess.Popen([sys.executable, "-c", code, str(ready)], start_new_session=True,
                stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, env={"PATH": os.defpath})
            try:
                deadline = time.monotonic() + 3
                while not ready.exists() and time.monotonic() < deadline:
                    time.sleep(.01)
                self.assertTrue(ready.exists())
                with patch.object(launch, "EXCEPTION_STOP_GRACE_SECONDS", .1):
                    receipt = launch.stop_owned_child(child)
                self.assertTrue(receipt["forcedKill"])
                self.assertTrue(receipt["exitObserved"])
                self.assertFalse(receipt["qualifiedCleanup"])
                self.assertFalse(receipt["relaunchAttempted"])
                self.assertEqual(receipt["exitCode"], -signal.SIGKILL)
            finally:
                if child.poll() is None:
                    os.killpg(child.pid, signal.SIGKILL)
                    child.wait(timeout=3)

    def test_signal_handler_has_bounded_stop_and_no_retry(self):
        with tempfile.TemporaryDirectory(prefix="p12-launch-signal-") as directory:
            root, handlers = Path(directory), {}
            ready = root / "ready"
            code = "import signal,pathlib,sys,time\nsignal.signal(signal.SIGTERM,signal.SIG_IGN)\npathlib.Path(sys.argv[1]).write_text('ready')\nwhile True:time.sleep(.02)\n"
            plan = {"methodSourceSHA": "c" * 40, "campaignPlanSHA256": "d" * 64, "authorizationSHA256": "e" * 64,
                "command": [sys.executable, "-c", code, str(ready)]}
            def interrupt_on_start(*args, **kwargs):
                if not json.loads(args[0]).get("started"):
                    return
                deadline = time.monotonic() + 3
                while not ready.exists() and time.monotonic() < deadline:
                    time.sleep(.01)
                self.assertTrue(ready.exists())
                handlers[signal.SIGTERM](signal.SIGTERM, None)
            real_popen = subprocess.Popen
            with patch.object(sys, "argv", self.arguments()), patch.object(launch, "validate", return_value=(plan, "a" * 40, {"qualified": True}, {})), \
                    patch.object(launch, "check_git", return_value="a" * 40), patch.object(launch, "NEW_LAUNCHER", str(root / "launcher")), \
                    patch.object(launch, "NEW_OUTPUT", str(root / "unused-output")), patch.object(launch.os, "environ", {"PATH": os.defpath}), \
                    patch.object(launch.getpass, "getpass", return_value="sk-or-v1-" + "0" * 64), \
                    patch.object(launch.signal, "signal", side_effect=lambda sig, fn: handlers.__setitem__(sig, fn)), \
                    patch.object(launch, "EXCEPTION_STOP_GRACE_SECONDS", .1), patch.object(launch.subprocess, "Popen", wraps=real_popen) as spawn, \
                    patch("builtins.print", side_effect=interrupt_on_start):
                self.assertEqual(launch.main(), 1)
                self.assertEqual(spawn.call_count, 1)
            receipt = json.loads((root / "launcher/launcher.json").read_text())
            self.assertEqual(receipt["requestedSignals"], [signal.SIGTERM])
            self.assertTrue(receipt["signalStop"]["forcedKill"])
            self.assertTrue(receipt["signalStop"]["exitObserved"])
            self.assertFalse(receipt["signalStop"]["qualifiedCleanup"])
            self.assertFalse(receipt["signalStop"]["relaunchAttempted"])


if __name__ == "__main__":
    unittest.main(verbosity=2)
