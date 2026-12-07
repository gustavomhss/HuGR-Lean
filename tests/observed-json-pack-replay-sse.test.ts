import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import test from "node:test";
// @ts-expect-error Research-only JavaScript parser has no published declarations.
import { analyzeReplaySse } from "../scripts/observed-output/json-pack/replay-sse.mjs";

type Data = Record<string, any>;
const MODEL = "nvidia/nemotron-3-ultra-550b-a55b:free";
const ANSWER = '{"answer":{"message":"ação 🌏"},"limitations":[]}';
const hash = (bytes: Buffer | string) => createHash("sha256").update(bytes).digest("hex");
const counters = (): Data => ({ prompt_tokens: 42, completion_tokens: 7, total_tokens: 49, cost: 0,
  prompt_tokens_details: { cached_tokens: 12 }, completion_tokens_details: { reasoning_tokens: 0 } });
const chunk = (delta: Data = {}, finish: string | null = null): Data => ({ id: "offline-response", object: "chat.completion.chunk", created: 1,
  model: MODEL, provider: "Nvidia", choices: [{ index: 0, delta, finish_reason: finish, native_finish_reason: finish }] });
const fixtures = (text = ANSWER): Data[] => [chunk({ role: "assistant", content: text }), { ...chunk({}, "stop"), usage: counters() }];
const stream = (values: Data[], terminal = "data: [DONE]\n\n") => Buffer.from(values.map(value => `data: ${JSON.stringify(value)}\n\n`).join("") + terminal);
const invalid = (raw: Buffer, expected: RegExp, known = true) => {
  const result = analyzeReplaySse(raw);
  assert.equal(result.qualified, false); assert.match(result.problems.join("; "), expected);
  assert.equal(result.usageKnown, known); return result;
};

test("complete SSE retains text and inclusive totals without adding cache details", () => {
  const pieces = [chunk({ role: "assistant", content: ANSWER.slice(0, 23) }), chunk({ content: ANSWER.slice(23) }), fixtures()[1]!];
  const raw = Buffer.concat([Buffer.from(": OPENROUTER PROCESSING\n\n"), stream(pieces)]), result = analyzeReplaySse(raw);
  assert.deepEqual(result, { qualified: true, problems: [], responseID: "offline-response", responseModel: MODEL, responseProvider: "Nvidia",
    finishReason: "stop", text: ANSWER, usageKnown: true, usage: { inputTokens: 42, outputTokens: 7, totalTokens: 49, reportedCost: 0, reasoningTokens: 0 }, finalAnswerStructurallyValid: true });
  const padded = Buffer.concat([Buffer.from("ignored"), raw, Buffer.from("ignored")]);
  assert.deepEqual(analyzeReplaySse(new Uint8Array(padded.buffer, padded.byteOffset + 7, raw.length)), result);
});

test("SSE framing handles CRLF, CR, multiline data and comments", () => {
  for (const newline of ["\n", "\r\n", "\r"]) {
    const raw = fixtures().map(value => "event: message\n" + JSON.stringify(value, null, 2).split("\n").map(line => "data: " + line).join("\n") + "\n\n").join("") + "data: [DONE]\n\n";
    assert.equal(analyzeReplaySse(Buffer.from(raw.replaceAll("\n", newline))).qualified, true);
  }
});

test("a usage-only final event is accepted after the single finish event", () => {
  const values = fixtures(); delete values[1]!.usage;
  values.push({ ...chunk(), choices: [], usage: counters() });
  assert.equal(analyzeReplaySse(stream(values)).qualified, true);
});

test("the observed provider may echo its empty stop only in the unique usage event", () => {
  const values = fixtures(); values.splice(1, 0, chunk({ role: "assistant", content: "" }, "stop"));
  assert.equal(analyzeReplaySse(stream(values)).qualified, true);
  const content = structuredClone(values); content[2]!.choices[0].delta.content = "extra";
  invalid(stream(content), /after finish|Multiple finish/);
  const duplicate = structuredClone(values); duplicate.push(structuredClone(values[2]!));
  invalid(stream(duplicate), /Multiple usage/, false);
});

test("final answer shape is an independent gate and never removes known usage", () => {
  for (const answer of ["plain answer", "", '{"answer":null,"limitations":[]}', '{"answer":"x"}']) {
    const result = analyzeReplaySse(stream(fixtures(answer)));
    assert.equal(result.qualified, true); assert.equal(result.finalAnswerStructurallyValid, false); assert.equal(result.text, answer);
    assert.equal(result.usageKnown, true); assert.equal(result.usage.totalTokens, 49);
  }
  // P13's existing structural sanity is not a semantic or uniqueness judgment.
  const duplicate = '{"answer":{"partition":1,"partition":2},"limitations":[]}';
  const retained = analyzeReplaySse(stream(fixtures(duplicate)));
  assert.equal(retained.finalAnswerStructurallyValid, true); assert.equal(retained.text, duplicate);
});

test("missing, repeated or nonterminal DONE and truncated framing fail without discarding usage", () => {
  invalid(stream(fixtures(), ""), /terminal DONE/);
  invalid(stream(fixtures(), "data: [DONE]\n\ndata: [DONE]\n\n"), /Multiple DONE/);
  invalid(stream(fixtures(), "data: [DONE]\n\n: later\n\n"), /after DONE/);
  invalid(stream(fixtures(), "data: [DONE]\n"), /Incomplete SSE/);
  invalid(stream(fixtures(), "data: [DONE]"), /Incomplete SSE/);
  const extra = invalid(Buffer.concat([stream(fixtures()), stream([chunk({ content: "extra" })], "")]), /after DONE/);
  assert.equal(extra.text, ANSWER);
  for (const total of [49, 50]) {
    const receipt = { ...chunk(), choices: [], usage: { ...counters(), total_tokens: total } };
    const duplicate = invalid(Buffer.concat([stream(fixtures()), stream([receipt], "")]), /Multiple usage/, false);
    assert.equal(duplicate.usage.totalTokens, null); assert.equal(duplicate.text, ANSWER);
  }
});

test("invalid UTF-8 and oversized input fail closed before parsing", () => {
  invalid(Buffer.concat([stream(fixtures()), Buffer.from([0xc0, 0xaf])]), /Invalid UTF-8/, false);
  invalid(Buffer.alloc(16 * 1024 * 1024 + 1), /at most 16 MiB/, false);
  invalid(Buffer.alloc(0), /terminal DONE/, false);
});

test("invalid SSE fields, event errors and malformed event JSON preserve a separately known receipt", () => {
  for (const prefix of ["retry: 10\n\n", "id: replay\n\n", "event: error\ndata: {}\n\n", "data: {bad}\n\n", "event: message\nevent: message\ndata: {}\n\n"]) {
    invalid(Buffer.concat([Buffer.from(prefix), stream(fixtures())]), /SSE|JSON|identity/);
  }
  const error = invalid(stream([...fixtures(), { error: { message: "provider failed", code: 500 } }]), /API error/);
  assert.equal(error.usage.totalTokens, 49); assert.equal(error.text, ANSWER);
  invalid(stream([{ error: { message: "provider failed" } }]), /API error/, false);
});

test("duplicate decoded JSON keys cannot hide conflicting identity or accounting", () => {
  const first = JSON.stringify(fixtures()[0]).replace('"model":', '"model":"wrong","mo\\u0064el":');
  invalid(Buffer.concat([Buffer.from(`data: ${first}\n\n`), stream([fixtures()[1]!])]), /ambiguous JSON/);
  const receipt = JSON.stringify(fixtures()[1]).replace('"usage":', '"usage":{},"\\u0075sage":');
  invalid(Buffer.concat([stream([fixtures()[0]!], ""), Buffer.from(`data: ${receipt}\n\ndata: [DONE]\n\n`)]), /ambiguous JSON/, false);
  const literal = JSON.stringify({ answer: 'keys "usage": and "model": are literal text', limitations: [] });
  assert.equal(analyzeReplaySse(stream(fixtures(literal))).qualified, true);
});

test("response identity drift, disallowed spellings and missing identity block qualification", () => {
  for (const [key, value] of [["id", "other"], ["model", "other-model"], ["provider", "Other"]]) {
    const values = fixtures(); values[1]![key!] = value;
    const result = invalid(stream(values), /identity|frozen policy/); assert.equal(result.usage.totalTokens, 49);
    assert.equal(result[key === "id" ? "responseID" : key === "model" ? "responseModel" : "responseProvider"], null);
  }
  const values = fixtures(); delete values[0]!.id; invalid(stream(values), /Missing response identity/);
  for (const suffix of ["", ":free", "-20260604", "-20260604:free"]) {
    const accepted = fixtures(); for (const value of accepted) value.model = "nvidia/nemotron-3-ultra-550b-a55b" + suffix;
    assert.equal(analyzeReplaySse(stream(accepted)).qualified, true);
  }
});

test("choice index, uniqueness and opaque unsupported deltas are enforced", () => {
  for (const index of [1, "0", null]) { const values = fixtures(); values[0]!.choices[0].index = index; invalid(stream(values), /index zero/); }
  const duplicate = fixtures(); duplicate[0]!.choices.push(structuredClone(duplicate[0]!.choices[0])); invalid(stream(duplicate), /unique choice/);
  for (const delta of [{ tool_calls: [{ id: "x" }] }, { function_call: {} }, { reasoning: "hidden" }, { reasoning_details: [{ text: "hidden" }] },
    { refusal: "cannot" }, { role: "system" }, { content: [] }, { audio: {} }]) {
    const values = fixtures(); Object.assign(values[0]!.choices[0].delta, delta); invalid(stream(values), /Unauthorized|refusal|role|Nontext|Unsupported/);
  }
});

test("finish length, conflicting finish, missing finish and text after finish remain accounted failures", () => {
  const length = fixtures(); length[1]!.choices[0].finish_reason = length[1]!.choices[0].native_finish_reason = "length";
  assert.equal(invalid(stream(length), /did not finish with stop/).finishReason, "length");
  const missing = fixtures(); missing[1]!.choices[0].finish_reason = missing[1]!.choices[0].native_finish_reason = null; invalid(stream(missing), /one finish/);
  const conflicting = fixtures(); conflicting[1]!.choices[0].native_finish_reason = "length"; invalid(stream(conflicting), /native finish/);
  invalid(stream([...fixtures(), chunk({}, "stop")]), /Multiple finish/);
  const after = invalid(stream([...fixtures(), chunk({ content: "after" })]), /after finish/); assert.equal(after.text, ANSWER + "after");
});

test("unknown, duplicate and contradictory usage never acquire fabricated totals", () => {
  const absent = fixtures(); delete absent[1]!.usage; invalid(stream(absent), /Usage is unknown/, false);
  const early = fixtures(); early[0]!.usage = early[1]!.usage; delete early[1]!.usage;
  invalid(stream(early), /precedes the completed/);
  const duplicate = fixtures(); duplicate.push({ ...chunk(), choices: [], usage: counters() });
  assert.deepEqual(invalid(stream(duplicate), /Multiple usage/, false).usage,
    { inputTokens: null, outputTokens: null, totalTokens: null, reportedCost: null, reasoningTokens: null });
  for (const value of [-1, 1.5, "42", Number.MAX_SAFE_INTEGER + 1, null]) {
    const invalidCount = fixtures(); invalidCount[1]!.usage.prompt_tokens = value;
    const result = invalid(stream(invalidCount), /counter|total/, false); assert.equal(result.usage.inputTokens, null); assert.equal(result.usage.totalTokens, null);
  }
  const contradiction = fixtures(); contradiction[1]!.usage.total_tokens = 50;
  const contradicted = invalid(stream(contradiction), /contradictory/, false);
  assert.equal(contradicted.usage.inputTokens, 42); assert.equal(contradicted.usage.outputTokens, 7); assert.equal(contradicted.usage.totalTokens, null);
  const missingCost = fixtures(); delete missingCost[1]!.usage.cost;
  assert.equal(invalid(stream(missingCost), /reported cost/, false).usage.totalTokens, 49);
});

test("known policy violations retain cost and reasoning while invalid details fail closed", () => {
  const paid = fixtures(); paid[1]!.usage.cost = 0.01; assert.equal(invalid(stream(paid), /zero-price/).usage.reportedCost, 0.01);
  const reasoned = fixtures(); reasoned[1]!.usage.completion_tokens_details.reasoning_tokens = 2;
  assert.equal(invalid(stream(reasoned), /reasoning tokens/).usage.reasoningTokens, 2);
  const contradictory = fixtures(); contradictory[1]!.usage.prompt_tokens_details.cached_tokens = 43;
  invalid(stream(contradictory), /detail counter/, false);
  const unreported = fixtures(); delete unreported[1]!.usage.completion_tokens_details;
  const result = analyzeReplaySse(stream(unreported)); assert.equal(result.qualified, true); assert.equal(result.usage.reasoningTokens, null);
  const zeroInput = fixtures(); zeroInput[1]!.usage.prompt_tokens = 0; zeroInput[1]!.usage.total_tokens = 7;
  zeroInput[1]!.usage.prompt_tokens_details.cached_tokens = 0;
  assert.equal(invalid(stream(zeroInput), /zero input/).usage.inputTokens, 0);
  const overCap = fixtures(); overCap[1]!.usage.completion_tokens = 4097; overCap[1]!.usage.total_tokens = 4139;
  assert.equal(invalid(stream(overCap), /output cap/).usage.outputTokens, 4097);
});

test("bounded JSON parsing rejects deep frames and final answers without throwing", () => {
  const deep = "[".repeat(65) + "0" + "]".repeat(65);
  invalid(Buffer.concat([Buffer.from(`data: ${deep}\n\n`), stream(fixtures())]), /ambiguous JSON/);
  const result = analyzeReplaySse(stream(fixtures(`{"answer":${deep},"limitations":[]}`)));
  assert.equal(result.qualified, true); assert.equal(result.finalAnswerStructurallyValid, false); assert.equal(result.usageKnown, true);
  const wide = JSON.stringify({ answer: Array.from({ length: 25001 }, () => 0), limitations: [] });
  assert.equal(analyzeReplaySse(stream(fixtures(wide))).finalAnswerStructurallyValid, false);
});

test("wide JSON objects and scalar arrays are bounded before native parsing in a limited process", () => {
  const parser = new URL("../scripts/observed-output/json-pack/replay-sse.mjs", import.meta.url).href;
  const program = `import {readFileSync} from 'node:fs'; import {analyzeReplaySse} from ${JSON.stringify(parser)};
    const result=analyzeReplaySse(readFileSync(0)); console.log(JSON.stringify({qualified:result.qualified,problems:result.problems,usageKnown:result.usageKnown}));`;
  const keys = Array.from({ length: 800000 }, (_, index) => `"k${index}":0`).join(",");
  for (const value of [`{${keys}}`, `[${"0,".repeat(799999)}0]`]) {
    const input = Buffer.concat([Buffer.from(`data: ${value}\n\n`), stream(fixtures())]); assert(input.length < 16 * 1024 * 1024);
    const result = JSON.parse(execFileSync(process.execPath, ["--max-old-space-size=96", "--input-type=module", "-e", program],
      { input, encoding: "utf8", maxBuffer: 1024 * 1024, timeout: 15000 }));
    assert.equal(result.qualified, false); assert.equal(result.usageKnown, true); assert.match(result.problems.join("; "), /ambiguous JSON/);
  }
});

test("all 32 immutable P13 raw SSE streams reproduce their independent ledger and answer hashes", () => {
  const base = new URL("../fixtures/observed-output/contract-p13/results-20261206/", import.meta.url);
  const archive = fileURLToPath(new URL("ci-artifact.zip", base)), ledgerBytes = readFileSync(new URL("slot-ledger.json", base));
  assert.equal(hash(readFileSync(archive)), "d589b69913ad7c5675d51415894c2014a0986f8196ff7448e3ff9960e2cec33d");
  assert.equal(hash(ledgerBytes), "ec805a06cbb89557455b31992449d51112bce191f715be0912c534cf86120141");
  const ledger = JSON.parse(ledgerBytes.toString("utf8")), slots: Data[] = ledger.slots; assert.equal(slots.length, 32);
  const paths = slots.map(slot => `live/gateway/${String(slot.ordinal).padStart(2, "0")}-${slot.workflowID}/response-body.bin`);
  const rows: { path: string; raw: string }[] = JSON.parse(execFileSync("python3", ["-c", `
import base64,json,sys,zipfile
with zipfile.ZipFile(sys.argv[1]) as source:
    paths=json.load(sys.stdin)
    names=[name for name in source.namelist() if name.startswith('live/gateway/') and name.endswith('/response-body.bin')]
    assert len(names)==32 and len(set(names))==32 and set(names)==set(paths)
    print(json.dumps([{'path':name,'raw':base64.b64encode(source.read(name)).decode('ascii')} for name in paths]))
`, archive], { input: JSON.stringify(paths), encoding: "utf8", maxBuffer: 16 * 1024 * 1024, timeout: 15000 }));
  let totalInput = 0, totalOutput = 0;
  for (const [index, row] of rows.entries()) {
    const slot = slots[index]!; assert.equal(row.path, paths[index]);
    const raw = Buffer.from(row.raw, "base64"), result = analyzeReplaySse(raw);
    assert.equal(hash(raw), slot.gatewayResponseSHA256); assert.deepEqual(result.problems, [], slot.workflowID); assert.equal(result.qualified, true);
    assert.equal(result.usageKnown, true); assert.equal(result.responseID, slot.responseID); assert.equal(result.responseModel, slot.responseModel);
    assert.equal(result.responseProvider, slot.responseProvider); assert.equal(result.finishReason, "stop");
    assert.deepEqual(result.usage, { inputTokens: slot.inputTokens, outputTokens: slot.outputTokens, totalTokens: slot.primaryTokens, reportedCost: slot.reportedCost, reasoningTokens: 0 });
    assert.equal(result.finalAnswerStructurallyValid, slot.finalAnswerStructurallyValid); assert.equal(Buffer.byteLength(result.text), slot.answerBytes);
    assert.equal(hash(result.text), slot.answerSHA256); totalInput += result.usage.inputTokens; totalOutput += result.usage.outputTokens;
  }
  assert.equal(rows.length, 32); assert.equal(totalInput, 86928); assert.equal(totalOutput, 30670);
});
