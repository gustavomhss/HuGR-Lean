import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
// @ts-expect-error Research-only JavaScript boundary does not ship declarations.
import { createCapturedCopyReader, HISTORICAL_READER } from "../scripts/observed-output/codemode-replay.mjs";
// @ts-expect-error Research-only JavaScript adapter does not ship declarations.
import { runCodeModeReplay } from "../scripts/observed-output/codemode-runtime.mjs";

const fixture = (caseName: string, extension: string) => readFileSync(new URL(`../fixtures/observed-output/multihop/native/${caseName}.${extension}`, import.meta.url), "utf8");
const source = (name = "case-2-partial-fanout") => ({ call: JSON.parse(fixture(name, "request.json")), text: fixture(name, "txt") });

test("historical Code Mode reader returns every original complete batch exactly once", () => {
  for (const name of ["case-1-versions", "case-2-partial-fanout", "case-3-unrelated-equal", "case-4-no-gain"]) {
    const original = source(name), reader = createCapturedCopyReader(original);
    const text = reader.read(structuredClone(original.call));
    assert.equal(text, original.text); assert(Buffer.from(text).equals(Buffer.from(original.text)));
    const before = reader.snapshot(); assert.equal(before.acceptedReads, 1); assert.equal(before.attempts.length, 1);
    assert.equal(before.policyViolation, false); assert.deepEqual(before.violations, []);
    reader.close(); assert.equal(reader.snapshot().closed, true);
  }
  const partial = JSON.parse(source().text);
  assert.equal(partial.atomic, false); assert.equal(partial.applied, 2); assert.equal(partial.failed, 1);
  assert.deepEqual(Object.keys(partial.results[1]), ["error", "index"]);
  const preview = JSON.parse(source("case-4-no-gain").text);
  assert.equal(preview.applied, 0); assert.equal(preview.succeeded, 1);
  assert.equal(preview.results[0].result.applied, false);
  assert.equal(preview.results[0].result.written_offset, 0);
  assert.equal(preview.results[0].result.written_partition, 0);
  assert.equal(source("case-4-no-gain").call.arguments.confirm, false);
});

test("historical Code Mode reader validates the entire original call, arity, types and occurrence order", () => {
  const original = source();
  const calls = [
    [], [original.call, {}], [original.call.arguments], [{ ...original.call, name: "copy_messages" }],
    [{ ...original.call, extra: null }], [{ ...original.call, arguments: { ...original.call.arguments, confirm: false } }],
    [{ ...original.call, arguments: { ...original.call.arguments, confirm: "true" } }],
    [{ ...original.call, arguments: { ...original.call.arguments, items: [...original.call.arguments.items].reverse() } }],
    [{ ...original.call, arguments: { ...original.call.arguments, unexpected: undefined } }],
    [{ ...original.call, arguments: { ...original.call.arguments, unexpected: null } }], [null], [[original.call]],
  ];
  for (const args of calls) {
    const reader = createCapturedCopyReader(original);
    assert.throws(() => reader.read(...args), /Historical receipt read rejected/);
    assert.equal(reader.snapshot().acceptedReads, 0); assert.equal(reader.snapshot().policyViolation, true);
    assert.throws(() => reader.read(original.call), /reader_blocked_after_violation/);
    assert.equal(reader.snapshot().acceptedReads, 0);
  }
  const reordered = { arguments: structuredClone(original.call.arguments), name: original.call.name };
  assert.equal(createCapturedCopyReader(original).read(reordered), original.text, "Object member order does not alter exact argument values; array order does");
});

test("historical Code Mode reader keeps sticky violations after caught repeated reads", async () => {
  const original = source(), reader = createCapturedCopyReader(original);
  assert.equal(reader.read(original.call), original.text);
  try { reader.read(original.call); } catch { /* A program may catch the error; host policy cannot be cleared. */ }
  const report = reader.snapshot();
  assert.equal(report.acceptedReads, 1); assert.equal(report.attempts.length, 2);
  assert.equal(report.policyViolation, true); assert.deepEqual(report.violations, [{ ordinal: 2, reason: "repeated_read" }]);
  report.violations.length = 0; report.attempts.length = 0;
  assert.equal(reader.snapshot().policyViolation, true); assert.equal(reader.snapshot().attempts.length, 2);
  const concurrent = createCapturedCopyReader(original);
  const results = await Promise.allSettled([Promise.resolve().then(() => concurrent.read(original.call)), Promise.resolve().then(() => concurrent.read(original.call))]);
  assert.deepEqual(results.map(result => result.status), ["fulfilled", "rejected"]);
  assert.equal(concurrent.snapshot().acceptedReads, 1); assert.equal(concurrent.snapshot().policyViolation, true);
});

test("historical Code Mode reader has immutable binding and rejects late or foreign-frame reads", () => {
  const original = source(), call = structuredClone(original.call), reader = createCapturedCopyReader({ call, text: original.text });
  call.arguments.items[0].source_offset = 999;
  assert.equal(reader.read(original.call), original.text, "Caller cannot mutate the bound original after creation");
  reader.close("deadline"); reader.close("later_cleanup");
  assert.throws(() => reader.read(original.call), /reader_closed/);
  assert.equal(reader.snapshot().closeReason, "deadline"); assert.equal(reader.snapshot().policyViolation, true);
  const foreign = createCapturedCopyReader(original);
  assert.throws(() => foreign.reject("foreign_frame", [original.call]), /foreign_frame/);
  assert.throws(() => foreign.read(original.call), /reader_blocked_after_violation/);
  assert.equal(foreign.snapshot().acceptedReads, 0);
});

test("historical reader admits only plain captured JSON and advertises retrieval without answers", () => {
  const original = source();
  let touched = false;
  const accessor = { get name() { touched = true; return "copy_message"; }, arguments: {} };
  assert.throws(() => createCapturedCopyReader({ call: accessor, text: original.text }), /Accessors/);
  assert.equal(touched, false);
  const reader = createCapturedCopyReader(original);
  assert.throws(() => reader.read(accessor), /original_call_mismatch/); assert.equal(touched, false);
  assert.equal(reader.snapshot().attempts[0].arguments.unrecordable, true);
  const cycle: any = {}; cycle.self = cycle;
  for (const call of [cycle, { name: "copy_message", arguments: { offset: Infinity } }, { name: "copy_message", arguments: undefined }])
    assert.throws(() => createCapturedCopyReader({ call, text: original.text }));
  assert.equal(HISTORICAL_READER.name, "read_captured_copy_result");
  assert.match(HISTORICAL_READER.description, /historical evidence only/);
  assert.equal(HISTORICAL_READER.inputSchema.properties.name.const, "copy_message");
  assert.deepEqual(HISTORICAL_READER.inputSchema.properties.arguments, { type: "object", additionalProperties: true });
  assert.equal(HISTORICAL_READER.outputSchema.type, "string");
  assert.equal(JSON.stringify(HISTORICAL_READER).includes("lean-w0-mh"), false);
});

test("Code Mode rejects invalid execution requests before touching the runtime installation", async () => {
  const original = source(), base = { ...original, code: "async () => {}", dependenciesRoot: "/nonexistent-codemode-preflight" };
  for (const change of [{ code: 42 }, { executorTimeoutMilliseconds: 0 }, { wallTimeoutMilliseconds: 1 },
    { shutdownGraceMilliseconds: Infinity }, { executablePath: 42 }, { call: { name: "copy_messages", arguments: {} } }, { text: null }])
    await assert.rejects(runCodeModeReplay({ ...base, ...change }), (error: unknown) => error instanceof assert.AssertionError);
});
