"""Strict, bounded proof of a native Codex interactive terminal conversation.

Protocol references (Apache-2.0; inspected, not copied): openai/codex at
b630ce9a4e754d35a1f33e4366ba638d18626142, protocol/src/{protocol,models}.rs,
core/src/tools/context.rs, and rollout/src/policy.rs. Raw rollouts stay private.
"""
import hashlib
import json
from pathlib import Path
import re
import xml.etree.ElementTree as ET

from docker_ps_trace import HEX, STRING, decode, events, executable
from gh_actions_trace import inspect_trace

VERSION = "0.118.0"
SOURCE = "b630ce9a4e754d35a1f33e4366ba638d18626142"
BINARY_SHA = "64760d0b24804c4d258abc3427811305254f2199a3ddae5de7f443851a43f0bb"
ARCHIVE_SHA = "e707ea65d7bbbc46a04afe731bf3c14a5b77522100cebf8bb93cffb95cf4610b"
MODEL = "nvidia/nemotron-3.5-super-vl:free"
ARGV = ["run", "view", "46908238911", "--log", "--attempt", "1", "--repo", "jqlang/jq"]
COMMAND = "gh " + " ".join(ARGV)
SHA = lambda data: hashlib.sha256(data).hexdigest()


class ProofError(AssertionError):
    """Only fixed, non-sensitive failure descriptions may be published."""


def check(condition, message):
    if not condition:
        raise ProofError(message)


def json_lines(data):
    check(len(data) <= 32 * 1024 * 1024, "native transcript exceeded private proof limit")
    rows = [json.loads(line) for line in data.decode("utf-8").split("\n") if line.strip(" \t\r")]
    check(all(isinstance(row, dict) for row in rows), "unknown native transcript shape")
    return rows


def diagnostic_json_lines(data):
    """Partial transport diagnostics only; never substitute these rows for proof."""
    rows, malformed = [], 0
    over_limit = len(data) > 32 * 1024 * 1024
    complete, separator, tail = data.rpartition(b"\n") if not over_limit else (b"", b"", b"")
    for line in complete.split(b"\n") if separator else []:
        if not line.strip(b" \t\r"):
            continue
        try:
            row = json.loads(line)
            if not isinstance(row, dict):
                raise ValueError
            rows.append(row)
        except (ValueError, UnicodeError, RecursionError):
            malformed += 1
    return rows, {"completeRecords": len(rows), "malformedRecords": malformed,
                  "partialFinalRecord": bool(tail), "overLimit": over_limit}


def stdin_kind(chars):
    known = {COMMAND + "\n": "command_lf", COMMAND + "\r": "command_cr",
             COMMAND + "\r\n": "command_crlf", COMMAND: "command_without_newline",
             COMMAND + "\\n": "command_literal_backslash_n", "exit\n": "exit_lf",
             "exit\\n": "exit_literal_backslash_n", "": "empty_poll"}
    return known.get(chars, "other_text") if isinstance(chars, str) else "non_text"


def progress_counts(rows, rollout=False):
    if not rollout:
        kinds = ("thread.started", "turn.started", "turn.completed", "turn.failed", "item.started", "item.completed", "error")
        return {"events": {kind: sum(row.get("type") == kind for row in rows) for kind in kinds},
                "otherEvents": sum(row.get("type") not in kinds for row in rows),
                **{key: sum(row.get("type") == event and isinstance(row.get("item"), dict) and
                            row["item"].get("type") == "command_execution" for row in rows)
                   for key, event in (("commandItemStartEvents", "item.started"), ("commandItemCompletedEvents", "item.completed"))}}
    items = [row["payload"] for row in rows if row.get("type") == "response_item" and isinstance(row.get("payload"), dict)]
    calls = [item for item in items if item.get("type") == "function_call" and
             item.get("name") in ("exec_command", "write_stdin") and item.get("namespace") in (None, "functions")]
    identities = {item.get("call_id") for item in calls if isinstance(item.get("call_id"), str)}
    outputs = [item for item in items if item.get("type") == "function_call_output" and
               isinstance(item.get("call_id"), str) and item["call_id"] in identities]
    texts = []
    for item in outputs:
        try:
            texts.append(content_text(item.get("output"), "input_text"))
        except ProofError:
            pass
    stdin = {}
    for item in calls:
        if item.get("name") != "write_stdin":
            continue
        try:
            arguments = json.loads(item.get("arguments", ""))
            kind = stdin_kind(arguments.get("chars", "")) if isinstance(arguments, dict) else "invalid_arguments"
        except (TypeError, ValueError):
            kind = "invalid_arguments"
        stdin[kind] = stdin.get(kind, 0) + 1
    return {"nativeToolCalls": {name: sum(item.get("name") == name for item in calls) for name in ("exec_command", "write_stdin")},
            "stdinInputKinds": stdin,
            "nativeToolResultRecords": len(outputs), "recognizedTextResultRecords": len(texts),
            "toolCompactHeadingCount": sum(text.count("GitHub Actions — compact evidence") for text in texts),
            "toolRecoveryFooterCount": sum(text.count("local retention up to 72 hours") for text in texts)}


def content_text(content, kind):
    if isinstance(content, str) and kind == "input_text":
        return content
    check(isinstance(content, list) and content, "unknown native content shape")
    check(all(isinstance(item, dict) and item.get("type") == kind and
              isinstance(item.get("text"), str) for item in content), "non-text native content")
    return "".join(item["text"] for item in content)


def tool_result(payload, *, allow_truncation=False):
    text = content_text(payload["output"], "input_text")
    prefix, delimiter, output = text.partition("\nOutput:\n")
    check(delimiter and re.search(r"(?:^|\n)Wall time: [0-9.]+ seconds(?:\n|$)", prefix),
          "native tool failed or returned an unknown output frame")
    truncated = bool(re.search(r"(?:tokens?|characters?) truncated|Warning: truncated output", output, re.I))
    check(allow_truncation or not truncated, "native harness truncated its tool output")
    sessions = re.findall(r"(?:^|\n)Process running with session ID ([0-9]+)(?:\n|$)", prefix)
    exits = re.findall(r"(?:^|\n)Process exited with code (-?[0-9]+)(?:\n|$)", prefix)
    check(len(sessions) + len(exits) == 1, "ambiguous native tool process state")
    return {"output": output, "sessionId": int(sessions[0]) if sessions else None,
            "exitCode": int(exits[0]) if exits else None, "truncated": truncated}


def compact_view(output):
    # A terminal can map LF to CRLF. This explicitly declared display-only
    # normalization is never used for the independent PTY/recovery byte oracle.
    normalized = output.replace("\r\n", "\n")
    check(len(normalized.encode()) <= 20 * 1024, "native display exceeds compact envelope limit")
    heading = "GitHub Actions — compact evidence\n"
    check(normalized.count(heading) == 1, "model did not receive one compact view")
    start = normalized.index(heading)
    footer = re.search(r"\[original: ([0-9]+) bytes; SHA-256 ([a-f0-9]{64}); "
                       r"local retention up to 72 hours\]\n", normalized[start:])
    check(footer is not None, "model did not receive a complete recovery footer")
    view = normalized[start:start + footer.end()]
    check(len(view.encode()) <= 16 * 1024 and "\r" not in view, "compact first view exceeds display contract")
    prefix, suffix = normalized[:start], normalized[start + footer.end():]
    for surrounding in (prefix, suffix):
        check(len(surrounding.encode()) <= 2048 and surrounding.count("\n") <= 3 and "\t" not in surrounding,
              "native log frames or excessive text surround the compact view")
    def prompt_text(value):
        value = re.sub(r"\x1b\[[0-?]*[ -/]*[@-~]", "", value)
        value = re.sub(r"\x1b\][02];[^\x00-\x1f\x7f]*\x07", "", value)
        value = value.replace("\r", "")
        check(not re.search(r"[\x00-\x09\x0b-\x1f\x7f]", value), "unknown native terminal envelope control")
        return value.strip()
    before, after = prompt_text(prefix), prompt_text(suffix)
    check(not before or before == COMMAND or re.fullmatch(r"[^\n]{1,512}[$#] " + re.escape(COMMAND), before),
          "compact view has an unexpected preceding terminal payload")
    check(not after or re.fullmatch(r"[^\n]{1,512}[$#]", after),
          "compact view has an unexpected following terminal payload")
    identifiers = re.findall(r"\[full output: hugr-lean recall (gh-actions:[a-f0-9]{32})\]", view)
    check(len(identifiers) == 1, "model-visible recovery receipt is ambiguous")
    return view, identifiers[0], int(footer[1]), footer[2]


def transcript_proof(rollout, live, model, cwd, expected_prompt, *, allow_native_output=False):
    starts = [row for row in live if row.get("type") == "thread.started"]
    done = [row for row in live if row.get("type") == "turn.completed"]
    check(len(starts) == len(done) == 1, "native model turn did not complete exactly once")
    check(sum(row.get("type") == "turn.started" for row in live) == 1,
          "unexpected additional native model turn")
    check(not any(row.get("type") in ("error", "turn.failed") for row in live), "native harness or provider failed")
    for row in live:
        item = row.get("item", {})
        if item.get("type") == "error":
            check(item.get("message", "").startswith("Model metadata for `" + model + "` not found."),
                  "native harness reported an unexpected error")
    usage = done[0].get("usage", {})
    check(all(type(usage.get(key)) is int and usage[key] > 0 for key in ("input_tokens", "output_tokens")),
          "real model usage is absent")
    metas = [row["payload"] for row in rollout if row.get("type") == "session_meta"]
    check(len(metas) == 1, "native rollout session is ambiguous")
    meta = metas[0]
    check(meta.get("id") == starts[0].get("thread_id") and meta.get("cli_version") == VERSION and
          meta.get("originator") == "codex_exec" and meta.get("source") == "exec" and
          meta.get("model_provider") == "openrouter", "native rollout identity differs from live harness")
    contexts = [row["payload"] for row in rollout if row.get("type") == "turn_context"]
    check(contexts and all(row.get("model") == model and Path(row["cwd"]).resolve() == cwd.resolve()
                           for row in contexts), "native inference model or working directory differs")
    check(not any(row.get("type") == "compacted" for row in rollout), "harness compacted the proof conversation")
    items = [(i, row["payload"]) for i, row in enumerate(rollout) if row.get("type") == "response_item"]
    allowed = {"message", "reasoning", "function_call", "function_call_output"}
    check(all(item.get("type") in allowed for _, item in items), "model used a non-native or additional tool")
    calls = [(i, item) for i, item in items if item.get("type") == "function_call"]
    outputs = [(i, item) for i, item in items if item.get("type") == "function_call_output"]
    check(3 <= len(calls) <= 40 and len(calls) == len(outputs), "native calls and outputs are incomplete")
    check(all(isinstance(item.get("call_id"), str) and 0 < len(item["call_id"]) <= 256 for _, item in calls),
          "native call identity is absent")
    check(len({item.get("call_id") for _, item in calls}) == len(calls), "native call IDs repeat")
    users = [(i, item) for i, item in items if item.get("type") == "message" and item.get("role") == "user"]
    prompts, environments = 0, 0
    for index, message in users:
        check(index < calls[0][0], "unexpected user message after native execution began")
        user_text = content_text(message["content"], "input_text")
        if user_text == expected_prompt:
            prompts += 1
            continue
        check(user_text.startswith("<environment_context>\n") and user_text.endswith("\n</environment_context>"),
              "native prompt differs or includes additional user instructions")
        try:
            context = ET.fromstring(user_text)
        except ET.ParseError:
            raise ProofError("unknown native environment context") from None
        children = list(context)
        check(not context.attrib and 2 <= len(children) <= 4 and
              {child.tag for child in children} <= {"cwd", "shell", "current_date", "timezone"} and
              len({child.tag for child in children}) == len(children) and
              not (context.text or "").strip() and
              all(not child.attrib and not list(child) and not (child.tail or "").strip() for child in children) and
              context.findtext("cwd") == str(cwd) and context.findtext("shell") == "bash",
              "native context contains additional or unexpected instructions")
        check(context.findtext("current_date") is None or re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}", context.findtext("current_date")),
              "unknown native context date")
        check(context.findtext("timezone") is None or re.fullmatch(r"[A-Za-z_+0-9/-]{1,64}", context.findtext("timezone")),
              "unknown native context timezone")
        environments += 1
    check(prompts == 1 and environments <= 1, "exact submitted user prompt is absent or repeated")
    session, sent, closed, observed, summarized = None, False, False, "", []
    all_output = ""
    markers = ("GitHub Actions — compact evidence", "[full output: hugr-lean recall", "local retention up to 72 hours")
    previous_output = -1
    for ordinal, (index, call) in enumerate(calls):
        matches = [(i, item) for i, item in outputs if item.get("call_id") == call.get("call_id")]
        check(len(matches) == 1 and previous_output < index < matches[0][0], "native tool sequence or pairing differs")
        output_index, output_item = matches[0]
        previous_output = output_index
        check(call.get("namespace") in (None, "functions"), "unexpected native tool namespace")
        args = json.loads(call["arguments"])
        check(isinstance(args, dict), "native tool arguments are not an object")
        result = tool_result(output_item, allow_truncation=allow_native_output)
        all_output += result["output"]
        if ordinal == 0:
            check(call.get("name") == "exec_command" and args.get("cmd") == "/bin/bash -i" and args.get("tty") is True,
                  "model did not open the native interactive Bash PTY")
            check(set(args) <= {"cmd", "tty", "yield_time_ms", "max_output_tokens"}, "model changed native shell options")
            check(result["sessionId"] is not None and result["exitCode"] is None, "native interactive shell did not remain running")
            session = result["sessionId"]
        else:
            check(call.get("name") == "write_stdin" and args.get("session_id") == session,
                  "model changed the native tool or terminal session")
            check(set(args) <= {"session_id", "chars", "yield_time_ms", "max_output_tokens"}, "unknown native stdin options")
            chars = args.get("chars", "")
            if chars == COMMAND + "\n":
                check(not sent and not closed, "model executed the gh command more than once")
                sent = True
            elif chars == "exit\n":
                check(sent and not closed, "model closed the terminal out of order")
                if not allow_native_output or any(marker in all_output for marker in markers):
                    compact_view(observed)  # Complete view must precede the next model decision.
                else:
                    check(bool(observed.strip()), "native terminal returned no command output")
                closed = True
            else:
                check(chars == "", "model changed the literal command or sent additional input: " + stdin_kind(chars))
            check(result["sessionId"] in (None, session), "native output belongs to another terminal")
            if result["exitCode"] is not None:
                check(closed and result["exitCode"] == 0, "native interactive terminal failed")
            if sent and not closed:
                observed += result["output"]
        summarized.append({"callId": call["call_id"], "tool": call["name"], "arguments": args,
                           "outputBytes": len(result["output"].encode()), "outputSHA256": SHA(result["output"].encode()),
                           "sessionId": result["sessionId"], "exitCode": result["exitCode"],
                           "harnessOutputTruncated": result["truncated"]})
    check(sent and closed and summarized[-1]["exitCode"] == 0, "native interactive session did not complete")
    native_output = allow_native_output and not any(marker in all_output for marker in markers)
    if not native_output:
        check(not any(call["harnessOutputTruncated"] for call in summarized), "native harness truncated its tool output")
        view, identifier, size, digest = compact_view(observed)
        before_tools = [content_text(item["content"], "output_text" if item.get("role") == "assistant" else "input_text")
                        for index, item in items if index < calls[0][0] and item.get("type") == "message"]
        check(not any(identifier in text or digest in text for text in before_tools),
              "fresh recovery challenge was supplied before native tool output")
    messages = [(i, item) for i, item in items if item.get("type") == "message" and item.get("role") == "assistant"]
    check(messages and messages[-1][0] > previous_output, "no distinct subsequent assistant response")
    answer_text = content_text(messages[-1][1]["content"], "output_text")
    live_answers = [row["item"]["text"] for row in live if row.get("type") == "item.completed"
                    and row.get("item", {}).get("type") == "agent_message"]
    check(live_answers and live_answers[-1] == answer_text, "live and persisted model answers differ")
    if native_output:
        # This qualifies only the conversation/command shape. A separate complete
        # execution/write oracle is mandatory; these possibly truncated bytes do
        # not qualify compact consumption, recovery or full model delivery.
        check(0 < len(answer_text.encode()) <= 16 * 1024, "native fallback response is absent or oversized")
        return {"mode": "native_write_boundary", "threadId": meta["id"], "sessionId": session, "calls": summarized,
                "tokens": {key: usage[key] for key in ("input_tokens", "cached_input_tokens", "output_tokens") if key in usage},
                "harnessOutputTruncated": any(call["harnessOutputTruncated"] for call in summarized),
                "observedOutputBytes": len(observed.encode()), "observedOutputSHA256": SHA(observed.encode()),
                "answerBytes": len(answer_text.encode()), "answerSHA256": SHA(answer_text.encode()),
                "distinctSubsequentModelResponse": True, "liveRolloutAnswerEqual": True,
                "compact": False, "modelVisible": False, "answerEvidenceValidated": False}
    answer = json.loads(answer_text)
    return {"mode": "compact", "threadId": meta["id"], "sessionId": session, "calls": summarized,
            "tokens": {key: usage[key] for key in ("input_tokens", "cached_input_tokens", "output_tokens") if key in usage},
            "answer": answer, "modelView": view, "receipt": identifier, "originalBytes": size,
            "originalSHA256": digest, "terminalNewlines": "CRLF to LF for display proof only",
            "displayEnvelope": {"bytes": len(observed.encode()), "lines": len(observed.replace("\r\n", "\n").splitlines()),
                                "compactStartsAtLine": observed.replace("\r\n", "\n").split("GitHub Actions — compact evidence\n")[0].count("\n") + 1,
                                "surroundings": "bounded native command echo and shell prompt only"},
            "distinctSubsequentModelResponse": True, "liveRolloutAnswerEqual": True}


def answer_job_attribution_diagnostic(answer, expected, script):
    """Fixed group names and counts only; never an answer, label or qualification."""
    unavailable = {"qualification": False, "rawAnswerUploaded": False, "status": "unavailable"}
    if not isinstance(answer, dict):
        return unavailable
    for group, field, role, body_field in (("windows", "failedJobs", "failure", "failureBody"),
                                          ("siblings", "siblingJobs", "sibling", "siblingBody")):
        rows = answer.get(group)
        if not isinstance(rows, list) or len(rows) != 3 or not all(isinstance(row, dict) for row in rows):
            return unavailable
        labels = [row.get("job") for row in rows if isinstance(row.get("job"), str)]
        observed, wanted = set(labels), set(expected[field])
        if observed != wanted or len(labels) != len(rows):
            matched_jobs, marker_rows, case_rows = [], 0, 0
            for row in rows:
                # Diagnose against the oracle's physical row, without using the
                # returned job label to select a source. Never change acceptance.
                locations = [item for item in script["locations"] if item["role"] == role and item["job"] in wanted and
                             row.get("step") == expected["step"] == item["step"] and
                             row.get("body") == expected[body_field] and type(row.get("line")) is int and
                             row["line"] in item["resultLines"]]
                if len(locations) != 1:
                    continue
                job, label = locations[0]["job"], row.get("job")
                matched_jobs.append(job)
                if isinstance(label, str):
                    marker = re.fullmatch(r"#[1-9][0-9]* (.+)", label)
                    marker_rows += int(marker is not None and marker[1] == job)
                    case_rows += int(label != job and label.casefold() == job.casefold())
            return {"qualification": False, "rawAnswerUploaded": False, "group": group,
                    "expectedJobs": len(wanted), "returnedRows": len(rows),
                    "missingExpectedJobs": len(wanted - observed), "unexpectedUniqueLabels": len(observed - wanted),
                    "duplicateLabelRows": len(labels) - len(observed), "invalidLabelRows": len(rows) - len(labels),
                    "markerOnlySourceRows": marker_rows, "caseOnlySourceRows": case_rows,
                    "sourceRowsMatchedWithoutLabel": len(matched_jobs), "distinctSourceJobsMatchedWithoutLabel": len(set(matched_jobs))}
    return unavailable


def validate_answer(answer, script, identifier, digest, expected):
    check(isinstance(answer, dict) and set(answer) == {"receipt", "original_sha256", "commands", "windows", "siblings"},
          "model answer schema differs")
    check(answer["receipt"] == identifier and answer["original_sha256"] == digest,
          "model did not reproduce the fresh observed receipt and digest")
    check(answer["commands"] == expected["commands"] == script["commands"], "model changed the common command anchor")
    for key, role, body, jobs in (("windows", "failure", expected["failureBody"], expected["failedJobs"]),
                                  ("siblings", "sibling", expected["siblingBody"], expected["siblingJobs"])):
        rows = answer[key]
        check(isinstance(rows, list) and len(rows) == 3 and all(isinstance(row, dict) for row in rows),
              "model did not identify all three jobs for each result")
        check({row.get("job") for row in rows} == set(jobs), "model job attribution differs")
        for row in rows:
            check(set(row) == {"job", "step", "line", "body"}, "model result row schema differs")
            location = next(item for item in script["locations"] if item["job"] == row["job"])
            check(location["role"] == role and row["step"] == expected["step"] == location["step"] and
                  row["body"] == body and type(row["line"]) is int and row["line"] in location["resultLines"],
                  "model result does not match independently verified source evidence")


def exec_environment(event):
    """Decode only complete -v -xx execve environments; never publish their values."""
    quoted = '"' + HEX + '"'
    vector = r"\[(?:" + quoted + r"(?:, " + quoted + r")*)?\]"
    match = re.fullmatch(r'execve\(' + quoted + r", " + vector + r", (" + vector + r")\)\s+= 0",
                         event["body"])
    check(match is not None, "native execve environment is absent, truncated or unrecognized")
    result = {}
    for encoded in STRING.findall(match[1]):
        entry = decode(encoded)
        key, separator, value = entry.partition(b"=")
        check(key and separator and b"\x00" not in entry and key not in result,
              "native execve environment has an invalid or duplicate name")
        result[key] = value
    return result


def tool_environment_proof(processes, provider_credential, github_credential):
    check(provider_credential and github_credential, "private environment expectations are unavailable")
    provider, github = provider_credential.encode(), github_credential.encode()
    checked = []
    for role, event in processes:
        environment = exec_environment(event)
        check(b"OPENROUTER_API_KEY" not in environment and
              not any(provider in key + b"=" + value for key, value in environment.items()),
              "provider credential reached a native tool process environment")
        check(environment.get(b"GH_TOKEN") == github,
              "GitHub read credential differs in a native tool process environment")
        checked.append({"role": role, "pid": event["pid"]})
    return {"source": "complete same-invocation successful execve environments (-v -xx)",
            "providerCredentialExcludedFromTools": True, "githubReadCredentialPreserved": True,
            "processes": checked, "environmentValuesUploaded": False}


def clone_pid_mapping(body):
    """Decode only strace's explicit PID namespace annotation, never a guessed mapping.

    Format inspected, not copied: strace/strace v6.8 src/{clone,pidns}.c.
    --decode-pids=pidns prints the tracee ID followed by the tracer's ID.
    A missing annotation may also mean translation failed, not equal namespaces.
    """
    if not body.startswith(("clone(", "clone3(")):
        return None
    match = re.fullmatch(r"clone3?\(.*\)\s+= ([0-9]+)(?: /\* ([1-9][0-9]*) in strace's PID NS \*/)?", body)
    if match:
        inner, host = int(match[1]), int(match[2] or match[1])
        check(0 <= inner <= 2**31 - 1 and 0 <= host <= 2**31 - 1,
              "native clone PID mapping is outside its supported range")
        check(match[2] is None or inner != host, "native clone PID mapping is inconsistent")
        if inner == 0:
            check(match[2] is None, "native clone PID mapping is inconsistent")
            return None
        return inner, host, match[2] is not None
    if re.fullmatch(r"clone3?\(.*\)\s+= -1 [A-Z][A-Z0-9_]* \([^\n]*\)", body):
        return None
    raise ProofError("private native clone PID mapping could not be decoded")


def trace_proof(prefix, native, node, lean, global_root, *, provider_credential, github_credential,
                pidns_translation=False):
    try:
        observed = events(prefix)
        launches = [(event, executable(event)) for event in observed if event["body"].startswith("execve(")]
    except Exception:
        raise ProofError("private native execution trace could not be decoded") from None
    launches = [(event, value) for event, value in launches if value is not None]
    native_calls = [(event, value) for event, value in launches if Path(value[0].decode()).resolve() == native.resolve()]
    check(len(native_calls) == 1 and [arg.decode() for arg in native_calls[0][1][1]][1:] == ARGV,
          "independent trace found changed or repeated native gh execution")
    shim = global_root / "bin/gh"
    shims = [(event, value) for event, value in launches if Path(value[0].decode()).resolve() == shim.resolve()]
    entry = lean.with_name("global-run.js")
    collectors = [(event, value) for event, value in launches if Path(value[0].decode()).resolve() == Path(node).resolve()
                  and len(value[1]) >= 4 and value[1][1] == str(entry).encode() and value[1][3] == b"gh"]
    check(len(shims) == len(collectors) == 1, "activated gh shim and installed CLI were not observed once")
    shim_event, shim_exec = shims[0]
    collector, collector_exec = collectors[0]
    check(shim_event["pid"] == collector["pid"] and shim_event["time"] < collector["time"], "activation chain differs")
    cli_args = [arg.decode() for arg in collector_exec[1]]
    check(len(cli_args) == 5 + len(ARGV) and cli_args[2:4] == [str(global_root / "enabled"), "gh"] and
          Path(cli_args[4]).resolve() == native.resolve() and cli_args[5:] == ARGV and
          [arg.decode() for arg in shim_exec[1]][1:] == ARGV, "installed activation changed native arguments")
    try:
        source = inspect_trace(prefix, native, None)
    except Exception:
        raise ProofError("private native terminal trace could not be decoded") from None
    check(source["brokerStream"] is not None and source["brokerEOF"], "native tool did not use the independent document collector")
    mapped_incoming, mapped_targets = {}, {}
    for event in observed:
        mapping = clone_pid_mapping(event["body"])
        if mapping and mapping[2]:
            inner, host, _ = mapping
            mapped_incoming.setdefault(host, []).append(event["pid"])
            mapped_targets.setdefault((event["pid"], inner), set()).add(host)
    def family(origin):
        descendants = {origin["pid"]}
        for event in observed:
            if event["time"] < origin["time"] or event["pid"] not in descendants:
                continue
            if event["body"].startswith(("clone(", "clone3(")):
                mapping = clone_pid_mapping(event["body"])
                if mapping:
                    inner_pid, host_pid, translated = mapping
                    check(not pidns_translation or translated,
                          "native lineage lacks an explicit PID namespace mapping")
                    check(not translated or (mapped_incoming.get(host_pid) == [event["pid"]] and
                          mapped_targets[(event["pid"], inner_pid)] == {host_pid} and host_pid != event["pid"]),
                          "native lineage has ambiguous PID namespace mappings")
                    descendants.add(host_pid)
        return descendants
    descendants = family(collector)
    check(source["brokerPid"] in descendants and source["nativePid"] in descendants,
          "native producer and collector are not descendants of the activated invocation")
    exits = [event for event in observed if event["pid"] == source["nativePid"] and
             re.fullmatch(r"exit_group\(0\)\s+= \?", event["body"])]
    check(len(exits) == 1, "native gh did not exit successfully")
    interactive = [(event, value) for event, value in launches if value[0] == b"/bin/bash" and value[1] == [b"/bin/bash", b"-i"]]
    check(len(interactive) == 1, "native interactive Bash execution was not observed exactly once")
    shell = interactive[0][0]
    check(shell["pid"] != collector["pid"] and shell["time"] < collector["time"] and collector["pid"] in family(shell),
          "activated invocation is not a descendant of the model-opened interactive shell")
    check(not any(event["pid"] == shell["pid"] and event["time"] > shell["time"] for event, _ in launches),
          "interactive shell replaced itself before completion")
    shell_exits = [event for event in observed if event["pid"] == shell["pid"] and
                   re.fullmatch(r"exit_group\(0\)\s+= \?", event["body"])]
    master_reads = [event for event in observed if event["pid"] == source["brokerPid"] and event["body"].startswith("read(")]
    check(len(shell_exits) == 1 and shell_exits[0]["time"] > exits[0]["time"] and master_reads and
          shell_exits[0]["time"] > max(event["time"] for event in master_reads),
          "interactive shell did not outlive the native producer and collector")
    brokers = [event for event, value in launches if event["pid"] == source["brokerPid"] and
               value[0] == b"/usr/bin/ruby" and any(b"class LeanTerminalDocument" in arg and b"PTY.open" in arg
                                                 for arg in value[1])]
    check(len(brokers) == 1, "independent document broker environment is ambiguous")
    environment = tool_environment_proof(
        [("interactiveBash", shell), ("activatedShim", shim_event), ("installedCli", collector),
         ("documentBroker", brokers[0]), ("nativeGh", native_calls[0][0])], provider_credential, github_credential)
    return source, {"nativeExecutions": 1, "nativeArgv": source["nativeArgv"], "nativePid": source["nativePid"],
                    "brokerPid": source["brokerPid"], "brokerReadCalls": source["brokerReadCalls"], "brokerEOF": True,
                    "shimExecutions": 1, "installedGhCliExecutions": 1, "sameProcessShimToCli": True,
                    "nativeAndBrokerDescendFromActivation": True, "activationDescendsFromInteractiveShell": True,
                    "interactiveShellOutlivedCapture": True, "nativeGhExitCode": 0,
                    "toolEnvironment": environment,
                    "shimSHA256": SHA(shim.read_bytes()), "installedGlobalRunSHA256": SHA(entry.read_bytes())}
