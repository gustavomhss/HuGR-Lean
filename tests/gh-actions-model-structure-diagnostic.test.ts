import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";

type Item = Record<string, any>;
const canary = "private-model-argument-and-command-canary";
const optional = ["workdir", "shell", "login", "sandbox_permissions", "additional_permissions", "justification", "prefix_rule"];
const bridge = String.raw`
import ast, copy, json, sys
from pathlib import Path
from types import SimpleNamespace
sys.path.insert(0, str(Path.cwd() / "scripts"))
from gh_actions_codex_proof import ProofError
from gh_actions_model_structure_diagnostic import codex_exec_options_diagnostic, openhands_commands_diagnostic, openhands_result_diagnostic
r = json.load(sys.stdin)
before = copy.deepcopy(r)
if r["kind"] == "codex":
    result = codex_exec_options_diagnostic(r.get("rollout"))
elif r["kind"] == "openhands":
    result = openhands_commands_diagnostic(r.get("answer"), r.get("expected"), r.get("script"))
elif r["kind"] == "result":
    result = openhands_result_diagnostic(r.get("answer"), r.get("expected"), r.get("script"))
elif r["kind"] == "wiring":
    host = r["host"]
    file = Path("scripts/gh-actions-" + host + "-smoke.py")
    target = "transcript_proof" if host == "codex" else "validate_answer"
    module = ast.parse(file.read_text())
    candidates = [node for node in ast.walk(module) if isinstance(node, ast.Try) and
        any(isinstance(n, ast.Call) and isinstance(n.func, ast.Name) and n.func.id == target
            for statement in node.body for n in ast.walk(statement)) and
        any(isinstance(handler.type, ast.Name) and handler.type.id == "ProofError" for handler in node.handlers)]
    assert len(candidates) == 1
    error = ProofError(r["error"])
    def boundary(*args, **kwargs):
        if r.get("passed"):
            return {}
        raise error
    namespace = {"ProofError": ProofError, "receipt": {}, target: boundary,
        "codex_exec_options_diagnostic": codex_exec_options_diagnostic,
        "openhands_commands_diagnostic": openhands_commands_diagnostic,
        "openhands_result_diagnostic": openhands_result_diagnostic,
        "answer_job_attribution_diagnostic": lambda *args: {"qualification": False},
        "rollout": r.get("rollout"), "live": [], "args": SimpleNamespace(model="synthetic"),
        "project": Path("/synthetic"), "PROMPT": "synthetic",
        "proof": {"answer": r.get("answer"), "receipt": "synthetic", "originalSHA256": "synthetic"},
        "expected": r.get("expected"), "oracle": {"script": r.get("script")}}
    raised = False
    try:
        exec(compile(ast.Module(body=[candidates[0]], type_ignores=[]), str(file), "exec"), namespace)
    except ProofError as caught:
        assert caught is error
        raised = True
    result = {"sameErrorReraised": raised, "receipt": namespace["receipt"]}
else:
    raise AssertionError("unknown synthetic diagnostic case")
assert r == before, "diagnostic mutated private proof inputs"
print(json.dumps(result))
`;

function probe(request: Item): Item {
  const child = spawnSync(process.platform === "win32" ? "python" : "python3", ["-B", "-c", bridge], {
    input: JSON.stringify(request), encoding: "utf8", timeout: 10000, maxBuffer: 1024 * 1024,
  });
  assert.ifError(child.error); assert.equal(child.status, 0, child.stderr); assert.equal(child.stderr, "");
  assert.ok(!child.stdout.includes(canary), "private names or values escaped the structural diagnostic");
  assert.ok(!/[a-f0-9]{64}/u.test(child.stdout), "diagnostic published a content fingerprint");
  return JSON.parse(child.stdout);
}

const call = (args: Item) => [{ type: "response_item", payload: { type: "function_call", name: "exec_command",
  arguments: JSON.stringify({ cmd: "/bin/bash -i", tty: true, ...args }) } }];
const commands = (items: unknown) => ({ commands: items });
const diagnoseCommands = (answer: unknown, expected: unknown, script: unknown = expected) => probe({ kind: "openhands",
  answer: commands(answer), expected: commands(expected), script: commands(script) });

function bounded(d: Item): void {
  assert.ok(d && typeof d === "object", "missing bounded diagnostic");
  assert.equal(d.qualification, false); assert.equal(d.rawValuesUploaded, false); assert.equal(d.contentHashesUploaded, false);
  assert.ok(Buffer.byteLength(JSON.stringify(d)) <= 2048);
}

test("Codex diagnostics publish only the fixed optional-key presence catalog, never their values", () => {
  for (const key of optional) {
    const d = probe({ kind: "codex", rollout: call({ [key]: canary }) }); bounded(d);
    assert.equal(d.status, "observed"); assert.equal(d.callOrdinal, 0); assert.equal(d.tool, "exec_command");
    assert.deepEqual(Object.keys(d.knownOptionalArgumentPresence), optional);
    for (const candidate of optional) assert.equal(d.knownOptionalArgumentPresence[candidate], candidate === key);
    assert.equal(d.unknownArgumentCount, 0); assert.equal(d.unknownArgumentCountCapped, false);
  }
  const d = probe({ kind: "codex", rollout: call({ workdir: null, login: false, yield_time_ms: 1000 }) });
  assert.equal(d.knownOptionalArgumentPresence.workdir, true); assert.equal(d.knownOptionalArgumentPresence.login, true);
  assert.equal(d.unknownArgumentCount, 0);
});

test("Codex unknown names are counted with a cap and malformed or oversized records stay unqualified", () => {
  const extra = Object.fromEntries(Array.from({ length: 70 }, (_, i) => [canary + i, { secret: canary }]));
  const d = probe({ kind: "codex", rollout: call(extra) }); bounded(d);
  assert.equal(d.unknownArgumentCount, 64); assert.equal(d.unknownArgumentCountCapped, true);
  for (const rollout of [null, {}, [], Array(4097).fill({}), [{ type: "response_item", payload: { type: "function_call",
    name: "exec_command", arguments: "{" + canary } }],
    [{ type: "response_item", payload: { type: "function_call", name: "exec_command", arguments: "[]" } }],
    call({ workdir: canary.repeat(3000) }),
    [{ type: "response_item", payload: { type: "function_call", name: "write_stdin", arguments: "{}" } }, ...call({ shell: canary })]]) {
    const unavailable = probe({ kind: "codex", rollout }); bounded(unavailable);
    assert.equal(unavailable.status, "unavailable"); assert.equal(unavailable.knownOptionalArgumentPresence, undefined);
  }
});

test("OpenHands command shape separates exact arrays, positional differences, reordering and duplicates", () => {
  const expected = [canary + "-a", canary + "-b", canary + "-c"];
  const exact = diagnoseCommands(expected, expected); bounded(exact);
  assert.equal(exact.answer.jsonType, "array"); assert.equal(exact.answer.length, 3);
  assert.equal(exact.answer.inspectedStringItems, 3); assert.equal(exact.answer.duplicateStringItems, 0);
  assert.deepEqual(exact.positionEqualsExpected, [true, true, true]);
  assert.equal(exact.answerEqualsExpected, true); assert.equal(exact.expectedEqualsScript, true);
  assert.equal(exact.sameItemsDifferentOrder, false);
  const reordered = diagnoseCommands([...expected].reverse(), expected); bounded(reordered);
  assert.deepEqual(reordered.positionEqualsExpected, [false, true, false]);
  assert.equal(reordered.answerEqualsExpected, false); assert.equal(reordered.sameItemsDifferentOrder, true);
  const duplicated = diagnoseCommands([expected[0], expected[0], expected[2]], expected); bounded(duplicated);
  assert.equal(duplicated.answer.duplicateStringItems, 1); assert.equal(duplicated.sameItemsDifferentOrder, false);
  assert.deepEqual(duplicated.positionEqualsExpected, [true, false, true]);
  const sourceDiffers = diagnoseCommands(expected, expected, [canary + "-other"]);
  assert.equal(sourceDiffers.answerEqualsExpected, true); assert.equal(sourceDiffers.expectedEqualsScript, false);
  const multiplicity = diagnoseCommands([expected[0], expected[1], expected[1]], [expected[0], expected[0], expected[1]]);
  assert.equal(multiplicity.sameItemsDifferentOrder, false, "equal unique items cannot erase duplicate multiplicity");
});

test("OpenHands malformed command types reveal shape only and never normalize values into a match", () => {
  for (const [value, type] of [[null, "null"], [false, "boolean"], [5, "number"], [canary, "string"],
    [{ [canary]: canary }, "object"]] as const) {
    const d = diagnoseCommands(value, [canary]); bounded(d);
    assert.equal(d.answer.jsonType, type); assert.equal(d.answerEqualsExpected, null);
    assert.equal(d.positionEqualsExpected, null); assert.equal(d.sameItemsDifferentOrder, null);
  }
  const missing = probe({ kind: "openhands", answer: {}, expected: commands([canary]), script: commands([canary]) });
  assert.equal(missing.answer.jsonType, "missing");
  const mixed = diagnoseCommands([canary, { [canary]: canary }], [canary, canary]); bounded(mixed);
  assert.equal(mixed.answer.inspectedStringItems, 1); assert.deepEqual(mixed.positionEqualsExpected, [true, false]);
  assert.equal(mixed.sameItemsDifferentOrder, null);
  for (const answer of [null, [], canary]) {
    const d = probe({ kind: "openhands", answer, expected: {}, script: {} }); bounded(d);
    assert.equal(d.status, "unavailable");
  }
});

test("OpenHands oversized commands cap inspection and comparisons without leaking prefixes or fingerprints", () => {
  for (const returned of [Array(65).fill(canary), [canary.repeat(3000)]]) {
    const d = diagnoseCommands(returned, [canary]); bounded(d);
    assert.equal(d.status, "bounded_partial"); assert.equal(d.answerEqualsExpected, null);
    assert.equal(d.positionEqualsExpected, null); assert.equal(d.sameItemsDifferentOrder, null);
    assert.equal(d.answer.duplicateStringItems, null); assert.ok(d.answer.inspectedItems <= 64);
  }
  const sixtyFour = Array.from({ length: 64 }, (_, i) => canary + i);
  const d = diagnoseCommands([...sixtyFour].reverse(), sixtyFour); bounded(d);
  assert.equal(d.status, "observed"); assert.equal(d.sameItemsDifferentOrder, true);
  assert.equal(d.positionEqualsExpected.length, 64);
});

test("Codex smoke catch publishes structure only for the existing exact error and reraises that same failure", () => {
  const base = { kind: "wiring", host: "codex", rollout: call({ workdir: canary }) };
  const failed = probe({ ...base, error: "model changed native shell options" });
  assert.equal(failed.sameErrorReraised, true); bounded(failed.receipt.nativeTranscriptDiagnostic);
  assert.equal(failed.receipt.nativeTranscriptDiagnostic.knownOptionalArgumentPresence.workdir, true);
  for (const request of [{ ...base, error: "different proof failure" }, { ...base, error: "unused", passed: true }]) {
    const result = probe(request); assert.deepEqual(result.receipt, {});
    assert.equal(result.sameErrorReraised, !("passed" in request && request.passed));
  }
});

test("OpenHands smoke catch retains a failed command anchor and never promotes successful shape observations", () => {
  const base = { kind: "wiring", host: "openhands", answer: commands([canary + "-b", canary + "-a"]),
    expected: commands([canary + "-a", canary + "-b"]), script: commands([canary + "-a", canary + "-b"]) };
  const failed = probe({ ...base, error: "model changed the common command anchor" });
  assert.equal(failed.sameErrorReraised, true); bounded(failed.receipt.modelCommandDiagnostic);
  assert.equal(failed.receipt.modelCommandDiagnostic.sameItemsDifferentOrder, true);
  for (const request of [{ ...base, error: "different proof failure" }, { ...base, error: "unused", passed: true }]) {
    const result = probe(request); assert.deepEqual(result.receipt, {});
    assert.equal(result.sameErrorReraised, !("passed" in request && request.passed));
  }
});


function sourceResultFixture() {
  const jobs = Array.from({length: 6}, (_, i) => canary + "-job-" + i);
  const expected = { failedJobs: jobs.slice(0, 3), siblingJobs: jobs.slice(3), step: canary + "-step",
    failureBody: canary + "-FAIL", siblingBody: canary + "-PASS" };
  const locations = jobs.map((job, i) => ({ job, role: i < 3 ? "failure" : "sibling", step: expected.step, resultLines: [100 + i] }));
  const rows = locations.map((loc, i) => ({ job: loc.job, step: loc.step, line: 100 + i,
    body: i < 3 ? expected.failureBody : expected.siblingBody }));
  return { answer: { windows: rows.slice(0, 3), siblings: rows.slice(3) }, expected, script: { locations } };
}
test("OpenHands rejected result diagnosis separates source-line, type, body, role and step without exposing values", () => {
  for (const [field, value, flag] of [["line", 999, "lineMatches"], ["line", "102", "lineIsInteger"],
    ["line", true, "lineIsInteger"], ["body", canary + "-changed", "bodyMatches"],
    ["step", canary + "-changed", "stepMatches"]] as const) {
    const f = sourceResultFixture();
    (f.answer.windows[2] as any)[field] = value;
    const d = probe({kind: "result", ...f}); bounded(d);
    assert.equal(d.status, "observed"); assert.equal(d.group, "windows"); assert.equal(d.rowOrdinal, 2);
    assert.equal(d[flag], false);
    assert.equal("line" in d, false); assert.equal("job" in d, false);
  }
  const f = sourceResultFixture(); f.script.locations[4]!.role = "failure";
  const d = probe({kind: "result", ...f}); bounded(d);
  assert.equal(d.group, "siblings"); assert.equal(d.rowOrdinal, 1); assert.equal(d.roleMatches, false);
});
test("OpenHands result diagnostic does not infer a mismatch for exact, malformed, or ambiguous evidence", () => {
  const exact = sourceResultFixture(); const d = probe({kind: "result", ...exact}); bounded(d); assert.equal(d.status, "unavailable");
  const duplicate = sourceResultFixture(); duplicate.script.locations.push(duplicate.script.locations[0]!);
  assert.equal(probe({kind: "result", ...duplicate}).status, "unavailable");
  const malformed = sourceResultFixture(); (malformed.answer.windows[0] as any).body = { secret: canary };
  assert.equal(probe({kind: "result", ...malformed}).status, "unavailable");
});
test("OpenHands source-result observer is restricted to the existing rejection and preserves the original error", () => {
  const f = sourceResultFixture(); f.answer.siblings[2]!.line = 999;
  const base = {kind: "wiring", host: "openhands", ...f};
  const failed = probe({...base, error: "model result does not match independently verified source evidence"});
  assert.equal(failed.sameErrorReraised, true); bounded(failed.receipt.modelResultDiagnostic);
  assert.equal(failed.receipt.modelResultDiagnostic.group, "siblings");
  assert.equal(failed.receipt.modelResultDiagnostic.lineMatches, false);
  assert.deepEqual(probe({...base, error: "different proof failure"}).receipt, {});
  assert.deepEqual(probe({...base, error: "unused", passed: true}).receipt, {});
});
