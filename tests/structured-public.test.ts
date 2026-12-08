import assert from "node:assert/strict";
import test from "node:test";
import { filterStructured, structuredFormats, type StructuredFormat, type StructuredObservation } from "../src/core/index.js";

import { cases, observation, pretty, tree, progress, table, processes, files, windows, events } from "./fixtures/structured-public-cases.js";

function assertPreserved(input: StructuredObservation, reason?: string): void {
  const original = input.output;
  const result = filterStructured(input);
  assert.equal(result.status, "passthrough");
  if (reason !== undefined) assert.equal(result.reason, reason);
  assert.equal("replacement" in result, false);
  assert.equal(result.inputBytes, Buffer.byteLength(original, "utf8"));
  assert.equal(result.outputBytes, result.inputBytes);
  assert.equal(input.output, original);
}

test("public structured format list matches the frozen ten-format contract", () => {
  assert.deepEqual([...structuredFormats], Object.keys(cases));
});
for (const format of structuredFormats) {
  test(`public default registry reduces ${format} and preserves meaningful evidence`, () => {
    const input = observation(format);
    const result = filterStructured(input);
    assert.equal(result.status, "reduced", `${format}: ${result.reason}; integration must wire the default registry`);
    assert.ok("replacement" in result);
    assert.equal(result.profile, `structured-${format}`);
    assert.equal(result.reason, "structured_reduction");
    assert.equal(result.inputBytes, Buffer.byteLength(input.output, "utf8"));
    assert.equal(result.outputBytes, Buffer.byteLength(result.replacement, "utf8"));
    assert.ok(result.outputBytes < result.inputBytes);
    cases[format].check(result.replacement);
  });
  test(`public ${format} refuses failed or incomplete metadata without replacement`, () => {
    for (const completeness of ["truncated", "unknown"] as const) assertPreserved({ ...observation(format), completeness }, "incomplete_observation");
    for (const kind of ["unknown", "timed_out"] as const) assertPreserved({ ...observation(format), termination: { kind } }, "incomplete_observation");
    assertPreserved({ ...observation(format), termination: { kind: "exited", code: 1 } }, "nonzero_exit");
  });
  test(`public ${format} refuses malformed and duplicate-key JSON`, () => {
    for (const output of [' { "broken": ', '{"duplicate":1,"duplicate":2}']) assertPreserved(observation(format, output), "unsupported_output");
  });
}

test("public semantic projections refuse unknown fields", () => {
  const invalid: Partial<Record<StructuredFormat, unknown>> = {
    table: { ...table, extra: true }, progress: { ...progress, extra: true },
    processes: processes.map(row => ({ ...row, extra: true })), files: files.map(row => ({ ...row, extra: true })),
    windows: windows.map(row => ({ ...row, extra: true })), events: events.map(row => ({ ...row, extra: true })),
    accessibility: { ...tree, extra: true }, "accessibility-properties": { ...tree, extra: true }, "accessibility-scope": { ...tree, extra: true },
  };
  for (const [format, value] of Object.entries(invalid)) assertPreserved(observation(format as StructuredFormat, pretty(value)), "unsupported_output");
});
test("public scope requires an explicit live ref and refuses scope on other formats", () => {
  const { scopeRef: _scopeRef, ...missing } = observation("accessibility-scope");
  assertPreserved(missing, "invalid_scope");
  assertPreserved({ ...observation("accessibility-scope"), scopeRef: "stale" }, "unsupported_output");
  for (const format of structuredFormats.filter(format => format !== "accessibility-scope")) assertPreserved({ ...observation(format), scopeRef: "chosen" }, "invalid_scope");
});
test("public scope preserves outside modal descendants, actionable controls and parent closure", () => {
  const modalDescendants = [
    { ref: "modal-panel", parent: "modal", role: "group", name: "Confirmation controls" },
    { ref: "modal-action", parent: "modal-panel", role: "button", name: "Confirm deletion", states: ["enabled"], actions: ["click"], value: false },
  ];
  const nodes = [...tree.nodes, ...modalDescendants,
    { ref: "focus-child", parent: "focus", role: "label", name: "Not protected by focus" }];
  const input = observation("accessibility-scope", pretty({ ...tree, nodes }));
  const result = filterStructured(input);
  assert.equal(result.status, "reduced", `accessibility-scope: ${result.reason}; integration must wire the default registry`);
  assert.ok("replacement" in result);
  const scoped = JSON.parse(result.replacement) as { nodes: { ref: string; parent: string | null }[] };
  assert.deepEqual(scoped, { ...tree, scope: "chosen", nodes: [...tree.nodes.filter(node => node.ref !== "unrelated"), ...modalDescendants] });
  const refs = new Set(scoped.nodes.map(node => node.ref));
  for (const node of scoped.nodes) {
    if (node.parent === null) assert.equal(node.ref, tree.root);
    else assert.ok(refs.has(node.parent), `missing retained parent ${node.parent} of ${node.ref}`);
  }
});
test("public tree views refuse broken stable references", () => {
  for (const format of ["accessibility", "accessibility-properties", "accessibility-scope"] as const) {
    for (const patch of [{ ref: "root🦀" }, { parent: "missing" }, { parent: "child" }]) {
      const nodes = tree.nodes.map(node => node.ref === "chosen" ? { ...node, ...patch } : node);
      assertPreserved(observation(format, pretty({ ...tree, nodes })), "unsupported_output");
    }
  }
});
test("public progress refuses partial completion and missing result", () => {
  for (const events of [progress.events.filter(item => item.kind !== "progress" || item.current !== 2), progress.events.filter(item => item.kind !== "result")]) {
    assertPreserved(observation("progress", pretty({ ...progress, events })), "unsupported_output");
  }
});
test("public lossless JSON preserves already compact output", () => {
  assertPreserved(observation("json", '{"Café🦀":false,"value":0}'), "not_smaller");
});
