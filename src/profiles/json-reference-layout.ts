import type { JsonNode } from "../core/structured-json.js";
import { jsonRowTemplate, type JsonObject } from "./json-reference-rows.js";

const prefixCandidates = 8;
const urlOrigin = /^"https?:\/\/[A-Za-z0-9._:-]+\//u;
const pathFolders = /^(?:[A-Za-z0-9._~%-]+\/)*/u;
const timestamp = /^"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})"$/u;

type Group<Node extends JsonNode> = { readonly literal: string; readonly nodes: Node[]; readonly saved: number };

function record<Node extends JsonNode>(groups: Map<string, Node[]>, literal: string, node: Node): void {
  const group = groups.get(literal);
  if (group) group.push(node);
  else groups.set(literal, [node]);
}

function repeated<Node extends JsonNode>(groups: Map<string, Node[]>, bytes: (literal: string) => number): Group<Node>[] {
  return [...groups].filter(([, nodes]) => nodes.length > 1).map(([literal, nodes]) => ({
    literal, nodes, saved: bytes(literal) * (nodes.length - 1),
  })).sort((left, right) => right.saved - left.saved);
}

/** The prefix ends at a literal slash and contains only ASCII URL characters. */
function urlPrefixes(lexeme: string, origin: string): string[] {
  const path = origin + pathFolders.exec(lexeme.slice(origin.length, 256))![0];
  const prefixes: string[] = [];
  for (let slash = origin.length - 1; slash >= 0; slash = path.indexOf("/", slash + 1)) {
    const prefix = path.slice(1, slash + 1);
    // Keep identical full values on the ordinary reference path.
    if (prefix.length >= 16 && prefix.length < lexeme.length - 2) {
      // Keep the common shallow paths and the most specific candidate.
      prefixes[Math.min(prefixes.length, prefixCandidates - 1)] = prefix;
    }
  }
  return prefixes;
}

export function jsonLayout(nodes: Iterable<JsonNode>, source: (node: JsonNode) => string) {
  const schemas = new Map<string, JsonObject[]>();
  const origins = new Map<string, JsonNode[]>();
  const prefixes = new Map<string, JsonNode[]>();
  for (const node of nodes) {
    if (node.kind === "object" && node.entries.length > 0) {
      record(schemas, node.entries.map(entry => source(entry.key)).join(","), node);
    } else if (node.kind === "scalar" && typeof node.value === "string") {
      const literal = source(node);
      if (timestamp.test(literal)) {
        // Lexical prefixes only: retain seconds, fractional precision and zone unchanged.
        for (const end of [12, 15, 18]) record(prefixes, literal.slice(1, end), node);
      }
      if (!literal.startsWith('"http')) continue;
      const origin = urlOrigin.exec(literal.slice(0, 256))?.[0];
      if (origin) record(origins, origin, node);
    }
  }
  for (const [origin, group] of origins) {
    // Deeper prefixes can only repeat when their complete origin repeats.
    if (group.length < 2) continue;
    for (const node of group) {
      for (const prefix of urlPrefixes(source(node), origin)) record(prefixes, prefix, node);
    }
  }

  const definitions: string[] = [];
  const derivedDefinitions = new Map<number, string>();
  const rows = new Map<JsonNode, { readonly label: string; readonly indices?: readonly number[] }>();
  for (const { literal, nodes, saved } of repeated(schemas, Buffer.byteLength)) {
    const label = "%" + (definitions.length + 1);
    // An object with N keys has N colons and N-1 commas in the key list.
    if (saved + nodes.length <= label.length * (nodes.length + 1) + 6) continue;
    const template = jsonRowTemplate(nodes, source);
    if (template) derivedDefinitions.set(definitions.length, label + " = [" + template.rules.join(",") + "]");
    const row = template ? { label, indices: template.indices } : { label };
    for (const node of nodes) rows.set(node, row);
    definitions.push(label + " = [" + literal + "]");
  }

  const strings = new Map<JsonNode, { readonly label: string; readonly prefix: string }>();
  let nextPrefix = 1;
  for (const { literal, nodes } of repeated(prefixes, literal => literal.length)) {
    const fresh = nodes.filter(node => !strings.has(node));
    const label = "^" + nextPrefix;
    if (literal.length * (fresh.length - 1) <= label.length * (fresh.length + 1) + 6) continue;
    nextPrefix++;
    for (const node of fresh) strings.set(node, { label, prefix: literal });
    definitions.push(label + " = " + JSON.stringify(literal));
  }
  return { definitions, derivedDefinitions, rows, strings };
}
