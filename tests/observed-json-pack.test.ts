import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { encodeJsonPack } from "../scripts/observed-output/json-pack/codec.js";
import { assertJsonPackEquivalent, reconstructJsonPack } from "./helpers/json-pack-oracle.js";

type Mutable = Record<string, any>;
type Op = "field" | "literal" | "json-string" | "join" | "strings";
const PAYLOAD = "Unchanged evidence, including an earlier source and a current destination. ".repeat(30);
const STRING_RULE = "At arrays paths, [strings,p,slots,s] is an ordered array of strings. Join raw JSON-string interiors p+each slot+s and quote. Other data remains literal.";
const DESCRIPTIONS: Record<Op, string> = {
  field: "[field,name] inserts its literal value from the current record.",
  literal: "[literal,x] inserts opaque x.",
  "json-string": "[json-string,t] JSON-quotes the expanded object or array text t.",
  join: "[join,p,[field,name],s] joins raw JSON-string interiors p+field+s and quotes.",
  strings: "[strings,p,slots,s] joins raw JSON-string interiors p+each slot+s and quotes each into an ordered array.",
};
function rule(ops: Op[], groups = true): string {
  if (!groups) return STRING_RULE;
  return ["Expand each declared array; concatenate its segments in order when present. Instantiate template for each ordered record.",
    ...(["field", "literal", "json-string", "join", "strings"] as Op[]).filter(op => ops.includes(op)).map(op => DESCRIPTIONS[op]),
    "Other template nodes retain JSON structure, scalars and key order. Record values stay literal; occurrences remain distinct."].join(" ");
}
function envelope(data: unknown, ops: Op[], paths: (string | number)[][] = [[]], groups = true): string {
  return JSON.stringify({ format: "lean-json-pack/1", rule: rule(ops, groups), arrays: paths, data });
}
function rawEnvelope(data: string, ops: Op[], paths: (string | number)[][] = [[]], groups = true): string {
  return `{"format":"lean-json-pack/1","rule":${JSON.stringify(rule(ops, groups))},"arrays":${JSON.stringify(paths)},"data":${data}}`;
}
const row = (id: number, extra = ""): string => `{"id":${id},"payload":${JSON.stringify(PAYLOAD)}${extra}}`;
const rows = (items: string[]): string => `{"records":[${items.join(",")}]}`;
function changed(original: string, options = {}): string {
  const compact = encodeJsonPack(original, options);
  assert.ok(compact !== undefined, "This repetitive control must produce a candidate");
  assert.ok(Buffer.byteLength(compact, "utf8") < Buffer.byteLength(original, "utf8"), "Count the complete envelope byte cost");
  assertJsonPackEquivalent(original, compact); return compact;
}
function firstGroup(view: Mutable): Mutable {
  for (const path of view.arrays) {
    let selected = view.data; for (const key of path) selected = selected[key];
    const group = selected.segments?.find((item: Mutable) => Array.isArray(item.records));
    if (group) return group;
  }
  assert.fail("Expected a transformed object group");
}
function fieldUses(template: any, out: string[] = []): string[] {
  if (Array.isArray(template)) {
    if (template[0] === "field") out.push(template[1]);
    else if (template[0] === "json-string") fieldUses(template[1], out);
    else if (template[0] === "join") fieldUses(template[2], out);
  } else if (template && typeof template === "object") Object.values(template).forEach(value => fieldUses(value, out));
  return out;
}

test("independent hand-authored template reconstructs all five operators and a symmetric alias", () => {
  const template = { id: ["field", "i"], source: { offset: ["field", "address"] }, written: { offset: ["field", "address"] },
    opaque: ["literal", ["field", "i"]], value: ["json-string", { revision: ["field", "revision"], inspection: null }],
    note: ["join", "prefix:", ["field", "tail"], ":suffix"], warnings: ["strings", "warn:", ["a", "b"], ":end"] };
  const records = [{ i: 0, address: 9, revision: 1, tail: "first" }, { i: 1, address: 10, revision: 2, tail: "second" }];
  const view = envelope({ segments: [{ template, records }] }, ["field", "literal", "json-string", "join", "strings"]);
  const original = JSON.stringify([
    { id: 0, source: { offset: 9 }, written: { offset: 9 }, opaque: ["field", "i"], value: '{"revision":1,"inspection":null}', note: "prefix:first:suffix", warnings: ["warn:a:end", "warn:b:end"] },
    { id: 1, source: { offset: 10 }, written: { offset: 10 }, opaque: ["field", "i"], value: '{"revision":2,"inspection":null}', note: "prefix:second:suffix", warnings: ["warn:a:end", "warn:b:end"] },
  ]);
  assert.equal(reconstructJsonPack(view), original);
  assertJsonPackEquivalent(` \n ${original}\t`, view);
  assert.throws(() => assertJsonPackEquivalent(original.replace('"offset":10', '"offset":99'), view), /JSON pack changed a lexeme/);
});

test("zero-variable groups preserve repeated occurrences and opaque arrays without a field rule", () => {
  const view = envelope({ segments: [{ template: { same: null, empty: {}, array: ["literal", ["join", "not", "an", "opcode"]] }, records: [{}, {}, {}] }] }, ["literal"]);
  assert.equal(reconstructJsonPack(view), JSON.stringify(Array.from({ length: 3 }, () => ({ same: null, empty: {}, array: ["join", "not", "an", "opcode"] }))));
  assert.throws(() => reconstructJsonPack(view.replace(DESCRIPTIONS.literal, DESCRIPTIONS.field + " " + DESCRIPTIONS.literal)), /exactly the used operators/);
});

test("standalone string arrays retain raw escapes, Unicode, empties, order and multiplicity", () => {
  const view = rawEnvelope('["strings","pre\\/",["\\u0061","a","","\\uABCD","\\uabcd","\\ud83d\\ude00","😀","\\ud800"],"\\\\end"]', ["strings"], [[]], false);
  const original = '["pre\\/\\u0061\\\\end","pre\\/a\\\\end","pre\\/\\\\end","pre\\/\\uABCD\\\\end",'
    + '"pre\\/\\uabcd\\\\end","pre\\/\\ud83d\\ude00\\\\end","pre\\/😀\\\\end","pre\\/\\ud800\\\\end"]';
  assert.equal(reconstructJsonPack(view), original);
  const strings = ["first", "second", "second", "third"].map(value => `a common long prefix ${PAYLOAD}${value} common suffix`);
  assert.equal(reconstructJsonPack(changed(JSON.stringify(strings))), JSON.stringify(strings));
});

test("source, written and historical coordinates remain attached to every distinct occurrence", () => {
  const original = JSON.stringify({ complete: false, scope: { expected: ["A", "B", "C"], missing: ["C"] }, records: Array.from({ length: 8 }, (_, id) => ({
    id, payload: PAYLOAD, source: { cluster: id % 2 ? "A" : "B", offset: 100 + id, partition: 2 },
    written: { cluster: "C", offset: 900 + id, partition: 1 }, historical: { source: "earlier", offset: String(50 + id), partition: "0" },
  })) });
  const compact = changed(original), restored = JSON.parse(reconstructJsonPack(compact));
  assert.deepEqual(restored.scope, { expected: ["A", "B", "C"], missing: ["C"] });
  assert.deepEqual(restored.records.map((r: Mutable) => [r.id, r.source.offset, r.written.offset, r.historical.offset]),
    Array.from({ length: 8 }, (_, id) => [id, id + 100, id + 900, String(id + 50)]));
  const damaged = JSON.parse(compact), group = firstGroup(damaged);
  const from = fieldUses(group.template.source.offset)[0]!, to = fieldUses(group.template.written.offset)[0]!;
  [group.records[0][from], group.records[0][to]] = [group.records[0][to], group.records[0][from]];
  assert.throws(() => assertJsonPackEquivalent(original, JSON.stringify(damaged)), /JSON pack changed a lexeme/);
});

test("equal slot vectors may share a value alias without erasing paths or occurrences", () => {
  const original = rows(Array.from({ length: 8 }, (_, id) => row(id, `,"source_offset":${10 + id},"written_offset":${10 + id},"historical_offset":"${10 + id}"`)));
  const compact = changed(original), group = firstGroup(JSON.parse(compact));
  assert.deepEqual(group.template.source_offset, group.template.written_offset);
  assert.notDeepEqual(group.template.source_offset, group.template.historical_offset, "String and numeric vectors cannot share a value alias");
  const uses = fieldUses(group.template);
  assert.ok(uses.length > new Set(uses).size);
  assert.deepEqual(Object.keys(group.records[0]), [...new Set(uses)]);
  const separate = changed(original, { shareEqualSlots: false });
  assert.notDeepEqual(firstGroup(JSON.parse(separate)).template.source_offset, firstGroup(JSON.parse(separate)).template.written_offset);
  assert.equal(reconstructJsonPack(compact), reconstructJsonPack(separate));
});

test("absence, null, empty string, empty object and empty array never become a common sentinel", () => {
  const original = rows([row(0), row(1), row(2, ',"approval":null'), row(3, ',"approval":null'),
    row(4, ',"approval":""'), row(5, ',"approval":""'), row(6, ',"approval":{}'), row(7, ',"approval":{}'),
    row(8, ',"approval":[]'), row(9, ',"approval":[]')]);
  const restored = JSON.parse(reconstructJsonPack(changed(original))).records;
  assert.equal(Object.hasOwn(restored[0], "approval"), false); assert.equal(Object.hasOwn(restored[2], "approval"), true);
  assert.equal(restored[2].approval, null); assert.equal(restored[4].approval, "");
  assert.deepEqual(restored[6].approval, {}); assert.deepEqual(restored[8].approval, []);
});

test("unequal scalar lexemes survive semantic equality and unsafe JavaScript integer ranges", () => {
  const original = rows([
    row(0, ',"text":"a","n":1,"zero":-0,"wide":9007199254740993'),
    row(1, ',"text":"\\u0061","n":1.00,"zero":0,"wide":9007199254740995'),
    row(2, ',"text":"a","n":1e+00,"zero":0.0,"wide":9223372036854775807'),
  ]);
  assert.equal(reconstructJsonPack(changed(original)), original);
});

test("original key order, escaped names and special property names are lexical evidence", () => {
  const payload = JSON.stringify(PAYLOAD);
  const original = rows([0, 1].map(id => `{"10":"ten","2":"two","__proto__":"data","constructor":null,"id":${id},"v\\u0061lue":${payload},"1":"one"}`)
    .concat([2, 3].map(id => `{"2":"two","10":"ten","id":${id},"value":${payload},"1":"one"}`)));
  assert.equal(reconstructJsonPack(changed(original)), original);
});

test("literal opcodes and JSON-looking data are never recursive instructions", () => {
  const original = JSON.stringify({ format: "lean-json-pack/1", arrays: [[]], data: { records: Array.from({ length: 4 }, (_, id) => ({
    id, payload: PAYLOAD, field: ["field", "source_offset"], join: ["join", "a", ["field", "x"], "b"],
    literal: ["literal", ["json-string", { answer: "data" }]], strings: ["strings", "", ["one", "two"], ""],
    object: { template: { records: [] }, sameAs: 0 }, text: '["field","id"]',
  })) } });
  assert.equal(reconstructJsonPack(changed(original)), original);
});

test("errors, partial results and unlike schemas retain position and exact content", () => {
  const error = { index: 2, error: { code: "NO_RECEIPT", message: "The requested source is not a returned source receipt" } };
  const original = `{"complete":false,"records":[${row(0)},${row(1)},${JSON.stringify(error)},null,`
    + `${row(3, ',"extra":false')},${row(4, ',"extra":false')},"literal",${row(5)}]}`;
  const compact = changed(original), restored = JSON.parse(reconstructJsonPack(compact));
  assert.deepEqual(restored.records[2], error); assert.equal(restored.records[3], null);
  assert.equal(restored.complete, false); assert.equal(restored.records[6], "literal");
});

test("identical payloads preserve duplicate records and separated occurrence order", () => {
  const original = rows([row(0, ',"source":"A"'), row(0, ',"source":"A"'), row(1, ',"source":"B"'), row(2, ',"source":"A"')]);
  const compact = changed(original), records = JSON.parse(reconstructJsonPack(compact)).records;
  assert.deepEqual(records.map((r: Mutable) => [r.id, r.source]), [[0, "A"], [0, "A"], [1, "B"], [2, "A"]]);
  for (const alter of [(group: Mutable) => group.records.pop(), (group: Mutable) => group.records.reverse()]) {
    const view = JSON.parse(compact); alter(firstGroup(view));
    assert.throws(() => assertJsonPackEquivalent(original, JSON.stringify(view)), /JSON pack changed a lexeme/);
  }
});

test("canonical JSON-string opening retains nested key and number lexemes while remaining a string", () => {
  const values = [
    `{"10":"ten","2":"two","v\\u0061lue":"\\u0061","wide":9007199254740993,"n":1.00,"detail":${JSON.stringify(PAYLOAD)}}`,
    `{"10":"ten","2":"two","v\\u0061lue":"a","wide":9007199254740995,"n":1e0,"detail":${JSON.stringify(PAYLOAD)}}`,
  ];
  const original = JSON.stringify({ records: values.map((value, id) => ({ id, value })) });
  const compact = changed(original), group = firstGroup(JSON.parse(compact));
  assert.equal(group.template.value[0], "json-string");
  const restored = JSON.parse(reconstructJsonPack(compact));
  assert.deepEqual(restored.records.map((r: Mutable) => r.value), values);
  assert.equal(typeof restored.records[0].value, "string");
});

test("JSON-string opening refuses lexical normalization and unsafe decoded UTF-8", () => {
  const lone = '{"x":"' + String.fromCharCode(0xd800) + '"}';
  const cases = [JSON.stringify('{ "x":1 }'), JSON.stringify(lone), JSON.stringify('{"x":1}').replace("{", "\\u007b"), JSON.stringify("123"), JSON.stringify('{"x":')];
  for (const token of cases) {
    const original = rows([row(0, `,"value":${token}`), row(1, `,"value":${token}`)]);
    const compact = changed(original), group = firstGroup(JSON.parse(compact));
    assert.ok(!Array.isArray(group.template.value) || group.template.value[0] !== "json-string");
    assert.equal(reconstructJsonPack(compact), original);
  }
});

test("only one explicit JSON-string layer opens and nested JSON-looking strings stay literal", () => {
  const nested = JSON.stringify({ long: PAYLOAD, marker: ["field", "not-a-reference"] });
  const original = JSON.stringify({ records: [0, 1].map(id => ({ id, value: JSON.stringify({ nested, revision: id, detail: PAYLOAD }) })) });
  assert.equal(reconstructJsonPack(changed(original)), original);
  const invalid = envelope({ segments: [{ template: { value: ["json-string", { nested: ["json-string", {}] }] }, records: [{}, {}] }] }, ["json-string"]);
  assert.throws(() => reconstructJsonPack(invalid), /Nested json-string/);
});

test("lexical joins preserve escaped prefixes and suffixes and detect corrupt shared fragments", () => {
  const data = '{"segments":[{"template":{"value":["join","pre\\/",["field","tail"],"\\uABCD"]},'
    + '"records":[{"tail":"\\u0061"},{"tail":"a"}]}]}';
  const view = rawEnvelope(data, ["field", "join"]);
  const original = '[{"value":"pre\\/\\u0061\\uABCD"},{"value":"pre\\/a\\uABCD"}]';
  assert.equal(reconstructJsonPack(view), original);
  assert.throws(() => assertJsonPackEquivalent(original, view.replace('"pre\\/"', '"bad\\/"')), /JSON pack changed a lexeme/);
  const input = rows(Array.from({ length: 8 }, (_, id) => row(id, `,"note":${JSON.stringify(PAYLOAD + "unique-" + id + PAYLOAD)}`)));
  const compact = changed(input), group = firstGroup(JSON.parse(compact));
  assert.equal(group.template.note[0], "join");
});

test("disjoint nested paths and a strings-only sibling preserve the whole document", () => {
  const pair = `[${row(0)},${row(1)}]`, warnings = JSON.stringify([PAYLOAD + "first", PAYLOAD + "second", PAYLOAD + "third"]);
  const original = `{"branches":[{"re\\u0063ords":${pair}},null,{"records":${pair}}],"warnings":${warnings},"other":"unchanged"}`;
  const compact = changed(original);
  assert.equal(reconstructJsonPack(compact), original);
  assert.ok(JSON.parse(compact).arrays.length >= 3);
});

test("all eight offline option combinations preserve the same source without cross-run state", () => {
  const original = JSON.stringify({ records: Array.from({ length: 8 }, (_, id) => ({ id, source_offset: id + 10, written_offset: id + 10,
    note: PAYLOAD + id + PAYLOAD, value: JSON.stringify({ payload: PAYLOAD, revision: id }), array: ["field", "id"] })) });
  for (let flags = 0; flags < 8; flags++) {
    const compact = encodeJsonPack(original, {
      openJsonStrings: Boolean(flags & 1), factorStrings: Boolean(flags & 2), shareEqualSlots: Boolean(flags & 4),
    });
    if (compact !== undefined) {
      assert.ok(Buffer.byteLength(compact, "utf8") < Buffer.byteLength(original, "utf8"));
      assertJsonPackEquivalent(original, compact);
    }
  }
  changed(original);
  assert.equal(encodeJsonPack(original), encodeJsonPack(original));
});

test("complete-envelope overhead and uncompressible controls decline without a replacement", () => {
  for (const original of ['[]', '{}', 'null', '"literal"', '[{"id":0},{"id":1}]', '[{"id":0,"same":true},{"id":1,"same":true}]',
    rows([row(0)]), ' \n [ { "id" : 0 }, { "id" : 1 } ] \t ']) assert.equal(encodeJsonPack(original), undefined);
});

test("malformed inputs, duplicate decoded keys and source limits remain fail-closed", () => {
  const valid = rows([row(0), row(1)]);
  for (const original of [valid + "tail", valid.slice(0, -1), valid.replace('"id":0', '"id":0,"\\u0069d":2'),
    valid.replace('"id":0', '"id":01'), valid.replace('"id":0', '"id":NaN'), valid.replace('"id":0', '"id":"\\x41"'), "\ufeff" + valid])
    assert.equal(encodeJsonPack(original), undefined);
  assert.equal(encodeJsonPack('"' + "x".repeat(16 * 1024 * 1024) + '"'), undefined);
  assert.equal(encodeJsonPack("[".repeat(70) + valid + "]".repeat(70)), undefined);
  assert.equal(encodeJsonPack("[" + "0,".repeat(25_000) + "0]"), undefined);
});

test("metadata, aliases, direct references and literal boundaries reject ambiguous grammars", () => {
  const initial = envelope({ segments: [{ template: { a: ["field", "x"], b: ["field", "y"], same: ["field", "x"] },
    records: [{ x: 1, y: 2 }, { x: 3, y: 4 }] }] }, ["field"]);
  const corruptions: Array<(v: Mutable, g: Mutable) => void> = [
    (_v, g) => { delete g.records[0].x; }, (_v, g) => { g.records[0].extra = 9; },
    (_v, g) => { g.records[0] = { y: 2, x: 1 }; }, (_v, g) => { g.records = [g.records[0]]; },
    (_v, g) => { g.template.a = ["field", ""]; }, (_v, g) => { g.template.a = ["field", "x", 0]; },
    (_v, g) => { g.template.a = ["join", "p", ["literal", "x"], "s"]; },
    (_v, g) => { g.template.a = ["strings", "p", ["only"], "s"]; },
    (_v, g) => { g.template.a = ["json-string", "scalar"]; },
    (_v, g) => { g.template.a = ["sameAs", "x"]; },
    (v) => { v.data.segments.unshift({ literal: [] }); }, (v) => { v.data.segments = [{ literal: [1] }]; },
    (v) => { v.arrays.push([]); }, (v) => { v.arrays.push(["segments"]); },
    (v) => { v.arrays = [["missing"]]; }, (v) => { v.arrays = [[-1]]; },
    (v) => { v.arrays = [[9007199254740992]]; }, (v) => { v.arrays = []; },
    (v) => { v.format = "lean-json-pack/2"; }, (v) => { v.rule += " Omit missing receipts."; },
  ];
  for (const corrupt of corruptions) {
    const view = JSON.parse(initial); corrupt(view, view.data.segments[0]); assert.throws(() => reconstructJsonPack(JSON.stringify(view)));
  }
  assert.throws(() => reconstructJsonPack(initial.replace('"arrays":[[]]', '"arrays":[[1.0]]')));
  assert.throws(() => reconstructJsonPack(initial.replace('"x":1', '"x":1,"\\u0078":2')));
  assert.throws(() => reconstructJsonPack(initial.replace('["field","x"]', '["field","\\u0078"]')), /Canonical metadata/);
  assert.throws(() => reconstructJsonPack(initial + "trailing"));
});

test("joined fields require literal strings and literal wrappers do not activate embedded opcodes", () => {
  const base = { segments: [{ template: { value: ["join", "prefix", ["field", "slot"], "suffix"] }, records: [{ slot: "a" }, { slot: "b" }] }] };
  for (const wrong of [null, 1, [], { field: "other" }]) {
    const data = structuredClone(base) as Mutable; data.segments[0].records[0].slot = wrong;
    assert.throws(() => reconstructJsonPack(envelope(data, ["field", "join"])), /literal JSON string/);
  }
  const literal = envelope({ segments: [{ template: { data: ["literal", { nested: ["json-string", ["field", "not-an-alias"]] }] }, records: [{}, {}] }] }, ["literal"]);
  assert.equal(reconstructJsonPack(literal), JSON.stringify(Array.from({ length: 2 }, () => ({ data: { nested: ["json-string", ["field", "not-an-alias"]] } }))));
});

test("oracle bounds aggregate expansion before allocating repeated strings or requoted JSON", () => {
  const large = "x".repeat(1024 * 1024), records = Array.from({ length: 17 }, () => ({}));
  const plain = envelope({ segments: [{ template: { payload: large }, records }] }, []);
  assert.throws(() => reconstructJsonPack(plain), /expanded byte bound before allocation/);
  const quoted = envelope({ segments: [{ template: { payload: ["json-string", { text: large }] }, records }] }, ["json-string"]);
  assert.throws(() => reconstructJsonPack(quoted), /expanded byte bound before allocation/);
  const many = Object.fromEntries(Array.from({ length: 3000 }, (_, i) => [`k${i}`, i]));
  assert.throws(() => reconstructJsonPack(envelope({ segments: [{ template: many, records: [{}, {}, {}, {}, {}] }] }, [])), /expanded depth\/node bound/);
});

test("oracle rejects reconstructed depth and unsafe raw surrogate JSON-string content", () => {
  let template: unknown = ["field", "x"], value: unknown = 0;
  for (let i = 0; i < 35; i++) { template = { child: template }; value = [value]; }
  const view = envelope({ segments: [{ template, records: [{ x: value }, { x: value }] }] }, ["field"]);
  assert.throws(() => reconstructJsonPack(view), /expanded depth\/node bound/);
  const unsafe = '{"segments":[{"template":{"text":["json-string",{"x":"' + String.fromCharCode(0xd800) + '"}]},"records":[{},{}]}]}';
  assert.throws(() => reconstructJsonPack(rawEnvelope(unsafe, ["json-string"])), /UTF-8 safe/);
});

test("many deep disjoint paths cannot exceed the final envelope parser budget", () => {
  let original: unknown = Object.fromEntries(Array.from({ length: 3000 }, (_, i) => [`k${i}`, [{ payload: "x".repeat(1000) }, { payload: "x".repeat(1000) }]]));
  for (let depth = 0; depth < 60; depth++) original = { child: original };
  assert.equal(encodeJsonPack(JSON.stringify(original)), undefined);
});

test("deep repeated schemas complete within a bounded process without recursively requoting subtrees", () => {
  let inner: unknown = { payload: PAYLOAD, revision: 1 };
  for (let depth = 0; depth < 54; depth++) inner = { child: inner };
  const original = JSON.stringify({ records: [{ id: 0, tree: inner }, { id: 1, tree: inner }] });
  // A process cap is necessary: a synchronous exponential stringify cannot be
  // interrupted by a same-thread test timeout. This admitted ~6 KiB source must
  // yield a smaller, independently reconstructible view under modest resources.
  const program = `import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
    const { encodeJsonPack } = await import(${JSON.stringify(new URL("../scripts/observed-output/json-pack/codec.ts", import.meta.url).href)});
    const { assertJsonPackEquivalent } = await import(${JSON.stringify(new URL("./helpers/json-pack-oracle.ts", import.meta.url).href)});
    const original = readFileSync(0, 'utf8'), compact = encodeJsonPack(original);
    assert.ok(compact !== undefined, 'This small admitted deep source must remain compressible');
    assertJsonPackEquivalent(original, compact);
    assert.ok(Buffer.byteLength(compact) < Buffer.byteLength(original));
    process.stdout.write('deep-preservation-pass');`;
  const execution = spawnSync(process.execPath, ["--max-old-space-size=96", "--import", "tsx", "--input-type=module", "-e", program],
    { input: original, encoding: "utf8", timeout: 5000, maxBuffer: 64 * 1024 });
  assert.equal(execution.error, undefined, "Deep encoding must finish before the deadline");
  assert.equal(execution.signal, null, "Deep encoding must stay within the process memory bound");
  assert.equal(execution.status, 0, execution.stderr);
  assert.equal(execution.stdout, "deep-preservation-pass");
});

function encodeUnderResourceCap(original: string, checkAliases: boolean): void {
  assert.ok(Buffer.byteLength(original) < 16 * 1024 * 1024);
  const program = `import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
    const { encodeJsonPack } = await import(${JSON.stringify(new URL("../scripts/observed-output/json-pack/codec.ts", import.meta.url).href)});
    const { assertJsonPackEquivalent } = await import(${JSON.stringify(new URL("./helpers/json-pack-oracle.ts", import.meta.url).href)});
    const original = readFileSync(0, 'utf8'), compact = encodeJsonPack(original);
    if (compact !== undefined) {
      assertJsonPackEquivalent(original, compact);
      assert.ok(Buffer.byteLength(compact) < Buffer.byteLength(original));
      if (${checkAliases}) {
        const view = JSON.parse(compact);
        for (const path of view.arrays) {
          let selected = view.data; for (const key of path) selected = selected[key];
          for (const segment of selected.segments ?? []) for (const record of segment.records ?? [])
            for (const name of Object.keys(record)) assert.ok(name.length <= 96, 'Alias exceeds its metadata bound');
        }
      }
    }
    process.stdout.write('bounded-preservation-pass');`;
  const execution = spawnSync(process.execPath, ["--max-old-space-size=96", "--import", "tsx", "--input-type=module", "-e", program],
    { input: original, encoding: "utf8", timeout: 5000, maxBuffer: 64 * 1024 });
  assert.equal(execution.error, undefined, "Encoding must finish before the deadline");
  assert.equal(execution.signal, null, "Metadata must remain within the process memory bound");
  assert.equal(execution.status, 0, execution.stderr);
  assert.equal(execution.stdout, "bounded-preservation-pass");
}

test("colliding leaf names do not multiply long ancestral keys into unbounded aliases", () => {
  // 24,011 key/value nodes, depth five, and less than 0.3 MiB of source. The
  // distinct vectors prevent equal-value sharing from hiding the collision.
  const ancestor = "K".repeat(65_536);
  const original = JSON.stringify([0, 1].map(id => ({ id,
    [ancestor]: Object.fromEntries(Array.from({ length: 3000 }, (_, index) => [`branch_${index}`, { x: index + id }])),
  })));
  encodeUnderResourceCap(original, true);
});

test("disjoint array paths are budgeted before repeating a long ancestor into metadata", () => {
  // The source has 16,003 nodes and ~5 MiB, while naively serializing the
  // 2,000 selected paths would repeat this 1 MiB name about 2,000 times.
  const ancestor = "P".repeat(1024 * 1024), payload = "x".repeat(1000);
  const original = JSON.stringify({ [ancestor]: Object.fromEntries(Array.from({ length: 2000 }, (_, index) =>
    [`k${index}`, [{ payload }, { payload }]])) });
  encodeUnderResourceCap(original, false);
});
