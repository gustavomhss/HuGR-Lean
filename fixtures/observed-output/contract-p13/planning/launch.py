#!/usr/bin/env python3
"""Portable P13 launcher. No credential or native access in --verify-only.

The fixture enters a fresh loopback-only network and drops privileges before
Node. Live execution is an ordinary unprivileged process, admitted only on the
first creation push of the dedicated campaign branch. The real key travels in
one private pipe to the gateway-owning driver, never in its process environment.
"""
import argparse
from datetime import datetime, timezone
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import platform
import re
import signal
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[4]
BASE = "4ca959b3d8a8412f4db32ca960e7ec945eaad31c"
CAMPAIGN = "P13-20261206-contract-replication-1"
REPOSITORY = "gustavomhss/HuGR-Lean"
WORKFLOW = ".github/workflows/contract-p13-replication.yml"
FIXTURE_REF = "refs/heads/codex/lean-contract-p13-20261206"
LIVE_REF = "refs/heads/codex/lean-contract-p13-live-20261206"
LIVE_OUT = "/tmp/louis100-p13-execution-20261206"
LIVE_LAUNCH = "/tmp/louis100-p13-launch-20261206"
PLAN = "fixtures/observed-output/contract-p13/planning/execution-plan.json"
AUTHORIZATION = "fixtures/observed-output/contract-p13/planning/authorization.json"
DRIVER = "scripts/observed-output/contract-p13/runner.mjs"
BOOTSTRAP = "scripts/observed-output/contract-p13/ci_network_bootstrap.py"
KEY_ENV = "P13_OPENROUTER_KEY"
NODE_SHA = "a7ec1b37e6ff9d187e4198c5b6df9a4eb1c74dd31804fb3bac55cc4ceca1ac01"
OPENCODE_SHA = "2fee0aef0b324aee38da52198a39bc344737996a4f0a9fc7926daafe9a0a28c2"
CI_KEYS = ("GITHUB_ACTIONS", "GITHUB_SHA", "GITHUB_RUN_ID", "GITHUB_RUN_ATTEMPT",
           "GITHUB_REPOSITORY", "GITHUB_WORKFLOW_REF", "WORKFLOW_SHA", "GITHUB_EVENT_NAME",
           "GITHUB_REF", "RUNNER_OS")


def require(condition, message):
    if not condition:
        raise ValueError(message)


def sha(file):
    with Path(file).open("rb") as handle:
        return hashlib.file_digest(handle, "sha256").hexdigest()


def clean_env(node, ci=None):
    result = {"PATH": f"{Path(node).parent}:/usr/bin:/bin", "LANG": "C.UTF-8", "LC_ALL": "C.UTF-8", "TZ": "UTC"}
    if ci is not None:
        result.update({key: ci[key] for key in CI_KEYS})
    return result


def git(*args):
    env = {"PATH": "/usr/bin:/bin", "LANG": "C.UTF-8", "GIT_CONFIG_NOSYSTEM": "1",
           "GIT_CONFIG_GLOBAL": "/dev/null", "GIT_OPTIONAL_LOCKS": "0"}
    return subprocess.check_output(["git", "-c", "core.fsmonitor=false", "-C", str(ROOT), *args],
                                   env=env, timeout=30)


def committed(relative, expected=None):
    name = Path(relative)
    require(not name.is_absolute() and ".." not in name.parts, "Published input must be a relative checkout path")
    file = ROOT / name
    require(not file.is_symlink() and file.resolve().is_relative_to(ROOT), "Published input escapes checkout")
    content = file.read_bytes()
    require(content == git("show", "HEAD:" + name.as_posix()), "Published input bytes differ: " + str(name))
    if expected is not None:
        require(re.fullmatch(r"[0-9a-f]{64}", expected) and hashlib.sha256(content).hexdigest() == expected,
                "Published input digest differs: " + str(name))
    return content


def check_ci(ci, head, mode, event=None):
    require(set(ci) == set(CI_KEYS) and all(isinstance(value, str) for value in ci.values()), "Incomplete CI identity")
    require(ci["GITHUB_ACTIONS"] == "true" and ci["GITHUB_REPOSITORY"] == REPOSITORY, "Unexpected CI repository")
    require(re.fullmatch(r"[0-9a-f]{40}", head) is not None, "Expected full published commit")
    require(ci["GITHUB_SHA"] == ci["WORKFLOW_SHA"] == head, "Candidate and workflow SHA differ")
    require(re.fullmatch(r"[1-9][0-9]*", ci["GITHUB_RUN_ID"]) is not None and ci["GITHUB_RUN_ATTEMPT"] == "1",
            "Only the first workflow attempt is admitted; reruns are forbidden")
    require(ci["RUNNER_OS"] == "Linux" and ci["GITHUB_EVENT_NAME"] == "push", "Only a Linux push is admitted")
    expected_ref = FIXTURE_REF if mode == "fixture" else LIVE_REF
    require(ci["GITHUB_REF"] == expected_ref, "Wrong campaign branch")
    require(ci["GITHUB_WORKFLOW_REF"] == f"{REPOSITORY}/{WORKFLOW}@{expected_ref}", "Wrong workflow ref")
    if mode != "fixture":
        require(isinstance(event, dict), "Missing original push event")
        require(event.get("created") is True and event.get("deleted") is False, "Live requires branch creation, not later pushes")
        require(event.get("ref") == LIVE_REF and event.get("after") == head and event.get("before") == "0" * 40,
                "Live source lease differs from the branch creation event")
        require(event.get("repository", {}).get("full_name") == REPOSITORY, "Event repository differs")
    return ci


def check_source(head):
    require(git("rev-parse", "HEAD").decode().strip() == head, "Checkout differs from published candidate")
    require(git("diff", "--name-only", "HEAD").strip() == b"", "Tracked files changed")
    git("merge-base", "--is-ancestor", BASE, "HEAD")
    require(git("diff", "--no-renames", "--name-only", "--diff-filter=MDT", BASE, "HEAD").strip() == b"",
            "P13 must preserve every pre-existing file")
    for name in ("src", "package.json", "package-lock.json", "scripts/observed-output/native-dependencies"):
        require(git("rev-parse", f"{BASE}:{name}") == git("rev-parse", f"HEAD:{name}"), "Changed production/dependency identity")
    require(not git("diff", "--name-only", BASE, "HEAD", "--", ".npmrc", "npm-shrinkwrap.json", "yarn.lock",
                    "pnpm-lock.yaml", "bun.lock", "bun.lockb").strip(), "Additional dependency configuration is forbidden")
    for name in (WORKFLOW, DRIVER, BOOTSTRAP, Path(__file__).relative_to(ROOT).as_posix()):
        committed(name)


def check_plan(plan, mode, out, launcher):
    require(plan.get("schema") == "contract-p13-execution-plan-1" and plan.get("campaignID") == CAMPAIGN,
            "Unexpected campaign plan")
    require(re.fullmatch(r"[0-9a-f]{40}", plan.get("sourceFreezeCommit", "")) is not None, "Missing qualified source freeze")
    require(plan.get("outputDirectory") == LIVE_OUT and plan.get("launcherDirectory") == LIVE_LAUNCH,
            "Changed live output reservation")
    require(plan.get("sourceLease") == {"ref": LIVE_REF, "event": "push", "created": True, "runAttempt": 1},
            "Changed single-creation source lease")
    name = Path(plan.get("admissionFile", ""))
    require(name.parts[:4] == ("fixtures", "observed-output", "contract-p13", "admission") and name.name == "admission.json",
            "Unexpected prospective admission path")
    require(str(out) == LIVE_OUT, "Admitted output path differs")
    if mode == "real":
        require(str(launcher) == LIVE_LAUNCH, "Live launcher reservation differs")
    return name.as_posix()


def validate(args):
    ci = {key: os.environ.get(key, "") for key in CI_KEYS}
    event = None if args.mode == "fixture" else json.loads(Path(os.environ["GITHUB_EVENT_PATH"]).read_bytes())
    check_ci(ci, args.expected_head, args.mode, event)
    require(sys.platform == "linux" and platform.machine() == "x86_64" and os.getuid() > 0 and os.geteuid() == os.getuid(),
            "Execution requires an unprivileged Linux x64 runner")
    check_source(args.expected_head)
    for name in ("node", "opencode", "native_dependencies_root", "native_installation_receipt", "bundle", "endpoint_metadata", "endpoint_receipt", "out", "launcher_out"):
        value = Path(getattr(args, name))
        require(value.is_absolute() and ".." not in value.parts and not value.is_symlink(), "Runtime paths must be absolute and direct")
    require(sha(args.node) == NODE_SHA and sha(args.opencode) == OPENCODE_SHA, "Pinned executable identity differs")
    require(Path(args.bundle).is_dir() and Path(args.native_dependencies_root).is_dir(), "Missing prepared bundle/dependencies")
    require(Path(args.native_installation_receipt).is_file(), "Missing current native installation receipt")
    require(Path(args.endpoint_metadata).is_file() and Path(args.endpoint_receipt).is_file(), "Missing public endpoint evidence")
    require(not Path(args.out).exists(), "Output is already reserved; no repeat is permitted")
    if not args.inside_ci_network_namespace:
        require(not Path(args.launcher_out).exists(), "Launcher is already reserved; no repeat is permitted")
    plan = None
    if args.mode == "fixture":
        require(args.plan is None, "A live plan is not used for the fixture")
        suffix = f"{ci['GITHUB_RUN_ID']}-1"
        require(args.out == f"/tmp/louis100-p13-fixture-{suffix}" and args.launcher_out == f"/tmp/louis100-p13-fixture-launch-{suffix}",
                "Unexpected fixture reservation")
    else:
        require(not args.inside_ci_network_namespace and args.plan == PLAN, "Live/check cannot use a privileged bootstrap")
        plan = json.loads(committed(PLAN))
        admission = check_plan(plan, args.mode, Path(args.out), Path(args.launcher_out))
        committed(admission, plan["admissionSHA256"])
        committed(AUTHORIZATION)
        git("merge-base", "--is-ancestor", plan["sourceFreezeCommit"], "HEAD")
        if args.mode == "check":
            require(args.launcher_out == f"/tmp/louis100-p13-check-launch-{ci['GITHUB_RUN_ID']}-1", "Unexpected check receipt directory")
    return ci, plan


def driver_command(args, plan, credential_fd=None):
    command = [args.node, "--import", "tsx", str(ROOT / DRIVER), "--mode", args.mode, "--expected-head", args.expected_head,
               "--bundle", args.bundle, "--out", args.out, "--opencode", args.opencode,
               "--native-dependencies-root", args.native_dependencies_root, "--native-installation-receipt", args.native_installation_receipt,
               "--endpoint-metadata", args.endpoint_metadata,
               "--endpoint-receipt", args.endpoint_receipt]
    if args.mode == "fixture":
        command += ["--isolation-receipt", str(Path(args.launcher_out) / "ci-network-bootstrap.json")]
    else:
        command += ["--admission", str(ROOT / plan["admissionFile"]), "--admission-sha", plan["admissionSHA256"]]
    if credential_fd is not None:
        require(args.mode == "real", "Only real mode can receive a credential descriptor")
        command += ["--credential-fd", str(credential_fd)]
    return command


def save(directory, name, value, exclusive=False):
    with (directory / name).open("x" if exclusive else "w") as handle:
        handle.write(json.dumps(value, indent=2) + "\n")


def bootstrap_module():
    spec = importlib.util.spec_from_file_location("p13_bootstrap_guards", ROOT / BOOTSTRAP)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def fixture_boundary(args, ci):
    boundary = bootstrap_module()
    directory = Path(args.launcher_out)
    resume = {"node": args.node, "opencode": args.opencode, "nativeDependenciesRoot": args.native_dependencies_root,
              "nativeInstallationReceipt": args.native_installation_receipt,
              "bundle": args.bundle, "out": args.out, "expectedHead": args.expected_head,
              "endpointMetadata": args.endpoint_metadata, "endpointReceipt": args.endpoint_receipt}
    if not args.inside_ci_network_namespace:
        directory.mkdir(mode=0o700)
        intent = {"schema": "contract-p13-launch-intent-1", "mode": "fixture", "isolation": "ci-network-only",
                  "originalIdentity": boundary.require_original_identity(boundary.read_identity()), "resume": resume,
                  "ciContext": ci, "providerCredentialsForwarded": False, "launcherSHA256": sha(__file__),
                  "helperSHA256": {"ci_network_bootstrap.py": sha(ROOT / BOOTSTRAP)}}
        save(directory, "launch-intent.json", intent, True)
        result = subprocess.run(["/usr/bin/sudo", "-n", "/usr/bin/python3", "-I", "-S", "-B", str(ROOT / BOOTSTRAP),
                                 "--out", str(directory)], cwd=ROOT, env=clean_env(args.node), stdin=subprocess.DEVNULL)
        return result.returncode
    intent = boundary.read_owned_launch(directory, os.getuid())
    require(intent["resume"] == resume and intent["ciContext"] == ci, "Fixture resume differs from reserved launch")
    require(intent["launcherSHA256"] == sha(__file__) and intent["helperSHA256"]["ci_network_bootstrap.py"] == sha(ROOT / BOOTSTRAP),
            "Fixture sources changed across bootstrap")
    receipt = json.loads((directory / "ci-network-bootstrap.json").read_bytes())
    require(receipt["schema"] == "contract-p13-ci-network-bootstrap-1" and receipt["mode"] == "fixture" and
            receipt["isolation"] == "ci-network-only" and receipt["bootstrapSHA256"] == sha(ROOT / BOOTSTRAP), "Wrong isolation receipt")
    actual = boundary.require_dropped_identity(boundary.read_identity(), intent["originalIdentity"])
    require(actual["namespaces"] == receipt["droppedIdentity"]["namespaces"], "Namespace changed after privilege drop")
    boundary.read_network()
    boundary.standard_fds()
    return None


def private_credential_pipe(credential):
    require(isinstance(credential, str) and re.fullmatch(r"sk-or-v1-[0-9a-f]{64}", credential) is not None,
            "Missing or invalid campaign credential; no native child started")
    read_fd, write_fd = os.pipe2(os.O_CLOEXEC)
    try:
        payload = credential.encode("ascii")
        require(os.write(write_fd, payload) == len(payload), "Credential pipe write was incomplete")
    except BaseException:
        os.close(read_fd)
        raise
    finally:
        os.close(write_fd)
    return read_fd


def run_driver(args, ci, plan, credential):
    directory = Path(args.launcher_out)
    if args.mode != "fixture":
        directory.mkdir(mode=0o700)
    record = {"schema": "contract-p13-launch-receipt-1", "campaignID": CAMPAIGN, "mode": args.mode,
              "publishedHead": args.expected_head, "sourceFreezeCommit": plan["sourceFreezeCommit"] if plan else None,
              "ciContext": ci, "startedAt": datetime.now(timezone.utc).isoformat(), "state": "reserved",
              "credentialTransport": "private-pipe" if args.mode == "real" else "none", "credentialPersisted": False,
              "requestedSignals": [], "timedOut": False, "forcedKill": False, "relaunchAttempted": False,
              "childStarted": False, "exitCode": None}
    child, credential_fd = None, None
    def persist():
        save(directory, "launcher.json", record)
    def forward(signum, frame):
        record["requestedSignals"].append(signal.Signals(signum).name)
        if child is not None and child.poll() is None:
            child.send_signal(signal.SIGTERM if signum == signal.SIGHUP else signum)
        persist()
    try:
        persist()
        if args.mode == "real":
            credential_fd = private_credential_pipe(credential)
        credential = None
        command = driver_command(args, plan, credential_fd)
        for sig in (signal.SIGINT, signal.SIGTERM, signal.SIGHUP):
            signal.signal(sig, forward)
        with (directory / "stdout.log").open("xb") as stdout, (directory / "stderr.log").open("xb") as stderr:
            child = subprocess.Popen(command, cwd=ROOT, env=clean_env(args.node, ci), stdin=subprocess.DEVNULL,
                stdout=stdout, stderr=stderr, start_new_session=True,
                pass_fds=() if credential_fd is None else (credential_fd,))
            if credential_fd is not None:
                os.close(credential_fd)
                credential_fd = None
            record.update(state="running", childStarted=True, childPID=child.pid)
            persist()
            limit = 32 * 300 + 31 * 10 + 300 if args.mode == "real" else 900
            try:
                result = child.wait(timeout=limit)
            except subprocess.TimeoutExpired:
                record["timedOut"] = True
                forward(signal.SIGTERM, None)
                try:
                    result = child.wait(timeout=20)
                except subprocess.TimeoutExpired:
                    record["forcedKill"] = True
                    os.killpg(child.pid, signal.SIGKILL)
                    result = child.wait(timeout=5)
        clean_exit = result == 0 and not record["requestedSignals"] and not record["timedOut"] and not record["forcedKill"]
        record.update(state="finished" if clean_exit else "STOP", exitCode=result)
        return 0 if clean_exit else 1
    except BaseException as error:
        record.update(state="STOP", launcherError={"type": type(error).__name__, "message": str(error)})
        if child is not None and child.poll() is None:
            try:
                forward(signal.SIGTERM, None)
                try:
                    record["exitCode"] = child.wait(timeout=20)
                except subprocess.TimeoutExpired:
                    record["forcedKill"] = True
                    os.killpg(child.pid, signal.SIGKILL)
                    record["exitCode"] = child.wait(timeout=5)
            except BaseException as cleanup_error:
                record["cleanupError"] = {"type": type(cleanup_error).__name__, "message": str(cleanup_error)}
        raise
    finally:
        if credential_fd is not None:
            os.close(credential_fd)
        record["finishedAt"] = datetime.now(timezone.utc).isoformat()
        active_error = sys.exc_info()[0] is not None
        try:
            persist()
        except BaseException as receipt_error:
            if not active_error:
                raise
            print(json.dumps({"state": "STOP", "launcherReceiptWriteFailure": type(receipt_error).__name__}), file=sys.stderr)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--mode", choices=("check", "fixture", "real"), required=True)
    for name in ("expected-head", "node", "opencode", "native-dependencies-root", "native-installation-receipt", "bundle", "out", "launcher-out",
                 "endpoint-metadata", "endpoint-receipt"):
        parser.add_argument("--" + name, required=True)
    parser.add_argument("--plan")
    parser.add_argument("--verify-only", action="store_true")
    parser.add_argument("--inside-ci-network-namespace", action="store_true")
    args = parser.parse_args()
    require(not args.inside_ci_network_namespace or args.mode == "fixture", "Only the fixture can resume a namespace")
    ci, plan = validate(args)
    if args.verify_only:
        print(json.dumps({"verified": True, "publishedHead": args.expected_head, "mode": args.mode, "modelRequests": 0}))
        return 0
    if args.mode == "fixture":
        result = fixture_boundary(args, ci)
        if result is not None:
            return result
    return run_driver(args, ci, plan, os.environ.pop(KEY_ENV, None) if args.mode == "real" else None)


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as failure:
        print(json.dumps({"state": "STOP", "launcherFailureType": type(failure).__name__, "message": str(failure)}), file=sys.stderr)
        sys.exit(1)
