/**
 * Offline grammar only; no native admission, model-quality or promotion claim.
 * Donor: this MIT repository at e67de6d67e331b7f9381620e001c31297f9483ca,
 * scripts/observed-output/named-fields/syntax.ts. Changes: nominal templates,
 * typed canonical JSON strings, lexical joins, and operator-specific rules.
 *
 * Envelope, in order: {format,rule,arrays,data}. Unique, disjoint arrays paths
 * contain decoded object names or canonical nonnegative array positions. Only
 * those data locations are encoded. Each is a strings opcode or {segments:[...]};
 * segments are {literal:[original items]} or {template:object,records:[objects]}.
 * A literal segment has >=1 item; a group has >=2 ordered records. Template root
 * is a nonempty object; its original key lexemes and order remain unchanged.
 *
 * Objects/scalars in templates retain their structure/lexemes. Arrays are typed:
 * [field,alias]       inserts that record's opaque literal value.
 * [literal,value]     inserts any opaque JSON value.
 * [json-string,t]     expands t to compact object/array JSON, then JSON-quotes it.
 * [join,p,field,s]     joins raw string-token interiors p + field value + s.
 * [strings,p,slots,s]  joins p + each literal string slot + s into an ordered array.
 * The third join item is exactly a field opcode. strings has 2..1024 slots.
 * Only one json-string layer is admitted; aliases resolve directly to literals.
 *
 * Aliases are nonempty canonical metadata strings. Records have exactly the
 * aliases used by the template, in first-use DFS order. Several explicit leaves
 * may use one alias only when their complete vectors of literal slot lexemes
 * agree. This shares values, never occurrences or source/receipt identities.
 * Record values and literal segments are never interpreted as opcodes.
 *
 * Original arrays/constants resembling opcodes are protected by literal.
 * Presence, null, emptiness, scalar/key lexemes, member/array order and every
 * occurrence reconstruct; only whitespace outside JSON tokens may change.
 */
export const JSON_PACK_FORMAT = "lean-json-pack/1";
export const JSON_PACK_MAX_BYTES = 16 * 1024 * 1024;
export const JSON_PACK_OPERATORS = ["field", "literal", "json-string", "join", "strings"] as const;
export type JsonPackOperator = typeof JSON_PACK_OPERATORS[number];
export type JsonPackPath = readonly (string | number)[];

const STRINGS_RULE = "At arrays paths, [strings,p,slots,s] is an ordered array of strings. Join raw JSON-string interiors p+each slot+s and quote. Other data remains literal.";
const GROUP_RULE = "Expand each declared array; concatenate its segments in order when present. Instantiate template for each ordered record.";
const RULE_END = "Other template nodes retain JSON structure, scalars and key order. Record values stay literal; occurrences remain distinct.";
const RULE_PARTS: Readonly<Record<JsonPackOperator, string>> = {
  field: "[field,name] inserts its literal value from the current record.",
  literal: "[literal,x] inserts opaque x.",
  "json-string": "[json-string,t] JSON-quotes the expanded object or array text t.",
  join: "[join,p,[field,name],s] joins raw JSON-string interiors p+field+s and quotes.",
  strings: "[strings,p,slots,s] joins raw JSON-string interiors p+each slot+s and quotes each into an ordered array.",
};

/** A fixed rule for exactly the used operators, in canonical order. */
export function jsonPackRule(operators: ReadonlySet<JsonPackOperator>, hasGroups: boolean): string {
  if (!hasGroups) return STRINGS_RULE;
  return [GROUP_RULE, ...JSON_PACK_OPERATORS.filter(operator => operators.has(operator)).map(operator => RULE_PARTS[operator]), RULE_END].join(" ");
}

/** Explicit offline ablations; production/runtime selection is not provided. */
export interface JsonPackOptions {
  readonly openJsonStrings?: boolean;
  readonly factorStrings?: boolean;
  readonly shareEqualSlots?: boolean;
}
