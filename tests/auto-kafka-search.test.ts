import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { filterAutomatic } from "../src/core/automatic.js";
import { automaticReducers } from "../src/core/automatic-registry.js";
import type { AutomaticObservation } from "../src/core/automatic-types.js";
import { renderReduction } from "../src/core/structured-render.js";
import type { Piece, Reduction, Span } from "../src/core/types.js";
import { filterMcpResult } from "../src/opencode/automatic-mcp.js";
import { reduceAutomaticKafkaSearch } from "../src/profiles/auto-kafka-search.js";
import { assertKafkaSearchExact, reconstructKafkaSearch } from "./helpers/kafka-search-oracle.js";

const fixture = (file: string) => readFileSync(new URL(`../fixtures/observed-output/kafka/native/${file}`, import.meta.url), "utf8");
const native = (name = "difference") => fixture(`${name}.text.json`);
const args = (name = "difference"): Record<string, unknown> => JSON.parse(fixture(`${name}.arguments.json`));
const observation = (output = native(), parameters = args()): AutomaticObservation => ({
  source: "mcp", tool: "kafka_search_messages", args: parameters, metadata: {}, output,
  status: "success", completeness: "complete",
});
const baselineReducers = automaticReducers.filter(entry => entry.id !== "auto-kafka-search");
const entry = { id: "auto-kafka-search", reduce: reduceAutomaticKafkaSearch };
const result = (output = native(), parameters = args()) => filterAutomatic(observation(output, parameters), { reducers: [entry] });
const changed = (output = native(), parameters = args()): string => {
  const filtered = result(output, parameters);
  assert.equal(filtered.status, "reduced");
  assert.ok("replacement" in filtered); return filtered.replacement;
};
// Setup edits are refusal/lexical controls; the four captured native fixtures remain unchanged.
const edit = (action: (value: any) => void, name = "difference"): string => {
  const value = JSON.parse(native(name)); action(value); return JSON.stringify(value);
};
const declines = (output: string, parameters = args()) => assert.ok(reduceAutomaticKafkaSearch(observation(output, parameters)) === undefined,
  "Unsupported or inconsistent Kafka observation must decline");
const embedded = (body: string): string => edit(d => {
  const first = d.matches[0]; delete first.headers;
  d.matches = Array.from({ length: 4 }, (_, offset) => ({ ...first, partition: 0, offset,
    format: "json", value: body, value_bytes: Buffer.byteLength(body) }));
  d.match_count = d.scanned_messages = 4;
  d.matches_by_partition = [{ matches: 4, partition: 0 }]; d.scanned_ranges = [{ end: 4, partition: 0, start: 0 }];
});
const embeddedArgs = () => ({ ...args(), max_value_bytes: 1048576 });

test("Kafka native corpus reconstructs every lexical field, occurrence and scope fact", () => {
  const sizes: number[] = [];
  for (const [name, bytes] of [["difference", 3392], ["identities", 1584], ["limited", 1326]] as const) {
    const source = native(name), replacement = changed(source, args(name));
    assertKafkaSearchExact(source, replacement);
    assert.equal(Buffer.byteLength(replacement), bytes); sizes.push(bytes);
  }
  const noGain = result(native("no-gain"), args("no-gain"));
  assert.equal(noGain.status, "passthrough"); assert.equal(noGain.outputBytes, 154);
  assert.equal(sizes.reduce((sum, bytes) => sum + bytes, 154), 6456);
});

test("Kafka sharing retains explicit identities and the differing payload between equal payload runs", () => {
  const records = JSON.parse(changed()).matches.records;
  assert.equal(records.length, 9);
  assert.deepEqual(records[1].value, { sameAs: { partition: 0, offset: 0 } });
  assert.equal(JSON.parse(records[7].value).status, "rejected");
  assert.equal(records[7].partition, 1); assert.equal(records[7].offset, 2);
  assert.deepEqual(records[8].value, { sameAs: { partition: 0, offset: 0 } }, "A-B-A references the earlier inline A, never B");
  assert.equal(typeof records[1].headers["kafka-mcp-produced-at"], "string", "Changed provenance remains inline");
  assert.deepEqual(records[2].headers, { sameAs: { partition: 1, offset: 0 } });
  for (const row of records) {
    assert.deepEqual(Object.keys(row), Object.keys(JSON.parse(native()).matches[0]));
    for (const identity of ["partition", "offset", "timestamp"])
      assert.ok(row[identity] !== undefined && typeof row[identity] !== "object", `${identity} must be explicit in every occurrence`);
  }
});

test("Kafka named records explain direct references and reject address swaps or absent payloads", () => {
  const source = native("limited"), replacement = changed(source, args("limited"));
  const view = JSON.parse(replacement).matches;
  assert.deepEqual(Object.keys(view), ["referenceEncoding", "records"]);
  assert.deepEqual(view.records[1].value, { sameAs: { partition: 2, offset: 1 } });
  const reconstructed = JSON.parse(reconstructKafkaSearch(replacement)).matches;
  assert.equal(reconstructed.length, 2);
  assert.ok(reconstructed[0].value.length > 0);
  assert.equal(reconstructed[1].value, reconstructed[0].value, "Direct reference carries the complete payload");
  const swapped = JSON.parse(replacement), reference = swapped.matches.records[1].value.sameAs;
  [reference.offset, reference.partition] = [reference.partition, reference.offset];
  assert.throws(() => assertKafkaSearchExact(source, JSON.stringify(swapped)), /earlier same-field value/);
  const absent = JSON.parse(replacement);
  absent.matches.records[1].value = "";
  assert.throws(() => assertKafkaSearchExact(source, JSON.stringify(absent)), /Kafka reconstruction changed/);
});

test("Kafka reference oracle rejects chains, forward/self targets, cross-field targets and implicit repeats", () => {
  const source = native(), replacement = changed(source);
  const changes = [
    (rows: any[]) => { rows[2].value = { sameAs: { partition: 1, offset: 0 } }; }, // prior value is itself a ref
    (rows: any[]) => { rows[1].value = { sameAs: { partition: 1, offset: 0 } }; }, // self
    (rows: any[]) => { rows[1].value = { sameAs: { partition: 1, offset: 2 } }; }, // forward
    (rows: any[]) => { delete rows[1].headers; }, // later header references lose their source
    (rows: any[]) => { rows[1].value.sameAs.field = "headers"; },
    (rows: any[]) => { rows[1].value.sameAs.offset = "0"; },
    (rows: any[]) => { rows[1].value = []; },
    (rows: any[]) => { rows[1].partition = { sameAs: { partition: 0, offset: 0 } }; },
  ];
  for (const action of changes) {
    const damaged = JSON.parse(replacement); action(damaged.matches.records);
    assert.throws(() => assertKafkaSearchExact(source, JSON.stringify(damaged)));
  }
});

test("Kafka references do not collide with literal sameAs payloads or string-valued headers", () => {
  const source = edit(d => { for (const row of d.matches) {
    row.value = '{"sameAs":{"partition":0,"offset":2},"note":"literal payload — 😀"}';
    row.value_bytes = Buffer.byteLength(row.value); row.format = "text";
    row.headers = { sameAs: '{"partition":0,"offset":2} is a literal header string' };
  } });
  const replacement = changed(source); assertKafkaSearchExact(source, replacement);
  const rows = JSON.parse(replacement).matches.records;
  assert.equal(typeof rows[0].value, "string"); assert.equal(typeof rows[0].headers.sameAs, "string");
  assert.deepEqual(rows[1].headers, { sameAs: { partition: 0, offset: 0 } });
  declines(edit(d => { d.matches[0].value = { sameAs: { partition: 0, offset: 2 } }; }));
  declines(edit(d => { d.matches[0].headers = { sameAs: { partition: 0, offset: 2 } }; }));
});

test("Kafka references preserve distinct lexical spellings and only replace larger UTF8 values", () => {
  const body = "a".repeat(80);
  const source = edit(d => { for (const row of d.matches) {
    row.value = body; row.value_bytes = body.length; row.format = "text";
  } }).replace(`"value":"${body}"`, `"value":"\\u0061${body.slice(1)}"`);
  const replacement = changed(source); assertKafkaSearchExact(source, replacement);
  const records = JSON.parse(replacement).matches.records;
  assert.equal(records[0].value, records[1].value);
  assert.equal(typeof records[1].value, "string", "Equal decoded strings with unequal lexemes stay separately inline");
  assert.deepEqual(records[2].value, { sameAs: { partition: 1, offset: 0 } });
  for (const body of ["short", "x".repeat(35), "😀".repeat(9)]) {
    const literal = edit(d => { for (const row of d.matches) {
      row.value = body; row.value_bytes = Buffer.byteLength(body); row.format = "text";
    } });
    const view = changed(literal); assertKafkaSearchExact(literal, view);
    const value = JSON.parse(view).matches.records[1].value;
    if (Buffer.byteLength(JSON.stringify(body)) <= 37) assert.equal(value, body);
    else assert.deepEqual(value, { sameAs: { partition: 0, offset: 0 } });
  }
  const short = edit(d => { for (const row of d.matches) {
    row.headers = {}; row.value = "x"; row.value_bytes = 1; row.format = "text";
  } });
  assert.equal(result(short).status, "passthrough", "Unhelpful reference notation must not replace short native records");
});

test("Kafka method and complete-success identity are narrow and parameter-bound", () => {
  for (const tool of ["search_messages", "team-kafka_search_messages", "mcp__kafka__search_messages"])
    assert.ok(reduceAutomaticKafkaSearch({ ...observation(), tool }));
  for (const tool of ["search_messages_more", "Search_messages", "search_messagesx", "_search_messages", "a/search_messages"])
    assert.equal(reduceAutomaticKafkaSearch({ ...observation(), tool }), undefined);
  for (const patch of [{ source: "native" }, { status: "failure" }, { status: "unknown" }, { completeness: "truncated" },
    { completeness: "unknown" }, { metadata: { exit: 1 } }, { metadata: { truncated: true } }])
    assert.equal(reduceAutomaticKafkaSearch({ ...observation(), ...patch } as AutomaticObservation), undefined);
  for (const extra of [{ topic: "other" }, { topic: "" }, { direction: "sideways" }, { max_matches: 2 },
    { max_matches: null }, { max_matches: -1 }, { max_matches: 1001 }, { max_matches: 1.5 },
    { max_messages_scanned: 8 }, { max_value_bytes: 1 }, { max_value_bytes: 1048577 }, { timeout_seconds: 3601 },
    { script: "return true;" }, { partitions: [0] }, { from_offset: 0 }, { group_by: "return value.status;" },
    { count_only: false }, { download: {} }, { parallelism: 1 }, { future_option: true }]) declines(native(), { ...args(), ...extra });
  assert.ok(reduceAutomaticKafkaSearch(observation(native(), { topic: args().topic, direction: "oldest_first" })));
  assert.ok(reduceAutomaticKafkaSearch(observation(native(), { ...args(), max_matches: 0, timeout_seconds: 0 })));
});

test("Kafka closed schema rejects unknown, malformed, null and unsupported decoded records", () => {
  for (const output of [native() + " trailing", native().slice(0, -1), native().replace('"complete":true', '"complete":true,"complete":true'),
    native().replace('"match_count":9', '"match_count":9.0'), native().replace('"offset":0', '"offset":-0')]) declines(output);
  const changes = [
    (d: any) => { d.extra = 1; }, (d: any) => { delete d.topic; }, (d: any) => { d.matches[0].extra = 1; },
    (d: any) => { d.matches[0].schema_id = 5; }, (d: any) => { d.matches[0].key_format = "json"; },
    (d: any) => { d.matches[0].encoding = "base64"; }, (d: any) => { d.matches[0].format = "avro"; },
    (d: any) => { d.matches[0].truncated = true; }, (d: any) => { d.matches[0].value_bytes++; },
    (d: any) => { d.matches[0].key = null; }, (d: any) => { d.matches[0].value = null; },
    (d: any) => { d.matches[0].value = "invalid json"; d.matches[0].value_bytes = 12; },
    (d: any) => { d.matches[0].headers = null; }, (d: any) => { d.matches[0].headers = { list: [] }; },
    (d: any) => { d.matches[0].timestamp = "2026-02-30T00:00:00Z"; },
    (d: any) => { d.matches[0].timestamp = "2026-12-05T00:00:00+00:00"; },
    (d: any) => { d.matches[0].partition = 2147483648; }, (d: any) => { d.script_errors = 1; },
  ];
  for (const change of changes) declines(edit(change));
  declines(native().replace('"offset":0', '"offset":9223372036854775808'));
});

test("Kafka validates producer scope and counts without equating limited bodies to all matches", () => {
  const limited = JSON.parse(reconstructKafkaSearch(changed(native("limited"), args("limited"))));
  assert.equal(limited.complete, false); assert.equal(limited.stopped_reason, "max_matches");
  assert.equal(limited.match_count, 2); assert.equal(limited.scanned_messages, 6);
  assert.deepEqual(limited.matches.map((row: any) => [row.partition, row.offset]), [[2, 1], [1, 1]]);
  assert.deepEqual(limited.matches_by_partition.map((row: any) => row.matches), [2, 2, 2]);
  for (const change of [
    (d: any) => { d.match_count--; }, (d: any) => { d.scanned_messages--; },
    (d: any) => { d.complete = false; }, (d: any) => { d.stopped_reason = "timeout"; },
    (d: any) => { d.stopped_reason = "unknown"; }, (d: any) => { d.matches_by_partition[0].matches--; },
    (d: any) => { d.matches_by_partition.pop(); }, (d: any) => { d.scanned_ranges[0].end = 0; },
    (d: any) => { d.scanned_ranges[0].start = 1; }, (d: any) => { d.scanned_ranges.reverse(); },
    (d: any) => { d.scanned_ranges.push({ ...d.scanned_ranges[2] }); },
    (d: any) => { d.scanned_ranges[0].extra = true; }, (d: any) => { d.matches_by_partition[0].extra = true; },
    (d: any) => { d.matches_by_partition[0].matches = 0; }, (d: any) => { d.matches_by_partition.reverse(); },
    (d: any) => { d.matches[3].offset = 0; }, (d: any) => { d.matches.reverse(); },
  ]) declines(edit(change));
  declines(edit(d => { d.complete = true; }, "limited"), args("limited"));
  const timed = edit(d => { d.complete = false; d.stopped_reason = "timeout"; });
  assertKafkaSearchExact(timed, changed(timed));
  const capped = edit(d => { d.complete = false; d.stopped_reason = "max_scanned"; });
  assertKafkaSearchExact(capped, changed(capped, { ...args(), max_messages_scanned: 9 }));
});

test("Kafka preserves member order and exact key lexemes, retaining narrow field-order admission", () => {
  const reversed = edit(d => { for (let i = 0; i < d.matches.length; i++) d.matches[i] = Object.fromEntries(Object.entries(d.matches[i]).reverse()); });
  assertKafkaSearchExact(reversed, changed(reversed));
  const rootOrder = JSON.stringify(Object.fromEntries(Object.entries(JSON.parse(native())).reverse()));
  assertKafkaSearchExact(rootOrder, changed(rootOrder));
  const escaped = native().replaceAll('"encoding":', '"en\\u0063oding":').replaceAll("α", "\\u03b1").replaceAll("🚀", "\\ud83d\\ude80");
  assertKafkaSearchExact(escaped, changed(escaped));
  assert.ok(changed(escaped).includes('"en\\u0063oding"'));
  declines(native().replace('"encoding":', '"en\\u0063oding":'));
  declines(edit(d => { d.matches[0] = Object.fromEntries(Object.entries(d.matches[0]).reverse()); }));
  declines(edit(d => { delete d.matches[0].headers; }));
  const absent = edit(d => { for (const row of d.matches) delete row.headers; });
  assertKafkaSearchExact(absent, changed(absent));
  const empty = edit(d => { for (const row of d.matches) { row.headers = {}; row.key = ""; } });
  assertKafkaSearchExact(empty, changed(empty));
});

test("Kafka preserves int64 identities beyond JavaScript precision and UTF16 source spans", () => {
  const base = 9007199254740992n;
  const large = native().replace(/"(offset|start|end)":(\d+)/g, (_, name: string, value: string) => `"${name}":${base + BigInt(value)}`);
  const view = changed(large); assertKafkaSearchExact(large, view);
  assert.ok(view.includes("9007199254740993"));
  const markers = edit(d => { for (const row of d.matches) {
    row.value = "[] 😀 \\\" \\n".repeat(8); row.value_bytes = Buffer.byteLength(row.value); row.format = "text";
    row.headers = { "": "", "[]": "[]", "emoji": "😀" };
  } });
  assertKafkaSearchExact(markers, changed(markers));
});

test("Kafka failure and format-local decline retain the existing automatic fallback", () => {
  const unknown = JSON.stringify(JSON.parse(edit(d => { d.extra = "preserved"; })), null, 2);
  const newer = [entry, ...baselineReducers];
  for (const original of [observation(unknown), { ...observation(), status: "failure" as const },
    { ...observation(), completeness: "truncated" as const }, { ...observation(), metadata: { exit: 9 } }]) {
    assert.deepEqual(filterAutomatic(original, { reducers: newer }), filterAutomatic(original, { reducers: baselineReducers }));
  }
  const before = filterAutomatic(observation(unknown), { reducers: baselineReducers });
  assert.equal(before.status, "reduced", "Valid unknown JSON still receives the existing generic lossless processing");
  assert.equal("profile" in before && before.profile, "auto-json");
});

test("Kafka MCP hook preserves non-text blocks, metadata, structuredContent, annotations and arguments", async () => {
  const input = { tool: "kafka_search_messages", args: args() };
  const packet = JSON.parse(fixture("difference.response.json")).result;
  packet._meta = { producer: "untouched" }; packet.content[0].annotations = { audience: ["assistant"] };
  const image = { type: "image", data: "AA==", mimeType: "image/png" }; packet.content.push(image);
  const structured = packet.structuredContent, metadata = packet._meta, originalArgs = structuredClone(input.args);
  const process: typeof filterAutomatic = (observed, options = {}) => filterAutomatic(observed, { ...options, reducers: [entry, ...baselineReducers] });
  await filterMcpResult(input, packet, process, undefined);
  assertKafkaSearchExact(native(), packet.content[0].text);
  assert.equal(packet.structuredContent, structured); assert.equal(packet._meta, metadata); assert.equal(packet.content[1], image);
  assert.deepEqual(packet.content[0].annotations, { audience: ["assistant"] }); assert.deepEqual(input.args, originalArgs);
  for (const patch of [{ isError: true }, { metadata: { truncated: true } }, { _meta: { exit: 2 } }]) {
    const rejected = { ...JSON.parse(fixture("difference.response.json")).result, ...patch }, before = structuredClone(rejected);
    await filterMcpResult(input, rejected, process, undefined); assert.deepEqual(rejected, before);
  }
  const split = { content: [{ type: "text", text: native().slice(0, 100) }, { type: "text", text: native().slice(100) }] };
  const before = structuredClone(split); await filterMcpResult(input, split, process, undefined); assert.deepEqual(split, before);
});

test("Kafka retains core byte limits and the existing parser node budget", () => {
  const oversized = " ".repeat(1024 * 1024) + native();
  const filtered = filterAutomatic(observation(oversized), { reducers: [entry], maxInputBytes: 1024 * 1024 });
  assert.equal(filtered.status, "passthrough"); assert.equal(filtered.reason, "input_limit");
  assert.equal(reduceAutomaticKafkaSearch(observation(" ".repeat(16 * 1024 * 1024) + native())), undefined);
  const many = edit(d => {
    d.matches = Array.from({ length: 1000 }, (_, offset) => ({ ...d.matches[0], partition: 0, offset }));
    d.match_count = d.scanned_messages = 1000;
    d.matches_by_partition = [{ partition: 0, matches: 1000 }]; d.scanned_ranges = [{ partition: 0, start: 0, end: 1000 }];
  });
  declines(many, { ...args(), max_matches: 1000, max_messages_scanned: 1000 });
});

test("Kafka embedded JSON depth admission is bounded without changing accepted lexemes", () => {
  const atLimit = embedded("[".repeat(64) + "0" + "]".repeat(64));
  assertKafkaSearchExact(atLimit, changed(atLimit, embeddedArgs()));
  const beyond = embedded("[".repeat(65) + "0" + "]".repeat(65));
  declines(beyond, embeddedArgs());
  const fallback = filterAutomatic(observation(beyond, embeddedArgs()), { reducers: [entry, ...baselineReducers] });
  assert.deepEqual(fallback, filterAutomatic(observation(beyond, embeddedArgs()), { reducers: baselineReducers }));
  assert.equal(fallback.status, "passthrough");
});

test("Kafka embedded JSON node admission retains the existing 25000-node ceiling", () => {
  // One root array node plus 24,999 scalar nodes is exactly the existing bound.
  const atLimit = embedded("[" + "0,".repeat(24998) + "0]");
  assertKafkaSearchExact(atLimit, changed(atLimit, embeddedArgs()));
  const beyond = embedded("[" + "0,".repeat(24999) + "0]");
  declines(beyond, embeddedArgs());
  declines(embedded('{"duplicate":1,"duplicate":2}'), embeddedArgs());
});

test("Kafka declines the four-row House deep-value resource regression unchanged", () => {
  const source = embedded("[".repeat(500000) + "0" + "]".repeat(500000));
  assert.ok(Buffer.byteLength(source) > 4000000 && Buffer.byteLength(source) < 4 * 1024 * 1024);
  const input = observation(source, embeddedArgs());
  const filtered = filterAutomatic(input, { reducers: [entry, ...baselineReducers] });
  assert.equal(filtered.status, "passthrough"); assert.equal(filtered.outputBytes, Buffer.byteLength(source));
  assert.equal("replacement" in filtered, false);
  assert.deepEqual(filtered, filterAutomatic(input, { reducers: baselineReducers }));
});

test("Kafka independent oracle detects lost data even when emitted and required spans are shortened together", () => {
  const source = native(), reduction = reduceAutomaticKafkaSearch(observation(source))!;
  const target = reduction.pieces.find(piece => Array.isArray(piece) && source[piece[0]] === '"' && piece[1] - piece[0] > 100) as Span;
  assert.ok(target);
  const replace = (span: Span): Span[] => span[0] === target[0] && span[1] === target[1]
    ? [[span[0], span[0] + 1], [span[0] + 2, span[1]]] : [span];
  const damaged: Reduction = {
    pieces: reduction.pieces.flatMap((piece): Piece[] => Array.isArray(piece) ? replace(piece as Span) : [piece]),
    required: reduction.required.flatMap(replace),
  };
  const view = renderReduction(source, damaged);
  JSON.parse(view); // Valid notation and intact declared spans are insufficient to prove preservation.
  assert.throws(() => assertKafkaSearchExact(source, view), /Kafka reconstruction changed/);
  const original = changed(), swapped = JSON.parse(original);
  [swapped.matches.records[0], swapped.matches.records[1]] = [swapped.matches.records[1], swapped.matches.records[0]];
  assert.throws(() => assertKafkaSearchExact(source, JSON.stringify(swapped)));
});
