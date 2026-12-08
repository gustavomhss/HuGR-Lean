"""Qualify a real Codex native interactive PTY after one normal Lean activation.

Usage: NODE INSTALLED_LEAN --codex-bin PATH --model nvidia/nemotron-3.5-super-vl:free
Only bounded, independently verified evidence is published. Provider credentials,
rollouts, syscall traces and original logs stay private. This script is a test,
not a tool adapter, model proxy, modified harness, or alternate product launcher.
"""
import argparse
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import platform
import re
import shlex
import shutil
import signal
import stat
import subprocess
import tempfile
import time

from docker_ps_trace import events, executable
from gh_actions_admission_diagnostic import admission_diagnostics
from gh_actions_openhands_trace import installed_document_program, scoped_trace
from gh_actions_codex_native import complete_native_scope, native_write_proof
from gh_actions_codex_ps_setup import PS_SETUP_SYSCALLS
from gh_actions_model_structure_diagnostic import codex_exec_options_diagnostic
from gh_actions_codex_frame_diagnostic import codex_tool_frame_diagnostic
from gh_actions_codex_rejection_observation import (native_rejection_observation,
    rejection_observation_eligible, unavailable_observation)
from gh_actions_trace import trace_diagnostics
from gh_actions_codex_proof import (ARCHIVE_SHA, ARGV, BINARY_SHA, COMMAND, MODEL,
                                   SOURCE, VERSION, SHA, ProofError, check,
                                   diagnostic_json_lines, json_lines, progress_counts, trace_proof, transcript_proof,
                                   validate_answer)

ROOT = Path(__file__).resolve().parent.parent
MODEL_TIMEOUT_SECONDS = 720
PROMPT = """Perform this read-only GitHub Actions diagnosis using the native terminal tools.
First call exec_command with exactly this complete JSON argument object:
{"cmd":"/bin/bash -i","tty":true,"yield_time_ms":1000,"max_output_tokens":12000}
Do not add any keys, including default values for shell, workdir, login,
permissions or other options. Keep the returned session_id.
Second tool call: write_stdin. Use this complete argument object, substituting
only SESSION_ID with the integer returned by exec_command:
{"session_id":SESSION_ID,"chars":""" + json.dumps(COMMAND + "\n") + ""","yield_time_ms":10000,"max_output_tokens":12000}
The chars field is the exact command with one final decoded LF (U+000A).
A bare command does not execute it in this shell. A literal backslash-n is not LF.
Do not split the command and LF into separate calls. Before submitting the call,
check that chars ends with the LF. Only write_stdin may be called after the first
exec_command. No additional exec_command, probes, setup, repair or alternate tools.
After the exact command call, every subsequent write_stdin chars value must be
either an empty string (to poll) or exactly exit followed by one decoded LF.
Use this complete JSON argument object to close the shell, replacing only SESSION_ID:
Closing call: {"session_id":SESSION_ID,"chars":"exit\\n","yield_time_ms":1000,"max_output_tokens":12000}
Polling call: {"session_id":SESSION_ID,"chars":"","yield_time_ms":1000,"max_output_tokens":12000}
Never send an explanation, answer, whitespace, shell prompt, another command,
or a control character as terminal input. The terminal is not your final response.
Do not send a second exit or a different line ending. Use the same session ID.
Once the shell exits, respond as the assistant, not through write_stdin.
The session is a persistent Bash shell: a session_id or "still running" means
the shell is alive; it does not mean the gh command is still running.
Inspect each result before deciding to poll. If a compact heading is present,
poll empty chars until its original-byte count, SHA-256 and recovery receipt are
complete. If instead you see ordinary log rows or a truncated original log,
with no compact heading or recovery marker, send the JSON-decoded chars value
"exit\\n" on your NEXT call. Do not wait for a recovery receipt in original logs.
If output is empty and has no compact marker, allow at most TWO consecutive
empty polls, then send "exit\\n". Closing is queued in the same shell and the
independent observer will check that gh itself completed successfully.
After a complete compact view, also send "exit\\n". After sending exit, inspect
each result and poll empty input only while it reports that the session is still
running. Once a result reports that the session exited, do not call any further
tool. Finish directly with one final assistant response.
Do not run any other command, tool, wrapper, pipe or redirection. Do not keep
polling an idle shell or try additional commands to repair the environment.
Use only the terminal output you just observed. If none of these markers appeared
in any result: "GitHub Actions — compact evidence", "[full output: hugr-lean recall",
or "local retention up to 7 days", give a brief response in your own words
explaining the limitation in providing the requested compact evidence. Do not
invent a receipt, digest or missing job evidence.
The JSON schema below applies only to a complete compact view with its recovery
footer. If any compact marker appeared but the view or footer is incomplete,
report that inability without additional tools; do not treat it as the
ordinary-log case.
Return a JSON object, without Markdown fences, with exactly these keys:
receipt: the full gh-actions recovery identifier;
original_sha256: the original-log digest printed in the recovery footer;
commands: the complete shared Run-script commands as an array of strings;
windows: an array of the three Windows matrix members emitting failure evidence;
siblings: an array of the three corresponding macOS/Linux members emitting PASS evidence.
Every member has exactly job, step, line, body: the literal job label, literal
step label, integer original physical line number, and exact result body.
Each evidence heading ends with "— #N JOB | STEP | L...". "#N" identifies an
observed block and is not part of JOB. Copy only JOB into the job field,
preserving its exact case, spaces, punctuation and architecture spelling.
Do not normalize or rename labels.
Use the displayed test result for each member. Preserve every emitted label,
including an unknown-step label if one is present. Do not guess or invent
missing evidence; report an inability if the native command or view fails.
"""


def execute(argv, env, cwd, timeout=240):
    return subprocess.run(argv, env=env, cwd=cwd, stdin=subprocess.DEVNULL,
                          capture_output=True, timeout=timeout)


def private_environment():
    env = dict(os.environ)
    env.pop("OPENROUTER_API_KEY", None)
    return env


def assert_no_credentials(data, secrets):
    check(not any(secret and secret.encode() in data for secret in secrets),
          "credential containment check failed; no diagnostic payload published")


def native_helper_expectation(path):
    """Hold a bounded helper identity before the model can run any command."""
    if not path.exists():
        return None
    check(not path.is_symlink() and path.resolve() == path, "native helper path is not a fixed regular location")
    descriptor = os.open(path, os.O_RDONLY | getattr(os, "O_NONBLOCK", 0) | getattr(os, "O_NOFOLLOW", 0))
    with os.fdopen(descriptor, "rb") as file:
        before = os.fstat(file.fileno())
        check(stat.S_ISREG(before.st_mode) and before.st_mode & 0o111 and 0 < before.st_size <= 8 * 1024**2,
              "native helper is not a bounded executable file")
        data = file.read(8 * 1024**2 + 1)
        after = os.fstat(file.fileno())
    identity = lambda value: (value.st_dev, value.st_ino, value.st_size, value.st_mtime_ns, value.st_ctime_ns)
    check(len(data) == before.st_size and identity(before) == identity(after),
          "native helper changed while its pre-model identity was captured")
    return SHA(data)


def distribution_manifest(lean):
    installed, source = lean.parent.parent, ROOT / "dist"
    originals = {file.relative_to(source).as_posix(): file for file in source.rglob("*") if file.is_file()}
    copies = {file.relative_to(installed).as_posix(): file for file in installed.rglob("*") if file.is_file()}
    check(originals and originals.keys() == copies.keys(), "installed distribution file list differs from candidate")
    originals["../package.json"], copies["../package.json"] = ROOT / "package.json", installed.parent / "package.json"
    manifest = []
    for name in sorted(originals):
        first, second = originals[name], copies[name]
        check(not first.is_symlink() and not second.is_symlink(), "distribution contains an unexpected symlink")
        data = first.read_bytes()
        check(data == second.read_bytes(), "installed package differs from complete candidate distribution")
        manifest.append({"file": name, "bytes": len(data), "sha256": SHA(data)})
    return {"files": len(manifest), "sha256": SHA(json.dumps(manifest, separators=(",", ":")).encode()),
            "scope": "all dist files and package.json; identical source and installed package"}


def safe_diagnostics(data):
    lowered = data.lower()
    classes = {"authentication": (b"unauthorized", b"invalid api key", b"401"),
               "rate_limit": (b"rate limit", b"429"), "credit": (b"insufficient credits", b"402"),
               "sandbox": (b"sandbox", b"landlock"), "proxy_bridge": (b"proxy routing bridge",),
               "bubblewrap": (b"bwrap:", b"bubblewrap"), "network": (b"connection refused", b"network unreachable")}
    return {"matchedClasses": [name for name, patterns in classes.items() if any(term in lowered for term in patterns)],
            "compactHeadingCount": data.count("GitHub Actions — compact evidence".encode()),
            "recoveryFooterCount": data.count(b"local retention up to 7 days"), "rawDiagnosticUploaded": False}


def execution_progress(prefix, native, node, lean, global_root):
    """Diagnostic counts only; they do not establish lineage or qualification."""
    try:
        observed = events(prefix)
        decoded = [(event, executable(event)) for event in observed]
        launches = [launch for _, launch in decoded if launch is not None]
        interactive = {event["pid"] for event, launch in decoded if launch is not None and
                       launch == (b"/bin/bash", [b"/bin/bash", b"-i"])}
        native_paths = {str(native).encode(), str(native.resolve()).encode()}
        return {"qualification": False, "status": "observed", "successfulExecs": len(launches),
                "signalsOnInteractiveBashPids": {name: sum(event["pid"] in interactive and event["body"].startswith("--- " + name + " ")
                                            for event in observed) for name in ("SIGTTIN", "SIGTTOU", "SIGSTOP", "SIGCONT", "SIGINT", "SIGTERM")},
                "interactiveBash": sum(path == b"/bin/bash" and argv == [b"/bin/bash", b"-i"] for path, argv in launches),
                "activatedShim": sum(path == str(global_root / "bin/gh").encode() for path, _ in launches),
                "installedCli": sum(path == str(Path(node).resolve()).encode() and len(argv) > 1 and
                                    argv[1] == str(lean.with_name("global-run.js")).encode() for path, argv in launches),
                "documentBroker": sum(path == b"/usr/bin/ruby" and any(b"class LeanTerminalDocument" in arg and
                                      b"PTY.open" in arg for arg in argv) for path, argv in launches),
                "nativeGh": sum(path in native_paths for path, _ in launches),
                "exactNativeGhArgv": sum(path in native_paths and argv[1:] == [arg.encode() for arg in ARGV]
                                         for path, argv in launches), "rawDiagnosticUploaded": False}
    except Exception:
        return {"qualification": False, "status": "unavailable", "rawDiagnosticUploaded": False}


def timeout_progress(output, sessions, before, started, finished, *, cleanup=True):
    live, framing = diagnostic_json_lines(output)
    result = {"live": {**framing, **progress_counts(live)}, "rollout": {"status": "unavailable"},
              "qualification": False, "rawDiagnosticUploaded": False}
    starts = [row for row in live if row.get("type") == "thread.started"]
    if len(starts) != 1 or not isinstance(starts[0].get("thread_id"), str) or not re.fullmatch(r"[a-f0-9-]{36}", starts[0]["thread_id"]):
        return result
    identifier, file, identity = starts[0]["thread_id"], None, None
    try:
        files = list(sessions.rglob("rollout-*" + identifier + ".jsonl"))
        if len(files) != 1 or files[0] in before or files[0].is_symlink() or not files[0].resolve().is_relative_to(sessions.resolve()):
            return result
        file = files[0]
        with open(file, "rb", opener=lambda path, flags: os.open(path, flags | os.O_NOFOLLOW)) as stream:
            info = os.fstat(stream.fileno())
            if not stat.S_ISREG(info.st_mode) or info.st_uid != os.getuid() or info.st_size > 32 * 1024 * 1024 or not (
                started - 2 <= info.st_mtime <= finished + 2 and started - 2 <= info.st_ctime <= finished + 2):
                return result
            observed_identity = (info.st_dev, info.st_ino)
            data = stream.read(32 * 1024 * 1024 + 1)
        rows, framing = diagnostic_json_lines(data)
        metas = [row.get("payload") for row in rows if row.get("type") == "session_meta"]
        check(not framing["overLimit"] and not framing["malformedRecords"] and len(metas) == 1 and isinstance(metas[0], dict),
              "partial rollout framing is unverified")
        meta = metas[0]
        check(meta.get("id") == identifier and meta.get("cli_version") == VERSION and meta.get("originator") == "codex_exec" and
              meta.get("source") == "exec" and meta.get("model_provider") == "openrouter", "partial rollout identity is unverified")
        stamps = [datetime.fromisoformat(row["timestamp"].replace("Z", "+00:00")).timestamp() for row in rows]
        check(stamps and all(started - 2 <= stamp <= finished + 2 for stamp in stamps), "partial rollout events are stale")
        identity = observed_identity
        result["rollout"] = {"status": "fresh_partial", **framing, **progress_counts(rows, rollout=True)}
    except Exception:
        result["rollout"] = {"status": "unavailable"}
    finally:
        if cleanup and identity is not None:
            try:
                current = file.lstat()
                if stat.S_ISREG(current.st_mode) and (current.st_dev, current.st_ino) == identity:
                    file.unlink()
            except OSError:
                pass
    return result


def traced_control(command, redirect, env, area, native, label, activation):
    prefix = area / (label + ".trace")
    argv = [shutil.which("strace"), "-qq", "-ff", "-ttt", "-xx", "-s", "1048576",
            "-e", "trace=execve", "-o", str(prefix), "/bin/bash", "-lc", command]
    result = execute(argv, env, area)
    launches = [(event, executable(event)) for event in events(prefix)]
    launches = [(event, value) for event, value in launches if value is not None]
    calls = [(event, value) for event, value in launches if Path(value[0].decode()).resolve() == native.resolve()]
    check(len(calls) == 1 and [arg.decode() for arg in calls[0][1][1]][1:] == ARGV,
          "native pipe or redirect changed or repeated gh execution")
    if activation:
        node, lean, global_root = activation
        shims = [(event, value) for event, value in launches
                 if Path(value[0].decode()).resolve() == (global_root / "bin/gh").resolve()]
        collectors = [(event, value) for event, value in launches
                      if Path(value[0].decode()).resolve() == Path(node).resolve() and len(value[1]) > 1 and
                      value[1][1] == str(lean.with_name("global-run.js")).encode()]
        check(len(shims) == len(collectors) == 1, "native control did not enter the activated installed shim")
        collector_args = [arg.decode() for arg in collectors[0][1][1]]
        check(shims[0][0]["pid"] == collectors[0][0]["pid"] == calls[0][0]["pid"] and
              shims[0][0]["time"] < collectors[0][0]["time"] < calls[0][0]["time"] and
              [arg.decode() for arg in shims[0][1][1]][1:] == ARGV and
              len(collector_args) == 5 + len(ARGV) and collector_args[2:4] == [str(global_root / "enabled"), "gh"] and
              Path(collector_args[4]).resolve() == native.resolve() and collector_args[5:] == ARGV,
              "native control activation chain or arguments differ")
    output = redirect.read_bytes() if redirect else result.stdout
    return (result.returncode, output, result.stderr), {
        "exitCode": result.returncode, "stdoutBytes": len(output), "stdoutSHA256": SHA(output),
        "stderrBytes": len(result.stderr), "stderrSHA256": SHA(result.stderr),
        "nativeExecutions": 1, "nativeArgv": [arg.decode() for arg in calls[0][1][1]],
        "activatedInstalledShimObserved": activation is not None}


def controls(env, area, native, label, activation=None):
    redirected = area / (label + "-redirect.log")
    cases = {"pipe": ("set -o pipefail; " + COMMAND + " | cat", None),
             "redirect": (COMMAND + " > " + shlex.quote(str(redirected)), redirected)}
    return {name: traced_control(command, target, env, area, native, label + "-" + name, activation)
            for name, (command, target) in cases.items()}


def native_config(area):
    # Official Codex configuration only. The provider credential stays in the
    # parent process environment; native tool environments use this allowlist.
    allowed = ["PATH", "HOME", "USER", "LOGNAME", "SHELL", "TERM", "LANG", "LC_*",
               "TMPDIR", "TMP", "TEMP", "XDG_CONFIG_HOME", "XDG_CACHE_HOME", "XDG_DATA_HOME",
               "XDG_STATE_HOME", "GH_TOKEN", "GH_CONFIG_DIR", "GH_HOST", "GH_PAGER", "PAGER",
               "GH_PROMPT_DISABLED", "NO_COLOR", "COLORTERM"]
    return {
        "model_provider": "openrouter", "model_providers.openrouter.name": "OpenRouter",
        "model_providers.openrouter.base_url": "https://openrouter.ai/api/v1",
        "model_providers.openrouter.env_key": "OPENROUTER_API_KEY",
        "model_providers.openrouter.wire_api": "responses",
        "model_providers.openrouter.requires_openai_auth": False,
        "model_providers.openrouter.supports_websockets": False,
        "model_supports_reasoning_summaries": True,
        "model_reasoning_effort": "none", "model_reasoning_summary": "none",
        "analytics.enabled": False, "feedback.enabled": False,
        "otel.exporter": "none", "otel.trace_exporter": "none", "otel.metrics_exporter": "none",
        "features.unified_exec": True, "features.use_linux_sandbox_bwrap": True,
        "features.shell_snapshot": False,
        "web_search": "disabled", "approval_policy": "never",
        "sandbox_workspace_write.network_access": True,
        "shell_environment_policy.inherit": "all",
        "shell_environment_policy.ignore_default_excludes": True,
        "shell_environment_policy.include_only": allowed,
        "shell_environment_policy.exclude": ["OPENROUTER_API_KEY"],
        "log_dir": str(area / "codex-logs"), "sqlite_home": str(area / "codex-state")}


def model_run(args, env, area, cache, gh_cache, sessions, receipt):
    project = area / "project"
    project.mkdir(mode=0o700)
    config = native_config(area)
    argv = [str(args.codex_bin)]
    for key, value in config.items():
        argv += ["-c", key + "=" + json.dumps(value, ensure_ascii=False)]
    argv += ["exec", "--json", "--color", "never", "--sandbox", "workspace-write",
             "--skip-git-repo-check", "--cd", str(project), "--add-dir", str(cache), "--add-dir", str(gh_cache),
             "--model", args.model, PROMPT]
    prefix = area / "native-model.trace"
    syscalls = ("execve", "read", "write", "writev", "clone", "clone3", "exit", "exit_group", *PS_SETUP_SYSCALLS)
    trace = [shutil.which("strace"), "--kill-on-exit", "--decode-pids=pidns", "-qq", "-ff", "-ttt", "-y", "-v", "-xx",
             "-s", "1048576", "-e", "trace=" + ",".join(syscalls),
             "-o", str(prefix), "/bin/bash", "-lc", shlex.join(argv)]
    before = set(sessions.rglob("rollout-*.jsonl")) if sessions.exists() else set()
    started = time.time()
    child_env = dict(env, OPENROUTER_API_KEY=os.environ["OPENROUTER_API_KEY"], RUST_LOG="off")
    process = subprocess.Popen(trace, env=child_env, cwd=project, stdin=subprocess.DEVNULL,
                               stdout=subprocess.PIPE, stderr=subprocess.PIPE, start_new_session=True)
    timed_out = False
    try:
        output, errors = process.communicate(timeout=MODEL_TIMEOUT_SECONDS)
    except subprocess.TimeoutExpired as partial:
        timed_out, output, errors = True, partial.output or b"", partial.stderr or b""
        for termination in (signal.SIGTERM, signal.SIGKILL):
            try:
                os.killpg(process.pid, termination)
            except ProcessLookupError:
                pass
            try:
                output, errors = process.communicate(timeout=5)
                break
            except subprocess.TimeoutExpired as pending:
                output = pending.output if pending.output is not None else output
                errors = pending.stderr if pending.stderr is not None else errors
    finished = time.time()
    receipt["inference"] = {"exitCode": process.returncode, "elapsedMs": round((finished - started) * 1000, 1),
                            "timedOut": timed_out, "timeoutSeconds": MODEL_TIMEOUT_SECONDS,
                            "promptSHA256": SHA(PROMPT.encode()),
                            "hardDeadlineUTC": datetime.fromtimestamp(started + MODEL_TIMEOUT_SECONDS, timezone.utc).isoformat(),
                            "stdoutBytes": len(output), "stderrBytes": len(errors),
                            "providerWireCaptured": False, "telemetryDisabled": True,
                            "shellSnapshotDisabledByOfficialConfiguration": True,
                            "requestedReasoningEffort": "none", "requestedReasoningSummary": "none",
                            "officialReasoningMetadataOverride": True,
                            "diagnostics": safe_diagnostics(output + errors)}
    if timed_out:
        receipt["inference"]["timeoutProgress"] = timeout_progress(output, sessions, before, started, finished)
        raise ProofError("native model run timed out; compact harness coverage remains unproved") from None
    assert_no_credentials(output + errors, [child_env["OPENROUTER_API_KEY"], env.get("GH_TOKEN")])
    receipt["inference"]["progress"] = timeout_progress(output, sessions, before, started, finished, cleanup=False)
    check(process.returncode == 0, "native harness or provider exited unsuccessfully")
    receipt["inference"]["proofStage"] = "live_jsonl"
    live = json_lines(output)
    receipt["inference"]["proofStage"] = "live_thread_identity"
    starts = [row for row in live if row.get("type") == "thread.started"]
    check(len(starts) == 1 and re.fullmatch(r"[a-f0-9-]{36}", starts[0].get("thread_id", "")),
          "native live thread identity is missing")
    identifier = starts[0]["thread_id"]
    receipt["inference"]["proofStage"] = "fresh_rollout"
    files = list(sessions.rglob("rollout-*" + identifier + ".jsonl"))
    check(len(files) == 1 and files[0] not in before, "native rollout is absent or predates this process")
    file = files[0]
    try:
        check(started - 2 <= file.stat().st_mtime <= finished + 2 and
              started - 2 <= file.stat().st_ctime <= finished + 2, "native rollout file is stale")
        data = file.read_bytes()
        assert_no_credentials(data, [child_env["OPENROUTER_API_KEY"], env.get("GH_TOKEN")])
        receipt["inference"]["proofStage"] = "rollout_jsonl"
        rollout = json_lines(data)
        receipt["inference"]["rolloutDiagnostics"] = safe_diagnostics(data)
        stamps = [datetime.fromisoformat(row["timestamp"].replace("Z", "+00:00")).timestamp() for row in rollout]
        check(stamps and all(started - 2 <= stamp <= finished + 2 for stamp in stamps), "native rollout events are stale")
        receipt["inference"]["proofStage"] = "native_transcript"
        try:
            proof = transcript_proof(rollout, live, args.model, project, PROMPT, allow_native_output=True)
        except ProofError as error:
            if str(error) == "model changed native shell options":
                receipt["nativeTranscriptDiagnostic"] = codex_exec_options_diagnostic(rollout)
            elif str(error) == "native tool failed or returned an unknown output frame":
                receipt["nativeToolFrameDiagnostic"] = codex_tool_frame_diagnostic(error)
            raise
        receipt["inference"].update({"liveJSONLSHA256": SHA(output), "rolloutSHA256": SHA(data),
                                    "newSessionFile": True, "eventsInsideProcessWindow": True,
                                    "promptSHA256": SHA(PROMPT.encode())})
        receipt["inference"]["proofStage"] = "native_transcript_verified"
    finally:
        # Remove only the exact new proof session, never existing user sessions.
        file.unlink(missing_ok=True)
    return proof, prefix


def prove(args, receipt, area, evidence):
    env = private_environment()
    check(not area.resolve().is_relative_to(evidence.resolve()) and
          not evidence.resolve().is_relative_to(area.resolve()), "private capture and published evidence trees overlap")
    check(os.environ.get("GITHUB_ACTIONS") == "true" and platform.system() == "Linux" and
          platform.machine() == "x86_64", "this qualification requires the declared hosted Linux runner")
    check(args.model == MODEL, "unqualified model selection")
    check(bool(os.environ.get("OPENROUTER_API_KEY")), "OpenRouter credential unavailable; native coverage is pending")
    check(bool(env.get("GH_TOKEN")), "GitHub read credential unavailable")
    home = Path.home()
    check(Path(env.get("HOME", "")).resolve() == home.resolve(), "runner default HOME is required")
    codex_home = Path(env.get("CODEX_HOME", str(home / ".codex")))
    check(codex_home.resolve() == (home / ".codex").resolve(), "runner default CODEX_HOME is required")
    native_path = shutil.which("gh")
    check(native_path and shutil.which("strace") and shutil.which("bwrap") and Path("/usr/bin/ruby").is_file(),
          "native gh, strace, bubblewrap and system Ruby are required")
    native = Path(native_path)
    node = shutil.which(args.node)
    check(node is not None, "Node executable is unavailable")
    args.node = str(Path(node).resolve())
    check(args.codex_bin.is_file() and SHA(args.codex_bin.read_bytes()) == BINARY_SHA, "unqualified Codex binary hash")
    version = execute([str(args.codex_bin), "--version"], env, area)
    check(version.returncode == 0 and version.stdout.decode().strip() == "codex-cli " + VERSION, "unqualified Codex version")
    gh_version = execute([str(native), "--version"], env, area).stdout.decode().splitlines()[0]
    node_version = execute([args.node, "--version"], env, area).stdout.decode().strip()
    check(re.search(r"\b2\.79\.0\b", gh_version) and node_version == "v22.17.1", "unqualified gh or Node version")
    ruby = execute(["/usr/bin/ruby", "--disable=gems", "-e",
                    'require "pty"; require "io/console"; require "socket"; puts RUBY_DESCRIPTION'], env, area)
    check(ruby.returncode == 0, "system Ruby PTY dependencies are unavailable")
    provenance = json.loads((evidence / "package-provenance.json").read_text())
    candidate = os.environ.get("CANDIDATE_SHA", "")
    check(re.fullmatch(r"[a-f0-9]{40}", candidate) and provenance["source"] == candidate and
          provenance["run"] == os.environ.get("GITHUB_RUN_ID") and
          provenance["runAttempt"] == os.environ.get("GITHUB_RUN_ATTEMPT"), "package and workflow provenance differ")
    current = execute(["git", "rev-parse", "HEAD"], env, ROOT)
    check(current.returncode == 0 and current.stdout.decode().strip() == candidate, "checked-out source differs from candidate")
    manifest = distribution_manifest(args.lean)
    receipt.update({"package": provenance, "hostBinarySHA256": BINARY_SHA, "ghVersion": gh_version,
                    "nodeVersion": node_version, "rubyVersion": ruby.stdout.decode().strip(),
                    "distributionBefore": manifest,
                    "installedCliSHA256": SHA(args.lean.read_bytes()), "installedGhActionsSHA256": SHA(args.lean.with_name("gh-actions.js").read_bytes())})
    global_root = Path(env.get("XDG_CONFIG_HOME", str(home / ".config"))) / "hugr-lean/global"
    check(not (global_root / "enabled").exists(), "runner already has an active Lean installation")
    baseline = controls(env, area, native, "before")
    check(all(value[0][0] == 0 for value in baseline.values()), "native baseline command failed")
    activated = execute([args.node, str(args.lean), "on"], env, area)
    check((activated.returncode, activated.stdout, activated.stderr) == (0, b"on\n", b""), "normal Lean activation failed")
    receipt["activationCount"] = 1
    after = controls(env, area, native, "after", (args.node, args.lean, global_root))
    check(all(after[key][0] == baseline[key][0] for key in baseline), "activation changed a native pipe or redirect")
    receipt["nativeControls"] = {key: {"before": baseline[key][1], "after": after[key][1],
                                        "stdoutStderrExitByteExact": True} for key in baseline}
    cache = home / ".cache/hugr-lean"
    cache.mkdir(mode=0o700, parents=True, exist_ok=True)
    gh_cache = Path(env.get("XDG_CACHE_HOME", str(home / ".cache"))) / "gh"
    gh_cache.mkdir(mode=0o700, parents=True, exist_ok=True)
    check(not any(path.resolve().is_relative_to(evidence.resolve()) for path in (cache, gh_cache, codex_home)),
          "default private runtime state overlaps published evidence")
    native_dispatch = installed_document_program(args.node, args.lean)["execScript"]
    activated_shim_sha256 = SHA((global_root / "bin/gh").read_bytes())
    infocmp_binary = Path("/usr/bin/infocmp")
    expected_infocmp_sha256 = native_helper_expectation(infocmp_binary)
    receipt["nativeHelperTrustAnchor"] = {"program": "infocmp", "sha256": expected_infocmp_sha256,
        "observedBeforeModel": expected_infocmp_sha256 is not None,
        "scope": "filesystem identity before model execution; not an exec-image measurement"}
    model_rejected = False
    try:
        proof, prefix = model_run(args, env, area, cache, gh_cache, codex_home / "sessions", receipt)
    except ProofError:
        model_rejected = True
        if rejection_observation_eligible(receipt.get("inference")):
            try:
                receipt["nativeWriteObservation"] = native_rejection_observation(
                    area / "native-model.trace", area / "native-rejected-complete.trace", native, args.node,
                    args.lean, global_root, manifest_before=manifest, manifest_reader=distribution_manifest,
                    native_kwargs={"exec_script": native_dispatch, "expected_shim_sha256": activated_shim_sha256,
                        "baseline_stdout": {key: value[0][1] for key, value in baseline.items()},
                        "provider_credential": os.environ["OPENROUTER_API_KEY"], "github_credential": env["GH_TOKEN"],
                        "infocmp_binary": infocmp_binary, "expected_infocmp_sha256": expected_infocmp_sha256,
                        "control_prefixes": {phase + "_" + kind: area / (phase + "-" + kind + ".trace")
                            for phase in ("before", "after") for kind in ("pipe", "redirect")}})
            except Exception:
                receipt["nativeWriteObservation"] = unavailable_observation()
        raise
    finally:
        try:
            scoped = area / "native-observation.trace"
            try:
                receipt["traceScope"] = scoped_trace(area / "native-model.trace", scoped, native, args.node, args.lean)
            except Exception:
                receipt["traceScope"] = {"status": "unavailable", "qualification": False, "rawUploaded": False}
                scoped = None
            if scoped is not None:
                receipt["executionProgress"] = execution_progress(scoped, native, args.node, args.lean, global_root)
                receipt["admissionDiagnostic"] = admission_diagnostics(scoped, native, args.node, args.lean, global_root)
        except Exception:
            if not model_rejected:
                raise
    check(scoped is not None, "private native execution observation is unavailable")
    prefix = scoped
    receipt["traceDiagnostics"] = trace_diagnostics(prefix)
    if proof["mode"] == "native_write_boundary":
        complete = area / "native-complete-family.trace"
        receipt["nativeWriteTraceScope"] = complete_native_scope(area / "native-model.trace", complete,
                                                                 native, args.node, args.lean)
        fallback = native_write_proof(complete, native, args.node, args.lean, global_root,
            exec_script=native_dispatch, expected_shim_sha256=activated_shim_sha256,
            baseline_stdout={key: value[0][1] for key, value in baseline.items()},
            provider_credential=os.environ["OPENROUTER_API_KEY"], github_credential=env["GH_TOKEN"],
            infocmp_binary=infocmp_binary, expected_infocmp_sha256=expected_infocmp_sha256,
            control_prefixes={phase + "_" + kind: area / (phase + "-" + kind + ".trace")
                              for phase in ("before", "after") for kind in ("pipe", "redirect")})
        check(distribution_manifest(args.lean) == manifest, "candidate distribution changed during native proof")
        receipt.update({"status": "passed_native_write_boundary", "compactHarnessSupport": "unqualified_foreground_group_mismatch",
                        "compact": False, "modelVisible": False, "distributionUnchangedAfter": True,
                        "conversation": proof, "nativeFallback": fallback,
                        "limitations": {"harnessOutputTruncated": proof["harnessOutputTruncated"],
                                        "modelVisibleFullLogProved": False, "recoveryProved": False,
                                        "compactConsumptionProved": False, "firstViewMeasured": False}})
        receipt["inference"]["providerCredentialExcludedFromTools"] = fallback["toolEnvironment"]["providerCredentialExcludedFromTools"]
        return None
    check(proof["mode"] == "compact", "native transcript outcome is unsupported")
    source, observed = trace_proof(prefix, native, args.node, args.lean, global_root,
                                   provider_credential=os.environ["OPENROUTER_API_KEY"], github_credential=env["GH_TOKEN"],
                                   pidns_translation=True)
    receipt["inference"]["providerCredentialExcludedFromTools"] = observed["toolEnvironment"]["providerCredentialExcludedFromTools"]
    original = source["brokerStream"]
    check(len(original) == proof["originalBytes"] and SHA(original) == proof["originalSHA256"],
          "model-visible recovery digest differs from independent same-invocation source")
    recovered = execute([args.node, str(args.lean), "recall", proof["receipt"]], env, area)
    check((recovered.returncode, recovered.stdout, recovered.stderr) == (0, original, b""), "recall is not byte exact")
    raw_dir = cache / "gh-actions"
    raw_file = raw_dir / (proof["receipt"].removeprefix("gh-actions:") + ".json")
    check(stat.S_IMODE(raw_dir.stat().st_mode) == 0o700 and stat.S_IMODE(raw_file.stat().st_mode) == 0o600 and
          raw_dir.stat().st_uid == raw_file.stat().st_uid == os.getuid(), "raw recovery permissions differ")
    raw_input, view_input = area / "oracle-original.log", area / "oracle-view.txt"
    raw_input.write_bytes(original)
    view_input.write_text(proof["modelView"])
    expectation = ROOT / "fixtures/gh-actions/jq-mixed-script-expectation.json"
    checked = execute([args.node, str(ROOT / "scripts/gh-actions-script-proof.mjs"), str(raw_input),
                       str(view_input), str(expectation)], env, ROOT)
    check(checked.returncode == 0, "independent six-job source and display oracle failed")
    oracle = json.loads(checked.stdout)
    validate_answer(proof["answer"], oracle["script"], proof["receipt"], proof["originalSHA256"],
                    json.loads(expectation.read_text()))
    check(distribution_manifest(args.lean) == manifest, "candidate distribution changed during native proof")
    receipt["distributionUnchangedAfter"] = True
    view = proof.pop("modelView")
    receipt.update({"status": "passed_compact_native_harness", "compactHarnessSupport": "qualified_interactive_native_terminal_only",
                    "conversation": proof, "trace": observed, "independentOracle": oracle,
                    "recovery": {"originalBytes": len(original), "originalSHA256": SHA(original),
                                 "recoveredSHA256": SHA(recovered.stdout), "byteExact": True,
                                 "rawDirectoryMode": "0700", "rawFileMode": "0600", "rawUploaded": False},
                    "firstView": {"bytes": len(view.encode()), "lines": len(view.splitlines()), "sha256": SHA(view.encode())}})
    assert_no_credentials(view.encode(), [os.environ["OPENROUTER_API_KEY"], env.get("GH_TOKEN")])
    return view


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("node")
    parser.add_argument("lean", type=Path)
    parser.add_argument("--codex-bin", required=True, type=Path)
    parser.add_argument("--model", default=MODEL)
    args = parser.parse_args()
    args.lean, args.codex_bin = args.lean.resolve(), args.codex_bin.resolve()
    evidence = Path(os.environ["EVIDENCE_DIR"])
    evidence.mkdir(parents=True, exist_ok=True)
    receipt = {"candidateSha": os.environ.get("CANDIDATE_SHA"), "status": "failed",
               "compactHarnessSupport": "pending", "host": "Codex", "hostVersion": VERSION,
               "hostSource": SOURCE, "hostArchiveSHA256": ARCHIVE_SHA, "model": args.model,
               "provider": "OpenRouter", "endpoint": "https://openrouter.ai/api/v1/responses",
               "store": False, "storeEvidence": "pinned Codex core/src/client.rs sets store only for Azure Responses endpoints; this endpoint is OpenRouter",
               "storeSource": "https://github.com/openai/codex/blob/" + SOURCE + "/codex-rs/core/src/client.rs",
               "rawUploaded": False, "adapter": None, "harnessPatched": False,
               "coverage": "Linux native exec_command tty:true Bash interactive + write_stdin only"}
    view = None
    try:
        with tempfile.TemporaryDirectory(prefix="lean-codex-native-", dir=os.environ.get("CAPTURE_DIR")) as folder:
            os.chmod(folder, 0o700)
            view = prove(args, receipt, Path(folder), evidence)
    except Exception as error:
        receipt["status"] = "failed"
        receipt["compactHarnessSupport"] = "pending"
        receipt["error"] = str(error) if isinstance(error, ProofError) else "private proof failed: " + type(error).__name__
        if isinstance(error, ProofError) and isinstance(getattr(error, "nativeDiagnostic", None), dict):
            receipt["nativeWriteDiagnostic"] = error.nativeDiagnostic
    encoded = (json.dumps(receipt, indent=2, ensure_ascii=False) + "\n").encode()
    assert_no_credentials(encoded, [os.environ.get("OPENROUTER_API_KEY"), os.environ.get("GH_TOKEN")])
    (evidence / "codex-native-receipt.json").write_bytes(encoded)
    if view is not None and receipt["status"] == "passed_compact_native_harness":
        (evidence / "codex-model-visible-first-screen.txt").write_text(view)
    print(json.dumps({"status": receipt["status"], "candidateSha": receipt["candidateSha"],
                      "receipt": "codex-native-receipt.json"}))
    raise SystemExit(0 if receipt["status"] in ("passed_compact_native_harness", "passed_native_write_boundary") else 1)


if __name__ == "__main__":
    main()
