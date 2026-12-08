"""Prove installed one-shot PTY passthrough, including native descendant hangup.

Usage: python3 scripts/gh-actions-session-boundary-smoke.py NODE DIST/cli/index.js
The controlled Python driver is not native-harness or real-gh compatibility proof.
This endpoint deliberately retains raw output; it is not qualified for compact views.
"""
import argparse
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import shlex
import shutil
import tempfile
import time

from gh_actions_fixture import BODY, invocations
from gh_actions_session_terminal import SessionTerminal

_spec = importlib.util.spec_from_file_location("matrix_terminal_smoke", Path(__file__).with_name("gh-actions-terminal-smoke.py"))
base = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(base)
ARGS = base.ARGS
SHA = lambda value: hashlib.sha256(value).hexdigest()
DESCRIPTOR_BYTES = b"descriptor evidence \x00caf\xc3\xa9\n"


def package_manifest(lean):
    assert lean.name == "index.js" and lean.parent.name == "cli", lean
    package = lean.parent.parent.parent
    files = [package / "package.json", *(path for path in (package / "dist").rglob("*") if path.is_file())]
    entries = [{"path": path.relative_to(package).as_posix(), "bytes": path.stat().st_size,
                "sha256": SHA(path.read_bytes())} for path in sorted(files)]
    encoded = json.dumps(entries, sort_keys=True, separators=(",", ":")).encode()
    return {"sha256": SHA(encoded), "fileCount": len(entries), "files": entries}


def enrich_fixture(native):
    """Instrument only the generated controlled producer; installed Lean stays exact."""
    text = native.read_text()
    text = text.replace('area = Path(os.environ["GH_MATRIX_AREA"])', '''area = Path(os.environ["GH_MATRIX_AREA"])
def foreground():
    try: return os.tcgetpgrp(0)
    except OSError: return None''')
    text = text.replace('"pid": os.getpid()',
                        '"pid": os.getpid(), "pgid": os.getpgrp(), "sid": os.getsid(0), '
                        '"foreground": foreground(), "tty": [os.isatty(fd) for fd in (0, 1, 2)]')
    text = text.replace('body = (area / "body").read_bytes()',
                        'if "GH_MATRIX_FD" in os.environ: os.write(int(os.environ["GH_MATRIX_FD"]), '
                        + repr(DESCRIPTOR_BYTES) + ')\nbody = (area / "body").read_bytes()')
    text += r'''
if mode.startswith("late-"):
    _, disposition, milliseconds = mode.split("-")
    owner = os.getpid()
    ready_read, ready_write = os.pipe()
    child = os.fork()
    if child == 0:
        os.close(ready_read)
        def event(name):
            with (area / "late-events.jsonl").open("a") as handle:
                handle.write(json.dumps({"event": name}) + "\n")
        def hangup(_signal, _frame):
            event("SIGHUP")
            if disposition == "default":
                signal.signal(signal.SIGHUP, signal.SIG_DFL)
                os.kill(os.getpid(), signal.SIGHUP)
        signal.signal(signal.SIGHUP, hangup)
        os.write(ready_write, b"ready")
        os.close(ready_write)
        while os.getppid() == owner:
            time.sleep(.001)
        time.sleep(int(milliseconds) / 1000)
        os.write(1, b"LATE NATIVE WRITER\n")
        event("write")
        os._exit(0)
    os.close(ready_write)
    os.read(ready_read, 5)
    os.close(ready_read)
    os._exit(0)
'''
    native.write_text(text)


def once(directory, before, args=ARGS):
    emitted = invocations(directory)[before:]
    assert len(emitted) == 1 and emitted[0]["argv"] == args, ("native execution or argv changed", emitted)
    return emitted[0]


def exact(output, status, expected=BODY, expected_status=0):
    assert (output, status) == (expected, expected_status), {
        "bytes": len(output), "expectedBytes": len(expected), "status": status, "expectedStatus": expected_status,
        "outputSHA256": SHA(output), "expectedSHA256": SHA(expected)}


def terminal_call(executable, arguments, env, directory, args=ARGS, leader=True):
    before = len(invocations(directory))
    with SessionTerminal(executable, arguments, env) as terminal:
        output, status = terminal.finish()
    call = once(directory, before, args)
    assert all(call[key] == terminal.pid for key in ("pgid", "sid", "foreground")), call
    if leader:
        assert call["pid"] == terminal.pid, call
    assert call["tty"] == [True, True, True], call
    return output, status, call


def installed(active, directory, args=ARGS, shell="/bin/bash", suffix=""):
    # The shell receives the unchanged literal gh command; no exec or wrapper prefix.
    return terminal_call(shell, ["-c", "gh " + shlex.join(args) + suffix], active, directory, args)


def literal_cases(native, active, directory, checks):
    variants = [ARGS, ["run", "view", "--log-failed", "123", "--attempt=2", "--repo=example/controlled"],
                ["run", "view", "--job=456", "--log"],
                ["run", "view", "-j", "456", "--log-failed", "-a", "1", "-R", "example/controlled"],
                ["run", "view", "123", "--job", "456", "--log"], ["run", "view", "--log"]]
    for shell in ("/bin/bash", shutil.which("zsh")):
        for args in variants:
            output, status, call = installed(active, directory, args, shell)
            exact(output, status)
            checks.append({"case": "literal-session-native", "shell": Path(shell).name,
                           "command": "gh " + shlex.join(args), "argv": args, "nativeProcess": call,
                           "compact": False, "bytes": len(output), "status": status,
                           "outputSHA256": SHA(output), "exact": True, "executions": 1})
    for mode in ("failure", "warning", "invalid", "ansi", "bom-crlf"):
        env = dict(active, GH_MATRIX_MODE=mode)
        original, original_status, _ = terminal_call(native, ARGS, env, directory)
        output, status, _ = installed(env, directory)
        exact(output, status, original, original_status)
        checks.append({"case": "native-boundary", "mode": mode, "status": status, "exact": True,
                       "originalSHA256": SHA(original), "outputSHA256": SHA(output), "executions": 1})


def captured_controls(native, active, directory, checks):
    for shell in ("/bin/bash", shutil.which("zsh")):
        for mode in ("normal", "failure", "warning"):
            env = dict(active, GH_MATRIX_MODE=mode)
            original = base.run([str(native), *ARGS], env)
            before = len(invocations(directory))
            actual = base.run([shell, "-c", "gh " + shlex.join(ARGS)], env)
            once(directory, before)
            base.assert_native(original, actual, ("ordinary capture_output changed", shell, mode))
            checks.append({"case": "capture-output-native", "shell": Path(shell).name, "mode": mode,
                           "status": actual.returncode, "stdoutSHA256": SHA(actual.stdout),
                           "stderrSHA256": SHA(actual.stderr), "exact": True, "executions": 1})


def descriptor_controls(native, active, directory, checks):
    for fd in (3, 9):
        env = dict(active, GH_MATRIX_FD=str(fd))
        target = directory / f"descriptor-{fd}"
        suffix = f" {fd}>" + shlex.quote(str(target))
        for shell in ("/bin/bash", shutil.which("zsh")):
            roles = []
            for executable in (str(native), "gh"):
                command = shlex.join([executable, *ARGS]) + suffix
                output, status, call = terminal_call(shell, ["-c", command], env, directory, leader=False)
                exact(output, status)
                assert target.read_bytes() == DESCRIPTOR_BYTES, ("extra descriptor changed", fd, shell)
                roles.append(call["pid"] == call["sid"])
            # A shell may retain its process while managing a descriptor redirect.
            assert roles[0] == roles[1], ("native shell process ownership changed", fd, shell, roles)
            checks.append({"case": "inherited-descriptor-native", "fd": fd, "shell": Path(shell).name,
                           "status": status, "exact": True, "stdoutSHA256": SHA(BODY),
                           "descriptorSHA256": SHA(DESCRIPTOR_BYTES), "nativeIsSessionLeader": roles[1],
                           "executionsPerCall": 1})


def late_writers(native, active, directory, checks):
    for milliseconds in (50, 400):
        for disposition in ("default", "ignore"):
            env = dict(active, GH_MATRIX_MODE=f"late-{disposition}-{milliseconds}")
            observations = []
            for enabled in (False, True):
                events_file = directory / "late-events.jsonl"
                events_file.unlink(missing_ok=True)
                started = time.monotonic()
                output, status, _ = installed(env, directory) if enabled else terminal_call(native, ARGS, env, directory)
                events = [json.loads(line)["event"] for line in events_file.read_text().splitlines()]
                observations.append({"status": status, "bytes": len(output), "outputSHA256": SHA(output),
                                     "events": events, "elapsedMs": (time.monotonic() - started) * 1000})
                expected_events = ["SIGHUP"] if disposition == "default" else ["SIGHUP", "write"]
                assert events == expected_events, ("native descendant signal changed", observations)
                expected = BODY if disposition == "default" else BODY + b"LATE NATIVE WRITER\n"
                exact(output, status, expected)
            checks.append({"case": "session-descendant-lifecycle", "delayAfterProducerExitMs": milliseconds,
                           "childHupDisposition": disposition, "native": observations[0], "active": observations[1],
                           "exact": True, "executionsPerCall": 1})


def prove(node, lean, directory):
    assert os.name == "posix" and Path("/proc/self/stat").is_file(), "Linux process proof required"
    assert shutil.which("zsh"), "Zsh required for boundary qualification"
    ruby = base.run(["/usr/bin/ruby", "--disable=gems", "-rpty", "-rio/console", "-rsocket", "-e", "puts RUBY_VERSION"], os.environ)
    assert ruby.returncode == 0, "real system Ruby must be available; do not qualify missing-runtime fallback"
    before = package_manifest(lean)
    native, _, active = base.configured(node, lean, directory)
    selection = base.run(["/bin/bash", "-c", "command -v gh"], active)
    shim = Path(selection.stdout.decode().strip())
    assert selection.returncode == 0 and shim != native and shim.is_file(), "activated global shim was not selected"
    enrich_fixture(native)
    checks = []
    literal_cases(native, active, directory, checks)
    base.native_invariants(native, active, directory, checks)
    captured_controls(native, active, directory, checks)
    descriptor_controls(native, active, directory, checks)
    late_writers(native, active, directory, checks)
    assert package_manifest(lean) == before, "installed package was modified during proof"
    return {"candidateSHA": os.environ.get("CANDIDATE_SHA") or os.environ.get("GITHUB_SHA"),
            "producer": "controlled Python fixture; not real-gh or native-harness attribution",
            "endpoint": "literal one-shot command owns PID = PGID = SID = foreground group",
            "qualification": {"nativePassthrough": True, "compactView": False, "nativeHarness": False},
            "activationCount": 1, "installedPackageManifest": before, "installedPackageUnchanged": True,
            "activatedGhShimSelected": True, "activatedGhShimSHA256": SHA(shim.read_bytes()),
            "versions": {"node": base.run([node, "--version"], active).stdout.decode().strip(),
                         "ruby": ruby.stdout.decode().strip(),
                         "bash": base.run(["/bin/bash", "--version"], active).stdout.decode().splitlines()[0],
                         "zsh": base.run([shutil.which("zsh"), "--version"], active).stdout.decode().strip()},
            "rawArtifacts": False, "checks": checks}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("node")
    parser.add_argument("lean", type=Path)
    args = parser.parse_args()
    with tempfile.TemporaryDirectory(prefix="lean-gh-session-boundary-") as scratch:
        report = prove(args.node, args.lean.resolve(), Path(scratch))
    print(json.dumps(report))
