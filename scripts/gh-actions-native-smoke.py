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
from gh_actions_trace import inspect_trace, trace_diagnostics
from gh_actions_named_selection import load_named_selection

SHA = lambda data: hashlib.sha256(data).hexdigest()
RUN, JOB, REPO = "47482515888", "145556516920", "cli/cli"


def run(argv, env, **options):
    return subprocess.run(argv, env=env, capture_output=True, timeout=240, **options)


def diagnostic_tail(output, env):
    """Bounded display-only failure context; never an original-log replacement."""
    text = output.decode("utf-8", "replace")
    # Normalize before redaction: a control sequence must not split a credential
    # or URL and then reveal it when the diagnostic is displayed.
    text = re.sub(r"\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)", "", text)
    text = re.sub(r"\x1b\[[0-?]*[ -/]*[@-~]", "", text)
    text = text.replace("\r", "\n")
    text = re.sub(r"[\x00-\x08\x0b-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]", "", text)
    values = {value for key, value in env.items() if value and
              re.search(r"TOKEN|SECRET|PASSWORD|CREDENTIAL|AUTH|(?:^|_)KEY(?:$|_)", key, re.I)}
    for value in sorted(values, key=len, reverse=True):
        text = text.replace(value, "<credential>")
    text = re.sub(r"\b[A-Za-z][A-Za-z0-9+.-]*://[^\s<>\"']+", "<url>", text)
    text = re.sub(r"(?i)\b(?:github_pat_|gh[pousr]_|sk-or-v1-)[A-Za-z0-9_-]+", "<credential>", text)
    text = re.sub(r"(?im)(\b(?:authorization|proxy-authorization|cookie|set-cookie|api[-_]key)\s*[:=])[^\n]*",
                  r"\1 <credential>", text)
    lines = [line.strip() for line in text.splitlines() if line.strip() and
             not re.fullmatch(r"[\s\u2800-\u28ff]+", line)]
    tail = "\n".join(lines[-4:]).encode("utf-8")[-1024:].decode("utf-8", "ignore")
    return {"text": tail, "maxBytes": 1024, "maxLines": 4,
            "normalization": "terminal controls removed; CR to LF; credentials and complete URLs redacted"}


def native_observation(source, output):
    # inspect_trace has already validated these identities and read/write bytes.
    # It does not decode the native process's wait status; a Go thread can call
    # exit_group, so the installed shell status must never be substituted here.
    broker = source["brokerStream"]
    original = broker if broker is not None else source["terminalSource"]
    return {"nativePid": source["nativePid"], "nativeArgv": source["nativeArgv"],
            "nativeExecutions": source["nativeExecutions"], "nativeExitStatus": "unknown",
            "nativeExitReason": "current syscall oracle does not attribute a native process wait status",
            "boundary": "document PTY-master reads" if broker is not None else "native family terminal writes",
            "brokerPid": source.get("brokerPid"), "brokerEOF": source.get("brokerEOF"),
            "brokerReadCalls": source.get("brokerReadCalls"), "brokerMaster": source.get("brokerMaster"),
            "sourceBytes": len(original) if original is not None else None,
            "sourceSHA256": SHA(original) if original is not None else None,
            "installedOutputEqualsSource": output == original if original is not None else None}


def observed(shell, command, args, env, native, directory, terminal=True):
    trace = directory / ("exec-" + str(time.monotonic_ns()) + ".txt")
    argv = [shutil.which("strace"), "-qq", "-ff", "-ttt", "-y", "-xx", "-s", "1048576", "-e",
            "trace=execve,read,write,writev,clone,clone3,exit_group", "-o", str(trace), shell, "-c", command]
    started = time.monotonic()
    terminal_device = None
    if terminal:
        with Terminal(argv[0], argv[1:], env) as session:
            try:
                terminal_device = os.readlink(f"/proc/{session.job}/fd/0")
            except FileNotFoundError:
                pass
            output, status = session.finish(timeout=240)
        stderr = b""
    else:
        process = run(argv, env)
        output, stderr, status = process.stdout, process.stderr, process.returncode
    elapsed = (time.monotonic() - started) * 1000
    try:
        source = inspect_trace(trace, native, terminal_device)
        assert source["nativeArgv"][1:] == args, ("native gh argv changed", source["nativeArgv"], args)
        if terminal and source["brokerStream"] is None:
            assert output == source["terminalSource"], ("native terminal differs from its own producer writes",
                                                       len(output), len(source["terminalSource"]))
    except Exception as error:
        # Trace buffers can include private configuration reads; decoder errors must
        # never copy an unknown raw syscall line into the uploaded diagnostic.
        first = error.args[0] if error.args else None
        candidate = first[0] if isinstance(first, tuple) and first else first
        label = candidate if isinstance(error, AssertionError) and isinstance(candidate, str) and len(candidate) < 150 else "syscall framing or attribution could not be verified"
        counters = [part for part in first[1:] if isinstance(part, (int, bool))] if isinstance(first, tuple) else []
        diagnostic = {"exceptionType": type(error).__name__, "error": label, "assertionCounts": counters,
                      **trace_diagnostics(trace)}
        if hasattr(error, "diagnostic"):
            diagnostic["nativeWrite"] = error.diagnostic
        if "source" in locals():
            diagnostic.update({"nativePid": source["nativePid"], "nativeFamily": source.get("nativeFamily"),
                               "terminalSourceBytes": len(source["terminalSource"]) if source["terminalSource"] is not None else None,
                               "brokerReadCalls": source.get("brokerReadCalls")})
        if os.environ.get("EVIDENCE_DIR"):
            evidence = Path(os.environ["EVIDENCE_DIR"])
            evidence.mkdir(parents=True, exist_ok=True)
            (evidence / "native-trace-failure.json").write_text(json.dumps({"status": status, "argv": args,
                "outputBytes": len(output), "outputSHA256": SHA(output), "first256Hex": output[:256].hex(),
                "last256Hex": output[-256:].hex(), **diagnostic}, indent=2) + "\n")
        raise AssertionError((type(error).__name__, label, counters)) from None
    finally:
        for file in trace.parent.glob(trace.name + ".[0-9]*"):
            file.unlink()
    return output, stderr, status, elapsed, source


def recover(node, lean, env, view, native_bytes):
    ids = re.findall(rb"\[full output: hugr-lean recall (gh-actions:[a-f0-9]{32})\]", view)
    assert len(ids) == 1, "compact view must print exactly one usable receipt"
    receipt = ids[0].decode()
    identifier = receipt.removeprefix("gh-actions:")
    restored = run([node, str(lean), "recall", receipt], env)
    assert (restored.returncode, restored.stdout, restored.stderr) == (0, native_bytes, b""), "receipt differs from independently observed native PTY bytes"
    directory = Path(env["HOME"]) / ".cache/hugr-lean/gh-actions"
    file = directory / (identifier + ".json")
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
              "ruby": run(["/usr/bin/ruby", "--version"], baseline).stdout.decode().strip(),
              "strace": run([shutil.which("strace"), "--version"], baseline).stdout.decode().splitlines()[0],
              "platform": "Linux", "activationCount": 1,
              "nativeBoundary": "same-invocation Ruby PTY-master read syscalls; native gh family writes for passthrough",
              "rawUploaded": False, "cases": []}

    def publish():
        (evidence / "native-terminal-measurements.json").write_text(json.dumps(report, indent=2) + "\n")

    fixtures = Path(__file__).parent.parent / "fixtures/gh-actions"
    named_expectation_file = fixtures / "public-named-step-expectation.json"
    named_expectation = json.loads(named_expectation_file.read_text())
    source_set_mode = os.environ.get("LEAN_NAMED_SOURCE_SET") == "1"
    selection = load_named_selection(capture, evidence, fixtures, os.environ.get("CANDIDATE_SHA")) if source_set_mode else None
    if selection is not None:
        named_expectation_file, named_expectation, report["namedSourceSelection"] = selection
    elif source_set_mode:
        report["namedSourceSelection"] = {"status": "unavailable", "qualification": False}
    assert named_expectation["name"] == "public-named"
    cases = [
        ("cli-mixed", ["run", "view", RUN, "--log", "-R", REPO], "cli-mixed.log"),
        ("lean-large", ["run", "view", "47533390872", "--log", "--repo", "gustavomhss/HuGR-Lean"], "lean-large.log"),
        ("cli-failed-only", ["run", "view", RUN, "--log-failed", "--repo=" + REPO], "cli-failed-only.log"),
        ("cli-pass", ["run", "view", "47521766050", "-R", REPO, "--log"], "cli-pass.log"),
        ("jq-holdout", ["run", "view", "47538711099", "--log", "-R", "jqlang/jq"], "jq-holdout.log"),
        ("jq-mixed", ["run", "view", "46908238911", "--log", "--attempt", "1", "--repo", "jqlang/jq"], "jq-mixed.log"),
        ("scipy-fresh", ["run", "view", "47558883126", "--log", "--repo", "scipy/scipy", "--attempt", "1"], "scipy-fresh.log"),
        ("attempt-ordering", ["run", "view", "--repo=" + REPO, "--attempt=1", "--log", RUN], None),
        ("job-equals", ["run", "view", "--job=" + JOB, "--log", "-R", REPO], None),
        ("job-separate", ["run", "view", "-j", JOB, "--log-failed", "-a", "1", "--repo", REPO], None),
        (named_expectation["name"], ["run", "view", named_expectation["runId"], "--log", "--repo",
            named_expectation["repository"], "--attempt", str(named_expectation["attempt"])], "public-named.log"),
    ]
    report["missingBaselineCases"] = [name for name, _, capture_file in cases
                                      if capture_file and (not (capture / capture_file).is_file() or
                                          (source_set_mode and name == "public-named" and selection is None))]
    try:
        publish()
        for index, (name, args, capture_file) in enumerate(cases):
            # Do not start a case whose independent baseline is absent. The gate
            # still fails below; other independent comparisons remain observable.
            if name in report["missingBaselineCases"]:
                continue
            shell = "/bin/bash" if index % 2 == 0 else shutil.which("zsh")
            command = "gh " + shlex.join(args)
            original, _, native_status, native_ms, native_source = observed(shell, command, args, baseline, native, directory)
            assert native_status == 0, (name, "native gh failed", native_status)
            pending = {"name": name, "stage": "independent-native-PTY-captured", "argv": args,
                       "nativeMergedBytes": len(original), "nativeMergedSHA256": SHA(original),
                       "nativeRestartedTerminalWrites": native_source.get("restartedTerminalWrites", 0),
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
            view, _, status, elapsed, source = observed(shell, command, args, active, native, directory)
            pending.update({"stage": "active-PTY-captured", "activeStatus": status, "activeBytes": len(view),
                            "activeFirst256Hex": view[:256].hex(), "activeFirst256": view[:256].decode("utf-8", "backslashreplace"),
                            "nativeObservation": native_observation(source, view)})
            if status != native_status:
                pending.pop("activeFirst256Hex")
                pending.pop("activeFirst256")
                pending["activeDiagnosticTail"] = diagnostic_tail(view, active)
            publish()
            assert status == native_status
            assert source["nativeArgv"] == native_source["nativeArgv"], "native argv differs across activation"
            actual_original = source["brokerStream"]
            assert actual_original is not None, "supported invocation did not use the document PTY collector"
            pending.update({"sameInvocationBytes": len(actual_original), "sameInvocationSHA256": SHA(actual_original),
                            "sameInvocationFirst256Hex": actual_original[:256].hex(),
                            "actualNativeArgv": source["nativeArgv"], "nativePid": source["nativePid"],
                            "brokerPid": source["brokerPid"], "brokerMaster": source["brokerMaster"],
                            "brokerReadCalls": source["brokerReadCalls"], "brokerEOF": source["brokerEOF"],
                            "restartedMasterReads": source["restartedMasterReads"]})
            if capture_file:
                suffix = actual_original.endswith(stdout_capture)
                prefix = actual_original[:-len(stdout_capture)] if suffix else b""
                pending.update({"activePTYEndsWithSeparateStdout": suffix, "activePrefixBytes": len(prefix) if suffix else None,
                                "activePrefixLFs": prefix.count(b"\n") if suffix else None,
                                "activePrefixFirst256Hex": prefix[:256].hex() if suffix else None})
            publish()
            assert 0 < len(view) < len(actual_original) and len(view) <= 16 * 1024, (name, len(view), len(actual_original))
            proof = recover(node, lean, active, view, actual_original)
            (evidence / (name + ".installed-first-screen.txt")).write_bytes(view)
            raw_file, view_file = directory / "proof-original.log", directory / "proof-view.txt"
            raw_file.write_bytes(actual_original)
            view_file.write_bytes(view)
            strict_named = name == named_expectation["name"]
            qualification_case = name in ("jq-mixed", "scipy-fresh") or strict_named
            expected_step = named_expectation["step"] if strict_named else "Test"
            named = qualification_case and re.search(rb"^[^\t\r\n]+\t" + re.escape(expected_step.encode()) + rb"\t", actual_original, re.MULTILINE)
            if strict_named and not named:
                pending["namedStepQualification"] = "failed"
                publish()
                raise AssertionError("required public holdout lacks the actual native named step; API labels cannot replace UNKNOWN STEP")
            script_case = name == "jq-mixed" and not named
            verifier = Path(__file__).with_name("gh-actions-script-proof.mjs" if script_case else "gh-actions-named-proof.mjs")
            verify_args = [node, str(verifier), str(raw_file), str(view_file)]
            if named:
                verify_args.append(str(named_expectation_file if strict_named else
                    verifier.parent.parent / ("fixtures/gh-actions/" + name + "-step-expectation.json")))
            elif script_case:
                verify_args.append(str(verifier.parent.parent / "fixtures/gh-actions/jq-mixed-script-expectation.json"))
            checked = run(verify_args, active)
            pending.update({**proof, "stage": "recovery-verified-awaiting-display-proof",
                            "renderedEvidenceCheck": {"returncode": checked.returncode,
                                "stderr": checked.stderr.decode("utf-8", "replace")[:4096]}})
            if qualification_case:
                pending["namedStepQualification"] = ("awaiting-proof" if checked.returncode == 0 else "failed") if named else "pending-native-label"
            if script_case:
                pending["scriptComparisonQualification"] = "awaiting-proof" if checked.returncode == 0 else "failed"
            publish()
            assert checked.returncode == 0, (name, "independent rendered evidence failed", checked.stderr.decode())
            proof["renderedEvidence"] = json.loads(checked.stdout)
            if strict_named:
                named_proof = proof["renderedEvidence"]["named"]
                original_lines, display_lines = actual_original.split(b"\n"), view.split(b"\n")
                def visibility(location):
                    index = location["line"] - 1
                    start = sum(len(line) + 1 for line in original_lines[:index])
                    end = start + len(original_lines[index])
                    display = next(number for number, line in enumerate(display_lines, 1)
                                   if line.startswith(("  L" + str(location["line"]) + " ").encode()))
                    return {**location, "nativeByteStart": start, "nativeByteEnd": end,
                            "nativeFirstScreenVisible": end <= 16 * 1024, "compactDisplayLine": display}
                proof["firstViewEvidence"] = {"budgetBytes": 16 * 1024, "compactWindowBytes": len(view),
                    "failure": visibility(named_proof["failure"]), "sibling": visibility(named_proof["comparison"]),
                    "scope": "objective same-invocation visibility and source locations, not human reading time"}
            if qualification_case:
                proof["namedStepQualification"] = "passed" if named else "pending-native-label"
            if script_case:
                proof["scriptComparisonQualification"] = "passed"
            pending.update({"stage": "verified", "shell": Path(shell).name, "command": command,
                                    "argv": args, "nativeExecutions": 1, "activeExecutions": 1, "status": status,
                                    "originalBytes": len(actual_original), "viewBytes": len(view),
                                    "nativeElapsedMs": native_ms, "activeElapsedMs": elapsed, **proof})
            publish()
        # The same real command continues to own separate stdout/stderr when piped or redirected.
        for shell in ("/bin/bash", shutil.which("zsh")):
            args = cases[0][1]
            call = "gh " + shlex.join(args)
            for kind in ("pipe", "redirect"):
                target = directory / "redirect.stdout"
                command = "set -o pipefail; " + call + (" | cat" if kind == "pipe" else " > " + shlex.quote(str(target)))
                original, native_err, native_status, _, native_source = observed(shell, command, args, baseline, native, directory, terminal=False)
                if kind == "redirect": original = target.read_bytes()
                output, stderr, status, _, source = observed(shell, command, args, active, native, directory, terminal=False)
                if kind == "redirect": output = target.read_bytes()
                assert (output, stderr, status) == (original, native_err, native_status)
                assert source["nativeArgv"] == native_source["nativeArgv"]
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
            native_env, active_env = dict(baseline), dict(active)
            if name == "run-and-job-warning":
                # gh emits this warning only when prompts are enabled. Both IDs
                # remain explicit, so enabling that condition cannot open a picker.
                native_env.pop("GH_PROMPT_DISABLED", None)
                active_env.pop("GH_PROMPT_DISABLED", None)
            original, _, native_status, _, native_source = observed("/bin/bash", command, args, native_env, native, directory)
            output, _, status, _, source = observed("/bin/bash", command, args, active_env, native, directory)
            assert status == native_status and source["nativeArgv"] == native_source["nativeArgv"]
            assert source["brokerStream"] is None and output == source["terminalSource"], (name, "native terminal output changed")
            warning_proof = {}
            if name == "run-and-job-warning":
                warning = b"both run and job IDs specified; ignoring run ID"
                assert native_status == status == 0
                assert original.count(warning) == output.count(warning) == 1, "native run/job warning was not observed once"
                assert 0 <= original.index(warning) < original.find(b"\t"), "native warning did not precede log rows"
                assert 0 <= output.index(warning) < output.find(b"\t"), "active warning did not precede log rows"
                warning_proof = {"warningText": warning.decode(), "nativeWarningOccurrences": 1,
                                 "activeWarningOccurrences": 1, "warningPrecedesLogRows": True,
                                 "promptsEnabledWithExplicitIds": True}
            report["cases"].append({"name": name, "argv": args, "byteExact": True, "status": status,
                                    "mergedPTY_SHA256": SHA(output), "producerSHA256": SHA(source["terminalSource"]),
                                    "baselineMergedSHA256": SHA(original), "separateInvocationsEqual": output == original,
                                    "restartedTerminalWrites": source["restartedTerminalWrites"],
                                    "nativeExecutions": 1, "activeExecutions": 1, **warning_proof})
            publish()
        report["interactivePicker"] = {"coverage": "strict no-ID passthrough is covered by controlled process and admission tests; live selection not automated"}
        publish()
        assert not report["missingBaselineCases"], "required independent public baselines missing: " + ", ".join(report["missingBaselineCases"])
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
