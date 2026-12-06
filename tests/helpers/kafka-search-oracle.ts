// Independent test-only lexical reconstruction. No production parser, reducer or required-list imports.
import assert from "node:assert/strict";

type Node = { kind: "scalar"; raw: string } | { kind: "array"; items: Node[] } |
  { kind: "object"; entries: { key: string; value: Node }[] };
const TOKEN = /"(?:[^"\\\u0000-\u001f]|\\(?:["\\/bfnrt]|u[\da-fA-F]{4}))*"|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null|[{}\[\]:,]/y;

function parse(text: string): Node {
  JSON.parse(text); // Independent grammar validation; the tree below retains every original lexeme.
  const tokens: string[] = [];
  for (let at = 0; at < text.length;) {
    if (" \t\r\n".includes(text[at]!)) { at++; continue; }
    TOKEN.lastIndex = at;
    const token = TOKEN.exec(text);
    assert.ok(token, `Missing JSON token at ${at}`);
    tokens.push(token[0]); at = TOKEN.lastIndex;
  }
  let at = 0;
  const take = () => { assert.ok(at < tokens.length, "Unexpected token EOF"); return tokens[at++]!; };
  const value = (): Node => {
    const token = take();
    if (token === "{") {
      const entries: { key: string; value: Node }[] = [], names = new Set<string>();
      if (tokens[at] === "}") { at++; return { kind: "object", entries }; }
      for (;;) {
        const key = take(); assert.equal(typeof JSON.parse(key), "string");
        const name = JSON.parse(key) as string;
        assert.ok(!names.has(name), "Duplicate decoded member name"); names.add(name);
        assert.equal(take(), ":"); entries.push({ key, value: value() });
        const next = take(); if (next === "}") break; assert.equal(next, ",");
      }
      return { kind: "object", entries };
    }
    if (token === "[") {
      const items: Node[] = [];
      if (tokens[at] === "]") { at++; return { kind: "array", items }; }
      for (;;) { items.push(value()); const next = take(); if (next === "]") break; assert.equal(next, ","); }
      return { kind: "array", items };
    }
    assert.ok(!["}", "]", ",", ":"].includes(token));
    return { kind: "scalar", raw: token };
  };
  const result = value(); assert.equal(at, tokens.length); return result;
}
function lexical(node: Node): string {
  if (node.kind === "scalar") return node.raw;
  if (node.kind === "array") return `[${node.items.map(lexical).join(",")}]`;
  return `{${node.entries.map(entry => `${entry.key}:${lexical(entry.value)}`).join(",")}}`;
}
const string = (node: Node): boolean => node.kind === "scalar" && typeof JSON.parse(node.raw) === "string";
function members(node: Node): Map<string, Node> {
  assert.ok(node.kind === "object", "Expected named Kafka fields");
  return new Map(node.entries.map(entry => [JSON.parse(entry.key) as string, entry.value]));
}
function address(fields: Map<string, Node>): string {
  return ["partition", "offset"].map(name => {
    const value = fields.get(name);
    assert.ok(value?.kind === "scalar" && /^(?:0|[1-9]\d{0,18})$/.test(value.raw), "Kafka address must remain explicit");
    assert.ok(BigInt(value.raw) <= (name === "partition" ? 2147483647n : 9223372036854775807n));
    return value.raw;
  }).join("/");
}
function inline(field: string, node: Node): boolean {
  return field === "value" ? string(node) : node.kind === "object" && node.entries.every(entry => string(entry.value));
}
function expand(view: Node): Node {
  assert.ok(view.kind === "object", "Expected Kafka matches view");
  assert.deepEqual(view.entries.map(entry => JSON.parse(entry.key)), ["referenceEncoding", "records"]);
  const [encoding, records] = view.entries.map(entry => entry.value);
  assert.ok(encoding?.kind === "scalar" && JSON.parse(encoding.raw) === "sameAs copies the entire same field from the earlier record identified by partition and offset.");
  assert.ok(records?.kind === "array", "Expected named Kafka records");
  // Retain original cells here: an expanded reference must never become an inline target.
  const previous = new Map<string, Map<string, Node>>();
  return { kind: "array", items: records.items.map(row => {
    assert.ok(row.kind === "object", "Kafka records must retain named fields");
    const fields = members(row), identity = address(fields);
    assert.ok(!previous.has(identity), "Duplicate Kafka occurrence address");
    const entries = row.entries.map(entry => {
      const field = JSON.parse(entry.key) as string;
      if (field !== "value" && field !== "headers") {
        assert.ok(entry.value.kind === "scalar", "Only payload/header fields may contain references");
        return entry;
      }
      if (inline(field, entry.value)) return entry;
      const ref = members(entry.value);
      assert.deepEqual([...ref.keys()], ["sameAs"], "Unsupported Kafka field reference");
      const target = members(ref.get("sameAs")!);
      assert.deepEqual([...target.keys()], ["partition", "offset"], "Reference must name both Kafka address fields");
      const original = previous.get(address(target))?.get(field);
      assert.ok(original, "Reference must target an earlier same-field value in this result");
      assert.ok(inline(field, original), "Reference chains are forbidden");
      return { key: entry.key, value: original };
    });
    previous.set(identity, fields);
    return { kind: "object", entries };
  }) };
}
export function reconstructKafkaSearch(text: string): string {
  const document = parse(text);
  assert.equal(document.kind, "object");
  if (document.kind !== "object") throw new Error("unreachable");
  let matches = 0;
  const entries = document.entries.map(entry => {
    if (JSON.parse(entry.key) !== "matches") return entry;
    matches++;
    return { key: entry.key, value: expand(entry.value) };
  });
  assert.equal(matches, 1);
  return lexical({ kind: "object", entries });
}
export function assertKafkaSearchExact(original: string, replacement: string): void {
  assert.equal(reconstructKafkaSearch(replacement), lexical(parse(original)),
    "Kafka reconstruction changed a field lexeme, member/array order, occurrence, identity or scope fact");
}
