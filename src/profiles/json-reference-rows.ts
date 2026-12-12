import type { JsonNode } from "../core/structured-json.js";

export type JsonObject = Extract<JsonNode, { kind: "object" }>;
type Source = (node: JsonNode) => string;
const anchorPattern = /^"[A-Za-z0-9_~%/.-]{3,192}"$/u;
const integerAnchorPattern = /^(?:0|[1-9]\d{0,23})$/u;
const urlPattern = /^"https?:\/\//u;
const maximumAnchorMatches = 4;

function urlAnchor(literal: string): string | undefined {
  return anchorPattern.test(literal) ? literal.slice(1, -1) : integerAnchorPattern.test(literal) ? literal : undefined;
}

/** Remove layout only; scalar spellings and object/array order remain source-backed. */
function literalJson(node: JsonNode, source: Source): string {
  if (node.kind === "scalar") return source(node);
  if (node.kind === "array") return "[" + node.items.map(item => literalJson(item, source)).join(",") + "]";
  return "{" + node.entries.map(entry => source(entry.key) + ":" + literalJson(entry.value, source)).join(",") + "}";
}

/** Describe only columns whose exact source tokens can be reconstructed for every row. */
export function jsonRowTemplate(rows: readonly JsonObject[], source: Source) {
  const fields = rows[0]!.entries;
  const sample = fields.map(field => source(field.value));
  const stable = new Set<number>();
  for (const [index, literal] of sample.entries()) {
    if (literal.length <= 256 && Buffer.byteLength(literal) <= 256 &&
        rows.every(row => source(row.entries[index]!.value) === literal)) stable.add(index);
  }
  const anchors = sample.flatMap((literal, index) => {
    const anchor = urlAnchor(literal);
    return anchor && !stable.has(index) ? [{ index, anchor }] : [];
  }).sort((left, right) => right.anchor.length - left.anchor.length).slice(0, 16);

  const rules: string[] = [], indices: number[] = [];
  for (const [index, field] of fields.entries()) {
    const key = source(field.key), literal = sample[index]!;
    if (stable.has(index)) {
      rules.push("[" + key + "," + literalJson(field.value, source) + "]");
      continue;
    }
    let template: string | undefined;
    if (field.value.kind === "scalar" && typeof field.value.value === "string" &&
        literal.length <= 512 && Buffer.byteLength(literal) <= 512) {
      // Copy only a retained earlier string column. No generated anchor, cycle,
      // date conversion or escape normalization is needed to rebuild the token.
      const same = indices.slice(0, 16).find(anchorIndex => rows.every(row => {
        const anchor = row.entries[anchorIndex]!.value, value = row.entries[index]!.value;
        return anchor.kind === "scalar" && typeof anchor.value === "string" &&
          value.kind === "scalar" && typeof value.value === "string" && source(anchor) === source(value);
      }));
      if (same !== undefined) template = "[" + [key, '""', source(fields[same]!.key), '""'].join(",") + "]";
    }
    const scheme = urlPattern.exec(literal)?.[0];
    if (template === undefined && scheme && literal.length <= 512 && Buffer.byteLength(literal) <= 512) {
      for (const { index: anchorIndex, anchor } of anchors) {
        let offset = literal.indexOf(anchor, scheme.length);
        // The scheme stays in the fixed prefix. A name may occur again in the path.
        for (let attempt = 0; offset >= 0 && attempt < maximumAnchorMatches; attempt++) {
          const prefix = literal.slice(1, offset), suffix = literal.slice(offset + anchor.length, -1);
          if (rows.every(row => {
            const path = urlAnchor(source(row.entries[anchorIndex]!.value));
            return path !== undefined && source(row.entries[index]!.value) === '"' + prefix + path + suffix + '"';
          })) {
            const anchorKey = source(fields[anchorIndex]!.key);
            template = "[" + [key, JSON.stringify(prefix), anchorKey, JSON.stringify(suffix)].join(",") + "]";
            break;
          }
          offset = literal.indexOf(anchor, offset + 1);
        }
        if (template !== undefined) break;
      }
    }
    if (template === undefined) indices.push(index);
    rules.push(template ?? key);
  }
  return indices.length === fields.length ? undefined : { rules, indices };
}
