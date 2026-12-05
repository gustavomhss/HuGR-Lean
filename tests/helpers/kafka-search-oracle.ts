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
function expand(table: Node): Node {
  assert.equal(table.kind, "object", "Expected Kafka matches table");
  if (table.kind !== "object") throw new Error("unreachable");
  assert.deepEqual(table.entries.map(entry => JSON.parse(entry.key)), ["cellEncoding", "columns", "rows"]);
  const [encoding, columns, rows] = table.entries.map(entry => entry.value);
  assert.equal(columns?.kind, "array"); assert.equal(rows?.kind, "array");
  assert.ok(encoding?.kind === "scalar" && JSON.parse(encoding.raw) === "Each row is one distinct returned record. Match cells to columns in order; never swap offset and partition. [] copies the previous row's exact value in that column, including payloads; it is not empty or missing.");
  if (columns?.kind !== "array" || rows?.kind !== "array") throw new Error("unreachable");
  const keys = columns.items.map(column => {
    assert.ok(column.kind === "scalar" && typeof JSON.parse(column.raw) === "string");
    return column.raw;
  });
  assert.equal(new Set(keys.map(key => JSON.parse(key))).size, keys.length);
  let previous: Node[] | undefined;
  return { kind: "array", items: rows.items.map(row => {
    assert.ok(row.kind === "array" && row.items.length === keys.length, "Row/column arity changed");
    const values = row.items.map((cell, column): Node => {
      if (cell.kind !== "array") return cell;
      assert.equal(cell.items.length, 0, "Unsupported array-valued Kafka cell");
      assert.ok(!["partition", "offset", "timestamp"].includes(JSON.parse(keys[column]!)), "Identity must remain explicit");
      assert.ok(previous?.[column], "Repeat has no prior value in this column");
      return previous[column]!;
    });
    previous = values;
    return { kind: "object", entries: keys.map((key, column) => ({ key, value: values[column]! })) };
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
