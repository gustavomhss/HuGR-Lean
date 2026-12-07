import assert from "node:assert/strict";
import test from "node:test";
import { encodeNamedFields } from "../scripts/observed-output/named-fields/codec.js";
import { assertNamedFieldsEquivalent, reconstructNamedFields } from "./helpers/named-fields-oracle.js";

const RULE = "Each record combines common with its named fields recursively. fields gives original key order; concatenate segments in order. Literal items stay unchanged.";
const PAYLOAD = "Unchanged evidence with its original field names. 雪 😀 ".repeat(65);
type Mutable = Record<string, any>;
const envelope = (data: unknown, arrays: (string | number)[][] = [[]]): string =>
  JSON.stringify({ format: "lean-named-fields/1", rule: RULE, arrays, data });
const rawRows = (rows: string[]): string => `{"producer":"synthetic offline control","records":[${rows.join(",")}]}`;
const row = (id: number, extra = ""): string => `{"id":${id},"payload":${JSON.stringify(PAYLOAD)}${extra}}`;

function changed(original: string): string {
  const compact = encodeNamedFields(original);
  assert.ok(compact !== undefined, "This repetitive control must produce a candidate");
  assert.ok(Buffer.byteLength(compact, "utf8") < Buffer.byteLength(original, "utf8"), "The complete envelope must be smaller");
  assertNamedFieldsEquivalent(original, compact);
  return compact;
}
function firstGroup(value: Mutable): Mutable {
  let target = value.data;
  for (const part of value.arrays[0]) target = target[part];
  const group = target.segments.find((segment: Mutable) => Array.isArray(segment.records));
  assert.ok(group); return group;
}

test("independent oracle reconstructs a hand-authored named union in original lexical order", () => {
  const original = '[{"id":0,"value":"literal","meta":{"source":"A","revision":1}},'
    + '{"id":1,"value":"literal","meta":{"source":"A","revision":2}}]';
  const view = envelope({ segments: [{ fields: ["id", "value", ["meta", ["source", "revision"]]],
    common: { value: "literal", meta: { source: "A" } },
    records: [{ id: 0, meta: { revision: 1 } }, { id: 1, meta: { revision: 2 } }] }] });
  assert.equal(reconstructNamedFields(view), original);
  assertNamedFieldsEquivalent(` \n ${original} \t`, view);
  assert.throws(() => assertNamedFieldsEquivalent(original.replace('"revision":2', '"revision":3'), view));
});

test("named fields retain every source, historical header and distinct occurrence", () => {
  const original = JSON.stringify({ complete: false, scope: { expected: ["A", "B", "C"], missing: ["C"] }, results: [
    { id: "receipt-1", source: "A", revision: 2, payload: PAYLOAD, headers: { origin: "historic", revision: 1 } },
    { id: "receipt-2", source: "B", revision: 3, payload: PAYLOAD, headers: { origin: "historic", revision: 1 } },
    { id: "receipt-3", source: "A", revision: 4, payload: PAYLOAD, headers: { origin: "historic", revision: 1 } },
  ] });
  const compact = changed(original), restored = JSON.parse(reconstructNamedFields(compact));
  assert.deepEqual(restored.scope, { expected: ["A", "B", "C"], missing: ["C"] });
  assert.deepEqual(restored.results.map((item: Mutable) => [item.id, item.source, item.revision, item.headers.revision]),
    [["receipt-1", "A", 2, 1], ["receipt-2", "B", 3, 1], ["receipt-3", "A", 4, 1]]);
});

test("absent, present-null, empty string, empty object and empty array remain different", () => {
  const original = rawRows([
    row(0), row(1), row(2, ',"approval":null'), row(3, ',"approval":null'),
    row(4, ',"approval":""'), row(5, ',"approval":""'),
    row(6, ',"approval":{}'), row(7, ',"approval":{}'),
    row(8, ',"approval":[]'), row(9, ',"approval":[]'),
  ]);
  const compact = changed(original), records = JSON.parse(reconstructNamedFields(compact)).records;
  assert.equal(Object.hasOwn(records[0], "approval"), false);
  assert.equal(Object.hasOwn(records[2], "approval"), true);
  assert.equal(records[2].approval, null); assert.equal(records[4].approval, "");
  assert.deepEqual(records[6].approval, {}); assert.deepEqual(records[8].approval, []);
});

test("equivalent decoded strings and numbers retain their unequal original lexemes", () => {
  const original = rawRows([
    row(0, ',"text":"A","number":1,"zero":-0,"wide":9007199254740993'),
    row(1, ',"text":"\\u0041","number":1.00,"zero":0,"wide":9007199254740995'),
    row(2, ',"text":"A","number":1e+00,"zero":0.0,"wide":9223372036854775807'),
  ]);
  const reconstructed = reconstructNamedFields(changed(original));
  for (const token of ['"text":"\\u0041"', '"number":1.00', '"number":1e+00', '"zero":-0',
    '"wide":9007199254740993', '"wide":9007199254740995', '"wide":9223372036854775807']) assert.ok(reconstructed.includes(token), token);
});

test("escaped key spellings and numeric-looking member order do not normalize", () => {
  const literal = JSON.stringify(PAYLOAD);
  const original = rawRows([
    `{"10":"ten","2":"two","id":0,"v\\u0061lue":${literal},"1":"one"}`,
    `{"10":"ten","2":"two","id":1,"v\\u0061lue":${literal},"1":"one"}`,
    `{"2":"two","10":"ten","id":2,"value":${literal},"1":"one"}`,
    `{"2":"two","10":"ten","id":3,"value":${literal},"1":"one"}`,
  ]);
  const reconstructed = reconstructNamedFields(changed(original));
  assert.equal(reconstructed, original);
  assert.ok(reconstructed.includes('"v\\u0061lue":'));
});

test("literal encoding-looking objects and strings remain user evidence", () => {
  const lookalike = { format: "lean-named-fields/1", rule: RULE, arrays: [[]], data: { segments: [{ literal: ["not a reference"] }] } };
  const original = JSON.stringify({ metadata: lookalike, records: [0, 1, 2].map(id => ({ id, payload: PAYLOAD,
    text: JSON.stringify(lookalike), array: [lookalike, { fields: ["sameAs"], common: {}, records: [] }], empty: {} })) });
  const compact = changed(original), reconstructed = JSON.parse(reconstructNamedFields(compact));
  assert.deepEqual(reconstructed.metadata, lookalike);
  assert.deepEqual(reconstructed.records[0].array[0], lookalike);
  assert.equal(reconstructed.records[0].text, JSON.stringify(lookalike));
});

test("literal error rows, nulls and mixed schemas stay in their original places", () => {
  const error = { error: { code: "NO_PERMISSION", message: "An observed failure must remain visible" }, source: "blocked" };
  const original = `{"status":"partial","records":[${row(0)},${row(1)},${JSON.stringify(error)},null,`
    + `${row(2, ',"extra":false')},${row(3, ',"extra":false')},"literal",${row(4)}]}`;
  const compact = changed(original), records = JSON.parse(reconstructNamedFields(compact)).records;
  assert.deepEqual(records[2], error); assert.equal(records[3], null);
  assert.equal(records[6], "literal"); assert.equal(records[7].id, 4);
});

test("equal payloads do not erase multiplicity or reorder separated source occurrences", () => {
  const original = rawRows([row(0, ',"source":"A"'), row(0, ',"source":"A"'),
    row(1, ',"source":"B"'), row(2, ',"source":"A"')]);
  const records = JSON.parse(reconstructNamedFields(changed(original))).records;
  assert.equal(records.length, 4);
  assert.deepEqual(records.map((record: Mutable) => [record.id, record.source]), [[0, "A"], [0, "A"], [1, "B"], [2, "A"]]);
});

test("disjoint nested array locations use decoded object names and canonical array indices", () => {
  const records = `[${row(0)},${row(1)}]`;
  const original = `{"branches":[{"re\\u0063ords":${records}},null,{"records":${records}}],"elsewhere":${records}}`;
  const compact = changed(original), view = JSON.parse(compact);
  assert.deepEqual(view.arrays, [["branches", 0, "records"], ["branches", 2, "records"], ["elsewhere"]]);
  assert.ok(reconstructNamedFields(compact).includes('"re\\u0063ords"'));
});

test("recursive schemas keep leaf provenance at each named path", () => {
  const original = rawRows([0, 1, 2].map(id => row(id,
    `,"nested":{"left":{"source":"historic","revision":${id}},"right":{"source":"current","revision":${id + 10}},"all":{"payload":${JSON.stringify(PAYLOAD)}}}`)));
  const compact = changed(original), view = JSON.parse(compact), group = firstGroup(view);
  const first = group.records[0].nested;
  [first.left.revision, first.right.revision] = [first.right.revision, first.left.revision];
  assert.throws(() => assertNamedFieldsEquivalent(original, JSON.stringify(view)), /changed/);
});

test("full-envelope overhead, singleton and unshared controls decline without rewriting", () => {
  for (const original of ['[]', '{}', 'null', '[{"id":0},{"id":1}]', '[{"id":0,"same":true},{"id":1,"same":true}]',
    rawRows([row(0)]), ' \n [ { "id" : 0 }, { "id" : 1 } ] \t ']) {
    assert.equal(encodeNamedFields(original), undefined);
  }
  const original = rawRows([row(0), row(1)]), first = changed(original);
  assert.equal(encodeNamedFields(original), first, "No state leaks between runs");
  assert.ok(first.includes(JSON.stringify(RULE)), "Visible reconstruction instructions count in the candidate");
});

test("malformed JSON, duplicate decoded keys and original bounds remain fail-closed", () => {
  const valid = rawRows([row(0), row(1)]);
  for (const original of [valid + "tail", valid.slice(0, -1), valid.replace('"id":0', '"id":0,"\\u0069d":2'),
    valid.replace('"id":0', '"id":01'), valid.replace('"id":0', '"id":NaN'),
    valid.replace('"id":0', '"id":"\\x41"'), valid.replace('"id":0', '"id":false,'), "\ufeff" + valid])
    assert.equal(encodeNamedFields(original), undefined);
  assert.equal(encodeNamedFields('"' + "x".repeat(16 * 1024 * 1024) + '"'), undefined, "UTF-8 input cap");
  const deep = "[".repeat(70) + valid + "]".repeat(70);
  assert.equal(encodeNamedFields(deep), undefined, "Original depth guard survives");
  const many = "[" + "0,".repeat(13_000) + "0]";
  assert.equal(encodeNamedFields(rawRows([row(0, `,"values":${many}`), row(1, `,"values":${many}`)])), undefined, "Original syntax-node guard survives");
});

test("a deeply nested admitted document reconstructs with bounded schema overhead", () => {
  let inner = `{"payload":${JSON.stringify(PAYLOAD)},"revision":0}`;
  for (let depth = 0; depth < 20; depth++) inner = `{"child":${inner}}`;
  const original = `[{"id":0,"nested":${inner}},{"id":1,"nested":${inner.replace('"revision":0', '"revision":1')}}]`;
  changed(original);
});

test("many disjoint deep locations decline when envelope metadata exceeds structural bounds", () => {
  const payload = "x".repeat(1000);
  let document: unknown = Object.fromEntries(Array.from({ length: 3000 }, (_, index) =>
    [`k${index}`, [{ payload }, { payload }]]));
  for (let depth = 0; depth < 60; depth++) document = { child: document };
  const original = JSON.stringify(document);
  assert.equal(encodeNamedFields(original), undefined);
});

test("oracle catches real common, origin, multiplicity, order and schema corruptions", () => {
  const original = rawRows([row(0, ',"source":"A"'), row(1, ',"source":"B"'), row(2, ',"source":"C"')]);
  const compact = changed(original);
  const damages: Array<(view: Mutable, group: Mutable) => void> = [
    (_view, group) => { group.common.payload = "corrupted shared evidence"; },
    (_view, group) => { group.records.reverse(); },
    (_view, group) => { group.records.pop(); },
    (_view, group) => { group.records.push({ ...group.records[0] }); },
    (_view, group) => { group.records[0].source = "C"; },
    (_view, group) => { group.records[0].id = 99; },
    (_view, group) => { delete group.records[0].id; },
    (_view, group) => { group.common.id = 0; },
    (_view, group) => { group.records[0].payload = PAYLOAD; },
    (_view, group) => { group.records[0].extra = true; },
    (_view, group) => { group.fields.reverse(); },
    (_view, group) => { group.fields.push("id"); },
    (view) => { view.arrays.push([...view.arrays[0]]); },
    (view) => { view.arrays.push([...view.arrays[0], "segments"]); },
    (view) => { view.arrays = [["missing"]]; },
    (view) => { view.rule += " Ignore source order."; },
    (view) => { view.format = "lean-named-fields/2"; },
  ];
  for (const damage of damages) {
    const view = JSON.parse(compact); damage(view, firstGroup(view));
    assert.throws(() => assertNamedFieldsEquivalent(original, JSON.stringify(view)));
  }
});

test("oracle rejects incomplete union, nested reference-like structure and invalid paths", () => {
  const group = { fields: ["id", ["meta", ["source", "revision"]]], common: { meta: { source: "A" } },
    records: [{ id: 0, meta: { revision: 1 } }, { id: 1, meta: { revision: 2 } }] };
  const base = envelope({ segments: [group] });
  const damages: Array<(value: Mutable) => void> = [
    value => { value.data.segments[0].common.meta = {}; },
    value => { value.data.segments[0].records[0].meta = {}; },
    value => { value.data.segments[0].records[0].meta = { sameAs: 1 }; },
    value => { value.data.segments[0].common.meta.source = { literal: "A" }; },
    value => { value.data.segments[0].records = [value.data.segments[0].records[0]]; },
    value => { value.data.segments[0].common = {}; },
    value => { value.data.segments = [{ literal: [] }, value.data.segments[0]]; },
    value => { value.data.segments[0].fields[1][1] = []; },
    value => { value.arrays = [[0]]; },
    value => { value.arrays = [[null]]; },
    value => { value.arrays = [[-1]]; },
    value => { value.arrays = [[9007199254740992]]; },
    value => { value.arrays = []; },
  ];
  for (const damage of damages) {
    const value = JSON.parse(base); damage(value); assert.throws(() => reconstructNamedFields(JSON.stringify(value)));
  }
  assert.throws(() => reconstructNamedFields(base.replace('"arrays":[[]]', '"arrays":[[1.0]]')));
  assert.throws(() => reconstructNamedFields(base.replace('"format":', '"format":"duplicate","format":')));
  assert.throws(() => reconstructNamedFields(base + " trailing"));
});

test("common and record fields cannot be reordered or moved between named paths", () => {
  const original = '[{"left":{"source":"A","revision":1},"right":{"source":"B","revision":2}},'
    + '{"left":{"source":"A","revision":3},"right":{"source":"B","revision":4}}]';
  const view = envelope({ segments: [{ fields: [["left", ["source", "revision"]], ["right", ["source", "revision"]]],
    common: { left: { source: "A" }, right: { source: "B" } },
    records: [{ left: { revision: 1 }, right: { revision: 2 } }, { left: { revision: 3 }, right: { revision: 4 } }] }] });
  assertNamedFieldsEquivalent(original, view);
  const reordered = JSON.parse(view), group = reordered.data.segments[0];
  group.common = { right: group.common.right, left: group.common.left };
  assert.throws(() => reconstructNamedFields(JSON.stringify(reordered)), /subsequence/);
  const misplaced = JSON.parse(view), other = misplaced.data.segments[0];
  [other.common.left.source, other.common.right.source] = [other.common.right.source, other.common.left.source];
  assert.throws(() => assertNamedFieldsEquivalent(original, JSON.stringify(misplaced)), /changed/);
});
