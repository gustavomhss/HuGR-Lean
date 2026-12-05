import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { filterAutomatic } from "../src/core/automatic.js";
import type { AutomaticObservation } from "../src/core/automatic-types.js";
import { renderReduction } from "../src/core/structured-render.js";
import { createAfterHook } from "../src/opencode/index.js";
import { reduceAutomaticKafkaCopy } from "../src/profiles/auto-kafka-copy.js";
import { reduceAutomaticJson } from "../src/profiles/auto-json.js";
import { assertCopyEquivalent, reconstructKafkaCopy } from "./helpers/kafka-copy-oracle.js";

const directory = new URL("../fixtures/observed-output/multihop/native/", import.meta.url);
const cases = ["case-1-versions", "case-2-partial-fanout", "case-3-unrelated-equal", "case-4-no-gain"];
const native = (name = cases[0]!) => ({
  output: readFileSync(new URL(`${name}.txt`, directory), "utf8"),
  args: JSON.parse(readFileSync(new URL(`${name}.request.json`, directory), "utf8")).arguments,
});
const observation = (name = cases[0]!, changes: Partial<AutomaticObservation> = {}): AutomaticObservation => ({
  source: "mcp", tool: "kafka_copy_message", status: "success", completeness: "complete", metadata: {}, ...native(name), ...changes,
});
const reducers = [{ id: "auto-kafka-copy", reduce: reduceAutomaticKafkaCopy }, { id: "auto-json", reduce: reduceAutomaticJson }];
function compact(input: AutomaticObservation): string {
  const reduction = reduceAutomaticKafkaCopy(input);
  assert(reduction, "Positive control must admit the copy format");
  const view = renderReduction(input.output, reduction);
  assert(Buffer.byteLength(view) < Buffer.byteLength(input.output), "Complete notation must be smaller");
  assertCopyEquivalent(input.output, view);
  return view;
}
function declined(input: AutomaticObservation): void {
  assert.equal(reduceAutomaticKafkaCopy(input), undefined, "The format-specific guard must decline");
  assert.deepEqual(filterAutomatic(input, { reducers }), filterAutomatic(input, { reducers: [reducers[1]!] }),
    "A format decline must preserve the existing generic fallback, not invent a different refusal policy");
}
function modified(change: (batch: any) => void, name = cases[0]!): AutomaticObservation {
  const input = observation(name), batch = JSON.parse(input.output);
  change(batch);
  return { ...input, output: JSON.stringify(batch, null, 2) };
}

test("native Kafka copy corpus reconstructs every original byte, occurrence and explicit receipt", () => {
  const expected = [15800, 3332, 3255, 1406];
  let before = 0, after = 0;
  for (const [index, name] of cases.entries()) {
    const input = observation(name), result = filterAutomatic(input, { reducers });
    const view = result.status === "reduced" ? result.replacement : input.output;
    if (index < 3) {
      assert.equal(result.status, "reduced"); assert.equal(result.profile, "auto-kafka-copy");
      assertCopyEquivalent(input.output, view);
    } else {
      assert.equal(reduceAutomaticKafkaCopy(input), undefined);
      assert.equal(result.status, "passthrough"); assert.equal(view, input.output);
    }
    assert.equal(Buffer.byteLength(view), expected[index]);
    before += Buffer.byteLength(input.output); after += Buffer.byteLength(view);
  }
  assert.equal(before, 43412); assert.equal(after, 23793);
});

test("native earlier provenance, failed fanout and preview facts remain distinct from current receipts", () => {
  const versions = JSON.parse(reconstructKafkaCopy(compact(observation())));
  assert.equal(versions.results.length, 12);
  assert.deepEqual(versions.results.filter((row: any) => JSON.parse(row.result.message.value).version === 2).map((row: any) => row.index), [9]);
  const different = versions.results[9].result;
  assert(different.source_topic.endsWith("-stage")); assert.equal(different.source_offset, 9);
  assert(different.message.headers["kafka-mcp-copied-from-topic"].endsWith("-source-a"));
  assert.equal(different.message.headers["kafka-mcp-copied-from-offset"], "9");
  assert.equal(different.warnings.length, 8);
  assert(different.warnings.every((warning: string) => warning.includes("this copy's provenance for it was not recorded")));
  const partial = JSON.parse(reconstructKafkaCopy(compact(observation(cases[1]))));
  assert.equal(partial.applied, 2); assert.equal(partial.failed, 1); assert.equal(partial.atomic, false);
  assert.deepEqual(Object.keys(partial.results[1]), ["error", "index"]);
  assert(partial.results[1].error.includes("missing-destination"));
  const preview = JSON.parse(native(cases[3]).output);
  assert.equal(preview.applied, 0); assert.equal(preview.results[0].result.applied, false);
  assert.equal(preview.results[0].result.written_offset, 0);
  assert(preview.results[0].result.note.startsWith("nothing was written."));
});

test("copy sharing keeps lexical escapes, Unicode, field order, missing fields and literal marker text", () => {
  const input = modified(batch => {
    for (const [index, row] of batch.results.entries()) {
      row.result.message.value = 'literal =0 and =499; café 🚦; "quoted"; number 9007199254740993; null';
      row.result.message.value_bytes = Buffer.byteLength(row.result.message.value);
      row.result.message.format = "text";
      row.result.message.headers = { [index === 1 ? "=0" : "opaque"]: "=0 is string data" };
      if (index === 2) delete row.result.message.headers;
      if (index === 3) row.result.message.headers = {};
      // Different key order remains part of the source representation.
      if (index === 1) row.result = Object.fromEntries(Object.entries(row.result).reverse());
    }
  }, cases[2]);
  const lexicallyDifferent = input.output.replace('"value": "literal', '"\\u0076alue": "\\u006citeral');
  assert.notEqual(lexicallyDifferent, input.output);
  const view = compact({ ...input, output: `\r\n ${lexicallyDifferent}\t\n` });
  assert(view.includes('"\\u0076alue"'), "Original key spelling is not normalized");
  assert(view.includes('"\\u006citeral'), "Original value escape is not normalized");
  assert(view.includes('"=0"'), "Reference-shaped JSON strings remain ordinary data");
});

test("same-path targets stay inline; equal content never merges unrelated or conflicting occurrences", () => {
  const input = modified(batch => {
    batch.results[0].result.message.timestamp = "2026-12-05T05:44:00Z";
    batch.results[1].result.message.timestamp = "2026-12-05T05:44:01Z";
    batch.results[2].result.message.timestamp = "2026-12-05T05:44:02Z";
    batch.results[3].result.message.timestamp = "2026-12-05T05:44:01Z";
  }, cases[2]);
  const view = compact(input);
  assert(!view.includes('"message": =1'), "A message with factored children must not become a chained target");
  const reconstructed = JSON.parse(reconstructKafkaCopy(view));
  assert.equal(reconstructed.results.length, 4);
  assert.equal(new Set(reconstructed.results.map((row: any) => `${row.result.source_topic}:${row.result.source_offset}`)).size, 3);
  const conflict = modified(batch => {
    batch.results[3].result.message.value += " conflicting observed value";
    batch.results[3].result.message.value_bytes = Buffer.byteLength(batch.results[3].result.message.value);
    batch.results[3].result.message.format = "text";
  }, cases[2]);
  const conflictView = compact(conflict);
  assert(conflictView.includes("conflicting observed value"), "Distinct observations cannot be collapsed by their shared source address");
  assertCopyEquivalent(conflict.output, conflictView);
});

test("copy method identity is exact, source is MCP, and native arguments remain part of admission", () => {
  compact(observation());
  for (const tool of ["copy_message", "work_kafka_copy_message", "local-2_copy_message"]) compact(observation(undefined, { tool }));
  for (const tool of ["kafka_copy_messages", "kafka_notcopy_message", "copy_message_extra", "kafka_Copy_Message", "_copy_message", "x.copy_message"]) {
    declined(observation(undefined, { tool }));
  }
  declined(observation(undefined, { source: "native", tool: "bash" }));
  for (const args of [{}, { ...native().args, extension: true }, { ...native().args, confirm: "true" },
    { ...native().args, items: [] }, { ...native().args, items: Array(501).fill(native().args.items[0]) }]) {
    declined(observation(undefined, { args }));
  }
  const altered = structuredClone(native().args);
  altered.items[0].source_offset = 1;
  declined(observation(undefined, { args: altered }));
  const duplicate = structuredClone(native().args);
  duplicate.items[1] = duplicate.items[0];
  declined(observation(undefined, { args: duplicate }));
  const translation = structuredClone(native().args);
  translation.items[0].translate_schema = true;
  declined(observation(undefined, { args: translation }));
});

test("closed copy schema, source relationships, order and native totals have conservative refusals", () => {
  compact(observation());
  const mutations: ((batch: any) => void)[] = [
    batch => { batch.unknown = true; },
    batch => { batch.results[0].result.unknown = "opaque"; },
    batch => { batch.results[0].result.message.extension = {}; },
    batch => { batch.results[0].result.message.headers = null; },
    batch => { batch.results[0].result.message.value = null; },
    batch => { delete batch.results[0].result.message.truncated; },
    batch => { batch.results[0].result.message.truncated = true; },
    batch => { batch.results[0].result.message.encoding = "base64"; },
    batch => { batch.results[0].result.message.format = "avro"; },
    batch => { batch.results[0].result.message.offset = 1; },
    batch => { batch.results[0].result.message.value_bytes++; },
    batch => { batch.results[0].result.source_topic = "other-source"; },
    batch => { batch.results[0].result.destination_topic = "other-destination"; },
    batch => { batch.results[0].result.source_cluster = "other-origin"; },
    batch => { batch.results[0].result.destination_cluster = "other-destination-cluster"; },
    batch => { batch.results[0].result.applied = false; },
    batch => { batch.results[0].result.written_offset = -1; },
    batch => { batch.results[0].result.warnings = "missing array"; },
    batch => { batch.results[0].result.note = null; },
    batch => { batch.results[0].index = 1; },
    batch => { batch.results.reverse(); },
    batch => { batch.results[0].error = "both a result and an error"; },
    batch => { batch.applied--; }, batch => { batch.failed++; }, batch => { batch.succeeded--; },
    batch => { batch.atomic = true; },
  ];
  for (const change of mutations) declined(modified(change));
  for (const output of [native().output.slice(0, -1), `${native().output}\n{"another":"result"}`,
    native().output.replace('"applied":12', '"applied":12,"\\u0061pplied":12'),
    native().output.replace('"source_offset":0', '"source_offset":1e0'),
    native().output.replace('"written_offset":0', '"written_offset":9007199254740993')]) {
    declined(observation(undefined, { output }));
  }
});

test("copy message UTC dates require a consistent calendar including leap years", () => {
  for (const timestamp of ["2000-02-29T23:59:59.123456789Z", "2024-02-29T00:00:00Z",
    "1900-02-28T23:59:59Z", "0001-01-01T00:00:00Z"]) {
    compact(modified(batch => { batch.results[0].result.message.timestamp = timestamp; }));
  }
  for (const timestamp of ["2026-02-30T99:99:99Z", "1900-02-29T00:00:00Z", "2026-04-31T00:00:00Z",
    "2026-00-01T00:00:00Z", "2026-13-01T00:00:00Z", "2026-01-00T00:00:00Z",
    "2026-01-01T24:00:00Z", "2026-01-01T00:60:00Z", "2026-01-01T00:00:60Z",
    "2026-01-01T00:00:00.1234567890Z", "2026-01-01T00:00:00+00:00"]) {
    declined(modified(batch => { batch.results[0].result.message.timestamp = timestamp; }));
  }
});

test("copy JSON bodies use bounded complete syntax validation without interpreting payload fields", () => {
  function body(value: string, format = "json"): AutomaticObservation {
    const input = modified(batch => {
      for (const row of batch.results) {
        row.result.message.value = value; row.result.message.format = format;
        row.result.message.value_bytes = Buffer.byteLength(value);
      }
    }, cases[2]);
    const args = structuredClone(input.args) as { items: Record<string, unknown>[]; confirm: boolean };
    for (const item of args.items) item.max_value_bytes = Buffer.byteLength(value);
    return { ...input, args };
  }
  const nodeBoundary = `[${Array(24999).fill("0").join(",")}]`;
  for (const value of ["null", "1e+03", '{ "value":9007199254740993,"escape":"\\u0061" }',
    '{"jsonrpc":"2.0","id":1,"error":{"code":-1,"message":"this is Kafka payload data"}}',
    `${"[".repeat(64)}0${"]".repeat(64)}`, nodeBoundary]) compact(body(value));
  for (const value of ["invalid json", "{", "{}{}", '{"a":1,}', '{"a":1,"a":2}',
    `${"[".repeat(65)}0${"]".repeat(65)}`, `[${Array(25000).fill("0").join(",")}]`]) declined(body(value));
  compact(body("invalid json is valid opaque text when the producer declares text", "text"));
});

test("failed, incomplete and contradictory observations decline without widening current fallback", () => {
  for (const changes of [{ status: "failure" }, { status: "unknown" }, { completeness: "truncated" },
    { completeness: "unknown" }, { metadata: { truncated: true } }, { metadata: { exit: 1 } }]) {
    declined(observation(undefined, changes as Partial<AutomaticObservation>));
  }
});

test("copy singleton and high-entropy observations decline when local sharing has no gain", () => {
  declined(observation(cases[3]));
  const unique = modified(batch => {
    for (const [index, row] of batch.results.entries()) {
      row.result.message.value = `${index}:` + String(index).repeat(200);
      row.result.message.value_bytes = Buffer.byteLength(row.result.message.value);
      row.result.message.format = "text";
      row.result.message.headers = { unique: String(index).repeat(50) };
      row.result.provenance_headers = [`unique-${String(index).repeat(50)}`];
    }
  }, cases[2]);
  declined(unique);
});

test("copy input limit is measured in UTF-8; equality admits and one byte above stays exact", () => {
  const sample = native(cases[2]), args = { ...sample.args, items: sample.args.items.slice(0, 2) };
  const batch = JSON.parse(sample.output);
  batch.results = batch.results.slice(0, 2); batch.succeeded = batch.applied = 2;
  const limit = 4 * 1024 * 1024;
  for (const row of batch.results) { row.result.message.value = ""; row.result.message.value_bytes = 0; row.result.message.format = "text"; }
  const initial = JSON.stringify(batch).length;
  const length = Math.floor((limit - initial - 20) / 2);
  for (const item of args.items) item.max_value_bytes = length;
  for (const row of batch.results) { row.result.message.value = "x".repeat(length); row.result.message.value_bytes = length; }
  let output = JSON.stringify(batch);
  output += " ".repeat(limit - Buffer.byteLength(output));
  const input = observation(undefined, { args, output });
  const result = filterAutomatic(input, { reducers });
  assert.equal(result.status, "reduced"); assert.equal(result.profile, "auto-kafka-copy");
  if (result.status === "reduced") assertCopyEquivalent(output, result.replacement);
  const above = filterAutomatic({ ...input, output: `${output} ` }, { reducers });
  assert.equal(above.status, "passthrough"); assert.equal(above.reason, "input_limit");
  const tooLarge = observation(undefined, { output: " ".repeat(16 * 1024 * 1024 + 1) });
  assert.equal(reduceAutomaticKafkaCopy(tooLarge), undefined);
});

test("copy MCP hook preserves structured content, annotations, non-text blocks and original arguments", async () => {
  const source = native(), input = { tool: "kafka_copy_message", args: source.args };
  const structured = JSON.parse(source.output), annotations = { audience: ["assistant"] };
  const nontext = { type: "resource_link", uri: "fixture:receipt", name: "receipt", description: "unchanged" };
  const packet = { content: [{ type: "text", text: source.output, annotations }, nontext], structuredContent: structured, _meta: { receipt: "native" } };
  const beforeArgs = structuredClone(input.args);
  const hook = createAfterHook({ mode: "lossless", automatic: true, raw: false }, {
    automaticFilter: value => filterAutomatic(value, { reducers }),
  });
  await hook(input, packet);
  assertCopyEquivalent(source.output, (packet.content[0] as { text: string }).text);
  assert.equal(packet.structuredContent, structured); assert.equal(packet.content[1], nontext);
  assert.equal((packet.content[0] as { annotations: unknown }).annotations, annotations);
  assert.deepEqual(packet._meta, { receipt: "native" }); assert.deepEqual(input.args, beforeArgs);
  for (const flags of [{ isError: true }, { metadata: { truncated: true } }, { metadata: { exit: 1 } }]) {
    const refused = { content: [{ type: "text", text: source.output }], structuredContent: structured, ...flags };
    const before = structuredClone(refused);
    await hook(input, refused); assert.deepEqual(refused, before);
  }
});
