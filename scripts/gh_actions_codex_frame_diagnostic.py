"""Shape-only diagnosis of the actual rejected Codex tool-result frame.

Read the caught proof traceback, never replay selected calls or qualify output.
Code-object identity and local-object links bind the zero-based ordinal to the
fatal parser invocation. Missing or changed observer structure is unavailable.
Source-defined error strings are reduced to fixed diagnostic classes from
openai/codex (Apache-2.0) b630ce9a4e754d35a1f33e4366ba638d18626142:
codex-rs/core/src/unified_exec/errors.rs, codex-rs/core/src/tools/{context,
parallel,registry}.rs and codex-rs/core/src/tools/handlers/{mod,unified_exec}.rs.
Catalog matches describe source-compatible text, not a proven runtime cause.
No raw text, unknown names, values, identifiers or content hashes are returned.
"""
import json
import re

import gh_actions_codex_proof as proof

FRAME_ERROR = "native tool failed or returned an unknown output frame"
MAX_TRACEBACK_FRAMES = 16
MAX_CALLS = 40
MAX_TEXT_BYTES = 64 * 1024
MAX_DIAGNOSTIC_BYTES = 2048


def _base():
    return {"schema": "codex-native-tool-frame-v1", "status": "unavailable", "qualification": False,
            "rawValuesUploaded": False, "contentHashesUploaded": False}


def _bounded_text(value):
    if not isinstance(value, str) or len(value) > MAX_TEXT_BYTES:
        return False
    try:
        return len(value.encode()) <= MAX_TEXT_BYTES
    except UnicodeError:
        return False


def _same_session(value, first):
    return type(value) is int and value == first if first is not None else None


def _text_session(value, first):
    return (value.lstrip("0") or "0") == str(first) if first is not None else None


def _call_shape(call, arguments):
    name = call.get("name", call.get("tool"))
    tool = name if name in ("exec_command", "write_stdin") else "other"
    if tool == "write_stdin":
        kind = proof.stdin_kind(arguments.get("chars", ""))
    elif tool == "exec_command":
        kind = "interactive_bash" if arguments.get("cmd") == "/bin/bash -i" and arguments.get("tty") is True else "other_exec"
    else:
        kind = "not_applicable"
    return {"tool": tool, "inputKind": kind}


def _error_class(text, first):
    unknown = re.fullmatch(r"write_stdin failed: Unknown process id (0|[1-9][0-9]{0,9}|-[1-9][0-9]{0,9})", text)
    if unknown and -(2**31) <= int(unknown[1]) < 2**31:
        return "unknown_process_id", _same_session(int(unknown[1]), first)
    exact = {"write_stdin failed: failed to write to stdin": "stdin_write_failed",
             "write_stdin failed: stdin is closed for this session; rerun exec_command with tty=true to keep stdin open": "stdin_closed"}
    if text in exact:
        return exact[text], None
    for prefix, label in (("write_stdin failed: Unified exec process failed: ", "process_failed"),
                          ("exec_command failed for ", "exec_command_failed"),
                          ("failed to parse function arguments: ", "arguments_parse_failed"),
                          ("approval policy is ", "approval_policy_rejected")):
        if text.startswith(prefix):
            return label, None
    if re.fullmatch(r"aborted by user after [0-9]+\.[0-9]s", text):
        return "aborted_by_user", None
    return "unrecognized", None


def _frame_shape(parser, first):
    text, prefix, delimiter = (parser[key] for key in ("text", "prefix", "delimiter"))
    text_ok, prefix_ok = _bounded_text(text), _bounded_text(prefix)
    shape = {"textCharacters": min(len(text), MAX_TEXT_BYTES), "textCharactersCapped": len(text) > MAX_TEXT_BYTES,
             "textInspectionLimited": not text_ok, "prefixInspectionLimited": not prefix_ok,
             "outputDelimiterPresent": delimiter == "\nOutput:\n", "wallTimeHeaderBeforeOutput": None,
             "runningStateCount": None, "exitStateCount": None, "stateCountCapped": False,
             "processState": "not_inspected", "runningSessionMatchesFirstReturned": None, "exitCodeIsZero": None,
             "sourceCompatibleErrorClass": "not_inspected", "reportedUnknownSessionMatchesFirstReturned": None}
    if prefix_ok:
        running = re.findall(r"(?:^|\n)Process running with session ID ([0-9]+)(?=\n|$)", prefix)
        exits = re.findall(r"(?:^|\n)Process exited with code (-?[0-9]+)(?=\n|$)", prefix)
        count = len(running) + len(exits)
        shape.update(wallTimeHeaderBeforeOutput=bool(re.search(r"(?:^|\n)Wall time: [0-9.]+ seconds(?:\n|$)", prefix)),
                     runningStateCount=min(len(running), 2), exitStateCount=min(len(exits), 2),
                     stateCountCapped=len(running) > 2 or len(exits) > 2,
                     processState="ambiguous" if count > 1 else "running" if running else "exited" if exits else "missing",
                     runningSessionMatchesFirstReturned=_text_session(running[0], first) if count == 1 and running else None,
                     exitCodeIsZero=not exits[0].lstrip("-").lstrip("0") if count == 1 and exits else None)
    if text_ok:
        shape["sourceCompatibleErrorClass"], shape["reportedUnknownSessionMatchesFirstReturned"] = _error_class(text, first)
    return shape, text_ok and prefix_ok


def _diagnose(error):
    result = _base()
    if not isinstance(error, proof.ProofError) or str(error) != FRAME_ERROR:
        return result
    frames, trace = [], error.__traceback__
    while trace is not None and len(frames) < MAX_TRACEBACK_FRAMES:
        frames.append(trace)
        trace = trace.tb_next
    if trace is not None:
        return result
    origins = [item for item in frames if item.tb_frame.f_code is proof.transcript_proof.__code__]
    parsers = [item for item in frames if item.tb_frame.f_code is proof.tool_result.__code__]
    if len(origins) != 1 or len(parsers) != 1:
        return result
    origin, parser = origins[0], parsers[0]
    fatal = parser.tb_next
    if origin.tb_next is not parser or fatal is None or fatal.tb_next is not None or fatal.tb_frame.f_code is not proof.check.__code__:
        return result
    if fatal.tb_frame.f_locals.get("message") != FRAME_ERROR or fatal.tb_frame.f_locals.get("condition"):
        return result
    local, parsed = origin.tb_frame.f_locals, parser.tb_frame.f_locals
    ordinal, calls, summarized = (local[key] for key in ("ordinal", "calls", "summarized"))
    if type(ordinal) is not int or not isinstance(calls, list) or not 3 <= len(calls) <= MAX_CALLS or not 0 <= ordinal < len(calls):
        return result
    if not isinstance(summarized, list) or len(summarized) != ordinal:
        return result
    call, arguments, output = (local[key] for key in ("call", "args", "output_item"))
    if not all(isinstance(value, dict) for value in (call, arguments, output)) or calls[ordinal][1] is not call:
        return result
    if calls[ordinal][0] != local["index"] or parsed.get("payload") is not output or output.get("call_id") != call.get("call_id"):
        return result
    # args is the object decoded by this exact caller immediately before the
    # failing assignment. Never use its stale `result` local (the prior call).
    first = local["session"]
    if ordinal and (type(first) is not int or summarized[0].get("sessionId") != first):
        return result
    if not ordinal and first is not None:
        return result
    previous = None
    if ordinal:
        prior = summarized[-1]
        running, exited = prior["sessionId"] is not None, prior["exitCode"] is not None
        if running == exited:
            return result
        previous = {"callOrdinal": ordinal - 1, **_call_shape(prior, prior["arguments"]),
                    "processState": "running" if running else "exited",
                    "runningSessionMatchesFirstReturned": _same_session(prior["sessionId"], first) if running else None,
                    "exitCodeIsZero": prior["exitCode"] == 0 if exited else None}
    frame, inspected = _frame_shape(parsed, first)
    result.update(status="observed" if inspected else "bounded_partial", callOrdinal=ordinal, **_call_shape(call, arguments),
                  firstSessionEstablished=first is not None,
                  inputSessionMatchesFirstReturned=_same_session(arguments.get("session_id"), first) if call.get("name") == "write_stdin" else None,
                  commandPreviouslyAccepted=local["sent"] is True, closeInputPreviouslyAccepted=local["closed"] is True,
                  previousCall=previous, frame=frame)
    return result if len(json.dumps(result, separators=(",", ":")).encode()) <= MAX_DIAGNOSTIC_BYTES else _base()


def codex_tool_frame_diagnostic(error):
    """Best-effort reporting must never replace the original rejected proof."""
    try:
        return _diagnose(error)
    except Exception:
        return _base()
