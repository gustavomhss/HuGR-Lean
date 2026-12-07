import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
// @ts-expect-error Research-only JavaScript boundary does not ship declarations.
import { createCapturedCopyReader, HISTORICAL_READER, readCapturedCopyWire } from "../scripts/observed-output/codemode-replay.mjs";
// @ts-expect-error Research-only JavaScript adapter does not ship declarations.
import { describeCodeMode, runCodeModeReplay } from "../scripts/observed-output/codemode-runtime.mjs";
// @ts-expect-error Shared browser-compatible research transport does not ship declarations.
import { encodeReplayValue, decodeReplayValue, encodeReplayOutcome, encodeReplayArguments, ReplayValueError, REPLAY_DELIVERY_LIMIT_BYTES } from "../scripts/observed-output/codemode-delivery.mjs";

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

test("Code Mode pin guards reject mismatches before vendor entry evaluation", async () => {
  const root = mkdtempSync(join(tmpdir(), "codemode-preimport-")), marker = join(root, "entry-ran"), executablePath = join(root, "browser-placeholder");
  const hash = (text: string) => createHash("sha256").update(text).digest("hex"), wrong = "0".repeat(64);
  const versions = { "@cloudflare/codemode": "0.5.7", acorn: "8.17.0", esbuild: "0.28.2", playwright: "1.62.1" };
  const lock = '{"lockfileVersion":3}\n', browser = "never execute this fixture";
  const entry = `import {writeFileSync} from 'node:fs'; writeFileSync(${JSON.stringify(marker)}, 'evaluated'); export const createBrowserCodeTool = () => ({name:'fixture'}); export class IframeSandboxExecutor {}`;
  try {
    writeFileSync(join(root, "package.json"), '{"type":"module"}'); writeFileSync(join(root, "package-lock.json"), lock);
    writeFileSync(executablePath, browser);
    for (const [name, version] of Object.entries(versions)) {
      const directory = join(root, "node_modules", name); mkdirSync(directory, { recursive: true });
      writeFileSync(join(directory, "package.json"), JSON.stringify({ name, version, type: "module",
        ...(name === "@cloudflare/codemode" ? { exports: { "./browser": "./browser.mjs" } } : {}) }));
    }
    writeFileSync(join(root, "node_modules/@cloudflare/codemode/browser.mjs"), entry);
    const expectedRuntime = { versions, officialEntrySha256: hash(entry), packageLockSHA256: hash(lock),
      bundleSha256: wrong, browserVersion: "fixture-is-never-launched", browserExecutableSHA256: hash(browser) };
    for (const mode of ["describe", "run"]) {
      for (const [change, message] of [
        [{ officialEntrySha256: wrong }, /Official entry SHA256 pin mismatch/],
        [{ packageLockSHA256: wrong }, /Package lock SHA256 pin mismatch/],
        [{ versions: { ...versions, acorn: "wrong" } }, /versions pin mismatch/],
      ] as const) {
        let rejected: any;
        try {
          const options = { dependenciesRoot: root, expectedRuntime: { ...expectedRuntime, ...change } };
          if (mode === "describe") await describeCodeMode(options);
          else await runCodeModeReplay({ ...options, ...source(), executablePath, code: "async () => {}" });
        } catch (error) { rejected = error; }
        assert.equal(existsSync(marker), false, "A mismatched vendor entry must never be evaluated");
        assert(rejected); assert.match(rejected.message, message);
      }
    }
    await assert.rejects(runCodeModeReplay({ dependenciesRoot: root, expectedRuntime: { ...expectedRuntime, browserExecutableSHA256: wrong },
      ...source(), executablePath, code: "async () => {}" }), /Browser executable SHA256 pin mismatch/);
    await assert.rejects(runCodeModeReplay({ dependenciesRoot: root, ...source(), executablePath, code: "async () => {}" }), /expectedRuntime is required/);
    assert.equal(existsSync(marker), false);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("Code Mode receipt arguments cross the wire losslessly before the exact-match gate", () => {
  const original = source(), reader = createCapturedCopyReader(original);
  assert.equal(readCapturedCopyWire(reader, encodeReplayArguments([original.call])), original.text);
  for (const args of [[], [original.call, {}]]) {
    const wrongArity = createCapturedCopyReader(original);
    assert.throws(() => readCapturedCopyWire(wrongArity, encodeReplayArguments(args)), /wrong_arity/);
    assert.equal(wrongArity.snapshot().acceptedReads, 0);
    assert.equal(wrongArity.snapshot().attempts[0].positionalArguments, args.length);
  }
  const extra = structuredClone(original.call);
  Object.defineProperty(extra, "__proto__", { value: { extra: true }, enumerable: true });
  const changed = createCapturedCopyReader(original);
  assert.throws(() => readCapturedCopyWire(changed, encodeReplayArguments([extra])), /original_call_mismatch/);
  assert.equal(changed.snapshot().acceptedReads, 0);
  assert.equal(Object.hasOwn(changed.snapshot().attempts[0].arguments.value[0], "__proto__"), true);
  const emptyCall = { name: "copy_message", arguments: {} };
  for (const unsupported of [new Map(), [,,]]) {
    const boundary = createCapturedCopyReader({ call: emptyCall, text: "original" });
    assert.throws(() => readCapturedCopyWire(boundary, encodeReplayArguments([{ ...emptyCall, arguments: unsupported }])), /argument_delivery_unsupported/);
    assert.equal(boundary.snapshot().acceptedReads, 0); assert.equal(boundary.snapshot().policyViolation, true);
    assert.equal(boundary.snapshot().attempts[0].positionalArguments, 1);
    assert.deepEqual(boundary.snapshot().attempts[0].arguments, { unrecordable: true, reason: "non_json_argument" });
    assert.throws(() => readCapturedCopyWire(boundary, encodeReplayArguments([emptyCall])), /reader_blocked_after_violation/);
  }
  const malformed = createCapturedCopyReader(original);
  assert.throws(() => readCapturedCopyWire(malformed, '{"truncated":'), /argument_delivery_invalid/);
  assert.equal(malformed.snapshot().policyViolation, true);
});

const outcome = (result: unknown) => ({ officialExecution: { result, logs: ["complete café 🚦 log"] },
  output: { result, logs: ["complete café 🚦 log"] }, error: null,
  toolCalls: [{ id: 0, provider: "codemode", name: "read_captured_copy_result", positionalArguments: 1, expectedTool: true }],
  resultPresence: { officialExecution: result === undefined ? "undefined" : "present", output: result === undefined ? "undefined" : "present" } });
const throughWire = (value: unknown) => decodeReplayValue(JSON.parse(JSON.stringify(encodeReplayValue(value))));

test("Code Mode delivery round-trips explicit exceptional primitives and literal __proto__ through JSON text", () => {
  const value = JSON.parse('{"__proto__":{"literal":"preserved"},"constructor":"literal"}');
  value.nested = { "til~de/slash": [undefined, -0, NaN, Infinity, -Infinity, 900719925474099312345n, null, "café 🚦"] };
  const decoded = throughWire(value);
  assert.deepEqual(decoded, value);
  assert.equal(Object.hasOwn(decoded, "__proto__"), true);
  assert.equal(Object.getPrototypeOf(decoded), Object.prototype);
  assert.equal(Object.hasOwn(Object.prototype, "literal"), false);
  const encoded = encodeReplayValue(value);
  assert.equal(encoded.specialValues[0].path, "/nested/til~0de~1slash/0");
  assert.equal(Object.is(decoded.nested["til~de/slash"][1], -0), true);
  for (const primitive of [undefined, -0, NaN, Infinity, -Infinity, 0n, -999n, null])
    assert.equal(Object.is(throughWire(primitive), primitive), true);
  const delivered = decodeReplayValue(JSON.parse(encodeReplayOutcome(outcome(value))));
  assert.deepEqual(delivered.officialExecution.result, value); assert.deepEqual(delivered.output.result, value);
  assert.equal(delivered.programDeliveryError, null);
});

test("Code Mode delivery decoder rejects forged pointer types, overlap, placeholders and array bounds", () => {
  const envelope = (value: unknown, specialValues: unknown[]) => ({ encoding: "json-with-special-values-v1", value, specialValues });
  const invalid = [
    envelope({ a: [null] }, [{ path: "/a/1", type: "undefined" }]),
    envelope({ a: [null] }, [{ path: "/a/00", type: "undefined" }]),
    envelope({ a: [null] }, [{ path: "/a/length", type: "undefined" }]),
    envelope({}, [{ path: "/__proto__/deliveryPolluted", type: "undefined" }]),
    envelope({ a: null }, [{ path: "a", type: "undefined" }]),
    envelope({ a: null }, [{ path: "/~2", type: "undefined" }]),
    envelope({ a: 1 }, [{ path: "/a", type: "undefined" }]),
    envelope({ a: null }, [{ path: "/a", type: "undefined" }, { path: "/a", type: "undefined" }]),
    envelope({ a: { b: null } }, [{ path: "/a/b", type: "undefined" }, { path: "/a", type: "undefined" }]),
    envelope({ a: null }, [{ path: "/a", type: "number", value: "0" }]),
    envelope({ a: "01" }, [{ path: "/a", type: "bigint", value: "01" }]),
    envelope({ a: null }, [{ path: "/a", type: "function" }]),
    { ...envelope(null, []), encoding: "unknown" }, { ...envelope(null, []), extra: true },
  ];
  for (const wire of invalid) assert.throws(() => decodeReplayValue(wire), /Invalid replay wire/);
  assert.equal(Object.hasOwn(Object.prototype, "deliveryPolluted"), false);
  const ownProto = envelope(JSON.parse('{"__proto__":null}'), [{ path: "/__proto__", type: "undefined" }]);
  const restored = decodeReplayValue(ownProto);
  assert.equal(Object.hasOwn(restored, "__proto__"), true); assert.equal(restored.__proto__, undefined);
  assert.equal(Object.getPrototypeOf(restored), Object.prototype);
});

test("Code Mode delivery explicitly rejects unsupported objects, cycles, sparse arrays and executable members", () => {
  const cyclic: any = {}; cyclic.self = cyclic;
  const extended: any = [1]; extended.extra = true;
  const hidden = Object.defineProperty({}, "hidden", { value: 1 });
  const symbolic = { [Symbol("member")]: 1 };
  let touched = false;
  const accessor = { get value() { touched = true; return 1; } };
  for (const value of [new Map([["a", 1]]), new Set([1]), new Date(), cyclic, [,,], extended, hidden, symbolic, accessor, Symbol("value"), () => 1])
    assert.throws(() => encodeReplayValue(value), (error: any) => error instanceof ReplayValueError && typeof error.originalType === "string");
  assert.equal(touched, false);
  for (const value of [new Map(), new Set(), new Date(), cyclic, [,,], accessor]) {
    const delivered = decodeReplayValue(JSON.parse(encodeReplayOutcome(outcome(value))));
    assert.equal(delivered.officialExecution, null); assert.equal(delivered.output, null);
    assert.equal(delivered.programDeliveryError.name, "ProgramDeliveryError");
    assert.equal(delivered.programDeliveryError.reason, "unsupported_value");
    assert.equal(delivered.programDeliveryError.outcomeRetained, false);
    assert.equal(delivered.programDeliveryError.logsRetained, true);
    assert.deepEqual(delivered.retainedOfficialMetadata.officialExecution.logs, ["complete café 🚦 log"]);
    assert.deepEqual(delivered.retainedOfficialMetadata.output.logs, ["complete café 🚦 log"]);
  }
  const map = decodeReplayValue(JSON.parse(encodeReplayOutcome(outcome(new Map()))));
  assert.equal(map.programDeliveryError.originalType, "Map");
  assert.equal(map.programDeliveryError.path, "/officialExecution/result");
  assert.equal(touched, false);
});

test("Code Mode caps the entire encoded outcome at the exact UTF-8 byte boundary without partial delivery", () => {
  const empty = outcome("");
  const overhead = Buffer.byteLength(encodeReplayOutcome(empty));
  const atLimit = { ...empty, output: { ...empty.output, result: "x".repeat(REPLAY_DELIVERY_LIMIT_BYTES - overhead) } };
  const exactWire = encodeReplayOutcome(atLimit);
  assert.equal(Buffer.byteLength(exactWire), REPLAY_DELIVERY_LIMIT_BYTES);
  assert.equal(decodeReplayValue(JSON.parse(exactWire)).programDeliveryError, null);
  const tooLarge = { ...atLimit, output: { ...atLimit.output, result: atLimit.output.result + "x" } };
  const rejectionWire = encodeReplayOutcome(tooLarge), rejection = decodeReplayValue(JSON.parse(rejectionWire));
  assert.equal(rejection.programDeliveryError.observedBytes, REPLAY_DELIVERY_LIMIT_BYTES + 1);
  assert.equal(rejection.programDeliveryError.reason, "payload_too_large");
  assert.equal(rejection.programDeliveryError.measurement, "original_wire");
  assert.equal(rejection.programDeliveryError.logsRetained, false);
  for (const key of ["officialExecution", "output", "error", "toolCalls", "resultPresence", "retainedOfficialMetadata"]) assert.equal(rejection[key], null);
  assert(Buffer.byteLength(rejectionWire) <= REPLAY_DELIVERY_LIMIT_BYTES);
  assert.equal(rejectionWire.includes("x".repeat(100)), false, "No payload prefix is substituted for the rejected original");
  const unicode = outcome("é".repeat(70000));
  assert(JSON.stringify(unicode).length < REPLAY_DELIVERY_LIMIT_BYTES);
  assert.equal(decodeReplayValue(JSON.parse(encodeReplayOutcome(unicode))).programDeliveryError.reason, "payload_too_large");
});

test("unsupported output retains no logs when the complete fallback would exceed the delivery cap", () => {
  const value = outcome(new Map()); value.officialExecution.logs = ["L".repeat(REPLAY_DELIVERY_LIMIT_BYTES)];
  const wire = encodeReplayOutcome(value), delivered = decodeReplayValue(JSON.parse(wire));
  assert.equal(delivered.programDeliveryError.reason, "unsupported_value");
  assert.equal(delivered.programDeliveryError.originalType, "Map");
  assert.equal(delivered.programDeliveryError.measurement, "fallback_wire");
  assert(delivered.programDeliveryError.observedBytes > REPLAY_DELIVERY_LIMIT_BYTES);
  assert.equal(delivered.programDeliveryError.logsRetained, false); assert.equal(delivered.retainedOfficialMetadata, null);
  assert(Buffer.byteLength(wire) <= REPLAY_DELIVERY_LIMIT_BYTES);
  assert.equal(wire.includes("L".repeat(100)), false);
});
