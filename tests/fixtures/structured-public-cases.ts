import assert from "node:assert/strict";
import type { StructuredFormat, StructuredObservation } from "../../src/core/index.js";

// Synthetic examples of the frozen interchange contracts, not native tool captures.
// No reducer injection: these tests require the integrated default registry.
const pretty = (value: unknown): string => JSON.stringify(value, null, 4) + "\n";
const tree = {
  schema: "hugr-lean/a11y-v1", root: "root🦀", nodes: [
    { ref: "root🦀", parent: null, role: "window", name: "Café", states: [], actions: [], value: 0, description: "" },
    { ref: "chosen", parent: "root🦀", role: "group", name: "Selected", value: false },
    { ref: "child", parent: "chosen", role: "button", name: "Save\\draft", states: ["enabled"], actions: ["click"], value: "", bounds: [1, 2, 30, 40], description: "Keep me" },
    { ref: "outside", parent: "root🦀", role: "group", name: "Other panel" },
    { ref: "focus", parent: "outside", role: "textbox", name: "Search", states: ["focused"], value: "needle" },
    { ref: "modal", parent: "outside", role: "dialog", name: "Confirm", states: ["modal"], actions: ["dismiss"] },
    { ref: "unrelated", parent: "root🦀", role: "label", name: "Outside selection" },
  ],
};
const progress = {
  schema: "hugr-lean/progress-v1", events: [
    { kind: "progress", current: 0, total: 2, unit: "files" },
    { kind: "warning", message: "Café🦀 warning" },
    { kind: "progress", current: 1, total: 2, unit: "files" },
    { kind: "diagnostic", message: "path\\draft\tline\nnext" },
    { kind: "progress", current: 2, total: 2, unit: "files" },
    { kind: "result", message: "done" },
  ],
};
const table = { columns: ["path", "count", "ready", "optional"], rows: [["Café🦀\tfile", 0, false, null], ["line\nbreak", -2.5, true, ""]] };
const processes = [{ pid: 42, ppid: 0, state: "S", command: "Café🦀 worker" }, { pid: 43, ppid: 42, state: "R+", command: "task\tchild" }];
const files = [{ path: "Café🦀/link", type: "symlink", size: 0, modified: "2026-01-01", target: "../target\nfile" }, { path: "other", type: "file", size: 42, modified: "2026-01-02", target: "" }];
const windows = [{ id: "w🦀", app: "Editor", title: "Café\tbuffer", focused: false, bounds: [0, -2, 800, 600], state: ["visible", "normal"] }];
const event = { time: "2026-01-01", level: "warning", source: "Café🦀", message: "Keep\tthis\nmessage", details: { ref: "node-7", ok: false, value: 0 } };
const events = [event, event, { ...event, details: { ...event.details, ref: "node-8" } }, { ...event, time: "2026-01-02" }];

function cells(values: readonly unknown[]): string {
  return values.map(value => JSON.stringify(value)).join("\t");
}
function recordView(records: readonly Record<string, unknown>[]): string {
  return [cells(Object.keys(records[0]!)), ...records.map(row => cells(Object.values(row)))].join("\n");
}
function assertRows(actual: string, expected: string): void {
  // A final LF is formatting; exact JSON cell lexemes and row order are evidence.
  const expanded: string[] = [];
  for (const line of actual.replace(/\n$/, "").split("\n")) {
    if (line === "=") { assert.ok(expanded.length > 1); expanded.push(expanded.at(-1)!); }
    else expanded.push(line);
  }
  assert.equal(expanded.join("\n"), expected);
}
function leaves(value: unknown): string[] {
  return Array.isArray(value) ? value.flatMap(leaves) : [JSON.stringify(value)];
}
function assertNodeRows(actual: string): void {
  for (const node of tree.nodes) {
    const tokens = Object.values(node).flatMap(leaves);
    // Column order is not frozen for this view. Require each node's evidence
    // together, including repeated values; refs cannot substitute for parents.
    const row = actual.split("\n").find(line => tokens.every(token =>
      line.split(token).length - 1 >= tokens.filter(value => value === token).length));
    assert.ok(row, `missing node evidence row ${node.ref}`);
  }
}
const cases: Record<StructuredFormat, { output: string; check: (replacement: string) => void }> = {
  json: {
    output: ' { "Café🦀": "a\\tb", "huge": 900719925474099312345, "negative": -0, "exponent": 1e+03, "escaped": "\\uD83E\\uDD80" } \n',
    check: output => assert.equal(output, '{"Café🦀":"a\\tb","huge":900719925474099312345,"negative":-0,"exponent":1e+03,"escaped":"\\uD83E\\uDD80"}'),
  },
  table: { output: pretty(table), check: output => assertRows(output, [cells(table.columns), ...table.rows.map(cells)].join("\n")) },
  progress: { output: pretty(progress), check: output => assert.deepEqual(JSON.parse(output), { ...progress, events: progress.events.filter(item => item.kind !== "progress" || item.current === 2) }) },
  processes: { output: pretty(processes), check: output => assertRows(output, recordView(processes)) },
  files: { output: pretty(files), check: output => assertRows(output, recordView(files)) },
  windows: { output: pretty(windows), check: output => assertRows(output, recordView(windows)) },
  events: { output: pretty(events), check: output => assertRows(output, recordView(events)) },
  accessibility: { output: pretty(tree), check: assertNodeRows },
  "accessibility-properties": {
    output: pretty(tree),
    check: output => assert.deepEqual(JSON.parse(output), { ...tree, nodes: tree.nodes.map(node => node.ref === tree.root ? { ref: node.ref, parent: node.parent, role: node.role, name: node.name, value: node.value } : node) }),
  },
  "accessibility-scope": {
    output: pretty(tree),
    check: output => assert.deepEqual(JSON.parse(output), { ...tree, scope: "chosen", nodes: tree.nodes.filter(node => node.ref !== "unrelated") }),
  },
};
function observation(format: StructuredFormat, output = cases[format].output): StructuredObservation {
  return { format, output, termination: { kind: "exited", code: 0 }, completeness: "complete", ...(format === "accessibility-scope" ? { scopeRef: "chosen" } : {}) };
}

export { cases, observation, pretty, tree, progress, table, processes, files, windows, events };
