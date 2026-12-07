// Independent evidence oracle for lean-named-fields/1. No encoder, production
// parser, renderer, schema constants or decoder imports. Only JSON whitespace
// outside quoted tokens may differ from the admitted source.
import assert from "node:assert/strict";

type Atom = { type: "atom"; token: string };
type List = { type: "list"; items: Node[] };
type Member = { token: string; name: string; value: Node };
type ObjectNode = { type: "object"; members: Member[] };
type Node = Atom | List | ObjectNode;
type Field = { token: string; name: string; children?: Field[]; leaf?: number };
type Location = (string | number)[];
const MAX_BYTES = 16 * 1024 * 1024;
const MAX_NODES = 200_000;

/** Read JSON tokens independently; numeric and escaped string lexemes never round-trip through values. */
function parse(text: string): Node {
  assert.ok(Buffer.byteLength(text, "utf8") <= MAX_BYTES, "Oracle input byte bound");
  const token = /"(?:[^"\\\u0000-\u001f]|\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4}))*"|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null|[{}\[\]:,]/y;
  let cursor = 0, nodes = 0;
  const white = (): void => { while (cursor < text.length && /[ \t\r\n]/.test(text[cursor]!)) cursor++; };
  const read = (): string => {
    white(); token.lastIndex = cursor;
    const next = token.exec(text); assert.ok(next, `Invalid JSON token at ${cursor}`);
    cursor = token.lastIndex; return next[0];
  };
  function value(depth: number): Node {
    assert.ok(depth <= 160 && ++nodes <= MAX_NODES, "Oracle JSON depth/node bound");
    const next = read();
    if (next === "{") {
      const members: Member[] = [], names = new Set<string>(); white();
      if (text[cursor] === "}") { cursor++; return { type: "object", members }; }
      for (;;) {
        const key = read(); assert.ok(key.startsWith('"'), "Expected a quoted member name");
        assert.ok(++nodes <= MAX_NODES, "Oracle JSON node bound");
        const name = JSON.parse(key) as string;
        assert.ok(!names.has(name), "Duplicate decoded member name"); names.add(name);
        assert.equal(read(), ":"); members.push({ token: key, name, value: value(depth + 1) });
        const delimiter = read(); if (delimiter === "}") break; assert.equal(delimiter, ",");
      }
      return { type: "object", members };
    }
    if (next === "[") {
      const items: Node[] = []; white();
      if (text[cursor] === "]") { cursor++; return { type: "list", items }; }
      for (;;) { items.push(value(depth + 1)); const delimiter = read(); if (delimiter === "]") break; assert.equal(delimiter, ","); }
      return { type: "list", items };
    }
    assert.ok(!["}", "]", ",", ":"].includes(next), "Expected a JSON value");
    return { type: "atom", token: next };
  }
  const result = value(0); white(); assert.equal(cursor, text.length, "Trailing JSON content"); return result;
}

function object(node: Node | undefined): ObjectNode {
  assert.ok(node?.type === "object", "Expected named object"); return node;
}
function array(node: Node | undefined): List {
  assert.ok(node?.type === "list", "Expected ordered array"); return node;
}
function text(node: Node | undefined): string {
  assert.ok(node?.type === "atom" && node.token.startsWith('"'), "Expected a quoted string");
  return JSON.parse(node.token) as string;
}
function metadata(node: Node, names: string[]): Map<string, Node> {
  const members = object(node).members;
  assert.deepEqual(members.map(member => member.token), names.map(name => JSON.stringify(name)), "Exact metadata fields/order");
  return new Map(members.map(member => [member.name, member.value]));
}

/** Emit every original token verbatim. The byte cap also bounds adversarial group expansion. */
function lexical(root: Node): string {
  const chunks: string[] = []; let bytes = 0, count = 0;
  const add = (part: string): void => {
    bytes += Buffer.byteLength(part, "utf8"); assert.ok(bytes <= MAX_BYTES, "Oracle expanded byte bound"); chunks.push(part);
  };
  function visit(node: Node): void {
    assert.ok(++count <= MAX_NODES, "Oracle expanded node bound");
    if (node.type === "atom") { add(node.token); return; }
    if (node.type === "list") {
      add("["); node.items.forEach((item, index) => { if (index) add(","); visit(item); }); add("]"); return;
    }
    add("{"); node.members.forEach((member, index) => { if (index) add(","); add(member.token); add(":"); visit(member.value); }); add("}");
  }
  visit(root); return chunks.join("");
}

function schema(node: Node, nextLeaf: { value: number }): Field[] {
  const items = array(node).items; assert.ok(items.length > 0, "A field schema cannot be empty");
  const names = new Set<string>();
  return items.map(item => {
    const pair = item.type === "list" ? item.items : undefined;
    if (pair) assert.equal(pair.length, 2, "An object field declares exactly its key and child schema");
    const key = pair ? pair[0]! : item;
    const name = text(key); assert.ok(key.type === "atom");
    assert.ok(!names.has(name), "Duplicate schema member"); names.add(name);
    return pair ? { token: key.token, name, children: schema(pair[1]!, nextLeaf) }
      : { token: key.token, name, leaf: nextLeaf.value++ };
  });
}

function leaves(node: Node, fields: Field[], result = new Map<number, Node>(), root = true): Map<number, Node> {
  const members = object(node).members;
  assert.ok(root || members.length > 0, "An empty structural branch is not a declared original leaf");
  let previous = -1;
  for (const member of members) {
    const index = fields.findIndex(field => field.name === member.name);
    assert.ok(index > previous, "Partial fields must be a schema subsequence, without extra members"); previous = index;
    const field = fields[index]!; assert.equal(member.token, field.token, "Original member-name lexeme changed");
    if (field.children) leaves(member.value, field.children, result, false);
    else {
      assert.ok(member.value.type !== "object" || member.value.members.length === 0, "A nonempty object needs a nested field schema");
      assert.ok(field.leaf !== undefined && !result.has(field.leaf), "Repeated field provenance"); result.set(field.leaf, member.value);
    }
  }
  return result;
}

function expand(node: Node, budget: { nodes: number }): Node {
  const segments = array(metadata(node, ["segments"]).get("segments")).items;
  assert.ok(segments.length > 0, "A transformed array needs segments");
  const items: Node[] = []; let groups = 0;
  for (const segment of segments) {
    const members = object(segment).members;
    if (members.length === 1 && members[0]!.name === "literal") {
      const literal = array(metadata(segment, ["literal"]).get("literal")).items;
      assert.ok(literal.length > 0, "Empty literal segments are not admitted"); items.push(...literal); continue;
    }
    const group = metadata(segment, ["fields", "common", "records"]), nextLeaf = { value: 0 };
    const fields = schema(group.get("fields")!, nextLeaf), common = leaves(group.get("common")!, fields);
    const records = array(group.get("records")).items;
    assert.ok(common.size > 0 && records.length >= 2, "A group shares at least one field across explicit occurrences"); groups++;
    for (const occurrence of records) {
      const difference = leaves(occurrence, fields);
      for (let leaf = 0; leaf < nextLeaf.value; leaf++)
        assert.notEqual(common.has(leaf), difference.has(leaf), "Each original leaf has exactly one common or occurrence source");
      function restore(part: Field[]): ObjectNode {
        assert.ok(++budget.nodes <= MAX_NODES, "Oracle expanded node bound");
        return { type: "object", members: part.map(field => {
          assert.ok(++budget.nodes <= MAX_NODES, "Oracle expanded node bound");
          return { token: field.token, name: field.name, value: field.children ? restore(field.children)
            : (common.get(field.leaf!) ?? difference.get(field.leaf!))! };
        }) };
      }
      items.push(restore(fields));
    }
  }
  assert.ok(groups > 0, "A transformed array must contain a real shared group");
  return { type: "list", items };
}

function location(node: Node): Location {
  return array(node).items.map(part => {
    if (part.type === "atom" && part.token.startsWith('"')) return text(part);
    assert.ok(part.type === "atom" && /^(?:0|[1-9]\d*)$/.test(part.token), "Canonical nonnegative array index required");
    const index = Number(part.token); assert.ok(Number.isSafeInteger(index), "Safe array path index required"); return index;
  });
}
function at(root: Node, path: Location): Node {
  let node = root;
  for (const part of path) {
    if (typeof part === "number") {
      const items = array(node).items; assert.ok(part < items.length, "Array path outside the document"); node = items[part]!;
    } else {
      const member = object(node).members.find(entry => entry.name === part); assert.ok(member, "Missing named path"); node = member.value;
    }
  }
  return node;
}

export function reconstructNamedFields(compact: string): string {
  const envelope = metadata(parse(compact), ["format", "rule", "arrays", "data"]);
  assert.equal(text(envelope.get("format")), "lean-named-fields/1", "Unknown named-field grammar");
  assert.equal(text(envelope.get("rule")), "Each record combines common with its named fields recursively. fields gives original key order; concatenate segments in order. Literal items stay unchanged.", "Unknown reconstruction rule");
  const paths = array(envelope.get("arrays")).items.map(location), data = envelope.get("data")!;
  assert.ok(paths.length > 0, "Missing transformed array locations");
  for (let index = 0; index < paths.length; index++) for (let other = 0; other < index; other++) {
    const a = paths[index]!, b = paths[other]!;
    assert.ok(!a.slice(0, Math.min(a.length, b.length)).every((part, offset) => part === b[offset]), "Paths must be unique and disjoint");
  }
  const replacements = new Map<Node, Node>(), budget = { nodes: 0 };
  for (const path of paths) { const node = at(data, path); replacements.set(node, expand(node, budget)); }
  function restore(node: Node): Node {
    const replacement = replacements.get(node); if (replacement) return replacement;
    if (node.type === "list") return { type: "list", items: node.items.map(restore) };
    if (node.type === "object") return { type: "object", members: node.members.map(member => ({ ...member, value: restore(member.value) })) };
    return node;
  }
  return lexical(restore(data));
}

export function assertNamedFieldsEquivalent(original: string, compact: string): void {
  assert.equal(reconstructNamedFields(compact), lexical(parse(original)),
    "Named fields changed a lexeme, key order, field presence/type, occurrence, source or relationship");
}
