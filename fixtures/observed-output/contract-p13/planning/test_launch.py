#!/usr/bin/env python3
"""Offline launch guards. No sudo, native process, provider call or real key."""
import fcntl
import importlib.util
import os
from pathlib import Path
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location("p13_launch", Path(__file__).with_name("launch.py"))
launch = importlib.util.module_from_spec(spec)
spec.loader.exec_module(launch)
HEAD = "a" * 40


def ci(mode="real"):
    ref = launch.FIXTURE_REF if mode == "fixture" else launch.LIVE_REF
    return {"GITHUB_ACTIONS": "true", "GITHUB_SHA": HEAD, "GITHUB_RUN_ID": "12345", "GITHUB_RUN_ATTEMPT": "1",
            "GITHUB_REPOSITORY": launch.REPOSITORY, "GITHUB_WORKFLOW_REF": f"{launch.REPOSITORY}/{launch.WORKFLOW}@{ref}",
            "WORKFLOW_SHA": HEAD, "GITHUB_EVENT_NAME": "push", "GITHUB_REF": ref, "RUNNER_OS": "Linux"}


def event():
    return {"created": True, "deleted": False, "ref": launch.LIVE_REF, "after": HEAD,
            "before": "0" * 40, "repository": {"full_name": launch.REPOSITORY}}


def plan():
    return {"schema": "contract-p13-execution-plan-1", "campaignID": launch.CAMPAIGN, "sourceFreezeCommit": "b" * 40,
            "outputDirectory": launch.LIVE_OUT, "launcherDirectory": launch.LIVE_LAUNCH,
            "sourceLease": {"ref": launch.LIVE_REF, "event": "push", "created": True, "runAttempt": 1},
            "admissionFile": "fixtures/observed-output/contract-p13/admission/source-qualified/admission.json",
            "admissionSHA256": "c" * 64}


def args(directory, mode="real"):
    return SimpleNamespace(mode=mode, node="/official/bin/node", expected_head=HEAD, bundle="/bundle", out=str(directory / "out"),
        launcher_out=str(directory / "launcher"), opencode="/host/opencode", native_dependencies_root="/dependencies",
        endpoint_metadata="/public/models.json", endpoint_receipt="/public/receipt.json")


class LaunchGuards(unittest.TestCase):
    def test_only_first_branch_creation_can_admit_live(self):
        launch.check_ci(ci(), HEAD, "real", event())
        for field, value in (("created", False), ("created", "true"), ("deleted", True), ("before", "1" * 40),
                             ("after", "b" * 40), ("ref", launch.FIXTURE_REF)):
            changed = event()
            changed[field] = value
            with self.subTest(field=field, value=value), self.assertRaises(ValueError):
                launch.check_ci(ci(), HEAD, "real", changed)

    def test_reruns_wrong_workflow_and_identity_fail_closed(self):
        for field, value in (("GITHUB_RUN_ATTEMPT", "2"), ("GITHUB_SHA", "b" * 40), ("WORKFLOW_SHA", "b" * 40),
                ("GITHUB_REF", launch.FIXTURE_REF), ("GITHUB_EVENT_NAME", "workflow_dispatch"),
                ("GITHUB_REPOSITORY", "other/repository"), ("GITHUB_WORKFLOW_REF", "wrong"), ("RUNNER_OS", "Windows")):
            changed = ci()
            changed[field] = value
            with self.subTest(field=field), self.assertRaises(ValueError):
                launch.check_ci(changed, HEAD, "real", event())

    def test_fixture_branch_cannot_arm_real(self):
        launch.check_ci(ci("fixture"), HEAD, "fixture")
        with self.assertRaises(ValueError):
            launch.check_ci(ci("fixture"), HEAD, "real", event())
        with self.assertRaises(ValueError):
            launch.check_ci(ci(), HEAD, "fixture")

    def test_live_lease_and_reservations_are_fixed(self):
        accepted = launch.check_plan(plan(), "real", Path(launch.LIVE_OUT), Path(launch.LIVE_LAUNCH))
        self.assertTrue(accepted.endswith("/admission.json"))
        for field, value in (("campaignID", "P12"), ("sourceFreezeCommit", "short"), ("outputDirectory", "/other"),
                ("launcherDirectory", "/other"), ("admissionFile", "../../admission.json")):
            changed = plan()
            changed[field] = value
            with self.subTest(field=field), self.assertRaises(ValueError):
                launch.check_plan(changed, "real", Path(launch.LIVE_OUT), Path(launch.LIVE_LAUNCH))
        changed = plan()
        changed["sourceLease"]["runAttempt"] = 2
        with self.assertRaises(ValueError):
            launch.check_plan(changed, "real", Path(launch.LIVE_OUT), Path(launch.LIVE_LAUNCH))
        with self.assertRaises(ValueError):
            launch.check_plan(plan(), "real", Path("/reuse"), Path(launch.LIVE_LAUNCH))

    def test_environment_is_an_explicit_allowlist(self):
        with patch.dict(os.environ, {launch.KEY_ENV: "synthetic-not-a-key", "NODE_OPTIONS": "unexpected", "AWS_ACCESS_KEY_ID": "synthetic"}):
            environment = launch.clean_env("/official/bin/node", ci())
        self.assertEqual(set(environment), set(launch.CI_KEYS) | {"PATH", "LANG", "LC_ALL", "TZ"})
        self.assertEqual(environment["PATH"], "/official/bin:/usr/bin:/bin")
        self.assertNotIn(launch.KEY_ENV, environment)
        self.assertNotIn("NODE_OPTIONS", environment)

    def test_pipe_is_one_shot_and_cloexec_without_a_real_credential(self):
        synthetic = "sk-or-v1-" + "0" * 64
        descriptor = launch.private_credential_pipe(synthetic)
        try:
            self.assertTrue(fcntl.fcntl(descriptor, fcntl.F_GETFD) & fcntl.FD_CLOEXEC)
            self.assertEqual(os.read(descriptor, 1024).decode(), synthetic)
            self.assertEqual(os.read(descriptor, 1024), b"")
        finally:
            os.close(descriptor)
        for invalid in (None, "", "synthetic", synthetic + "\n"):
            with self.assertRaises(ValueError):
                launch.private_credential_pipe(invalid)

    def test_fixture_command_requires_isolation_and_has_no_credential(self):
        command = launch.driver_command(args(Path("/tmp/test"), "fixture"), None)
        self.assertIn("--isolation-receipt", command)
        self.assertNotIn("--credential-fd", command)
        self.assertNotIn("--admission", command)
        with self.assertRaises(ValueError):
            launch.driver_command(args(Path("/tmp/test"), "fixture"), None, 99)

    def test_missing_key_stops_before_any_child(self):
        with tempfile.TemporaryDirectory(prefix="p13-launch-test-", dir="/tmp") as directory:
            with patch.object(launch.subprocess, "Popen") as spawn:
                with self.assertRaisesRegex(ValueError, "Missing or invalid"):
                    launch.run_driver(args(Path(directory)), ci(), plan(), None)
                spawn.assert_not_called()
                receipt = __import__("json").loads((Path(directory) / "launcher/launcher.json").read_text())
        self.assertEqual(receipt["state"], "STOP")
        self.assertFalse(receipt["childStarted"])
        self.assertFalse(receipt["relaunchAttempted"])

    def test_failed_driver_is_preserved_without_retry_or_environment_key(self):
        fake = SimpleNamespace(pid=4321, wait=lambda **kwargs: 1, poll=lambda: 1)
        with tempfile.TemporaryDirectory(prefix="p13-launch-test-", dir="/tmp") as directory:
            with patch.object(launch.subprocess, "Popen", return_value=fake) as spawn, patch.object(launch.signal, "signal"):
                status = launch.run_driver(args(Path(directory)), ci(), plan(), "sk-or-v1-" + "0" * 64)
                self.assertEqual(spawn.call_count, 1)
                self.assertNotIn(launch.KEY_ENV, spawn.call_args.kwargs["env"])
                self.assertEqual(len(spawn.call_args.kwargs["pass_fds"]), 1)
                self.assertNotIn("sk-or-v1-" + "0" * 64, " ".join(spawn.call_args.args[0]))
                receipt = __import__("json").loads((Path(directory) / "launcher/launcher.json").read_text())
        self.assertEqual(status, 1)
        self.assertEqual(receipt["state"], "STOP")
        self.assertEqual(receipt["exitCode"], 1)
        self.assertFalse(receipt["relaunchAttempted"])

    def test_check_does_not_reserve_driver_output_or_pass_a_credential(self):
        fake = SimpleNamespace(pid=4321, wait=lambda **kwargs: 0, poll=lambda: 0)
        with tempfile.TemporaryDirectory(prefix="p13-launch-test-", dir="/tmp") as directory:
            selected = args(Path(directory), "check")
            with patch.object(launch.subprocess, "Popen", return_value=fake) as spawn, patch.object(launch.signal, "signal"):
                status = launch.run_driver(selected, ci(), plan(), None)
                self.assertEqual(spawn.call_args.kwargs["pass_fds"], ())
                self.assertEqual(spawn.call_args.args[0][spawn.call_args.args[0].index("--mode") + 1], "check")
            self.assertFalse(Path(selected.out).exists())
            self.assertTrue((Path(selected.launcher_out) / "launcher.json").exists())
        self.assertEqual(status, 0)

    def test_receipt_failure_does_not_replace_primary_launch_error(self):
        with tempfile.TemporaryDirectory(prefix="p13-launch-test-", dir="/tmp") as directory:
            with patch.object(launch, "save", side_effect=OSError("synthetic receipt failure")), patch.object(launch.subprocess, "Popen") as spawn:
                with self.assertRaisesRegex(OSError, "synthetic receipt failure"):
                    launch.run_driver(args(Path(directory)), ci(), plan(), None)
                spawn.assert_not_called()


if __name__ == "__main__":
    unittest.main(verbosity=2)
