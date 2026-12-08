import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";

type Item = Record<string, any>;
const canary = "private-fatal-frame-canary";
const session = 1783456901;
const fixedError = "native tool failed or returned an unknown output frame";
const command = "gh run view 46908238911 --log --attempt 1 --repo jqlang/jq";
const model = "nvidia/nemotron-3.5-super-vl:free";
const prompt = "Inspect the native log using one interactive terminal.";
const bridge = String.raw`
import ast, copy, inspect, json, sys
from pathlib import Path
from types import SimpleNamespace
sys.path.insert(0, str(Path.cwd() / "scripts"))
import gh_actions_codex_proof as proof
from gh_actions_codex_frame_diagnostic import codex_tool_frame_diagnostic
from gh_actions_model_structure_diagnostic import codex_exec_options_diagnostic
r = json.load(sys.stdin)
before = copy.deepcopy(r)
original = None
def boundary(*args, **kwargs):
    global original
    try:
        target = proof.transcript_proof
        if r.get("mode") == "lookalike":
            namespace = dict(vars(proof))
            exec(compile(inspect.getsource(target), "synthetic-lookalike", "exec"), namespace)
            target = namespace["transcript_proof"]
        return target(*args, **kwargs)
    except proof.ProofError as error:
        original = error
        raise
def nested(depth, *args):
    if depth:
        return nested(depth - 1, *args)
    return boundary(*args, allow_native_output=True)
if r.get("mode") == "detached":
    result = {"diagnostic": codex_tool_frame_diagnostic(proof.ProofError(r["error"]))}
elif r.get("mode") == "direct_tool":
    try:
        proof.tool_result({"output": r["text"]})
    except proof.ProofError as error:
        result = {"diagnostic": codex_tool_frame_diagnostic(error)}
else:
    namespace = {"ProofError": proof.ProofError, "receipt": {}, "transcript_proof": boundary,
        "codex_exec_options_diagnostic": codex_exec_options_diagnostic,
        "codex_tool_frame_diagnostic": codex_tool_frame_diagnostic,
        "rollout": r["rollout"], "live": r["live"], "args": SimpleNamespace(model=r["model"]),
        "project": Path(r["cwd"]), "PROMPT": r["prompt"]}
    result = {"passed": False, "sameErrorReraised": False}
    try:
        if r.get("mode") in ("lookalike", "deep_traceback"):
            nested(20 if r["mode"] == "deep_traceback" else 0,
                r["rollout"], r["live"], r["model"], Path(r["cwd"]), r["prompt"])
        else:
            file = Path("scripts/gh-actions-codex-smoke.py")
            module = ast.parse(file.read_text())
            candidates = [node for node in ast.walk(module) if isinstance(node, ast.Try) and
                any(isinstance(n, ast.Call) and isinstance(n.func, ast.Name) and n.func.id == "transcript_proof"
                    for statement in node.body for n in ast.walk(statement)) and
                any(isinstance(h.type, ast.Name) and h.type.id == "ProofError" for h in node.handlers)]
            assert len(candidates) == 1
            exec(compile(ast.Module(body=[candidates[0]], type_ignores=[]), str(file), "exec"), namespace)
        result["passed"] = True
    except proof.ProofError as error:
        result.update(sameErrorReraised=error is original, error=str(error))
        if r.get("mode") in ("lookalike", "deep_traceback"):
            result["diagnostic"] = codex_tool_frame_diagnostic(error)
    result["receipt"] = namespace["receipt"]
assert before == r, "diagnostic changed private proof input"
print(json.dumps(result))
`;

function probe(request: Item): Item {
  const child = spawnSync(process.platform === "win32" ? "python" : "python3", ["-B", "-c", bridge], {
    input: JSON.stringify(request), encoding: "utf8", timeout: 10000, maxBuffer: 1024 * 1024,
  });
  assert.ifError(child.error); assert.equal(child.status, 0, child.stderr); assert.equal(child.stderr, "");
  assert.ok(!child.stdout.includes(canary), "private result text, arguments or identities escaped");
  assert.ok(!child.stdout.includes(String(session)), "private session ID escaped");
  assert.ok(!/[a-f0-9]{64}/u.test(child.stdout), "content fingerprint escaped");
  return JSON.parse(child.stdout);
}

const item = (payload: Item): Item => ({ type: "response_item", payload });
function fixture(faultOrdinal?: number, text = canary): Item {
  const inputs: Item[] = [{ cmd: "/bin/bash -i", tty: true },
    { session_id: session, chars: command + "\n" }, { session_id: session, chars: "" },
    { session_id: session, chars: "" }, { session_id: session, chars: "exit\n" }];
  if (faultOrdinal === 5) inputs.push({ session_id: session, chars: "exit\n" });
  const rollout: Item[] = [
    { type: "session_meta", payload: { id: canary, cli_version: "0.118.0", originator: "codex_exec", source: "exec", model_provider: "openrouter" } },
    { type: "turn_context", payload: { model, cwd: process.cwd() } },
    item({ type: "message", role: "user", content: [{ type: "input_text", text: prompt }] }),
  ];
  for (const [ordinal, args] of inputs.entries()) {
    const id = canary + "-call-" + ordinal;
    const state = ordinal >= 4 ? "Process exited with code 0" : "Process running with session ID " + session;
    rollout.push(item({ type: "function_call", name: ordinal ? "write_stdin" : "exec_command", call_id: id,
      arguments: JSON.stringify(args) }), item({ type: "function_call_output", call_id: id,
      output: [{ type: "input_text", text: ordinal === faultOrdinal ? text :
        "Wall time: 0.1 seconds\n" + state + "\nOutput:\n" + (ordinal === 1 ? canary + " original log\n" : "") }] }));
  }
  rollout.push(item({ type: "message", role: "assistant", content: [{ type: "output_text", text: "{}" }] }));
  return { rollout, cwd: process.cwd(), model, prompt, live: [
    { type: "thread.started", thread_id: canary }, { type: "turn.started" },
    { type: "item.completed", item: { type: "agent_message", text: "{}" } },
    { type: "turn.completed", usage: { input_tokens: 100, output_tokens: 20 } },
  ] };
}

const callAt = (request: Item, ordinal: number): Item => request.rollout[3 + ordinal * 2].payload;
function argumentsAt(request: Item, ordinal: number, extra: Item): void {
  const call = callAt(request, ordinal); call.arguments = JSON.stringify({ ...JSON.parse(call.arguments), ...extra });
}
function bounded(diagnostic: Item): void {
  assert.ok(diagnostic && typeof diagnostic === "object", "missing fatal-frame diagnostic");
  assert.equal(diagnostic.qualification, false); assert.equal(diagnostic.rawValuesUploaded, false);
  assert.equal(diagnostic.contentHashesUploaded, false);
  assert.ok(Buffer.byteLength(JSON.stringify(diagnostic)) <= 2048);
}
function diagnosed(request: Item): Item {
  const result = probe(request);
  assert.equal(result.passed, false); assert.equal(result.sameErrorReraised, true); assert.equal(result.error, fixedError);
  const d = result.receipt.nativeToolFrameDiagnostic; bounded(d); return d;
}

test("fatal frame diagnostics identify the actual first rejected call, including after a completed close", () => {
  for (const ordinal of [0, 1, 2, 4, 5]) {
    const d = diagnosed(fixture(ordinal));
    assert.equal(d.status, "observed"); assert.equal(d.callOrdinal, ordinal);
    assert.equal(d.tool, ordinal ? "write_stdin" : "exec_command");
    assert.equal(d.inputKind, ["interactive_bash", "command_lf", "empty_poll", "empty_poll", "exit_lf", "exit_lf"][ordinal]);
    assert.equal(d.firstSessionEstablished, ordinal > 0);
    assert.equal(d.inputSessionMatchesFirstReturned, ordinal ? true : null);
    assert.equal(d.previousCall?.callOrdinal ?? null, ordinal ? ordinal - 1 : null);
  }
  const d = diagnosed(fixture(5, "write_stdin failed: Unknown process id " + session));
  assert.deepEqual(d.previousCall, { callOrdinal: 4, tool: "write_stdin", inputKind: "exit_lf",
    processState: "exited", runningSessionMatchesFirstReturned: null, exitCodeIsZero: true });
  assert.equal(d.closeInputPreviouslyAccepted, true); assert.equal(d.commandPreviouslyAccepted, true);
  assert.equal(d.frame.processState, "missing");
  assert.equal(d.frame.sourceCompatibleErrorClass, "unknown_process_id");
  assert.equal(d.frame.reportedUnknownSessionMatchesFirstReturned, true);
});

test("current call metadata is observed before argument guards and never prints unknown tools or values", () => {
  const changed = fixture(2); argumentsAt(changed, 2, { session_id: session + 1, chars: canary });
  const d = diagnosed(changed); assert.equal(d.inputKind, "other_text"); assert.equal(d.inputSessionMatchesFirstReturned, false);
  assert.equal(d.previousCall.processState, "running"); assert.equal(d.previousCall.runningSessionMatchesFirstReturned, true);
  const unknown = fixture(1); callAt(unknown, 1).name = canary;
  const u = diagnosed(unknown); assert.equal(u.tool, "other"); assert.equal(u.inputKind, "not_applicable");
  const nonText = fixture(2); argumentsAt(nonText, 2, { chars: { [canary]: canary }, session_id: canary });
  const n = diagnosed(nonText); assert.equal(n.inputKind, "non_text"); assert.equal(n.inputSessionMatchesFirstReturned, false);
});

test("framing flags describe only the failed parser prefix, without accepting missing headers or delimiters", () => {
  for (const [text, delimiter, wall] of [["Wall time: 1.0 seconds\n" + canary, false, true],
    ["Process running with session ID " + session + "\nOutput:\n" + canary, true, false],
    [canary + "\nOutput:\nWall time: 1.0 seconds", true, false],
    ["Wall time: 1.0 second\nOutput:\n" + canary, true, false]] as const) {
    const d = diagnosed(fixture(1, text));
    assert.equal(d.frame.outputDelimiterPresent, delimiter); assert.equal(d.frame.wallTimeHeaderBeforeOutput, wall);
  }
  const running = diagnosed(fixture(1, "Process running with session ID " + session + "\nOutput:\n" + canary));
  assert.equal(running.frame.processState, "running"); assert.equal(running.frame.runningSessionMatchesFirstReturned, true);
  const exited = diagnosed(fixture(1, "Process exited with code -2\nOutput:\n" + canary));
  assert.equal(exited.frame.processState, "exited"); assert.equal(exited.frame.exitCodeIsZero, false);
  const repeated = diagnosed(fixture(1, ("Process running with session ID " + session + "\n").repeat(8) +
    "Process exited with code 0\nOutput:\n" + canary));
  assert.equal(repeated.frame.processState, "ambiguous"); assert.equal(repeated.frame.runningStateCount, 2);
  assert.equal(repeated.frame.exitStateCount, 1); assert.equal(repeated.frame.stateCountCapped, true);
  for (const [header, count] of [["Process running with session ID ", "runningStateCount"],
    ["Process exited with code ", "exitStateCount"]]) {
    const adjacent = diagnosed(fixture(1, header + "0\n" + header + "1\nOutput:\n" + canary));
    assert.equal(adjacent.frame.processState, "ambiguous", "adjacent state lines must both be counted");
    assert.equal(adjacent.frame[count!], 2); assert.equal(adjacent.frame.stateCountCapped, false);
    assert.equal(adjacent.frame.runningSessionMatchesFirstReturned, null); assert.equal(adjacent.frame.exitCodeIsZero, null);
  }
});

test("source-compatible error catalog emits fixed classes only, with anchored matching", () => {
  const cases = [
    ["write_stdin failed: Unknown process id -42", "unknown_process_id"],
    ["write_stdin failed: failed to write to stdin", "stdin_write_failed"],
    ["write_stdin failed: stdin is closed for this session; rerun exec_command with tty=true to keep stdin open", "stdin_closed"],
    ["write_stdin failed: Unified exec process failed: " + canary, "process_failed"],
    ["exec_command failed for " + canary, "exec_command_failed"],
    ["failed to parse function arguments: " + canary, "arguments_parse_failed"],
    ["approval policy is " + canary, "approval_policy_rejected"],
    ["aborted by user after 1.2s", "aborted_by_user"],
    [canary + " write_stdin failed: Unknown process id 42", "unrecognized"],
    ["write_stdin failed: Unknown process id 2147483648", "unrecognized"],
    ["write_stdin failed: Unknown process id 42\n" + canary, "unrecognized"],
    ["write_stdin failed: failed to write to stdin " + canary, "unrecognized"],
    ["aborted by user after 1.23s", "unrecognized"],
  ];
  for (const [text, kind] of cases) {
    const d = diagnosed(fixture(2, text)); assert.equal(d.frame.sourceCompatibleErrorClass, kind);
    assert.equal(d.frame.reportedUnknownSessionMatchesFirstReturned, kind === "unknown_process_id" ? false : null);
  }
});

test("large or malformed frame text remains bounded and unqualified without leaking a prefix or hash", () => {
  for (const text of [canary.repeat(4000), "é".repeat(40000), "\ud800" + canary]) {
    const d = diagnosed(fixture(2, text)); assert.equal(d.status, "bounded_partial");
    assert.equal(d.callOrdinal, 2); assert.equal(d.frame.sourceCompatibleErrorClass, "not_inspected");
    assert.equal(d.frame.wallTimeHeaderBeforeOutput, null); assert.equal(d.frame.processState, "not_inspected");
    assert.ok(d.frame.textCharacters <= 65536);
  }
  const prefixOnly = diagnosed(fixture(2, "Process exited with code 0\nOutput:\n" + canary.repeat(4000)));
  assert.equal(prefixOnly.status, "bounded_partial"); assert.equal(prefixOnly.frame.processState, "exited");
  assert.equal(prefixOnly.frame.wallTimeHeaderBeforeOutput, false);
});

test("no replay can misattribute a later bad frame after an earlier guard already failed", () => {
  const request = fixture(4); argumentsAt(request, 0, { workdir: canary });
  const result = probe(request); assert.equal(result.passed, false); assert.equal(result.sameErrorReraised, true);
  assert.equal(result.error, "model changed native shell options"); assert.equal(result.receipt.nativeToolFrameDiagnostic, undefined);
  assert.equal(result.receipt.nativeTranscriptDiagnostic.knownOptionalArgumentPresence.workdir, true);
  const success = probe(fixture()); assert.equal(success.passed, true); assert.deepEqual(success.receipt, {});
  const malformed = fixture(1); malformed.rollout[6].payload.output = [{ type: "image", text: canary }];
  const failed = probe(malformed); assert.equal(failed.error, "non-text native content"); assert.deepEqual(failed.receipt, {});
});

test("missing, lookalike or excessively deep tracebacks cannot manufacture fatal-call attribution", () => {
  const requests = [{ mode: "detached", error: fixedError }, { mode: "detached", error: canary },
    { mode: "direct_tool", text: canary }, { ...fixture(2), mode: "lookalike" },
    { ...fixture(2), mode: "deep_traceback" }];
  for (const request of requests) {
    const result = probe(request), d = result.diagnostic; bounded(d);
    assert.equal(d.status, "unavailable"); assert.equal(d.callOrdinal, undefined);
    if (result.sameErrorReraised !== undefined) assert.equal(result.sameErrorReraised, true);
  }
});

test("the last allowed ordinal remains diagnostic and calls beyond the proof limit are never replayed", () => {
  for (const count of [40, 41]) {
    const request = fixture(4), polls: Item[] = [];
    for (let i = 5; i < count; i++) {
      const id = canary + "-extra-" + i;
      polls.push(item({ type: "function_call", name: "write_stdin", call_id: id,
        arguments: JSON.stringify({ session_id: session, chars: "" }) }),
      item({ type: "function_call_output", call_id: id, output:
        "Wall time: 0.1 seconds\nProcess running with session ID " + session + "\nOutput:\n" }));
    }
    request.rollout.splice(11, 0, ...polls);
    if (count === 40) assert.equal(diagnosed(request).callOrdinal, 39);
    else {
      const result = probe(request); assert.equal(result.error, "native calls and outputs are incomplete");
      assert.equal(result.sameErrorReraised, true); assert.deepEqual(result.receipt, {});
    }
  }
});
