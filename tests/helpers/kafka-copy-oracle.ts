// Evidence tooling only. Independent lexer/decoder: no production parser, span or factoring imports.
import assert from "node:assert/strict";

const HEADER = "copy_message: =N repeats the exact same field path from results[index=N] in this block.\n";
type Node = { start: number; end: number } & (
  | { kind: "scalar"; value: unknown }
  | { kind: "reference"; index: number }
  | { kind: "array"; items: Node[] }
  | { kind: "object"; entries: { name: string; value: Node }[] }
);
const field = (node: Node, name: string): Node | undefined => node.kind === "object"
  ? node.entries.find(entry => entry.name === name)?.value : undefined;

function parse(text: string): Node {
  let position = 0;
  const white = (): void => { while (/[ \t\r\n]/.test(text[position] ?? "!")) position++; };
  function quoted(): { start: number; end: number; value: string } {
    const start = position;
    assert.equal(text[position++], '"');
    while (position < text.length) {
      const unit = text[position++];
      if (unit === "\\") position++;
      else if (unit === '"') return { start, end: position, value: JSON.parse(text.slice(start, position)) as string };
    }
    throw new Error("Unterminated quoted token in compact copy result");
  }
  function value(depth: number): Node {
    assert(depth <= 100, "Oracle nesting bound");
    white();
    const start = position, first = text[position];
    if (first === '"') return { kind: "scalar", ...quoted() };
    if (first === "=") {
      position++;
      const index = /^(?:0|[1-9]\d*)/.exec(text.slice(position));
      assert(index, "A reference needs a canonical producer index");
      position += index[0].length;
      const number = Number(index[0]);
      assert(Number.isSafeInteger(number));
      return { kind: "reference", index: number, start, end: position };
    }
    if (first === "[") {
      position++; white();
      const items: Node[] = [];
      if (text[position] !== "]") for (;;) {
        items.push(value(depth + 1)); white();
        if (text[position] === "]") break;
        assert.equal(text[position++], ",", "Array delimiter must survive");
      }
      assert.equal(text[position++], "]");
      return { kind: "array", items, start, end: position };
    }
    if (first === "{") {
      position++; white();
      const entries: { name: string; value: Node }[] = [], names = new Set<string>();
      if (text[position] !== "}") for (;;) {
        white();
        const key = quoted();
        assert(!names.has(key.value), "Duplicate keys are not a valid compact representation");
        names.add(key.value); white();
        assert.equal(text[position++], ":", "Object member delimiter must survive");
        entries.push({ name: key.value, value: value(depth + 1) }); white();
        if (text[position] === "}") break;
        assert.equal(text[position++], ",", "Object member order/separation must survive");
      }
      assert.equal(text[position++], "}");
      return { kind: "object", entries, start, end: position };
    }
    const token = /^(?:true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?)/.exec(text.slice(position));
    assert(token, "Unknown or damaged token in compact copy result");
    position += token[0].length;
    return { kind: "scalar", value: JSON.parse(token[0]), start, end: position };
  }
  const root = value(0); white();
  assert.equal(position, text.length, "The complete compact result must be consumed");
  return root;
}
function hasReference(node: Node): boolean {
  if (node.kind === "reference") return true;
  if (node.kind === "array") return node.items.some(hasReference);
  return node.kind === "object" && node.entries.some(entry => hasReference(entry.value));
}

/** Expand local same-path references while retaining every untouched original character. */
export function reconstructKafkaCopy(compact: string): string {
  assert(compact.startsWith(HEADER), "Missing self-contained copy-reference notation");
  const text = compact.slice(HEADER.length), root = parse(text), results = field(root, "results");
  assert(results?.kind === "array");
  const byIndex = new Map<number, { ordinal: number; operation: Node }>();
  results.items.forEach((operation, ordinal) => {
    const index = field(operation, "index");
    assert(index?.kind === "scalar" && typeof index.value === "number" && Number.isSafeInteger(index.value) && index.value >= 0);
    assert(!byIndex.has(index.value), "Each producer operation identity must occur once");
    byIndex.set(index.value, { ordinal, operation });
  });
  const replacements: { start: number; end: number; original: string }[] = [];
  function visit(node: Node, path: (string | number)[]): void {
    if (node.kind === "reference") {
      assert(path[0] === "results" && typeof path[1] === "number" && path[2] === "result");
      const suffix = path.slice(3);
      assert(["message", "message.value", "message.headers", "warnings", "provenance_headers"].includes(suffix.join(".")),
        "Only the declared value paths may contain reference markers");
      const target = byIndex.get(node.index);
      assert(target && target.ordinal < path[1], "References must resolve within this block to an earlier operation");
      let original = field(target.operation, "result");
      for (const key of suffix) {
        assert(original && typeof key === "string");
        original = field(original, key);
      }
      assert(original, "The referenced field must be present, not invented from a missing value");
      assert(!hasReference(original), "Reference targets must be fully inline, without chains");
      replacements.push({ start: node.start, end: node.end, original: text.slice(original.start, original.end) });
    } else if (node.kind === "array") node.items.forEach((item, index) => visit(item, [...path, index]));
    else if (node.kind === "object") for (const entry of node.entries) visit(entry.value, [...path, entry.name]);
  }
  visit(root, []);
  assert(replacements.length > 0, "A compact copy view must actually share a value");
  replacements.sort((a, b) => a.start - b.start);
  let cursor = 0, original = "";
  for (const replacement of replacements) {
    assert(replacement.start >= cursor, "Reference spans cannot overlap");
    original += text.slice(cursor, replacement.start) + replacement.original;
    cursor = replacement.end;
  }
  original += text.slice(cursor);
  JSON.parse(original); // Reconstructed syntax must independently be ordinary complete JSON.
  return original;
}

/** Exported for installed-host evidence scripts, never packaged as a production API. */
export function assertCopyEquivalent(original: string, compact: string): void {
  assert(reconstructKafkaCopy(compact) === original,
    "Independent expansion must reproduce all original bytes, lexemes, keys, occurrence/member order and whitespace");
}
