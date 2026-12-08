"""A1/A4/A5 installed boundary proof with a controlled producer, never real-gh attribution.

Usage: python3 scripts/gh-actions-terminal-smoke.py NODE DIST/cli/index.js [--baseline]
All original logs stay in an ephemeral directory. Only hashes and measurements are emitted.
Fault injections change an isolated byte-identical installed copy and restore it afterward.
"""
import argparse
import contextlib
import hashlib
import json
import os
from pathlib import Path
import re
import select
import shlex
import shutil
import signal
import stat
import subprocess
import sys
import tempfile
import termios
import time

from gh_actions_fixture import BODY, install_fixture, invocations, reset_gate, wait_file
from gh_actions_terminal import Terminal, children, collector_under, processes, until

SHA = lambda data: hashlib.sha256(data).hexdigest()
ARGS = ["run", "view", "123", "--log", "--repo", "example/controlled"]


def run(argv, env, **options):
    return subprocess.run(argv, env=env, capture_output=True, timeout=30, **options)


def cli(node, lean, env, *args):
    return run([node, str(lean), *args], env)


@contextlib.contextmanager
def fault(file, old, new):
    original = file.read_bytes()
    assert original.count(old.encode()) == 1, ("fault boundary changed", str(file), old)
    file.write_bytes(original.replace(old.encode(), new.encode(), 1))
    try:
        yield
    finally:
        file.write_bytes(original)
        assert file.read_bytes() == original, "fault was not restored"


def copy_candidate(lean, directory):
    assert lean.name == "index.js" and lean.parent.name == "cli", lean
    distribution = lean.parent.parent
    package = directory / "candidate"
    package.mkdir()
    shutil.copytree(distribution, package / "dist")
    shutil.copy2(distribution.parent / "package.json", package / "package.json")
    copied = package / "dist/cli/index.js"
    assert copied.read_bytes() == lean.read_bytes()
    return copied


def configured(node, lean, directory):
    home = directory / "home"
    home.mkdir()
    native = install_fixture(directory)
    env = dict(os.environ, HOME=str(home), XDG_CONFIG_HOME=str(home / "config"),
               PATH=str(native.parent) + os.pathsep + os.environ["PATH"], SHELL="/bin/bash",
               TERM="xterm-256color", GH_MATRIX_AREA=str(directory), LC_ALL="C.UTF-8")
    for key in ("BASH_ENV", "ENV", "NODE_OPTIONS", "NODE_DEBUG", "NODE_DEBUG_NATIVE", "NODE_REDIRECT_WARNINGS",
                "NODE_V8_COVERAGE", "NODE_CHANNEL_FD", "NODE_UNIQUE_ID", "HUGR_LEAN_LAUNCH_SHELL", "ZDOTDIR"):
        env.pop(key, None)
    # A distribution's /etc/profile may replace PATH; the fixture is a user's native tool.
    (home / ".bash_profile").write_text("export PATH=" + shlex.quote(env["PATH"]) + "\n")
    result = cli(node, lean, env, "on")
    assert (result.returncode, result.stdout) == (0, b"on\n"), result.stderr
    inherited = run(["/bin/bash", "-lc", 'printf "%s" "$PATH"'], env)
    assert inherited.returncode == 0, inherited.stderr
    active = dict(env, PATH=inherited.stdout.decode())
    return native, env, active


def observe_terminal(executable, args, env, directory):
    before = len(invocations(directory))
    with Terminal(str(executable), args, env) as terminal:
        visible, status = terminal.finish()
    calls = invocations(directory)[before:]
    assert len(calls) == 1, ("producer executed more than once", calls)
    return visible, status, calls[0]


def assert_native(expected, actual, name):
    assert (actual.returncode, actual.stdout, actual.stderr) == (expected.returncode, expected.stdout, expected.stderr), name


def check_recovery(node, lean, env, view, original, checks):
    ids = re.findall(rb"\[full output: hugr-lean recall (gh-actions:[a-f0-9]{32})\]", view)
    assert len(ids) == 1, ("one usable recall receipt required", view[:512])
    receipt = ids[0].decode()
    identifier = receipt.removeprefix("gh-actions:")
    recovered = cli(node, lean, env, "recall", receipt)
    assert (recovered.returncode, recovered.stdout, recovered.stderr) == (0, original, b"")
    root = Path(env["HOME"]) / ".cache/hugr-lean/gh-actions"
    record = root / (identifier + ".json")
    assert stat.S_IMODE(root.stat().st_mode) == 0o700 and stat.S_IMODE(record.stat().st_mode) == 0o600
    assert root.stat().st_uid == os.getuid() and record.stat().st_uid == os.getuid()
    checks.append({"case": "recall", "inputBytes": len(original), "viewBytes": len(view),
                   "originalSHA256": SHA(original), "recoveredSHA256": SHA(recovered.stdout),
                   "ownerOnly": True, "exact": True})
    return receipt, record


def native_invariants(native, active, directory, checks):
    for shell in ("/bin/bash", shutil.which("zsh")):
        if shell is None:
            continue
        for mode in ("normal", "failure", "warning"):
            env = dict(active, GH_MATRIX_MODE=mode)
            original = run([str(native), *ARGS], env)
            before = len(invocations(directory))
            call = "gh " + shlex.join(ARGS)
            pipe = run([shell, "-c", "set -o pipefail; " + call + " | cat"], env)
            assert_native(original, pipe, (shell, mode, "pipe"))
            target = directory / "redirect"
            redirected = run([shell, "-c", call + " > " + shlex.quote(str(target))], env)
            assert (redirected.returncode, target.read_bytes(), redirected.stderr) == (original.returncode, original.stdout, original.stderr)
            calls = invocations(directory)[before:]
            assert len(calls) == 2 and all(item["argv"] == ARGS for item in calls)
            checks.append({"case": "pipe-redirect", "shell": Path(shell).name, "mode": mode,
                           "status": original.returncode, "stdoutSHA256": SHA(original.stdout),
                           "stderrSHA256": SHA(original.stderr), "exact": True, "executionsPerCall": 1})


def terminal_cases(node, lean, native, active, directory, baseline, checks):
    supported = [ARGS, ["run", "view", "--log-failed", "123", "--attempt=2", "--repo=example/controlled"],
                 ["run", "view", "--job=456", "--log"],
                 ["run", "view", "-j", "456", "--log-failed", "-a", "1", "-R", "example/controlled"]]
    shells = ["/bin/bash", shutil.which("zsh")]
    for shell in filter(None, shells):
        for args in supported:
            view, status, call = observe_terminal(shell, ["-c", "gh " + shlex.join(args)], active, directory)
            assert status == 0 and call["argv"] == args
            if baseline:
                assert view == BODY
            else:
                assert len(view) < len(BODY) and len(view) <= 16 * 1024, ("compact first view required", shell, args, len(view), len(BODY))
                assert b"TestWindowsPath: expected caf\xc3\xa9; received unknown" in view
                assert b"UNKNOWN STEP" in view
                check_recovery(node, lean, active, view, BODY, checks)
            checks.append({"case": "terminal", "shell": Path(shell).name, "argv": args,
                           "compact": not baseline, "status": status, "executions": 1})
    unsupported = [["run", "view", "123", "--job", "456", "--log"], ["run", "view", "--log"],
                   ["run", "view", "123"], ["run", "view", "123", "--json", "jobs"], ["run", "view", "--help"]]
    for args in unsupported:
        out, code, call = observe_terminal("/bin/bash", ["-c", "gh " + shlex.join(args)], active, directory)
        assert (out, code, call["argv"]) == (BODY, 0, args)
    for mode in ("failure", "warning", "invalid", "unknown", "ansi", "bom-crlf", "oversize", "stall"):
        env = dict(active, GH_MATRIX_MODE=mode)
        original, original_code, _ = observe_terminal(native, ARGS, env, directory)
        actual, code, call = observe_terminal("/bin/bash", ["-c", "gh " + shlex.join(ARGS)], env, directory)
        assert call["argv"] == ARGS and code == original_code
        # Valid UTF-8 controls may be safely escaped in the view, with exact raw recall.
        if mode in ("bom-crlf", "ansi") and actual != original:
            if mode == "ansi":
                assert not any((ord(char) < 32 and char not in "\n\t") or 0x7f <= ord(char) <= 0x9f
                               for char in actual.decode("utf-8")), "live display control survived reordering"
            check_recovery(node, lean, active, actual, original, checks)
        else:
            assert actual == original, (mode, len(original), len(actual))
        checks.append({"case": "native-boundary", "mode": mode, "status": code,
                       "bytes": len(original), "originalSHA256": SHA(original), "exact": True,
                       "display": "native" if actual == original else "verified-safe-compact"})


def kill_collector(active, directory, checks, before_readback=False):
    reset_gate(directory)
    env = dict(active, GH_MATRIX_MODE="gated", GH_MATRIX_READBACK=str(directory / "readback"))
    before = len(invocations(directory))
    with Terminal("/bin/bash", ["-c", "exec gh " + shlex.join(ARGS)], env) as terminal:
        try:
            wait_file(directory / "ready")
            collector = until(lambda: collector_under(terminal.job))
            broker, = children(collector)
            assert terminal.quiet(), "original should be held until complete"
            if before_readback:
                (directory / "release").touch()
                wait_file(directory / "readback")
                assert terminal.quiet(), "receipt not verified: no replacement may escape"
            os.kill(collector, signal.SIGKILL)
            if not before_readback:
                prefix = terminal.collect(16384, exact=False)
                assert len(prefix) <= len(BODY) // 2 and BODY.startswith(prefix)
                (directory / "release").touch()
            assert terminal.collect(len(BODY)) == BODY
            until(lambda: broker not in processes())
            assert terminal.quiet(), "duplicate terminal bytes"
            assert terminal.event() in (-signal.SIGKILL, 128 + signal.SIGKILL)
        finally:
            (directory / "release").touch()
    calls = invocations(directory)[before:]
    assert len(calls) == 1 and calls[0]["argv"] == ARGS
    checks.append({"case": "kill-before-readback" if before_readback else "kill-during-capture",
                   "originalSHA256": SHA(BODY), "outputSHA256": SHA(bytes(terminal.output)),
                   "exact": True, "executions": 1, "terminalSurvived": True})


def large_stream(node, lean, native, active, directory, baseline, checks):
    env = dict(active, GH_MATRIX_MODE="large")
    original, code, _ = observe_terminal(native, ARGS, env, directory)
    assert code == 0 and 7198130 <= len(original) < 16 * 1024 * 1024
    started = time.monotonic()
    view, code, call = observe_terminal("/bin/bash", ["-c", "gh " + shlex.join(ARGS)], env, directory)
    elapsed = (time.monotonic() - started) * 1000
    assert code == 0 and call["argv"] == ARGS
    if baseline:
        assert view == original
    else:
        assert 0 < len(view) < len(original) and len(view) <= 16 * 1024, ("controlled7.2MB first view", len(view))
        check_recovery(node, lean, env, view, original, checks)
    checks.append({"case": "controlled-large", "source": "repeated controlled valid gh frames; not the historic public capture",
                   "originalBytes": len(original), "originalSHA256": SHA(original), "viewBytes": len(view),
                   "compact": not baseline, "activeElapsedMs": elapsed, "rawUploaded": False})


def signals(native, active, directory, checks):
    for name, signum, keyboard in (("SIGTERM", signal.SIGTERM, False), ("Ctrl-C", signal.SIGINT, True)):
        outcomes = []
        for executable, args in ((native, ARGS), ("/bin/bash", ["-c", "exec gh " + shlex.join(ARGS)])):
            reset_gate(directory)
            env = dict(active, GH_MATRIX_MODE="ctrl-c" if keyboard else "signal")
            with Terminal(str(executable), args, env) as terminal:
                # Compare producer bytes, independently of the line discipline's user-key echo.
                if keyboard:
                    attrs = termios.tcgetattr(terminal.fd)
                    attrs[3] &= ~termios.ECHO
                    attrs[3] |= termios.NOFLSH
                    termios.tcsetattr(terminal.fd, termios.TCSANOW, attrs)
                # Native output has no broker reader; drain its PTY while awaiting the gate.
                deadline = time.monotonic() + 8
                while not (directory / "ready").exists() and time.monotonic() < deadline:
                    if select.select([terminal.fd], [], [], .02)[0]:
                        terminal.output.extend(os.read(terminal.fd, 65536))
                wait_file(directory / "ready", timeout=.1)
                if keyboard:
                    os.write(terminal.fd, b"\x03")
                else:
                    os.kill(terminal.job, signum)
                outcomes.append(terminal.finish())
        assert outcomes[0] == outcomes[1], (name, [(len(data), code) for data, code in outcomes])
        assert outcomes[0][1] == -signum
        checks.append({"case": "signal", "name": name, "status": -signum,
                       "bytes": len(outcomes[0][0]), "exact": True,
                       "terminalKeyEcho": False if keyboard else None,
                       "terminalNoFlush": True if keyboard else None})


def storage_faults(node, lean, active, directory, checks):
    raw = Path(active["HOME"]) / ".cache/hugr-lean/gh-actions"
    shutil.rmtree(raw, ignore_errors=True)
    raw.mkdir(parents=True, mode=0o755)
    os.chmod(raw, 0o755)
    out, code, _ = observe_terminal("/bin/bash", ["-c", "gh " + shlex.join(ARGS)], active, directory)
    assert (out, code) == (BODY, 0)
    os.chmod(raw, 0o700)
    # Occupy the default byte budget with a valid unexpired local record; do not evict it.
    record = raw / ("a" * 32 + ".json")
    now = int(time.time() * 1000)
    data = {"format": "hugr-lean/raw/2", "id": "a" * 32, "createdAt": now,
            "expiresAt": now + 3600000, "text": "x" * (64 * 1024 * 1024 - 4096)}
    record.write_text(json.dumps(data, separators=(",", ":")))
    record.chmod(0o600)
    out, code, _ = observe_terminal("/bin/bash", ["-c", "gh " + shlex.join(ARGS)], active, directory)
    assert (out, code) == (BODY, 0) and record.exists()
    record.unlink()
    view, code, _ = observe_terminal("/bin/bash", ["-c", "gh " + shlex.join(ARGS)], active, directory)
    assert code == 0
    receipt, record = check_recovery(node, lean, active, view, BODY, checks)
    data = json.loads(record.read_text())
    data["createdAt"], data["expiresAt"] = now - 2000, now - 1000
    record.write_text(json.dumps(data))
    expired = cli(node, lean, active, "recall", receipt)
    assert (expired.returncode, expired.stdout, expired.stderr) == (2, b"", b"unavailable\n")
    checks.append({"case": "storage-faults", "saveFailureNative": True, "capacityNative": True,
                   "existingRecordRetained": True, "expiryUnavailable": True})


def signal_readback(active, directory, checks):
    for name, signum in (("SIGINT", signal.SIGINT), ("SIGTERM", signal.SIGTERM)):
        reset_gate(directory)
        env = dict(active, GH_MATRIX_MODE="normal", GH_MATRIX_READBACK=str(directory / "readback"))
        before = len(invocations(directory))
        with Terminal("/bin/bash", ["-c", "exec gh " + shlex.join(ARGS)], env) as terminal:
            wait_file(directory / "readback")
            collector = until(lambda: collector_under(terminal.job))
            assert terminal.quiet(), "no unverified compact receipt may escape"
            started = time.monotonic()
            os.kill(collector, signum)
            output, status = terminal.finish(timeout=5)
            elapsed = (time.monotonic() - started) * 1000
            if (output, status) != (BODY, -signum):
                extra = output[len(BODY):] if output.startswith(BODY) else output[-1024:]
                diagnostic = {"case": "signal-before-readback", "signal": name, "status": status,
                              "outputBytes": len(output), "expectedBytes": len(BODY), "startsWithOriginal": output.startswith(BODY),
                              "outputSHA256": SHA(output), "extraBytes": len(extra),
                              "controlledExtraFirst1024": extra[:1024].decode("utf-8", "backslashreplace")}
                if os.environ.get("EVIDENCE_DIR"):
                    evidence = Path(os.environ["EVIDENCE_DIR"])
                    evidence.mkdir(parents=True, exist_ok=True)
                    (evidence / "process-failure-diagnostic.json").write_text(json.dumps(diagnostic, indent=2) + "\n")
                print(json.dumps(diagnostic), file=sys.stderr, flush=True)
            assert (output, status) == (BODY, -signum), (name, len(output), status)
        emitted = invocations(directory)[before:]
        assert len(emitted) == 1 and emitted[0]["argv"] == ARGS
        checks.append({"case": "signal-before-readback", "signal": name, "exact": True,
                       "status": status, "signalToCompletionMs": elapsed, "executions": 1})


def stalled_readback(active, directory, checks):
    reset_gate(directory)
    env = dict(active, GH_MATRIX_MODE="normal", GH_MATRIX_READBACK=str(directory / "readback"))
    before = len(invocations(directory))
    with Terminal("/bin/bash", ["-c", "exec gh " + shlex.join(ARGS)], env) as terminal:
        wait_file(directory / "readback")
        started = time.monotonic()
        while len(terminal.output) < len(BODY) and time.monotonic() - started < 13:
            if select.select([terminal.fd], [], [], .02)[0]:
                terminal.output.extend(os.read(terminal.fd, 65536))
        appeared_ms = (time.monotonic() - started) * 1000
        assert bytes(terminal.output) == BODY, ("storage stall: original not released by13s", len(terminal.output), appeared_ms)
        try:
            output, status = terminal.finish(timeout=max(.1, 14 - (time.monotonic() - started)))
        except AssertionError as error:
            raise AssertionError(("storage stall: original released but wrapper still alive after14s",
                                  {"originalAppearedMs": appeared_ms, "bytes": len(terminal.output)})) from error
        elapsed_ms = (time.monotonic() - started) * 1000
        assert (output, status) == (BODY, 0)
    emitted = invocations(directory)[before:]
    assert len(emitted) == 1 and emitted[0]["argv"] == ARGS
    checks.append({"case": "stalled-readback", "originalAppearedMs": appeared_ms, "completedMs": elapsed_ms,
                   "status": status, "exact": True, "executions": 1})


def injected_faults(node, lean, active, directory, checks):
    raw_module = lean.parent.parent / "raw/index.js"
    delayed = 'async get(id) {\n        await (await import("node:fs/promises")).writeFile(process.env.GH_MATRIX_READBACK, "get started");\n        await new Promise(resolve => setTimeout(resolve, 30000));'
    with fault(raw_module, "async get(id) {", delayed):
        kill_collector(active, directory, checks, before_readback=True)
        signal_readback(active, directory, checks)
        stalled_readback(active, directory, checks)
    with fault(raw_module, "async get(id) {", 'async get(id) {\n        return "wrong readback";'):
        view, code, _ = observe_terminal("/bin/bash", ["-c", "gh " + shlex.join(ARGS)], active, directory)
        assert (view, code) == (BODY, 0)
    module = lean.parent / "foreground-document-child.js"
    with fault(module, 'class LeanTerminalDocument', 'raise "controlled startup fault"\nclass LeanTerminalDocument'):
        view, code, call = observe_terminal("/bin/bash", ["-c", "gh " + shlex.join(ARGS)], active, directory)
        assert (view, code, call["argv"]) == (BODY, 0, ARGS)
    # Kill only Node after its first replacement bytes reach the pipe. The independent
    # broker sees an incomplete frame and must print the original to the still-live PTY.
    module = lean.parent / "foreground-terminal.js"
    partial_kill = '{ if (complete() && frame) reply.write(frame.subarray(0, 7), () => process.kill(process.pid, "SIGKILL")); else reply.end(); }'
    with fault(module, "reply.end(complete() ? frame : undefined);", partial_kill):
        view, code, call = observe_terminal("/bin/bash", ["-c", "exec gh " + shlex.join(ARGS)], active, directory)
        assert (view, code, call["argv"]) == (BODY, -signal.SIGKILL, ARGS)
    checks.append({"case": "isolated-injections", "readbackMismatchNative": True,
                   "startupFailureNativeOnce": True, "killWithIncompleteFrameNativeOnce": True, "allBytesRestored": True})


def prove(node, original_lean, directory, baseline):
    lean = copy_candidate(original_lean, directory)
    native, _, active = configured(node, lean, directory)
    checks = []
    native_invariants(native, active, directory, checks)
    terminal_cases(node, lean, native, active, directory, baseline, checks)
    large_stream(node, lean, native, active, directory, baseline, checks)
    signals(native, active, directory, checks)
    if not baseline:
        assert Path("/usr/bin/ruby").is_file(), "system Ruby required: do not call native passthrough a feature pass"
        assert shutil.which("zsh"), "Zsh required for the acceptance proof"
        kill_collector(active, directory, checks)
        storage_faults(node, lean, active, directory, checks)
        injected_faults(node, lean, active, directory, checks)
    return {"baseline": baseline, "producer": "controlled Python fixture (not native-gh compatibility evidence)",
            "activationCount": 1, "installedCLI_SHA256": SHA(original_lean.read_bytes()),
            "proofCLI_SHA256": SHA(lean.read_bytes()), "rawArtifacts": False,
            "versions": {"node": run([node, "--version"], active).stdout.decode().strip(),
                         "bash": run(["/bin/bash", "--version"], active).stdout.decode().splitlines()[0],
                         "zsh": run([shutil.which("zsh"), "--version"], active).stdout.decode().strip() if shutil.which("zsh") else None},
            "checks": checks}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("node")
    parser.add_argument("lean", type=Path)
    parser.add_argument("--baseline", action="store_true")
    args = parser.parse_args()
    with tempfile.TemporaryDirectory(prefix="lean-gh-matrix-") as scratch:
        report = prove(args.node, args.lean.resolve(), Path(scratch), args.baseline)
    print(json.dumps(report))
