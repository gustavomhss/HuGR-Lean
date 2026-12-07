// Independent lexical reconstruction for the offline local-group grammar.
// No encoder, production parser, reducer, constants or required-span imports.
import assert from "node:assert/strict";

type Node = { kind: "scalar"; raw: string } | { kind: "array"; items: Node[] } |
  { kind: "object"; entries: { key: string; value: Node }[] };
type ObjectNode = Extract<Node, { kind: "object" }>;
const TOKEN = /"(?:[^"\\\u0000-\u001f]|\\(?:["\\/bfnrt]|u[\da-fA-F]{4}))*"|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null|[{}\[\]:,]/y;
const PAYLOAD = new Set(["value", "headers", "value_bytes", "format", "encoding", "truncated"]);
const REQUIRED = ["partition", "offset", "timestamp", "key", "encoding", "format", "truncated", "value", "value_bytes"];

function parse(text: string): Node {
  const tokens: string[] = [];
  for (let at = 0; at < text.length;) {
    if (" \t\r\n".includes(text[at]!)) { at++; continue; }
    TOKEN.lastIndex = at;
    const token = TOKEN.exec(text); assert.ok(token, `Missing JSON token at ${at}`);
    tokens.push(token[0]); at = TOKEN.lastIndex;
  }
  let at = 0;
  const take = (): string => { assert.ok(at < tokens.length, "Unexpected token EOF"); return tokens[at++]!; };
  const value = (): Node => {
    const token = take();
    if (token === "{") {
      const entries: ObjectNode["entries"] = [], names = new Set<string>();
      if (tokens[at] === "}") { at++; return { kind: "object", entries }; }
      for (;;) {
        const key = take(); assert.ok(key.startsWith('"'), "Object key must be a string");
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
    assert.ok(!["}", "]", ",", ":"].includes(token), "Expected JSON scalar");
    return { kind: "scalar", raw: token };
  };
  const result = value(); assert.equal(at, tokens.length); return result;
}
function lexical(node: Node): string {
  if (node.kind === "scalar") return node.raw;
  if (node.kind === "array") return `[${node.items.map(lexical).join(",")}]`;
  return `{${node.entries.map(entry => `${entry.key}:${lexical(entry.value)}`).join(",")}}`;
}
function object(node: Node | undefined): ObjectNode {
  assert.ok(node?.kind === "object", "Expected named object"); return node;
}
function members(node: Node): Map<string, Node> {
  return new Map(object(node).entries.map(entry => [JSON.parse(entry.key) as string, entry.value]));
}
function string(node: Node | undefined): string {
  assert.ok(node?.kind === "scalar" && node.raw.startsWith('"'), "Expected literal string");
  return JSON.parse(node.raw) as string;
}
function decimal(node: Node | undefined, maximum: bigint): string {
  assert.ok(node?.kind === "scalar" && /^(?:0|[1-9]\d*)$/.test(node.raw), "Expected explicit decimal identity/count");
  assert.ok(BigInt(node.raw) <= maximum); return node.raw;
}
function validateRecord(node: ObjectNode, keys: string[], identities: Set<string>): void {
  assert.deepEqual(node.entries.map(entry => entry.key), keys, "Original key lexemes/member order must be explicit");
  const fields = members(node);
  const identity = decimal(fields.get("partition"), 2147483647n) + "/" + decimal(fields.get("offset"), 9223372036854775807n);
  assert.ok(!identities.has(identity), "Duplicate occurrence identity"); identities.add(identity);
  string(fields.get("timestamp")); string(fields.get("key"));
  assert.equal(string(fields.get("encoding")), "utf8"); assert.ok(["text", "json"].includes(string(fields.get("format"))));
  const truncated = fields.get("truncated"); assert.ok(truncated?.kind === "scalar" && truncated.raw === "false");
  const body = string(fields.get("value"));
  assert.equal(BigInt(decimal(fields.get("value_bytes"), 1048576n)), BigInt(Buffer.byteLength(body, "utf8")));
  if (fields.has("headers")) for (const entry of object(fields.get("headers")).entries) string(entry.value);
}
function expand(view: Node): Node {
  const wrapper = object(view);
  assert.deepEqual(wrapper.entries.map(entry => entry.key), ['"groupEncoding"', '"recordFields"', '"items"']);
  const fields = members(view);
  assert.equal(string(fields.get("groupEncoding")), "Expand items in order. A shared group gives the same payload fields to every listed record; other items are complete records. Restore each record in recordFields order.");
  const schema = fields.get("recordFields"), items = fields.get("items");
  assert.ok(schema?.kind === "array" && items?.kind === "array");
  const names = schema.items.map(string), keys = schema.items.map(item => { assert.ok(item.kind === "scalar"); return item.raw; });
  assert.equal(new Set(names).size, names.length, "Repeated schema field");
  assert.ok(REQUIRED.every(name => names.includes(name)) && names.every(name => REQUIRED.includes(name) || name === "headers"));
  const sharedKeys = keys.filter((_, index) => PAYLOAD.has(names[index]!)), recordKeys = keys.filter((_, index) => !PAYLOAD.has(names[index]!));
  const expanded: Node[] = [], identities = new Set<string>();
  for (const item of items.items) {
    const row = object(item), values = members(row);
    if (values.has("shared") || values.has("records")) {
      assert.deepEqual(row.entries.map(entry => entry.key), ['"shared"', '"records"'], "Only one-level shared groups are allowed");
      const shared = object(values.get("shared")), records = values.get("records");
      assert.deepEqual(shared.entries.map(entry => entry.key), sharedKeys, "Share the complete payload tuple, never identities or defaults");
      assert.ok(records?.kind === "array" && records.items.length >= 2, "A group needs two or more explicit occurrences");
      for (const occurrence of records.items) {
        const record = object(occurrence);
        assert.deepEqual(record.entries.map(entry => entry.key), recordKeys, "No overrides, nested groups or omitted identities");
        const union = new Map([...shared.entries, ...record.entries].map(entry => [entry.key, entry.value]));
        const restored: ObjectNode = { kind: "object", entries: keys.map(key => ({ key, value: union.get(key)! })) };
        validateRecord(restored, keys, identities); expanded.push(restored);
      }
    } else {
      validateRecord(row, keys, identities); expanded.push(row);
    }
  }
  return { kind: "array", items: expanded };
}
export function reconstructKafkaLocalGroups(text: string): string {
  const root = object(parse(text)); let matches = 0;
  const entries = root.entries.map(entry => {
    if (JSON.parse(entry.key) !== "matches") return entry;
    matches++; return { key: entry.key, value: expand(entry.value) };
  });
  assert.equal(matches, 1); return lexical({ kind: "object", entries });
}
export function assertKafkaLocalGroupsExact(original: string, replacement: string): void {
  assert.equal(reconstructKafkaLocalGroups(replacement), lexical(parse(original)),
    "Local groups changed a lexical field, occurrence multiplicity/order, identity, payload or scope fact");
}
