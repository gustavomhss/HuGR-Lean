import type { JsonNode } from "../core/structured-json.js";
import { kubectlPodsJsonRecoveryLimit, literal } from "./kubectl-pods-json-model.js";

// Adapted from this repository's kubectl-pods-json-codec.ts@a28e93d (MIT).
// The v2 layout helper is separate so the frozen v1 decoder remains unchanged.
export interface JsonV2Layout {
  readonly indent: "0" | "2" | "4" | "tab";
  readonly eol: "lf" | "crlf";
  readonly tail: "0" | "1";
}

function* formatted(node: JsonNode, source: string, layout: JsonV2Layout, depth = 0): Generator<string> {
  if (layout.indent === "0") { yield literal(node, source); return; }
  if (node.kind === "scalar") { yield source.slice(...node.span); return; }
  const opening = node.kind === "array" ? "[" : "{", closing = node.kind === "array" ? "]" : "}";
  const nodes = node.kind === "array" ? node.items : node.entries;
  if (!nodes.length) { yield opening + closing; return; }
  const indent = layout.indent === "tab" ? "\t" : " ".repeat(Number(layout.indent)), eol = layout.eol === "lf" ? "\n" : "\r\n";
  yield opening;
  for (const [index, entry] of nodes.entries()) {
    yield (index ? "," : "") + eol + indent.repeat(depth + 1);
    if ("key" in entry) { yield source.slice(...entry.key.span) + ": "; yield* formatted(entry.value, source, layout, depth + 1); }
    else yield* formatted(entry, source, layout, depth + 1);
  }
  yield eol + indent.repeat(depth) + closing;
}

export function restoreJsonV2Layout(node: JsonNode, source: string, layout: JsonV2Layout): string | undefined {
  let bytes = 0;
  const chunks: string[] = [];
  for (const chunk of formatted(node, source, layout)) {
    bytes += Buffer.byteLength(chunk);
    if (bytes > kubectlPodsJsonRecoveryLimit) return;
    chunks.push(chunk);
  }
  const tail = layout.tail === "1" ? layout.eol === "lf" ? "\n" : "\r\n" : "";
  return bytes + tail.length <= kubectlPodsJsonRecoveryLimit ? chunks.join("") + tail : undefined;
}

export function recognizeJsonV2Layout(source: string, root: JsonNode): JsonV2Layout | undefined {
  const eol = source.includes("\r\n") ? "crlf" : "lf", tail = source.endsWith("\n") ? "1" : "0";
  for (const indent of ["4", "2", "tab", "0"] as const) {
    const layout = { indent, eol, tail } as const;
    if (restoreJsonV2Layout(root, source, layout) === source) return layout;
  }
  return;
}
