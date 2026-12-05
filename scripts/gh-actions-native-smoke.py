"""Actual gh 2.79.0 public-log proof through one installed global activation.

Usage: python3 scripts/gh-actions-native-smoke.py NODE INSTALLED_LEAN
CAPTURE_DIR holds private transient native captures; EVIDENCE_DIR receives bounded
views and JSON measurements only. Native execve is counted with strace, never a fake gh.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import shlex
import shutil
import stat
import subprocess
import tempfile
import time

from gh_actions_terminal import Terminal

SHA = lambda data: hashlib.sha256(data).hexdigest()
RUN, JOB, REPO = "47482515888", "145556516920", "cli/cli"


def run(argv, env, **options):
    return subprocess.run(argv, env=env, capture_output=True, timeout=240, **options)


def calls(trace, native):
    result = []
    unfinished = {}
    pattern = re.compile(r'execve\(("(?:\\.|[^"\\])*"), (\[.*?\]), .*?\)\s+= 0')
    for line in trace.read_text().splitlines():
        tagged = re.match(r"\s*(\d+)\s+(.*)", line)
        if tagged:
            pid, line = tagged.groups()
            if line.endswith("<unfinished ...>"):
                unfinished[pid] = line[:-len("<unfinished ...>")]
                continue
            if line.startswith("<... execve resumed>"):
                line = unfinished.pop(pid, "") + line[len("<... execve resumed>"):]
        found = pattern.search(line)
        if not found:
            continue
        path, argv = json.loads(found[1]), json.loads(found[2])
        if Path(path).resolve() == native.resolve():
            result.append(argv)
    return result


def observed(shell, command, args, env, native, directory, terminal=True):
    trace = directory / ("exec-" + str(time.monotonic_ns()) + ".txt")
    argv = [shutil.which("strace"), "-qq", "-f", "-s", "65536", "-e", "trace=execve", "-o", str(trace), shell, "-c", command]
    started = time.monotonic()
    if terminal:
        with Terminal(argv[0], argv[1:], env) as session:
            output, status = session.finish(timeout=240)
        stderr = b""
    else:
        process = run(argv, env)
        output, stderr, status = process.stdout, process.stderr, process.returncode
    elapsed = (time.monotonic() - started) * 1000
    actual = calls(trace, native)
    assert len(actual) == 1 and actual[0][1:] == args, ("native gh argv/count changed", actual, args)
    trace.unlink()
    return output, stderr, status, elapsed


def recover(node, lean, env, view, native_bytes):
    ids = re.findall(rb"\[full output: hugr-lean recall ([a-f0-9]{32})\]", view)
    assert len(ids) == 1, "compact view must print exactly one usable receipt"
    receipt = ids[0].decode()
    restored = run([node, str(lean), "recall", receipt], env)
    assert (restored.returncode, restored.stdout, restored.stderr) == (0, native_bytes, b""), "receipt differs from independently observed native PTY bytes"
    directory = Path(env["HOME"]) / ".cache/hugr-lean/raw"
    file = directory / (receipt + ".json")
    assert stat.S_IMODE(directory.stat().st_mode) == 0o700 and stat.S_IMODE(file.stat().st_mode) == 0o600
    assert directory.stat().st_uid == file.stat().st_uid == os.getuid()
    return {"originalSHA256": SHA(native_bytes), "recoveredSHA256": SHA(restored.stdout), "byteExact": True,
            "rawDirectoryMode": "0700", "rawFileMode": "0600", "rawUploaded": False}


def setup(node, lean, directory):
    home = directory / "home"
    home.mkdir()
    old_home = Path(os.environ.get("HOME", str(Path.home())))
    native = Path(shutil.which("gh")).resolve()
    baseline = dict(os.environ, HOME=str(home), XDG_CONFIG_HOME=str(home / "config"), SHELL="/bin/bash",
                    GH_CONFIG_DIR=os.environ.get("GH_CONFIG_DIR", str(old_home / ".config/gh")),
                    XDG_CACHE_HOME=os.environ.get("XDG_CACHE_HOME", str(old_home / ".cache")),
                    GH_PAGER="cat", TERM="xterm-256color")
    for key in ("BASH_ENV", "ENV", "NODE_OPTIONS", "HUGR_LEAN_LAUNCH_SHELL", "GH_FORCE_TTY", "ZDOTDIR"):
        baseline.pop(key, None)
    (home / ".bash_profile").write_text("export PATH=" + shlex.quote(baseline["PATH"]) + "\n")
    activation = run([node, str(lean), "on"], baseline)
    assert (activation.returncode, activation.stdout) == (0, b"on\n"), activation.stderr
    inherited = run(["/bin/bash", "-lc", 'printf "%s" "$PATH"'], baseline)
    assert inherited.returncode == 0
    active = dict(baseline, PATH=inherited.stdout.decode())
    return native, baseline, active


def prove(node, lean, capture, evidence, directory):
    assert shutil.which("strace") and shutil.which("zsh") and Path("/usr/bin/ruby").exists()
    native, baseline, active = setup(node, lean, directory)
    version = run([str(native), "--version"], baseline).stdout.decode().splitlines()[0]
    assert "2.79.0" in version, version
    report = {"candidateSha": os.environ.get("CANDIDATE_SHA"), "ghVersion": version,
              "node": run([node, "--version"], baseline).stdout.decode().strip(),
              "bash": run(["/bin/bash", "--version"], baseline).stdout.decode().splitlines()[0],
              "zsh": run([shutil.which("zsh"), "--version"], baseline).stdout.decode().strip(),
              "platform": "Linux", "activationCount": 1, "nativeBoundary": "independent native gh execve trace + raw merged PTY",
              "rawUploaded": False, "cases": []}

    def publish():
        (evidence / "native-terminal-measurements.json").write_text(json.dumps(report, indent=2) + "\n")

    cases = [
        ("cli-mixed", ["run", "view", RUN, "--log", "-R", REPO], "cli-mixed.log"),
        ("lean-large", ["run", "view", "47533390872", "--log", "--repo", "gustavomhss/HuGR-Lean"], "lean-large.log"),
        ("cli-failed-only", ["run", "view", RUN, "--log-failed", "--repo=" + REPO], "cli-failed-only.log"),
        ("cli-pass", ["run", "view", "47521766050", "-R", REPO, "--log"], "cli-pass.log"),
        ("jq-holdout", ["run", "view", "47538711099", "--log", "-R", "jqlang/jq"], "jq-holdout.log"),
        ("attempt-ordering", ["run", "view", "--repo=" + REPO, "--attempt=1", "--log", RUN], None),
        ("job-equals", ["run", "view", "--job=" + JOB, "--log", "-R", REPO], None),
        ("job-separate", ["run", "view", "-j", JOB, "--log-failed", "-a", "1", "--repo", REPO], None),
    ]
    try:
        for index, (name, args, capture_file) in enumerate(cases):
            shell = "/bin/bash" if index % 2 == 0 else shutil.which("zsh")
            command = "gh " + shlex.join(args)
            original, _, native_status, native_ms = observed(shell, command, args, baseline, native, directory)
            assert native_status == 0, (name, "native gh failed", native_status)
            pending = {"name": name, "stage": "independent-native-PTY-captured", "argv": args,
                       "nativeMergedBytes": len(original), "nativeMergedSHA256": SHA(original),
                       "nativeFirst256Hex": original[:256].hex(),
                       "nativeFirst256": original[:256].decode("utf-8", "backslashreplace")}
            if capture_file:
                stdout_capture = (capture / capture_file).read_bytes()
                suffix = original.endswith(stdout_capture)
                prefix = original[:-len(stdout_capture)] if suffix else b""
                pending.update({"separateStdoutSHA256": SHA(stdout_capture), "separateStdoutBytes": len(stdout_capture),
                                "nativePTYEqualsSeparateStdout": original == stdout_capture, "nativePTYEndsWithSeparateStdout": suffix,
                                "prefixBytes": len(prefix) if suffix else None, "prefixLFs": prefix.count(b"\n") if suffix else None,
                                "prefixFirst256Hex": prefix[:256].hex() if suffix else None})
            report["cases"].append(pending)
            publish()
            view, _, status, elapsed = observed(shell, command, args, active, native, directory)
            pending.update({"stage": "active-PTY-captured", "activeStatus": status, "activeBytes": len(view),
                            "activeFirst256Hex": view[:256].hex(), "activeFirst256": view[:256].decode("utf-8", "backslashreplace")})
            publish()
            assert status == native_status
            assert 0 < len(view) < len(original) and len(view) <= 16 * 1024, (name, len(view), len(original))
            proof = recover(node, lean, active, view, original)
            (evidence / (name + ".installed-first-screen.txt")).write_bytes(view)
            pending.update({"stage": "verified", "shell": Path(shell).name, "command": command,
                                    "argv": args, "nativeExecutions": 1, "activeExecutions": 1, "status": status,
                                    "originalBytes": len(original), "viewBytes": len(view),
                                    "nativeElapsedMs": native_ms, "activeElapsedMs": elapsed, **proof})
            publish()
        # The same real command continues to own separate stdout/stderr when piped or redirected.
        for shell in ("/bin/bash", shutil.which("zsh")):
            args = cases[0][1]
            call = "gh " + shlex.join(args)
            for kind in ("pipe", "redirect"):
                target = directory / "redirect.stdout"
                command = "set -o pipefail; " + call + (" | cat" if kind == "pipe" else " > " + shlex.quote(str(target)))
                original, native_err, native_status, _ = observed(shell, command, args, baseline, native, directory, terminal=False)
                if kind == "redirect": original = target.read_bytes()
                output, stderr, status, _ = observed(shell, command, args, active, native, directory, terminal=False)
                if kind == "redirect": output = target.read_bytes()
                assert (output, stderr, status) == (original, native_err, native_status)
                report["cases"].append({"name": kind, "shell": Path(shell).name, "argv": args, "byteExact": True,
                                        "stdoutSHA256": SHA(output), "stderrSHA256": SHA(stderr), "status": status,
                                        "nativeExecutions": 1, "activeExecutions": 1})
                publish()
        unsupported = [
            ("run-and-job-warning", ["run", "view", RUN, "--job", JOB, "--log", "--repo", REPO]),
            ("help", ["run", "view", "--help"]),
            ("summary", ["run", "view", RUN, "--repo", REPO]),
            ("json", ["run", "view", RUN, "--repo", REPO, "--json", "jobs"]),
        ]
        for name, args in unsupported:
            command = "gh " + shlex.join(args)
            original, _, native_status, _ = observed("/bin/bash", command, args, baseline, native, directory)
            output, _, status, _ = observed("/bin/bash", command, args, active, native, directory)
            assert (output, status) == (original, native_status), (name, "native terminal output changed")
            report["cases"].append({"name": name, "argv": args, "byteExact": True, "status": status,
                                    "mergedPTY_SHA256": SHA(output), "nativeExecutions": 1, "activeExecutions": 1})
            publish()
        report["interactivePicker"] = {"coverage": "strict no-ID passthrough is covered by controlled process and admission tests; live selection not automated"}
        publish()
    finally:
        publish()
    return report


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("node")
    parser.add_argument("lean", type=Path)
    args = parser.parse_args()
    capture = Path(os.environ["CAPTURE_DIR"]).resolve()
    evidence = Path(os.environ["EVIDENCE_DIR"]).resolve()
    assert capture != evidence, "raw capture and artifact directories must be distinct"
    evidence.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="lean-gh-native-") as scratch:
        report = prove(args.node, args.lean.resolve(), capture, evidence, Path(scratch))
    print(json.dumps(report))
