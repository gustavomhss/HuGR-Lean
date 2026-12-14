import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { createTurboSharedInventory } from "../src/profiles/turbo-shared-inventory.js";
import { turboGroupedTaskCommand } from "../src/profiles/turbo.js";
import type { Observation } from "../src/core/types.js";
const oracle = await import(new URL("../scripts/turbo-shared-oracle.mjs", import.meta.url).href);
const raw = readFileSync(new URL("../fixtures/profiles/turbo/grouped-32-native.stdout", import.meta.url), "utf8");
const observation = (output = raw, change: Partial<Observation> = {}): Observation => ({
  command: turboGroupedTaskCommand, output, source: "shell", completeness: "complete", presentation: "unknown",
  termination: { kind: "exited", code: 0 }, ...change,
});
test("Turbo shared inventory reuses exact retained output, not vectors, and preserves all 32 task payloads", () => {
  const view = createTurboSharedInventory(observation()); assert.ok(view);
  assert.ok(view.includes("identical 20 lines in every one of the 32 task groups below"));
  assert.deepEqual(oracle.verifySharedInventory(raw, view, true), { tasks: 32, sharedLists: 1 });
  assert.ok(Buffer.byteLength(view) < Buffer.byteLength(raw) * 0.3);
  for (const mutant of [view.replace("artifact dist/file-00.js bytes=50", "artifact dist/file-00.js bytes=51"),
    view.replace("WARNING controlled generated report for @lean/service-10\n", ""),
    view.replace("Shared listing above.", ""), view.replace("::group::@lean/service-10:build", "::group::@lean/service-14:build")]) {
    assert.notEqual(mutant, view); assert.throws(() => oracle.verifySharedInventory(raw, mutant, true));
  }
});
test("Turbo differing inventories and diagnostic context remain literal and task-specific", () => {
  const source = raw.replace("@lean/service-10:build: artifact dist/file-00.js bytes=50", "@lean/service-10:build: artifact dist/file-00.js bytes=52")
    .replace("@lean/service-14:build: artifact dist/file-01.js bytes=50", "@lean/service-14:build: artifact invalid warning");
  const view = createTurboSharedInventory(observation(source)); assert.ok(view);
  assert.ok(view.includes("identical 20 lines in 30 tasks:")); assert.ok(view.includes("artifact dist/file-00.js bytes=52"));
  assert.ok(view.includes("artifact invalid warning")); assert.deepEqual(oracle.verifySharedInventory(source, view, true), { tasks: 32, sharedLists: 1 });
});
test("Turbo refuses malformed envelopes, failed and incomplete reports, unsupported commands, controls and marker collisions", () => {
  for (const item of [observation(raw.slice(0, -10)), observation(raw.replace("32 successful, 32 total", "31 successful, 32 total")),
    observation(raw.replace("@lean/service-10:build: artifact", "@lean/service-14:build: artifact")),
    observation(raw.replace("WARNING controlled", "\x1b[31mWARNING controlled")),
    observation(raw.replace("WARNING controlled generated report for @lean/service-10", "Shared listing above.")),
    observation(raw, { termination: { kind: "exited", code: 1 } }), observation(raw, { completeness: "unknown" }),
    observation(raw, { command: turboGroupedTaskCommand + " --no-color" })]) assert.equal(createTurboSharedInventory(item), undefined);
});
