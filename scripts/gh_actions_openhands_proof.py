"""Read-only verification of native OpenHands events and completion logs.

Protocol sources inspected, not copied (MIT): OpenHands/OpenHands-CLI at
2963442dacc7cea44e39b7c4e73724295c853465, locations.py, stores/agent_store.py,
utils.py; OpenHands/software-agent-sdk at 4110929b788604d50d83ec693bc445ef8e0a3d38,
conversation/{state,event_store}.py, event/llm_convertible/{action,message,observation,system}.py,
context/agent_context.py, llm/{llm,message,utils/telemetry,utils/model_features}.py,
and openhands-tools/openhands/tools/terminal/
{definition.py,terminal/terminal_session.py}.
Synthetic protocol tests do not qualify the harness. All input records stay private.
"""
from datetime import datetime
import json
import math
from pathlib import Path
import re
import uuid

from gh_actions_codex_proof import ARGV, COMMAND, MODEL, SHA, ProofError, check, compact_view, validate_answer

VERSION = "1.16.0"
SOURCE = "2963442dacc7cea44e39b7c4e73724295c853465"
SDK_VERSION = "1.21.0"
SDK_SOURCE = "4110929b788604d50d83ec693bc445ef8e0a3d38"
BINARY_SHA = "cb04ee2da91c698733d5201c55cbc08d81dccc9d64b666275abf68a4e0c590e3"
LIMIT = 32 * 1024 * 1024
CONTEXT_LIMIT = 128 * 1024
EVENT_NAME = re.compile(r"event-([0-9]{5})-([a-f0-9-]{36})\.json")
TIMEOUT_MESSAGE = ("You may wait longer to see additional output by sending empty command '', "
                   "send other commands to interact with the current process, send keys "
                   '("C-c", "C-z", "C-d") '
                   "to interrupt/kill the previous command before sending your new command, "
                   "or use the timeout parameter in terminal for future commands.")


def _object(pairs):
    result = {}
    for key, value in pairs:
        check(key not in result, "native JSON contains duplicate fields")
        result[key] = value
    return result


def strict_json(value):
    try:
        if isinstance(value, bytes):
            value = value.decode("utf-8", "strict")
        return json.loads(value, object_pairs_hook=_object,
                          parse_constant=lambda _: (_ for _ in ()).throw(ProofError("non-finite native JSON")))
    except (ValueError, UnicodeError, TypeError, RecursionError):
        raise ProofError("native JSON is malformed or incomplete") from None


def _number(value):
    try:
        return type(value) in (int, float) and math.isfinite(value)
    except OverflowError:
        return False


def _inside(value, started, finished):
    return _number(value) and started - 2 <= value <= finished + 2


def _stamp(value):
    try:
        check(isinstance(value, str) and len(value) <= 40, "native event timestamp is absent")
        return datetime.fromisoformat(value.replace("Z", "+00:00")).timestamp()
    except (ValueError, OverflowError, OSError):
        raise ProofError("native event timestamp is invalid") from None


def _uuid(value):
    try:
        check(isinstance(value, str) and re.fullmatch(r"[a-f0-9-]{32,36}", value),
              "native conversation or event identity is invalid")
        return uuid.UUID(value).hex
    except ValueError:
        raise ProofError("native conversation or event identity is invalid") from None


def load_native_evidence(conversations_dir, completions_dir, before_conversations, before_completions, started, finished):
    """Read one new conversation and new completion files; snapshots are sets of Paths.

    Snapshot immediate conversation directories and recursive completion *.json files
    before launching the native CLI. This function never deletes or writes evidence.
    """
    check(_number(started) and _number(finished) and started <= finished, "invalid native process time window")
    roots = [Path(value) for value in (conversations_dir, completions_dir)]
    check(all(path.is_dir() and not path.is_symlink() for path in roots), "native evidence directories are absent")
    old_dirs = {Path(path).resolve() for path in before_conversations}
    old_logs = {Path(path).resolve() for path in before_completions}
    fresh = [path for path in roots[0].iterdir() if path.is_dir() and path.resolve() not in old_dirs]
    check(len(fresh) == 1 and re.fullmatch(r"[a-f0-9]{32}", fresh[0].name) and not fresh[0].is_symlink(),
          "native conversation is absent, reused or ambiguous")
    directory = fresh[0]
    event_dir = directory / "events"
    check(event_dir.is_dir() and not event_dir.is_symlink(), "native event directory is absent")
    event_files = sorted(event_dir.glob("event-*"))
    log_files = sorted(path for path in roots[1].rglob("*.json") if path.resolve() not in old_logs)
    check(4 <= len(event_files) <= 100 and 2 <= len(log_files) <= 40, "native evidence file count is outside bounds")
    total, hashes = 0, []

    def read(path, root):
        nonlocal total
        check(path.is_file() and not path.is_symlink() and path.resolve().is_relative_to(root.resolve()),
              "native evidence file escapes its private directory")
        before = path.stat()
        check(before.st_size <= LIMIT and all(_inside(t, started, finished) for t in (before.st_mtime, before.st_ctime)),
              "native evidence file is stale or oversized")
        with path.open("rb") as stream:
            data = stream.read(LIMIT + 1)
        after = path.stat()
        check((before.st_ino, before.st_size, before.st_mtime_ns, before.st_ctime_ns) ==
              (after.st_ino, after.st_size, after.st_mtime_ns, after.st_ctime_ns), "native evidence changed during verification")
        total += len(data)
        check(len(data) <= LIMIT and total <= 2 * LIMIT, "native evidence exceeds private proof limit")
        hashes.append(SHA(data))
        row = strict_json(data)
        check(isinstance(row, dict), "native evidence record is not an object")
        return row

    state = read(directory / "base_state.json", directory)
    check(_uuid(state.get("id")) == directory.name, "native state belongs to another conversation")
    rows = []
    for index, path in enumerate(event_files):
        match = EVENT_NAME.fullmatch(path.name)
        check(match and int(match[1]) == index, "native event files are incomplete or reordered")
        row = read(path, event_dir)
        check(row.get("id") == match[2], "native event filename and identity differ")
        rows.append(row)
    logs = [read(path, roots[1]) for path in log_files]
    agent, workspace = state.get("agent", {}), state.get("workspace", {})
    check(isinstance(agent, dict) and isinstance(workspace, dict), "native agent or workspace state is absent")
    llm = agent.get("llm", {})
    check(isinstance(llm, dict) and llm.get("log_completions") is True and
          isinstance(llm.get("log_completions_folder"), str) and
          Path(llm["log_completions_folder"]).resolve() == roots[1].resolve(), "native completion logging configuration differs")
    return rows, logs, {"conversationId": directory.name, "configuredModel": llm.get("model"),
                        "baseUrl": llm.get("base_url"), "nativeToolCalling": llm.get("native_tool_calling"),
                        "forceStringSerializer": llm.get("force_string_serializer"),
                        "agentKind": agent.get("kind"), "workspace": workspace,
                        "executionStatus": state.get("execution_status"),
                        "completionFiles": [path.name for path in log_files],
                        "evidenceSHA256": SHA("\n".join(hashes).encode()), "privateEvidenceBytes": total,
                        "newConversation": True, "filesInsideProcessWindow": True}


def _text(value, empty=False):
    if isinstance(value, str):
        return value
    if value is None and empty:
        return ""
    check(isinstance(value, list) and (bool(value) or empty), "native message content is not text")
    check(all(isinstance(item, dict) and item.get("type") == "text" and isinstance(item.get("text"), str)
              for item in value), "native message contains non-text content")
    return "".join(item["text"] for item in value)


def _calls(value):
    check(isinstance(value, list), "native response tool calls are absent")
    calls = []
    for call in value:
        check(isinstance(call, dict) and call.get("type") == "function", "native provider used a non-function tool")
        function = call.get("function", {})
        check(isinstance(function, dict) and isinstance(function.get("name"), str) and
              isinstance(function.get("arguments"), str), "native provider tool arguments are not literal JSON")
        arguments = strict_json(function["arguments"])
        check(isinstance(arguments, dict), "native provider tool arguments are not an object")
        check(isinstance(call.get("id"), str) and 0 < len(call["id"]) <= 256, "native tool call identity is absent")
        calls.append({"id": call["id"], "name": function["name"], "arguments": arguments})
    return calls


def _message(value):
    check(isinstance(value, dict), "native inference message is not an object")
    role = value.get("role")
    check(role in ("system", "user", "assistant", "tool"), "native inference has an unexpected message role")
    result = {"role": role, "text": _text(value.get("content"), empty=role == "assistant")}
    check(value.get("function_call") is None, "native inference contains a legacy or additional tool call")
    calls = value.get("tool_calls")
    calls = [] if calls is None else calls
    check(isinstance(calls, list), "native inference tool calls have an invalid shape")
    check(role == "assistant" or not calls, "native non-assistant message contains tool calls")
    check(role == "tool" or value.get("tool_call_id") is None, "native call identity is attached to an unexpected role")
    if role == "assistant":
        result["calls"] = _calls(calls)
    if role == "tool":
        check(isinstance(value.get("tool_call_id"), str), "native inference tool result has no call identity")
        result["callId"] = value["tool_call_id"]
        # Every consumed result in this bounded conversation is from terminal;
        # finish ends it. Chat serialization may omit the optional name.
        check(value.get("name") in (None, "terminal"), "native inference result has an unexpected tool name")
        result["name"] = "terminal"
    return result


def _context_bytes(value):
    try:
        return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":")).encode("utf-8", "strict")
    except (TypeError, ValueError, UnicodeError, RecursionError):
        raise ProofError("native initial context is not bounded UTF8 text") from None


def _context_blocks(value):
    check(isinstance(value, list) and len(value) <= 64 and all(
        isinstance(item, dict) and set(item) <= {"type", "text", "cache_prompt"} and
        item.get("type") == "text" and isinstance(item.get("text"), str) and
        type(item.get("cache_prompt", False)) is bool for item in value),
        "native initial context has an unsupported text schema")
    check(len(_context_bytes(value)) <= CONTEXT_LIMIT, "native initial context exceeds its byte bound")
    return [item["text"] for item in value]


def _initial_context(system, user, expected_prompt, force_string):
    check(force_string is None or type(force_string) is bool, "native text serialization setting is invalid")
    check(user.get("llm_response_id") is None, "native initial task reuses a model response")
    user_message = _message(user.get("llm_message"))
    check(user_message == {"role": "user", "text": expected_prompt}, "exact submitted native task is absent")
    original = _context_blocks(user["llm_message"].get("content"))
    check(original == [expected_prompt], "native submitted task is not its original single text block")
    extended, skills = user.get("extended_content", []), user.get("activated_skills", [])
    extensions = _context_blocks(extended)
    check(isinstance(skills, list) and len(skills) <= 128 and all(
        isinstance(name, str) and 0 < len(name) <= 512 and "\x00" not in name for name in skills) and
        len(_context_bytes(skills)) <= 16 * 1024, "native activated skill metadata is invalid or oversized")
    dynamic = [] if system.get("dynamic_context") is None else [system["dynamic_context"]]
    system_blocks = _context_blocks([system.get("system_prompt"), *dynamic])
    blocks = [system_blocks, original + extensions]
    # Native Nemotron features do not force string content. An explicit native
    # setting selects the SDK's LF-joined string serializer; otherwise native
    # tool calling uses lists. Skill names are metadata, never extra messages.
    separator = "\n" if force_string is True else ""
    history = [{"role": role, "text": separator.join(parts)}
               for role, parts in zip(("system", "user"), blocks)]
    context = {"extendedContentBlocks": len(extended), "extendedContentBytes": len(_context_bytes(extended)),
               "extendedContentSHA256": SHA(_context_bytes(extended)), "activatedSkills": len(skills),
               "activatedSkillsSHA256": SHA(_context_bytes(skills)), "systemDynamicBlocks": len(dynamic),
               "systemDynamicSHA256": SHA(_context_bytes(dynamic)), "skillSourcePinned": False,
               "providerInitialMessagesVerified": True}
    return history, blocks, context


def _initial_rendering(messages, blocks, force_string):
    check(isinstance(messages, list) and len(messages) >= 2, "native initial provider input is absent")
    for message, expected in zip(messages[:2], blocks):
        check(isinstance(message, dict), "native initial provider input is malformed")
        content = message.get("content")
        if isinstance(content, str):
            check((force_string is True or len(expected) == 1) and content == "\n".join(expected),
                  "native initial context rendering differs")
        else:
            check(force_string is not True and isinstance(content, list) and len(content) == len(expected) and all(
                isinstance(item, dict) and set(item) <= {"type", "text", "cache_control"} and
                item.get("type") == "text" and item.get("text") == text and
                ("cache_control" not in item or item["cache_control"] == {"type": "ephemeral"})
                for item, text in zip(content, expected)), "native initial context rendering differs")


def _terminal_args(raw, action, first):
    check(set(raw) <= {"command", "is_input", "reset", "timeout", "summary", "security_risk"},
          "native provider added terminal execution options")
    check(isinstance(action, dict) and action.get("kind") == "TerminalAction" and
          set(action) <= {"kind", "command", "is_input", "reset", "timeout"}, "native terminal action schema differs")
    check(raw.get("command") == action.get("command") == (COMMAND if first else ""),
          "model changed the literal command or sent additional terminal input")
    for key in ("is_input", "reset"):
        check(type(raw.get(key, False)) is bool and type(action.get(key, False)) is bool and
              raw.get(key, False) == action.get(key, False),
              "native terminal flags differ from provider arguments")
    check(not action.get("reset", False) and (not first or not action.get("is_input", False)),
          "model reset the native terminal or supplied command as input")
    timeout = raw.get("timeout")
    check(timeout == action.get("timeout") and (timeout is None or _number(timeout) and 0 <= timeout <= 720),
          "native terminal timeout differs or is outside bounds")
    check("summary" not in raw or isinstance(raw["summary"], str) and len(raw["summary"]) <= 2048,
          "native terminal summary is invalid")
    check(raw.get("security_risk", "UNKNOWN") in ("UNKNOWN", "LOW", "MEDIUM", "HIGH"),
          "native terminal risk metadata is invalid")


def _terminal_result(event, action, cwd):
    obs = event.get("observation", {})
    check(isinstance(obs, dict) and obs.get("kind") == "TerminalObservation" and obs.get("is_error") is False and
          obs.get("timeout", False) is False,
          "native terminal returned an error or unknown observation")
    code, meta = obs.get("exit_code"), obs.get("metadata", {})
    check(type(code) is int and code in (-1, 0) and isinstance(meta, dict) and meta.get("exit_code") == code and
          type(meta.get("exit_code")) is int and obs.get("command") == action["command"],
          "native terminal command or exit result differs")
    text = _text(obs.get("content"), empty=True)
    check(len(text.encode()) <= 20 * 1024 and not re.search(r"<response clipped>|outputs are truncated", text, re.I),
          "native terminal clipped its compact output")
    prefix, suffix = meta.get("prefix", ""), meta.get("suffix", "")
    check(prefix in ("", "[Below is the output of the previous command.]\n"), "native terminal prefix is unknown or truncated")
    if code == 0:
        check(suffix == "\n[The command completed with exit code 0.]" and meta.get("working_dir") == str(cwd),
              "native terminal completion metadata differs")
    else:
        endings = ["\n[The command has no new output after 30 seconds. " + TIMEOUT_MESSAGE + "]"]
        if action.get("timeout") is not None:
            endings.append(f"\n[The command timed out after {float(action['timeout'])} seconds. {TIMEOUT_MESSAGE}]")
        check(suffix in endings and not text, "partial or unknown native poll output cannot prove a complete view")
    rendered = prefix + text + suffix
    for key, label in (("working_dir", "Current working directory"), ("py_interpreter_path", "Python interpreter")):
        value = meta.get(key)
        check(value is None or isinstance(value, str) and len(value) <= 4096, "native terminal metadata is invalid")
        if value:
            rendered += f"\n[{label}: {value}]"
    if code != -1:
        rendered += f"\n[Command finished with exit code {code}]"
    check(len(rendered) <= 30000, "native terminal result would be clipped before model consumption")
    return text, rendered, code


def transcript_proof(events, completions, model, cwd, expected_prompt, *, started, finished, metadata):
    """Bind literal provider calls, native results, subsequent requests and answer."""
    check(model == MODEL and metadata.get("configuredModel") == "openrouter/" + model and
          metadata.get("baseUrl") == "https://openrouter.ai/api/v1" and metadata.get("nativeToolCalling") is True and
          metadata.get("agentKind") == "Agent", "native model, provider or tool-calling configuration differs")
    workspace = metadata.get("workspace", {})
    check(isinstance(workspace, dict) and workspace.get("kind") == "LocalWorkspace" and
          workspace.get("working_dir") == str(cwd) and metadata.get("executionStatus") == "finished",
          "native workspace or completion state differs")
    check(metadata.get("newConversation") is True and metadata.get("filesInsideProcessWindow") is True,
          "fresh native evidence was not established")
    check(_number(started) and _number(finished) and started <= finished, "invalid native process time window")
    check(isinstance(metadata.get("evidenceSHA256"), str) and re.fullmatch(r"[a-f0-9]{64}", metadata["evidenceSHA256"]),
          "native private evidence digest is absent")
    _uuid(metadata.get("conversationId"))
    check(isinstance(events, list) and 4 <= len(events) <= 100 and isinstance(completions, list) and
          2 <= len(completions) <= 40, "native conversation record count is outside bounds")
    stamps, ids = [], set()
    for event in events:
        check(isinstance(event, dict) and event.get("kind") in
              ("SystemPromptEvent", "MessageEvent", "ActionEvent", "ObservationEvent"),
              "native conversation contains an additional or failed event")
        _uuid(event.get("id"))
        check(event["id"] not in ids, "native event identities repeat")
        ids.add(event["id"])
        stamp = _stamp(event.get("timestamp"))
        check(_inside(stamp, started, finished) and (not stamps or stamp >= stamps[-1]), "native events are stale or reordered")
        stamps.append(stamp)
    system, user = events[:2]
    check(system.get("kind") == "SystemPromptEvent" and system.get("source") == "agent" and
          user.get("kind") == "MessageEvent" and user.get("source") == "user", "native initial conversation sequence differs")
    force_string = metadata.get("forceStringSerializer")
    history, initial_blocks, native_context = _initial_context(system, user, expected_prompt, force_string)
    filenames = metadata.get("completionFiles", [])
    check(len(filenames) == len(completions), "native completion files and records differ")
    logs, token_totals = {}, {"input_tokens": 0, "output_tokens": 0}
    for name, record in zip(filenames, completions):
        check(isinstance(name, str) and re.fullmatch(re.escape(("openrouter/" + model).replace("/", "__")) +
              r"-[0-9]+\.[0-9]{3}-[a-f0-9]{4}\.json", name), "native completion filename identifies a different model or error")
        check(isinstance(record, dict) and not any(key in record for key in ("error", "raw_response", "raw_messages", "llm_path")) and
              _inside(record.get("timestamp"), started, finished), "native completion is stale, failed or uses an adapted provider path")
        check(isinstance(record.get("kwargs"), dict) and not any(key in record["kwargs"] for key in
              ("model", "api_key", "api_base", "api_version", "custom_llm_provider")),
              "native request overrides the configured provider identity")
        response = record.get("response", {})
        check(isinstance(response, dict) and response.get("model") in (model, "openrouter/" + model),
              "native provider response model differs")
        identity, usage = response.get("id"), response.get("usage", {})
        check(isinstance(identity, str) and 0 < len(identity) <= 256 and identity not in logs, "native inference IDs repeat or are absent")
        check(isinstance(usage, dict) and all(type(usage.get(key)) is int and usage[key] > 0
              for key in ("prompt_tokens", "completion_tokens")), "real native inference usage is absent")
        token_totals["input_tokens"] += usage["prompt_tokens"]
        token_totals["output_tokens"] += usage["completion_tokens"]
        choices = response.get("choices")
        check(isinstance(choices, list) and len(choices) == 1 and isinstance(choices[0], dict) and
              type(choices[0].get("index")) is int and choices[0]["index"] == 0,
              "native inference response choices are ambiguous")
        logs[identity] = (record, choices[0])
    position, previous, calls, used, tool_ids = 2, stamps[1], [], set(), set()
    observed, completed, answer_text, final_kind = "", False, None, None
    while position < len(events):
        event = events[position]
        response_id = event.get("llm_response_id")
        check(event.get("source") == "agent" and response_id in logs and response_id not in used,
              "native model event has no unique provider inference")
        record, choice = logs[response_id]
        used.add(response_id)
        check(previous <= record["timestamp"] <= stamps[position], "native inference and event ordering differs")
        messages = record.get("messages")
        _initial_rendering(messages, initial_blocks, force_string)
        check(isinstance(messages, list) and [_message(message) for message in messages] == history,
              "native inference did not consume the exact preceding conversation and tool results")
        reply = _message(choice.get("message"))
        check(reply["role"] == "assistant", "native provider response is not an assistant message")
        if event.get("kind") == "MessageEvent":
            check(completed and position == len(events) - 1 and not reply["calls"] and choice.get("finish_reason") == "stop" and
                  not event.get("extended_content") and _message(event.get("llm_message")) == reply,
                  "native final answer is early, altered or incomplete")
            answer_text, final_kind = reply["text"], "MessageEvent"
            break
        check(event.get("kind") == "ActionEvent" and len(reply["calls"]) == 1 and choice.get("finish_reason") == "tool_calls",
              "model used additional or non-native tools")
        raw_call = reply["calls"][0]
        check(raw_call["id"] not in tool_ids and raw_call["id"] == event.get("tool_call_id") and
              raw_call["name"] == event.get("tool_name") and raw_call["name"] in ("terminal", "finish"),
              "native provider and event tool identities differ")
        tool_ids.add(raw_call["id"])
        native_call = event.get("tool_call", {})
        check(isinstance(native_call, dict) and native_call.get("id") == raw_call["id"] and
              native_call.get("name") == raw_call["name"] and native_call.get("origin") == "completion" and
              strict_json(native_call.get("arguments")) == raw_call["arguments"] and
              _text(event.get("thought", []), empty=True) == reply["text"], "native normalization changed the provider tool call")
        check(position + 1 < len(events), "native tool observation is absent")
        result = events[position + 1]
        check(result.get("kind") == "ObservationEvent" and result.get("source") == "environment" and
              result.get("action_id") == event["id"] and result.get("tool_call_id") == raw_call["id"] and
              result.get("tool_name") == raw_call["name"], "native tool observation is orphaned or reordered")
        if raw_call["name"] == "finish":
            action, raw, obs = event.get("action", {}), raw_call["arguments"], result.get("observation", {})
            check(completed and position + 2 == len(events) and isinstance(action, dict) and action.get("kind") == "FinishAction" and
                  set(action) == {"kind", "message"} and set(raw) <= {"message", "summary", "security_risk"} and
                  isinstance(raw.get("message"), str) and action["message"] == raw["message"] and
                  isinstance(obs, dict) and obs.get("kind") == "FinishObservation" and obs.get("is_error") is False and
                  _text(obs.get("content")) == raw["message"], "native finish answer is early, altered or incomplete")
            answer_text, final_kind = raw["message"], "FinishAction"
            break
        check(not completed and (not calls or calls[-1]["exitCode"] == -1), "model called the terminal after completion")
        action = event.get("action")
        _terminal_args(raw_call["arguments"], action, not calls)
        text, rendered, code = _terminal_result(result, action, cwd)
        observed += text
        completed = code == 0
        history.extend([reply, {"role": "tool", "text": rendered, "callId": raw_call["id"], "name": "terminal"}])
        calls.append({"callId": raw_call["id"], "tool": "terminal", "outputBytes": len(text.encode()),
                      "outputSHA256": SHA(text.encode()), "exitCode": code})
        previous, position = stamps[position + 1], position + 2
    check(completed and answer_text is not None and used == set(logs), "native conversation has no exclusive subsequent model answer")
    check(len(answer_text.encode()) <= 16 * 1024, "native answer exceeds bounded proof limit")
    # Native OpenHands rstrips terminal screen text. Restore only its final LF for
    # the display parser; this is never used as the independent PTY byte oracle.
    view, identifier, size, digest = compact_view(observed + ("" if observed.endswith("\n") else "\n"))
    first_record = logs[events[2]["llm_response_id"]][0]
    initial = json.dumps(events[:3], ensure_ascii=False) + json.dumps(
        {key: first_record.get(key) for key in ("messages", "tools", "kwargs", "response")}, ensure_ascii=False)
    check(identifier not in initial and digest not in initial, "fresh recovery challenge was supplied before native output")
    answer = strict_json(answer_text)
    check(isinstance(answer, dict), "native answer is not a JSON object")
    return {"conversationId": metadata["conversationId"], "calls": calls, "tokens": token_totals,
            "answer": answer, "modelView": view, "receipt": identifier, "originalBytes": size,
            "originalSHA256": digest, "finalEventKind": final_kind, "literalProviderCommandVerified": True,
            "distinctSubsequentModelResponse": True, "nativeRequestToolResultEqual": True,
            "nativeContext": native_context,
            "nativeEvidenceSHA256": metadata.get("evidenceSHA256"), "freshConversation": True,
            "terminalDisplayNormalization": "native screen rstrip; final LF restored for display framing only"}
