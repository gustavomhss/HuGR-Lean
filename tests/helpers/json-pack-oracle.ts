// Independent lean-json-pack/1 evidence oracle; no encoder/parser/decoder imports.
// Donor: this MIT repository, e67de6d67e331b7f9381620e001c31297f9483ca,
// tests/helpers/named-fields-oracle.ts. Adaptation: strict typed template grammar,
// lexical joins/JSON strings, symmetric aliases, and aggregate expansion budgets.
import assert from "node:assert/strict";

type Atom = { type: "atom"; token: string };
type List = { type: "list"; items: Node[] };
type Member = { token: string; name: string; value: Node };
type ObjectNode = { type: "object"; members: Member[] };
type Node = Atom | List | ObjectNode;
type Location = (string | number)[];
type Group = { template: ObjectNode; records: Map<string, Node>[] };
type Segment = { literal: Node[] } | Group;
type Selection = { strings: List } | { segments: Segment[] };
const MAX_BYTES = 16 * 1024 * 1024, MAX_NODES = 25_000, MAX_DEPTH = 64;
const bytes = (value: string): number => Buffer.byteLength(value, "utf8");

/** Lexer/AST retain key/scalar tokens, including large numbers and escape spellings. */
function parse(input: string): Node {
  assert.ok(bytes(input) <= MAX_BYTES, "JSON pack oracle input byte bound");
  const pattern = /"(?:[^"\\\u0000-\u001f]|\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4}))*"|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null|[{}\[\]:,]/y;
  let cursor = 0, nodes = 0;
  const white = (): void => { while (cursor < input.length && /[ \t\r\n]/.test(input[cursor]!)) cursor++; };
  const read = (): string => {
    white(); pattern.lastIndex = cursor; const match = pattern.exec(input);
    assert.ok(match, `Invalid JSON token at ${cursor}`); cursor = pattern.lastIndex; return match[0];
  };
  function value(depth: number): Node {
    assert.ok(depth <= MAX_DEPTH && ++nodes <= MAX_NODES, "JSON pack oracle input depth/node bound");
    const token = read();
    if (token === "{") {
      const members: Member[] = [], names = new Set<string>(); white();
      if (input[cursor] === "}") { cursor++; return { type: "object", members }; }
      for (;;) {
        const key = read(); assert.ok(key.startsWith('"'), "Expected a member name");
        assert.ok(++nodes <= MAX_NODES, "JSON pack oracle input node bound");
        const name = JSON.parse(key) as string;
        assert.ok(!names.has(name), "Duplicate decoded member name"); names.add(name);
        assert.equal(read(), ":"); members.push({ token: key, name, value: value(depth + 1) });
        const end = read(); if (end === "}") break; assert.equal(end, ",");
      }
      return { type: "object", members };
    }
    if (token === "[") {
      const items: Node[] = []; white();
      if (input[cursor] === "]") { cursor++; return { type: "list", items }; }
      for (;;) { items.push(value(depth + 1)); const end = read(); if (end === "]") break; assert.equal(end, ","); }
      return { type: "list", items };
    }
    assert.ok(!["}", "]", ",", ":"].includes(token), "Expected a JSON value");
    return { type: "atom", token };
  }
  const root = value(0); white(); assert.equal(cursor, input.length, "Trailing JSON content"); return root;
}
function object(node: Node | undefined): ObjectNode {
  assert.ok(node?.type === "object", "Expected a named object"); return node;
}
function array(node: Node | undefined): List {
  assert.ok(node?.type === "list", "Expected an ordered array"); return node;
}
function string(node: Node | undefined): Atom {
  assert.ok(node?.type === "atom" && node.token.startsWith('"'), "Expected a literal JSON string"); return node;
}
function canonical(node: Node | undefined): string {
  const token = string(node).token, value = JSON.parse(token) as string;
  assert.equal(token, JSON.stringify(value), "Canonical metadata string required"); return value;
}
function metadata(node: Node, keys: string[]): Map<string, Node> {
  const members = object(node).members;
  assert.deepEqual(members.map(member => member.token), keys.map(key => JSON.stringify(key)), "Exact metadata fields/order required");
  return new Map(members.map(member => [member.name, member.value]));
}

/** Reserve every emitted byte/key/value before constructing its replacement. */
class Budget {
  nodes = 0; bytes = 0;
  add(size: number, count: number, depth: number): void {
    this.bytes += size; this.nodes += count;
    assert.ok(this.bytes <= MAX_BYTES, "JSON pack oracle expanded byte bound before allocation");
    assert.ok(this.nodes <= MAX_NODES && depth <= MAX_DEPTH, "JSON pack oracle expanded depth/node bound");
  }
}
function startObject(node: ObjectNode, budget: Budget, depth: number): void {
  budget.add(2 + Math.max(0, node.members.length - 1), 1, depth);
  for (const member of node.members) budget.add(bytes(member.token) + 1, 1, depth);
}
function startList(length: number, budget: Budget, depth: number): void {
  budget.add(2 + Math.max(0, length - 1), 1, depth);
}
function opaque(node: Node, budget: Budget, depth: number): Node {
  if (node.type === "atom") budget.add(bytes(node.token), 1, depth);
  else if (node.type === "list") { startList(node.items.length, budget, depth); for (const item of node.items) opaque(item, budget, depth + 1); }
  else { startObject(node, budget, depth); for (const member of node.members) opaque(member.value, budget, depth + 1); }
  return node;
}
function chunks(node: Node, parts: string[] = []): string[] {
  if (node.type === "atom") parts.push(node.token);
  else if (node.type === "list") {
    parts.push("["); node.items.forEach((item, index) => { if (index) parts.push(","); chunks(item, parts); }); parts.push("]");
  } else {
    parts.push("{"); node.members.forEach((member, index) => {
      if (index) parts.push(","); parts.push(member.token, ":"); chunks(member.value, parts);
    }); parts.push("}");
  }
  return parts;
}
/** Exact JSON.stringify string-body size, with a UTF-8 roundtrip guard, without creating that quoted string. */
function quotedBodySize(text: string): number {
  let size = 0;
  for (let index = 0; index < text.length; index++) {
    const code = text.charCodeAt(index);
    if (code === 34 || code === 92 || [8, 9, 10, 12, 13].includes(code)) size += 2;
    else if (code < 32) size += 6;
    else if (code < 128) size++;
    else if (code < 2048) size += 2;
    else if (code >= 0xd800 && code <= 0xdbff) {
      const low = text.charCodeAt(++index);
      assert.ok(low >= 0xdc00 && low <= 0xdfff, "JSON-string expanded text must be UTF-8 safe"); size += 4;
    } else { assert.ok(code < 0xdc00 || code > 0xdfff, "JSON-string expanded text must be UTF-8 safe"); size += 3; }
  }
  return size;
}

const ORDER = ["field", "literal", "json-string", "join", "strings"] as const;
type Operator = typeof ORDER[number];
function operator(node: List): Operator {
  const name = canonical(node.items[0]); assert.ok(ORDER.some(item => item === name), "Unknown template opcode"); return name as Operator;
}
function inspect(node: Node, aliases: Set<string>, operators: Set<Operator>, jsonDepth = 0): void {
  if (node.type === "object") { for (const member of node.members) inspect(member.value, aliases, operators, jsonDepth); return; }
  if (node.type !== "list") return;
  const op = operator(node); operators.add(op);
  const [, a, b, c] = node.items;
  assert.equal(node.items.length, op === "join" || op === "strings" ? 4 : 2, "Opcode arity");
  if (op === "literal") return;
  if (op === "field") { const alias = canonical(a); assert.ok(alias.length > 0, "Empty field alias"); aliases.add(alias); return; }
  if (op === "json-string") {
    assert.equal(jsonDepth, 0, "Nested json-string is not admitted"); inspect(a!, aliases, operators, 1); return;
  }
  string(a); string(c);
  if (op === "join") {
    const field = array(b); assert.equal(operator(field), "field", "Join needs a direct field opcode"); inspect(field, aliases, operators, jsonDepth);
  } else {
    const slots = array(b).items;
    assert.ok(slots.length >= 2 && slots.length <= 1024, "Strings needs 2..1024 literal slots"); slots.forEach(string);
  }
}
function joined(prefix: Node, slot: Node, suffix: Node, budget: Budget, depth: number): Atom {
  const parts = [prefix, slot, suffix].map(node => string(node).token);
  budget.add(parts.reduce((sum, part) => sum + bytes(part), 0) - 4, 1, depth);
  const token = '"' + parts.map(part => part.slice(1, -1)).join("") + '"';
  string(parse(token)); return { type: "atom", token };
}
function instantiate(node: Node, record: Map<string, Node>, budget: Budget, depth: number): Node {
  if (node.type === "object") {
    startObject(node, budget, depth);
    return { type: "object", members: node.members.map(member => ({ ...member, value: instantiate(member.value, record, budget, depth + 1) })) };
  }
  if (node.type !== "list") return opaque(node, budget, depth);
  const op = operator(node), [, a, b, c] = node.items;
  if (op === "literal") return opaque(a!, budget, depth);
  if (op === "field") { const value = record.get(canonical(a)); assert.ok(value, "Missing record alias"); return opaque(value, budget, depth); }
  if (op === "join") {
    const alias = canonical(array(b).items[1]), value = record.get(alias); assert.ok(value, "Missing joined alias");
    return joined(a!, value, c!, budget, depth);
  }
  if (op === "strings") {
    const slots = array(b).items; startList(slots.length, budget, depth);
    return { type: "list", items: slots.map(slot => joined(a!, slot, c!, budget, depth + 1)) };
  }
  const inner = instantiate(a!, record, new Budget(), 0);
  assert.ok(inner.type === "object" || inner.type === "list", "JSON-string must expand to an object or array");
  const parts = chunks(inner), length = 2 + parts.reduce((sum, part) => sum + quotedBodySize(part), 0);
  budget.add(length, 1, depth);
  return { type: "atom", token: JSON.stringify(parts.join("")) };
}
function select(node: Node, operators: Set<Operator>): Selection {
  if (node.type === "list") {
    assert.equal(operator(node), "strings", "Declared array needs strings or segments"); inspect(node, new Set(), operators); return { strings: node };
  }
  const segments = array(metadata(node, ["segments"]).get("segments")).items;
  assert.ok(segments.length > 0, "Missing array segments"); let groups = 0;
  const parsed = segments.map((segment): Segment => {
    if (object(segment).members[0]?.name === "literal") {
      const items = array(metadata(segment, ["literal"]).get("literal")).items;
      assert.ok(items.length > 0, "Empty literal segment"); return { literal: items };
    }
    const fields = metadata(segment, ["template", "records"]), template = object(fields.get("template"));
    assert.ok(template.members.length > 0, "Empty group template");
    const aliases = new Set<string>(); inspect(template, aliases, operators);
    const expected = [...aliases], records = array(fields.get("records")).items;
    assert.ok(records.length >= 2, "A group needs two occurrences"); groups++;
    return { template, records: records.map(record => metadata(record, expected)) };
  });
  assert.ok(groups > 0, "Segments require a transformed group"); return { segments: parsed };
}
function expand(selection: Selection, budget: Budget, depth: number): Node {
  if ("strings" in selection) return instantiate(selection.strings, new Map(), budget, depth);
  const count = selection.segments.reduce((sum, segment) => sum + ("literal" in segment ? segment.literal.length : segment.records.length), 0);
  startList(count, budget, depth); const items: Node[] = [];
  for (const segment of selection.segments) {
    if ("literal" in segment) for (const item of segment.literal) items.push(opaque(item, budget, depth + 1));
    else for (const record of segment.records) items.push(instantiate(segment.template, record, budget, depth + 1));
  }
  return { type: "list", items };
}
function location(node: Node): Location {
  return array(node).items.map(part => {
    if (part.type === "atom" && part.token.startsWith('"')) return JSON.parse(part.token) as string;
    assert.ok(part.type === "atom" && /^(?:0|[1-9]\d*)$/.test(part.token), "Canonical nonnegative path index required");
    const index = Number(part.token); assert.ok(Number.isSafeInteger(index), "Safe path index required"); return index;
  });
}
function at(root: Node, path: Location): Node {
  let node = root;
  for (const key of path) {
    if (typeof key === "number") { const item = array(node).items[key]; assert.ok(item, "Array path outside document"); node = item; }
    else { const member = object(node).members.find(item => item.name === key); assert.ok(member, "Missing named path"); node = member.value; }
  }
  return node;
}
/** Frozen independently; a missing/extra opcode explanation is a malformed view. */
function rule(operators: Set<Operator>, groups: boolean): string {
  if (!groups) return "At arrays paths, [strings,p,slots,s] is an ordered array of strings. Join raw JSON-string interiors p+each slot+s and quote. Other data remains literal.";
  const descriptions = {
    field: "[field,name] inserts its literal value from the current record.",
    literal: "[literal,x] inserts opaque x.",
    "json-string": "[json-string,t] JSON-quotes the expanded object or array text t.",
    join: "[join,p,[field,name],s] joins raw JSON-string interiors p+field+s and quotes.",
    strings: "[strings,p,slots,s] joins raw JSON-string interiors p+each slot+s and quotes each into an ordered array.",
  };
  return ["Expand each declared array; concatenate its segments in order when present. Instantiate template for each ordered record.",
    ...ORDER.filter(op => operators.has(op)).map(op => descriptions[op]),
    "Other template nodes retain JSON structure, scalars and key order. Record values stay literal; occurrences remain distinct."].join(" ");
}

export function reconstructJsonPack(compact: string): string {
  const envelope = metadata(parse(compact), ["format", "rule", "arrays", "data"]);
  assert.equal(canonical(envelope.get("format")), "lean-json-pack/1", "Unknown JSON pack grammar");
  const data = envelope.get("data")!, paths = array(envelope.get("arrays")).items.map(location);
  assert.ok(paths.length > 0, "Missing transformed locations");
  for (let i = 0; i < paths.length; i++) for (let j = 0; j < i; j++) {
    const a = paths[i]!, b = paths[j]!;
    assert.ok(!a.slice(0, Math.min(a.length, b.length)).every((key, offset) => key === b[offset]), "Paths must be unique and disjoint");
  }
  const operators = new Set<Operator>(), selections = new Map<Node, Selection>(); let groups = false;
  for (const path of paths) {
    const node = at(data, path), selection = select(node, operators); selections.set(node, selection); groups ||= "segments" in selection;
  }
  assert.equal(canonical(envelope.get("rule")), rule(operators, groups), "Rule must describe exactly the used operators");
  const budget = new Budget();
  function restore(node: Node, depth: number): Node {
    const selection = selections.get(node); if (selection) return expand(selection, budget, depth);
    if (node.type === "atom") return opaque(node, budget, depth);
    if (node.type === "list") { startList(node.items.length, budget, depth); return { type: "list", items: node.items.map(item => restore(item, depth + 1)) }; }
    startObject(node, budget, depth);
    return { type: "object", members: node.members.map(member => ({ ...member, value: restore(member.value, depth + 1) })) };
  }
  return chunks(restore(data, 0)).join("");
}

export function assertJsonPackEquivalent(original: string, compact: string): void {
  assert.equal(reconstructJsonPack(compact), chunks(parse(original)).join(""),
    "JSON pack changed a lexeme, key order, field presence/type, occurrence, source or relationship");
}
