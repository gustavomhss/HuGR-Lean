import assert from "node:assert/strict";
import test from "node:test";
import type { AutomaticObservation } from "../src/core/automatic-types.js";
import { formatKafkaLocalGroups } from "../scripts/observed-output/kafka-local-groups.js";
import { assertKafkaLocalGroupsExact, reconstructKafkaLocalGroups } from "./helpers/kafka-local-groups-oracle.js";

interface Row { body: string; headers?: Record<string, string> | null; raw?: Record<string, string> }
interface Layout { order?: string[]; keys?: Record<string, string>; start?: bigint; partition?: number }
const ORDER = ["partition", "offset", "timestamp", "key", "encoding", "format", "truncated", "value", "value_bytes", "headers"];
const A = "alpha — 😀 café / \\\"quoted\\\" / literal [] and sameAs ".repeat(28);
const B = "different β payload ".repeat(72);

// Adversarial unit inputs only, not a new economic corpus. Serialize integer
// lexemes directly, including int64 values above Number.MAX_SAFE_INTEGER.
function native(specs: Row[], layout: Layout = {}): { observation: AutomaticObservation; records: string[] } {
  const start = layout.start ?? 0n, partition = layout.partition ?? 0;
  const records = specs.map((spec, index) => {
    const values: Record<string, string> = { partition: String(partition), offset: String(start + BigInt(index)),
      timestamp: '"2026-01-02T03:04:05.000000001Z"', key: JSON.stringify(`key-${index}-雪`), encoding: '"utf8"',
      format: '"text"', truncated: "false", value: JSON.stringify(spec.body), value_bytes: String(Buffer.byteLength(spec.body, "utf8")), ...spec.raw };
    if (Object.hasOwn(spec, "headers")) values.headers = JSON.stringify(spec.headers);
    const fields = (layout.order ?? ORDER).filter(name => values[name] !== undefined);
    return `{${fields.map(name => `${layout.keys?.[name] ?? JSON.stringify(name)}:${values[name]}`).join(",")}}`;
  });
  const count = specs.length;
  const output = `{"topic":"unit-local-groups","complete":true,"match_count":${count},"matches":[${records.join(",")}],` +
    `"matches_by_partition":[{"matches":${count},"partition":${partition}}],"scanned_messages":${count},` +
    `"scanned_ranges":[{"end":${start + BigInt(count)},"partition":${partition},"start":${start}}],"stopped_reason":"range_exhausted"}`;
  return { records, observation: { source: "mcp", tool: "kafka_search_messages", output,
    args: { topic: "unit-local-groups", direction: "oldest_first", max_matches: count || 10, max_value_bytes: 1048576 },
    metadata: {}, status: "success", completeness: "complete" } };
}
function changed(observation: AutomaticObservation) {
  const result = formatKafkaLocalGroups(observation);
  assert.equal(result.status, "reduced"); assert.ok("replacement" in result);
  assertKafkaLocalGroupsExact(observation.output, result.replacement);
  assert.equal(result.inputBytes, Buffer.byteLength(observation.output));
  assert.equal(result.outputBytes, Buffer.byteLength(result.replacement)); assert.ok(result.outputBytes < result.inputBytes);
  return result;
}
function unchanged(observation: AutomaticObservation, reason?: string): void {
  const result = formatKafkaLocalGroups(observation);
  assert.equal(result.status, "passthrough"); assert.ok(!("replacement" in result));
  assert.equal(result.outputBytes, Buffer.byteLength(observation.output));
  if (reason) { assert.ok("reason" in result); assert.equal(result.reason, reason); }
}

test("local groups keep A,A,B,A contiguous, ordered and explicit without address references", () => {
  const sample = native([{ body: A }, { body: A }, { body: B }, { body: A }]);
  const result = changed(sample.observation), view = JSON.parse(result.replacement).matches;
  assert.deepEqual(Object.keys(view), ["groupEncoding", "recordFields", "items"]);
  assert.equal(result.groups, 1); assert.equal(result.groupedRecords, 2); assert.equal(view.items.length, 3);
  assert.deepEqual(Object.keys(view.items[0]), ["shared", "records"]);
  assert.equal(view.items[0].shared.value, A); assert.equal(view.items[0].records.length, 2);
  for (const [index, record] of view.items[0].records.entries()) {
    assert.deepEqual(Object.keys(record), ["partition", "offset", "timestamp", "key"]);
    assert.equal(record.partition, 0); assert.equal(record.offset, index);
    assert.equal(typeof record.timestamp, "string"); assert.equal(typeof record.key, "string");
  }
  assert.equal(view.items[1].value, B); assert.equal(view.items[2].value, A);
  assert.equal(view.items[2].offset, 3, "Final A remains a fully explicit singleton");
  assert.ok(result.replacement.includes(sample.records[2]!)); assert.ok(result.replacement.includes(sample.records[3]!));
  assert.ok(Buffer.byteLength(JSON.stringify(view.items[0])) < Buffer.byteLength(sample.records.slice(0, 2).join(",")), "A group cannot borrow savings from another group");
  assert.deepEqual(formatKafkaLocalGroups(Object.freeze(sample.observation)), result, "No cross-call state or source mutation");
});

test("local groups compare the complete payload tuple and preserve nonadjacent repeats", () => {
  const header = { trace: "trace 雪 ".repeat(60) }, otherHeader = { trace: "different trace ".repeat(60) };
  const sample = native([{ body: A, headers: header }, { body: A, headers: header },
    { body: A, headers: otherHeader }, { body: A, headers: header }]);
  const result = changed(sample.observation), items = JSON.parse(result.replacement).matches.items;
  assert.equal(result.groups, 1); assert.equal(result.groupedRecords, 2);
  assert.deepEqual(items[0].shared.headers, header); assert.deepEqual(items[1].headers, otherHeader);
  assert.deepEqual(items[2].headers, header); assert.equal(items[2].value, A);
  const spellings = native([{ body: A }, { body: A },
    { body: A, raw: { encoding: '"utf\\u0038"' } }, { body: A, raw: { encoding: '"utf\\u0038"' } }, { body: A }]);
  const spelled = changed(spellings.observation);
  assert.equal(spelled.groups, 2); assert.equal(spelled.groupedRecords, 4);
  assert.ok(spelled.replacement.includes('"encoding":"utf\\u0038"'));
  const equalText = "{}" + " ".repeat(1000);
  const mixed = native([{ body: equalText }, { body: equalText },
    { body: equalText, raw: { format: '"json"' } }, { body: equalText }]);
  assert.equal(changed(mixed.observation).groupedRecords, 2, "A differing format breaks the run even when body bytes match");
});

test("local groups preserve wide integers, escaped field lexemes, member order and Unicode", () => {
  const order = ["headers", "value", "key", "offset", "format", "timestamp", "partition", "truncated", "encoding", "value_bytes"];
  const keys = { encoding: '"en\\u0063oding"', offset: '"of\\u0066set"', value: '"v\\u0061lue"' };
  const body = '{"shared":{"value":"literal"},"records":[],"sameAs":"literal", "雪":"😀"}'.repeat(30);
  const sample = native([{ body, headers: { shared: "literal headers — 😀 ".repeat(20) } },
    { body, headers: { shared: "literal headers — 😀 ".repeat(20) } }],
  { order, keys, start: 9223372036854775799n, partition: 2147483647 });
  const result = changed(sample.observation);
  assert.ok(result.replacement.includes('"recordFields":["headers","v\\u0061lue","key","of\\u0066set","format","timestamp","partition","truncated","en\\u0063oding","value_bytes"]'));
  assert.ok(result.replacement.includes('"en\\u0063oding":"utf8"'));
  assert.ok(result.replacement.includes('"of\\u0066set":9223372036854775799'));
  assert.ok(result.replacement.includes('"of\\u0066set":9223372036854775800'));
  assert.ok(reconstructKafkaLocalGroups(result.replacement).includes('"end":9223372036854775801'));
  assert.ok(result.inputBytes > sample.observation.output.length, "UTF-8 bytes differ from source-span indices");
});

test("local groups preserve actual empty strings, empty/absent headers and literal group-looking data", () => {
  const header = { records: "[] is literal ".repeat(60), shared: "sameAs is literal" };
  const empties = native([{ body: "", headers: header }, { body: "", headers: header },
    { body: A, headers: header }, { body: A, headers: header }]);
  const result = changed(empties.observation), items = JSON.parse(result.replacement).matches.items;
  assert.equal(result.groups, 2); assert.equal(items[0].shared.value, ""); assert.equal(items[0].shared.value_bytes, 0);
  assert.equal(items[1].shared.value, A); assert.deepEqual(items[0].shared.headers, header);
  for (const specs of [[{ body: A }, { body: A }], [{ body: A, headers: {} }, { body: A, headers: {} }]]) {
    const sample = native(specs), value = JSON.parse(changed(sample.observation).replacement).matches.items[0].shared;
    assert.equal(Object.hasOwn(value, "headers"), Object.hasOwn(specs[0]!, "headers"));
    if (Object.hasOwn(value, "headers")) assert.deepEqual(value.headers, {});
  }
});

test("local groups decline no local gain and count the full explanation/schema overhead", () => {
  const modest = native([{ body: "m".repeat(80) }, { body: "m".repeat(80) }]);
  unchanged(modest.observation, "not_smaller");
  unchanged(native([{ body: "x" }, { body: "x" }]).observation, "not_admitted");
  unchanged(native([{ body: A }]).observation, "not_admitted");
  unchanged(native([]).observation, "not_admitted");
  unchanged(native([{ body: A }, { body: B }, { body: A }]).observation, "no_local_gain");
  const common = { trace: "shared header ".repeat(60) };
  unchanged(native([{ body: A, headers: common }, { body: B, headers: common }]).observation, "no_local_gain");
});

test("local groups retain existing failed, unknown, null and inconsistent admission boundaries", () => {
  const { observation } = native([{ body: A }, { body: A }]);
  const patches: Partial<AutomaticObservation>[] = [
    { status: "failure" }, { status: "unknown" }, { completeness: "truncated" }, { completeness: "unknown" },
    { source: "native" }, { tool: "search_messages_extra" }, { metadata: { exit: 1 } }, { metadata: { truncated: true } },
    { args: { ...observation.args, unknown: true } },
    { output: observation.output.replace('"match_count":2', '"match_count":3') },
    { output: observation.output.replace('"offset":1', '"offset":0') },
    { output: observation.output.replace('"complete":true', '"complete":true,"unknown":null') },
    { output: observation.output.replace('"value_bytes":', '"value_bytes":0,"value_bytes":') },
    { output: observation.output + " trailing" },
  ];
  for (const patch of patches) unchanged({ ...observation, ...patch }, "not_admitted");
  for (const raw of [{ key: "null" }, { value: "null" }, { encoding: "null" }, { truncated: "true" }])
    unchanged(native([{ body: A, raw }, { body: A, raw }]).observation, "not_admitted");
  unchanged(native([{ body: A, headers: null }, { body: A, headers: null }]).observation, "not_admitted");
  unchanged(native([{ body: A }, { body: A, headers: {} }]).observation, "not_admitted");
});

test("independent local-group oracle rejects multiplicity, regrouping, overlap, nesting and schema damage", () => {
  const sample = native([{ body: A }, { body: A }, { body: B }, { body: A }]);
  const replacement = changed(sample.observation).replacement;
  const damages: Array<(view: any) => void> = [
    view => { view.items[0].records.pop(); },
    view => { view.items[0].records.push({ ...view.items[0].records[0] }); },
    view => { view.items[0].records[1].offset = 3; view.items[2].offset = 1; },
    view => { view.items[0].shared.value = B; view.items[0].shared.value_bytes = Buffer.byteLength(B); },
    view => { view.items[0].records[0].value = A; }, // shared/record overlap
    view => { view.items[0].shared.partition = 0; },
    view => { view.items[0].records[0] = { shared: view.items[0].shared, records: view.items[0].records.slice(1) }; },
    view => { delete view.items[0].records[0].key; },
    view => { view.items[2] = { shared: view.items[0].shared, records: [view.items[0].records[0]] }; },
    view => { view.items[2].value = { sameAs: { partition: 0, offset: 0 } }; },
    view => { view.recordFields.reverse(); },
    view => { view.recordFields.push("value"); },
    view => { view.groupEncoding += " Ignore order."; },
  ];
  for (const damage of damages) {
    const altered = JSON.parse(replacement); damage(altered.matches);
    assert.throws(() => assertKafkaLocalGroupsExact(sample.observation.output, JSON.stringify(altered)));
  }
});
