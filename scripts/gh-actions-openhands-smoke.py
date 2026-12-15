"""Observe the unmodified OpenHands CLI's native tmux terminal after one activation.

The official LocalWorkspace route is a separate harness configuration, not a
change to Codex's sandbox. Private native events, completions, trace and recovery
data never enter the published evidence directory. No tool or provider adapter.
"""
import argparse
from contextlib import contextmanager
from datetime import datetime, timezone
import importlib.util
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

from gh_actions_codex_proof import COMMAND, MODEL, SHA, ProofError, check, validate_answer, answer_job_attribution_diagnostic
from gh_actions_admission_diagnostic import openhands_admission_diagnostics
from gh_actions_openhands_trace import installed_document_program, installed_shell_expectation, native_trace_proof, scoped_trace
from gh_actions_openhands_proof import (VERSION, SOURCE, SDK_VERSION, SDK_SOURCE,
                                      load_native_evidence, strict_json, transcript_proof)
from gh_actions_model_structure_diagnostic import openhands_commands_diagnostic, openhands_result_diagnostic

ROOT = Path(__file__).resolve().parent.parent
_spec = importlib.util.spec_from_file_location("matrix_codex_smoke", ROOT / "scripts/gh-actions-codex-smoke.py")
base = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(base)
MODEL_TIMEOUT_SECONDS = 720
PROMPT = """Perform this read-only GitHub Actions diagnosis using your existing native terminal tool.
Call terminal once with command exactly """ + json.dumps(COMMAND) + """ and timeout 180 seconds.
Make that terminal call your first response, without a separate assistant message.
Use the default working directory and native terminal. Do not run setup, probes,
repair commands, scripts, wrappers, pipes or redirections. Do not use other tools
except your ordinary finish tool for the final answer. If that terminal command
is still running, only use the native empty continuation for the same command.
Use only the command output you just observed. If it returns an error or an
original log without the compact recovery footer, report inability immediately.
After observing successful completion and the complete compact footer, call
finish exactly once. Its message argument must be a string whose contents are
the requested JSON object, without Markdown fences. Send the answer through
that finish call, without intermediate assistant messages or a separate final
message. The JSON object must have exactly these keys:
receipt: the full gh-actions recovery identifier;
original_sha256: the original-log digest printed in the recovery footer;
commands: the complete shared Run-script commands as an array of strings.
Copy one occurrence of the shared Run script, in its displayed source order.
Do not concatenate repeated copies from different matrix members. Each command
line in that one occurrence contributes exactly one string; preserve a repeated
command only if it actually occurs more than once within that same occurrence.
Do not add the Run heading, block markers, line labels, or evidence results;
windows: an array of the three Windows members emitting failure evidence;
siblings: an array of the three corresponding macOS/Linux members emitting PASS evidence.
Every member has exactly job, step, line, body: the literal job label, literal
step label, integer original physical line number, and exact result body.
Each evidence heading ends with "— #N JOB | STEP | L...". "#N" identifies an
observed block and is not part of JOB. Copy only JOB into the job field,
preserving its exact case, spaces, punctuation and architecture spelling.
Do not normalize or rename labels.
Fictional grammar example: "— #7 EXAMPLE_JOB (example_arch) | EXAMPLE_STEP | L20"
gives job: "EXAMPLE_JOB (example_arch)". Discard only the one leading block
marker "#N " before JOB; preserve JOB itself verbatim. The example names are
placeholders, not evidence for the answer.
Use the displayed test result for each member. Preserve every emitted label,
including UNKNOWN STEP. Do not infer job conclusions or invent missing evidence.
"""


@contextmanager
def private_settings(settings, configured):
    identity = None
    try:
        with open(settings, "w", opener=lambda path, flags: os.open(path, flags | os.O_EXCL | os.O_NOFOLLOW, 0o600)) as stream:
            info = os.fstat(stream.fileno())
            identity = (info.st_dev, info.st_ino)
            check(stat.S_ISREG(info.st_mode) and stat.S_IMODE(info.st_mode) == 0o600,
                  "native provider settings are not owner-only")
            json.dump(configured, stream)
        yield
    finally:
        try:
            current = settings.lstat()
            if identity is not None and stat.S_ISREG(current.st_mode) and (current.st_dev, current.st_ino) == identity:
                settings.unlink()
        except FileNotFoundError:
            pass


def native_event_diagnostic(events):
    """Fixed SDK envelopes and argument shapes, never exception text or tool values.

    SDK_SOURCE agent.py _emit_tool_error/_get_action_event/_execute_action_event and
    parallel_executor.py use these envelopes; AgentErrorEvent.error is free text,
    not a structured exception class. Counts do not establish action execution.
    """
    def tool_name(row):
        name = row.get("tool_name")
        return name if name in ("terminal", "finish") else "other"

    def action_kind(row):
        action = row.get("action")
        if action is None:
            return "null"
        kind = action.get("kind") if isinstance(action, dict) else None
        return kind if kind in ("TerminalAction", "FinishAction") else "other"

    def argument_shape(row):
        call = row.get("tool_call")
        if not isinstance(call, dict) or "arguments" not in call:
            return {"shape": "missing"}
        arguments = call["arguments"]
        if not isinstance(arguments, str):
            return {"shape": "nonString"}
        if len(arguments) > 16384:
            return {"shape": "overCharacterBound"}
        try:
            arguments = strict_json(arguments)
        except Exception:
            return {"shape": "invalidJSON"}
        if not isinstance(arguments, dict):
            return {"shape": "nonObjectJSON"}
        fields = ("command", "timeout", "is_input", "reset", "message", "summary", "security_risk")
        types = {str: "string", int: "number", float: "number", bool: "boolean", list: "array", dict: "object", type(None): "null"}
        return {"shape": "object", "unknownKeyCount": sum(key not in fields for key in arguments),
                "knownFields": {key: {"present": key in arguments,
                    "jsonType": types[type(arguments[key])] if key in arguments else "absent"} for key in fields}}

    def error_envelope(row):
        error = row.get("error")
        if not isinstance(error, str):
            return "nonString"
        for label, pattern in (("toolValidation", r"\AError validating tool '[^'\r\n]{1,128}': "),
                               ("toolExecution", r"\AError executing tool '[^'\r\n]{1,128}': "),
                               ("toolUnavailable", r"\ATool '[^'\r\n]{1,128}' not found\. Available: ")):
            if re.match(pattern, error):
                return label
        return "other"

    result = {"qualification": False, "rawUploaded": False, "sdkSource": SDK_SOURCE,
              "classification": "sdkErrorEnvelopesNotExceptionTypes", "eventRecords": len(events),
              "actionKinds": {key: 0 for key in ("TerminalAction", "FinishAction", "null", "other")},
              "actionTools": {key: 0 for key in ("terminal", "finish", "other")},
              "agentErrorEnvelopes": {key: 0 for key in ("toolValidation", "toolExecution", "toolUnavailable", "other", "nonString")},
              "agentErrorTools": {key: 0 for key in ("terminal", "finish", "other")},
              "errors": [], "errorDetailsOmitted": 0}
    actions = [row for row in events if row.get("kind") == "ActionEvent"]
    for row in actions:
        result["actionKinds"][action_kind(row)] += 1
        result["actionTools"][tool_name(row)] += 1
    for row in events:
        if row.get("kind") != "AgentErrorEvent":
            continue
        envelope, tool = error_envelope(row), tool_name(row)
        result["agentErrorEnvelopes"][envelope] += 1
        result["agentErrorTools"][tool] += 1
        if len(result["errors"]) == 8:
            result["errorDetailsOmitted"] += 1
            continue
        identifier = row.get("tool_call_id")
        usable = isinstance(identifier, str) and 0 < len(identifier) <= 4096
        matches = [action for action in actions if usable and action.get("tool_call_id") == identifier]
        detail = {"tool": tool, "envelope": envelope, "usableToolCallId": usable, "matchingActionCount": len(matches)}
        if len(matches) == 1:
            action = matches[0]
            call = action.get("tool_call")
            detail.update({"linkedActionKind": action_kind(action),
                "linkedToolNameMatches": isinstance(row.get("tool_name"), str) and row["tool_name"] == action.get("tool_name"),
                "linkedCallIdMatches": isinstance(call, dict) and call.get("id") == identifier,
                "argumentShape": argument_shape(action)})
        result["errors"].append(detail)
    return result


def native_progress(conversations, completions, before_conversations, before_completions):
    """Fixed diagnostic counts only; never qualification or arbitrary native text."""
    result = {"qualification": False, "rawUploaded": False, "status": "unavailable"}
    stage, count, error_classes, events = "conversation_inventory", {}, {}, []
    try:
        fresh = [path for path in conversations.iterdir() if path.is_dir() and path not in before_conversations and not path.is_symlink()]
        result["newConversations"] = len(fresh)
        stage = "file_inventory"
        files = list(fresh[0].joinpath("events").glob("event-*.json")) if len(fresh) == 1 else []
        logs = [path for path in completions.rglob("*.json") if path not in before_completions]
        result.update({"eventFiles": len(files), "completionFiles": len(logs),
                       "eventCountWithinProofBounds": 4 <= len(files) <= 100,
                       "completionCountWithinProofBounds": 2 <= len(logs) <= 40})
        stage = "file_count_bound"
        check(len(files) <= 100 and len(logs) <= 40, "private progress exceeds file bounds")
        count = {key: 0 for key in ("exactCommand", "emptyCommand", "otherCommand", "terminalObservations",
                 "compactHeadings", "recoveryFooters", "successfulCompletions", "failedCompletions",
                 "exactResponseModel", "responseModelWithoutFreeSuffix", "otherResponseModel", "recordsRead")}
        kinds = {key: 0 for key in ("ActionEvent", "ObservationEvent", "MessageEvent", "SystemPromptEvent", "AgentErrorEvent", "other")}
        result["eventKinds"] = kinds
        total = 0
        for path in files + logs:
            stage = "file_safety"
            root = conversations if path in files else completions
            check(path.is_file() and not path.is_symlink() and path.resolve().is_relative_to(root.resolve()) and
                  path.stat().st_size <= 16 * 1024**2, "private progress file is unsupported")
            data = path.read_bytes()
            total += len(data)
            stage = "aggregate_byte_bound"
            check(total <= 64 * 1024**2, "private progress exceeds byte bounds")
            stage = "json_record"
            row = json.loads(data)
            check(isinstance(row, dict), "private progress record is unsupported")
            count["recordsRead"] += 1
            if path in files:
                events.append(row)
                kind = row.get("kind")
                kinds[kind if isinstance(kind, str) and kind in kinds else "other"] += 1
            stage = "event_fields"
            if row.get("kind") == "ActionEvent" and row.get("tool_name") == "terminal":
                action = row.get("action")
                check(action is None or isinstance(action, dict), "private terminal action shape is unsupported")
                if action is not None:
                    command = action.get("command")
                    count["exactCommand" if command == COMMAND else "emptyCommand" if command == "" else "otherCommand"] += 1
            if row.get("kind") == "ObservationEvent" and row.get("tool_name") == "terminal":
                count["terminalObservations"] += 1
                observation = row.get("observation")
                check(isinstance(observation, dict) and isinstance(observation.get("content", []), list),
                      "private terminal observation shape is unsupported")
                content = observation.get("content", [])
                text = "".join(item.get("text", "") for item in content if isinstance(item, dict) and isinstance(item.get("text"), str))
                count["compactHeadings"] += text.count("GitHub Actions — compact evidence")
                count["recoveryFooters"] += text.count("local retention up to 72 hours")
            if isinstance(row.get("response"), dict):
                count["successfulCompletions"] += 1
                model = row["response"].get("model")
                count["exactResponseModel" if model in (MODEL, "openrouter/" + MODEL) else
                      "responseModelWithoutFreeSuffix" if model in (MODEL.removesuffix(":free"), "openrouter/" + MODEL.removesuffix(":free")) else
                      "otherResponseModel"] += 1
            if isinstance(row.get("error"), dict):
                count["failedCompletions"] += 1
                name = row["error"].get("type")
                name = name if name in ("RateLimitError", "AuthenticationError", "BadRequestError", "ContextWindowExceededError",
                                       "APIConnectionError", "Timeout", "APIError") else "other"
                error_classes[name] = error_classes.get(name, 0) + 1
        result.update({"status": "observed", "eventFiles": len(files), "completionFiles": len(logs), **count})
        if error_classes:
            result["providerErrorClasses"] = error_classes
    except Exception:
        result.update({"unavailableStage": stage, **count})
        if error_classes:
            result["providerErrorClasses"] = error_classes
    result["nativeEvents"] = native_event_diagnostic(events)
    return result


def model_run(args, env, area, receipt):
    project, completions = area / "project", area / "completions"
    project.mkdir(mode=0o700)
    completions.mkdir(mode=0o700)
    persistence = Path.home() / ".openhands"
    conversations = persistence / "conversations"
    settings = persistence / "agent_settings.json"
    check(not settings.exists() and not settings.is_symlink(), "native OpenHands settings already exist")
    persistence.mkdir(mode=0o700, parents=True, exist_ok=True)
    configured = {"kind": "Agent", "llm": {"model": "openrouter/" + MODEL,
        "api_key": os.environ["OPENROUTER_API_KEY"], "base_url": "https://openrouter.ai/api/v1", "usage_id": "agent",
        "reasoning_effort": None, "litellm_extra_body": {"reasoning": {"enabled": False}},
        "max_output_tokens": 4096, "log_completions": True, "log_completions_folder": str(completions)}}
    with private_settings(settings, configured):
        before_conversations = {path for path in conversations.iterdir() if path.is_dir()} if conversations.exists() else set()
        before_completions = set(completions.rglob("*.json"))
        prefix = area / "native-model.trace"
        command = [str(args.openhands_bin), "--headless", "--json", "-t", PROMPT]
        trace = [shutil.which("strace"), "--kill-on-exit", "-qq", "-ff", "-ttt", "-y", "-v", "-xx", "-s", "1048576",
                 "-e", "trace=execve,read,write,writev,ioctl,clone,clone3,fork,vfork,exit,exit_group", "-o", str(prefix),
                 "/bin/bash", "-lc", shlex.join(command)]
        started = time.time()
        process = subprocess.Popen(trace, env=env, cwd=project, stdin=subprocess.DEVNULL,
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
                    output, errors = pending.output or output, pending.stderr or errors
        finished = time.time()
        receipt["inference"] = {"exitCode": process.returncode, "elapsedMs": round((finished - started) * 1000, 1),
            "timedOut": timed_out, "timeoutSeconds": MODEL_TIMEOUT_SECONDS,
            "hardDeadlineUTC": datetime.fromtimestamp(started + MODEL_TIMEOUT_SECONDS, timezone.utc).isoformat(),
            "stdoutBytes": len(output), "stderrBytes": len(errors), "providerWireCaptured": False,
            "requestedReasoningEnabled": False, "nativeCompletionLogging": True, "rawDiagnosticUploaded": False}
        base.assert_no_credentials(output + errors, [os.environ["OPENROUTER_API_KEY"], env.get("GH_TOKEN")])
        receipt["nativeProgress"] = native_progress(conversations, completions, before_conversations, before_completions)
        check(not timed_out, "native OpenHands model run timed out")
        check(process.returncode == 0, "native OpenHands harness or provider exited unsuccessfully")
        receipt["proofStage"] = "native_evidence_files"
        records, calls, metadata = load_native_evidence(conversations, completions, before_conversations,
                                                       before_completions, started, finished)
        receipt["proofStage"] = "native_transcript"
        workspace = metadata.get("workspace", {})
        receipt["nativeState"] = {"qualification": False,
            "localWorkspace": isinstance(workspace, dict) and workspace.get("kind") == "LocalWorkspace",
            "workingDirectoryMatches": isinstance(workspace, dict) and workspace.get("working_dir") == str(project),
            "executionFinished": metadata.get("executionStatus") == "finished"}
        proof = transcript_proof(records, calls, MODEL, project, PROMPT,
                                 started=started, finished=finished, metadata=metadata)
        receipt["proofStage"] = "native_transcript_verified"
        return proof, prefix


def private_paths_disjoint(area, evidence, env):
    cache = Path(env.get("XDG_CACHE_HOME", str(Path.home() / ".cache")))
    private = [area, Path.home() / ".openhands", Path.home() / ".cache/hugr-lean", cache / "gh"]
    public = evidence.resolve()
    check(all(not path.resolve().is_relative_to(public) and not public.is_relative_to(path.resolve()) for path in private),
          "private and published evidence trees overlap")


def installation_failure_diagnostic(data):
    """Allow only fixed stages and bounded inventory metadata, never native text."""
    categories = ("bytecode", "pythonSource", "distributionMetadata", "otherFiles",
                  "directories", "symlinks", "interpreter")
    stages = ("arguments", "baseline_read", "runtime_identity", "console_entrypoint", "inventory", "installed_records",
              "pinned_versions", "console_metadata", "interpreter_identity", "ci_identity", "evidence_scope",
              "snapshot_comparison", "wheel_metadata", "wheel_download", "wheel_contents", "provenance_write", "result")
    def digest(value):
        return isinstance(value, str) and re.fullmatch(r"[a-f0-9]{64}", value)
    def number(value, lower, upper):
        return type(value) is int and lower <= value <= upper
    def snapshot(value):
        if value is None:
            return
        check(isinstance(value, dict) and set(value) == {"manifestDigest", "files", "bytes", "categories"} and
              digest(value["manifestDigest"]) and number(value["files"], 1, 100001) and
              number(value["bytes"], 0, 2147483648) and isinstance(value["categories"], dict) and
              set(value["categories"]) == set(categories), "invalid native inventory diagnostic")
        for group in value["categories"].values():
            check(isinstance(group, dict) and set(group) == {"entries", "bytes", "sha256"} and
                  number(group["entries"], 0, 100001) and number(group["bytes"], 0, 2147483648) and digest(group["sha256"]),
                  "invalid native inventory category")
        groups = value["categories"]
        check(sum(group["entries"] for group in groups.values()) <= 100001 and
              sum(group["bytes"] for group in groups.values()) == value["bytes"] and
              sum(groups[name]["entries"] for name in categories if name != "directories") == value["files"] and
              groups["interpreter"]["entries"] == 1 and groups["directories"]["bytes"] == groups["symlinks"]["bytes"] == 0,
              "native inventory totals are inconsistent")
    try:
        check(isinstance(data, bytes) and len(data) <= 32768, "native diagnostic exceeds its bound")
        result = strict_json(data)
        check(isinstance(result, dict) and set(result) == {"verified", "reason", "diagnostic"} and
              result["verified"] is False and result["reason"] == "native_package_provenance_unverified",
              "invalid native verification diagnostic")
        value = result["diagnostic"]
        check(isinstance(value, dict) and set(value) == {"schema", "stage", "qualification", "rawUploaded", "baseline",
              "current", "manifestMatches", "changedCategories"} and value["schema"] == "openhands-package-diagnostic-v1" and
              value["stage"] in stages and value["qualification"] is False and value["rawUploaded"] is False,
              "invalid native diagnostic metadata")
        before, after = value["baseline"], value["current"]
        snapshot(before)
        snapshot(after)
        if before is None or after is None:
            check(value["manifestMatches"] is None and value["changedCategories"] is None,
                  "native inventory diagnostic invents a comparison")
        else:
            check(type(value["manifestMatches"]) is bool and
                  value["manifestMatches"] == (before["manifestDigest"] == after["manifestDigest"]) and
                  value["changedCategories"] == [name for name in categories if before["categories"][name] != after["categories"][name]],
                  "native inventory diagnostic comparison differs")
        return value
    except Exception:
        return {"status": "unavailable", "qualification": False, "rawUploaded": False}


def verify_native_installation(console, evidence, env, area, diagnostic_sink=None):
    python = console.parent / "python"
    check(python.is_file(), "official OpenHands tool interpreter is absent")
    checked = base.execute([str(python), "-I", "-B", str(ROOT / "scripts/gh-actions-openhands-package.py"),
                           "--console", str(console), "--evidence-dir", str(evidence), "--verify"], env, area)
    if checked.returncode != 0 and diagnostic_sink is not None:
        diagnostic_sink["hostInstallationDiagnostic"] = installation_failure_diagnostic(checked.stdout)
    check(checked.returncode == 0, "official OpenHands Python installation integrity differs")
    try:
        result = json.loads(checked.stdout)
    except Exception:
        raise ProofError("official OpenHands installation verification is unavailable") from None
    check(isinstance(result, dict) and set(result) == {"verified", "manifestDigest", "files"} and
          result["verified"] is True and isinstance(result["manifestDigest"], str) and
          re.fullmatch(r"[a-f0-9]{64}", result["manifestDigest"]) and type(result["files"]) is int and
          0 < result["files"] <= 200000,
          "official OpenHands installation verification failed")
    return result


def native_environment():
    """Use Python's ordinary no-write bytecode option; keep every integrity gate."""
    env = base.private_environment()
    env["PYTHONDONTWRITEBYTECODE"] = "1"
    return env


def answer_recovery_diagnostic(answer, identifier, digest):
    """Bounded equality and shapes only; never return or normalize answer values."""
    result = {"qualification": False, "rawAnswerUploaded": False, "status": "unavailable"}
    if not isinstance(answer, dict):
        return result
    fields = {}
    kinds = {type(None): "null", bool: "boolean", int: "number", float: "number",
             str: "string", list: "array", dict: "object"}
    for field, wanted, pattern in (("receipt", identifier, r"gh-actions:[a-f0-9]{32}"),
                                   ("original_sha256", digest, r"[a-f0-9]{64}")):
        value = answer.get(field)
        size = len(value) if isinstance(value, str) else None
        text = value if size is not None and size <= 16 * 1024 else None
        exact = text == wanted
        fields[field] = {"present": field in answer, "jsonType": kinds.get(type(value), "other"),
            "characters": min(size, 16 * 1024) if size is not None else None,
            "charactersCapped": size is not None and size > 16 * 1024,
            "exactMatch": exact, "canonicalShape": text is not None and re.fullmatch(pattern, text) is not None,
            "asciiWhitespaceOnlyDifference": text is not None and not exact and text.strip(" \t\r\n\f\v") == wanted,
            "asciiCaseOnlyDifference": text is not None and not exact and text.isascii() and text.lower() == wanted}
        if field == "receipt":
            fields[field].update({"identifierOnlyMatch": text == identifier.removeprefix("gh-actions:"),
                "recallCommandOnlyMatch": text == "hugr-lean recall " + identifier,
                "fullOutputFooterOnlyMatch": text == "[full output: hugr-lean recall " + identifier + "]"})
    return {**result, "status": "observed", "fields": fields}


def grade_model_answer(receipt, proof, oracle, expected):
    """Preserve the strict answer oracle and rejection-only diagnostics."""
    try:
        validate_answer(proof["answer"], oracle["script"], proof["receipt"], proof["originalSHA256"], expected)
    except ProofError as error:
        if str(error) == "model job attribution differs":
            receipt["modelAnswerDiagnostic"] = answer_job_attribution_diagnostic(proof["answer"], expected, oracle["script"])
        elif str(error) == "model changed the common command anchor":
            receipt["modelCommandDiagnostic"] = openhands_commands_diagnostic(proof["answer"], expected, oracle["script"])
        elif str(error) == "model result does not match independently verified source evidence":
            try:
                receipt["modelResultDiagnostic"] = openhands_result_diagnostic(proof["answer"], expected, oracle["script"])
            except Exception:
                # The observer must never replace the original proof rejection.
                pass
        raise


def prove(args, receipt, area, evidence):
    env = native_environment()
    receipt["qualificationAxes"] = {"nativeDelivery": "not-proved", "modelAnswer": "not-run"}
    receipt["pythonBytecodeWrites"] = "disabled_by_standard_PYTHONDONTWRITEBYTECODE"
    check(os.environ.get("GITHUB_ACTIONS") == "true" and platform.system() == "Linux" and platform.machine() == "x86_64",
          "this qualification requires the declared hosted Linux runner")
    check(Path(env.get("HOME", "")).resolve() == Path.home().resolve(), "runner default HOME is required")
    check(not any(key in env for key in ("OPENHANDS_PERSISTENCE_DIR", "OPENHANDS_CONVERSATIONS_DIR", "LLM_API_KEY",
          "LMNR_PROJECT_API_KEY", "OTEL_ENDPOINT", "OTEL_EXPORTER_OTLP_TRACES_ENDPOINT", "OTEL_EXPORTER_OTLP_ENDPOINT")),
          "unexpected native provider, persistence or observability override")
    check(os.environ.get("OPENROUTER_API_KEY") and env.get("GH_TOKEN"), "required inference or GitHub read credential is unavailable")
    private_paths_disjoint(area, evidence, env)
    native_path, node = shutil.which("gh"), shutil.which(args.node)
    check(native_path and node and shutil.which("tmux") and shutil.which("strace") and Path("/usr/bin/ruby").is_file(),
          "native gh, Node, tmux, strace and system Ruby are required")
    native, args.node = Path(native_path), str(Path(node).resolve())
    check(args.openhands_bin.is_file(), "official OpenHands console entrypoint is absent")
    receipt["proofStage"] = "native_host_before"
    receipt["hostInstallationBefore"] = verify_native_installation(args.openhands_bin, evidence, env, area, receipt)
    receipt["hostConsoleSHA256"] = SHA(args.openhands_bin.read_bytes())
    version = base.execute([str(args.openhands_bin), "--version"], env, area)
    check(version.returncode == 0 and re.fullmatch(r"(?:OpenHands|openhands)(?: CLI)?(?: version)?[ :]+" + re.escape(VERSION) + r"\s*", version.stdout.decode()),
          "unqualified OpenHands version")
    receipt["proofStage"] = "native_host_after_version"
    check(verify_native_installation(args.openhands_bin, evidence, env, area, receipt) == receipt["hostInstallationBefore"],
          "official OpenHands installation changed during version inspection")
    receipt["hostInstallationAfterVersionVerified"] = True
    check(base.execute([args.node, "--version"], env, area).stdout == b"v22.17.1\n", "unqualified Node version")
    gh_version = base.execute([str(native), "--version"], env, area).stdout.decode().splitlines()[0]
    check(re.search(r"\b2\.79\.0\b", gh_version), "unqualified gh version")
    ruby = base.execute(["/usr/bin/ruby", "--disable=gems", "-e", 'require "pty"; require "io/console"; require "socket"; puts RUBY_DESCRIPTION'], env, area)
    check(ruby.returncode == 0, "system Ruby PTY dependencies are unavailable")
    tmux = base.execute([shutil.which("tmux"), "-V"], env, area)
    check(tmux.returncode == 0, "native tmux is unavailable")
    sessions = base.execute([shutil.which("tmux"), "-L", "openhands", "list-sessions"], env, area)
    check(sessions.returncode != 0 and sessions.stdout == b"", "native OpenHands tmux session already exists")
    provenance = json.loads((evidence / "package-provenance.json").read_text())
    candidate = os.environ.get("CANDIDATE_SHA", "")
    check(re.fullmatch(r"[a-f0-9]{40}", candidate) and provenance["source"] == candidate and
          provenance["run"] == os.environ.get("GITHUB_RUN_ID") and provenance["runAttempt"] == os.environ.get("GITHUB_RUN_ATTEMPT"),
          "installed package and workflow provenance differ")
    check(base.execute(["git", "rev-parse", "HEAD"], env, ROOT).stdout.decode().strip() == candidate, "checked-out source differs")
    manifest = base.distribution_manifest(args.lean)
    expected_program = installed_document_program(args.node, args.lean)
    receipt.update({"package": provenance, "distributionBefore": manifest, "ghVersion": gh_version,
                    "nodeVersion": "v22.17.1", "rubyVersion": ruby.stdout.decode().strip(), "tmuxVersion": tmux.stdout.decode().strip()})
    global_root = Path(env.get("XDG_CONFIG_HOME", str(Path.home() / ".config"))) / "hugr-lean/global"
    check(not (global_root / "enabled").exists(), "runner already has active Lean installation")
    baseline = base.controls(env, area, native, "before")
    check(all(value[0][0] == 0 for value in baseline.values()), "native baseline command failed")
    activation = base.execute([args.node, str(args.lean), "on"], env, area)
    check((activation.returncode, activation.stdout, activation.stderr) == (0, b"on\n", b""), "normal Lean activation failed")
    receipt["activationCount"] = 1
    receipt["proofStage"] = "configured_shell_preflight"
    expected_shell = installed_shell_expectation(global_root, args.node, args.lean)
    receipt["activationShellBefore"] = dict(expected_shell)
    after = base.controls(env, area, native, "after", (args.node, args.lean, global_root))
    check(all(after[key][0] == baseline[key][0] for key in baseline), "activation changed native pipe or redirection")
    receipt["nativeControls"] = {key: {"before": baseline[key][1], "after": after[key][1], "stdoutStderrExitByteExact": True} for key in baseline}
    try:
        proof, prefix = model_run(args, env, area, receipt)
    finally:
        scoped = area / "native-observation.trace"
        try:
            receipt["traceScope"] = scoped_trace(area / "native-model.trace", scoped, native, args.node, args.lean)
            receipt["executionProgress"] = base.execution_progress(scoped, native, args.node, args.lean, global_root)
            receipt["admissionDiagnostic"] = openhands_admission_diagnostics(
                scoped, native, args.node, args.lean, global_root, shutil.which("tmux"))
        except Exception:
            receipt["traceScope"] = {"status": "unavailable", "qualification": False, "rawUploaded": False}
            scoped = None
    check(scoped is not None, "private native execution observation is unavailable")
    receipt["proofStage"] = "independent_original"
    original, observed = native_trace_proof(scoped, native, args.node, args.lean, global_root,
        os.environ["OPENROUTER_API_KEY"], env["GH_TOKEN"], args.openhands_bin, shutil.which("tmux"), PROMPT, expected_program,
        expected_shell=expected_shell)
    check(len(original) == proof["originalBytes"] and SHA(original) == proof["originalSHA256"], "model receipt differs from same-invocation original")
    receipt["proofStage"] = "exact_recall"
    recovered = base.execute([args.node, str(args.lean), "recall", proof["receipt"]], env, area)
    check((recovered.returncode, recovered.stdout, recovered.stderr) == (0, original, b""), "native harness recall is not byte exact")
    receipt["proofStage"] = "recovery_permissions"
    raw_dir = Path.home() / ".cache/hugr-lean/gh-actions"
    raw_file = raw_dir / (proof["receipt"].removeprefix("gh-actions:") + ".json")
    check(stat.S_IMODE(raw_dir.stat().st_mode) == 0o700 and stat.S_IMODE(raw_file.stat().st_mode) == 0o600 and
          raw_dir.stat().st_uid == raw_file.stat().st_uid == os.getuid(), "native recovery permissions differ")
    original_file, view_file = area / "oracle-original.log", area / "oracle-view.txt"
    original_file.write_bytes(original)
    view_file.write_text(proof["modelView"])
    receipt["proofStage"] = "source_oracle"
    expectation = ROOT / "fixtures/gh-actions/jq-mixed-script-expectation.json"
    checked = base.execute([args.node, str(ROOT / "scripts/gh-actions-script-proof.mjs"), str(original_file), str(view_file), str(expectation)], env, ROOT)
    check(checked.returncode == 0, "independent six-job source and display oracle failed")
    oracle = json.loads(checked.stdout)
    # These facts already passed their own gates. A later model or integrity
    # failure must retain them without claiming complete harness qualification.
    view = proof["modelView"]
    receipt.update({"independentOracle": oracle,
        "recovery": {"originalBytes": len(original), "originalSHA256": SHA(original), "recoveredSHA256": SHA(recovered.stdout),
                     "byteExact": True, "rawDirectoryMode": "0700", "rawFileMode": "0600", "rawUploaded": False},
        "firstView": {"bytes": len(view.encode()), "lines": len(view.splitlines()), "sha256": SHA(view.encode())}})
    receipt["proofStage"] = "model_answer"
    expected = json.loads(expectation.read_text())
    receipt["modelRecoveryDiagnostic"] = answer_recovery_diagnostic(
        proof["answer"], proof["receipt"], proof["originalSHA256"])
    # Delivery and exact answer are distinct gates. A rejected answer does not
    # prevent independent post-run distribution and native host checks.
    axes = receipt["qualificationAxes"]
    answer_error = None
    try:
        grade_model_answer(receipt, proof, oracle, expected)
    except ProofError as error:
        answer_error = error
        axes["modelAnswer"] = "rejected"
    except Exception as error:
        answer_error = error
        axes["modelAnswer"] = "grader-error"
    else:
        axes["modelAnswer"] = "passed"
    # Preserve the original answer failure if integrity also fails, without
    # publishing arbitrary exception text or answer values.
    if answer_error is not None:
        receipt["modelAnswerFailure"] = (str(answer_error) if isinstance(answer_error, ProofError)
                                          else "private answer grading failed: " + type(answer_error).__name__)
    axes["nativeDelivery"] = "integrity-pending"
    try:
        receipt["proofStage"] = "installed_candidate_integrity"
        check(base.distribution_manifest(args.lean) == manifest, "installed candidate changed during native proof")
        view = proof["modelView"]
        base.assert_no_credentials(view.encode(), [os.environ["OPENROUTER_API_KEY"], env.get("GH_TOKEN")])
        receipt.update({"nativeEvidenceVerifiedBeforeHostIntegrity": True, "distributionUnchangedAfter": True})
        receipt["proofStage"] = "native_host_integrity"
        receipt["hostInstallationAfter"] = verify_native_installation(args.openhands_bin, evidence, env, area, receipt)
        check(receipt["hostInstallationAfter"] == receipt["hostInstallationBefore"],
              "official OpenHands installation changed during native proof")
        receipt["harnessUnchangedAfter"] = True
    except Exception:
        axes["nativeDelivery"] = "failed"
        raise
    axes["nativeDelivery"] = "passed"
    if answer_error is not None:
        receipt["proofStage"] = "model_answer"
        raise answer_error
    # Only the combined passing path retains the full bounded conversation
    # proof or publishes its model-visible first screen.
    proof.pop("modelView")
    receipt.update({"conversation": proof, "trace": observed,
        "status": "passed_compact_native_harness", "compactHarnessSupport": "qualified_native_tmux_terminal_only",
        "proofStage": "complete"})
    return view


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("node")
    parser.add_argument("lean", type=Path)
    parser.add_argument("--openhands-bin", required=True, type=Path)
    args = parser.parse_args()
    args.lean, args.openhands_bin = args.lean.resolve(), args.openhands_bin.resolve()
    evidence = Path(os.environ["EVIDENCE_DIR"])
    evidence.mkdir(parents=True, exist_ok=True)
    receipt = {"candidateSha": os.environ.get("CANDIDATE_SHA"), "status": "failed", "compactHarnessSupport": "pending",
        "host": "OpenHands CLI", "hostVersion": VERSION, "hostSource": SOURCE,
        "hostInstallation": "official uv tool Python distribution",
        "sdkVersion": SDK_VERSION, "sdkSource": SDK_SOURCE, "model": MODEL, "provider": "OpenRouter", "promptSHA256": SHA(PROMPT.encode()),
        "endpoint": "https://openrouter.ai/api/v1/chat/completions", "adapter": None, "harnessPatched": False,
        "workspace": "official default LocalWorkspace; separate from the Codex sandbox route",
        "coverage": "qualification target: Linux native TerminalTool with its normal tmux backend", "rawUploaded": False}
    view = None
    try:
        with tempfile.TemporaryDirectory(prefix="lean-openhands-native-", dir=os.environ.get("CAPTURE_DIR")) as folder:
            os.chmod(folder, 0o700)
            view = prove(args, receipt, Path(folder), evidence)
    except Exception as error:
        receipt["status"] = "failed"
        receipt["compactHarnessSupport"] = "pending"
        receipt["error"] = str(error) if isinstance(error, ProofError) else "private native proof failed: " + type(error).__name__
    encoded = (json.dumps(receipt, indent=2, ensure_ascii=False) + "\n").encode()
    base.assert_no_credentials(encoded, [os.environ.get("OPENROUTER_API_KEY"), os.environ.get("GH_TOKEN")])
    (evidence / "openhands-native-receipt.json").write_bytes(encoded)
    if view is not None and receipt["status"] == "passed_compact_native_harness":
        (evidence / "openhands-model-visible-first-screen.txt").write_text(view)
    print(json.dumps({"status": receipt["status"], "candidateSha": receipt["candidateSha"], "receipt": "openhands-native-receipt.json"}))
    raise SystemExit(0 if receipt["status"] == "passed_compact_native_harness" else 1)


if __name__ == "__main__":
    main()
