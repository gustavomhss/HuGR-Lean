import assert from "node:assert/strict";
import test from "node:test";
import { filterStructured } from "../src/core/structured.js";
import { reduceEvents } from "../src/profiles/structured-events.js";
test("every repeated incident event exposes its original fields", () => {
  const item = { time: "2026-11-25T10:00:00Z", level: "warning", source: "worker", message: "same warning", details: { ref: "node-7", active: false } };
  const records = [item, item, { ...item, details: { ref: "node-8", active: false } }, item];
  const output = JSON.stringify(records, null, 2) + "\n";
  const result = filterStructured({format:"events",output,termination:{kind:"exited",code:0},completeness:"complete"}, {reducers:{events:reduceEvents}});
  assert.equal(result.status,"reduced");
  assert.ok("replacement" in result);
  const [header,...lines] = result.replacement.trimEnd().split("\n");
  const keys = header!.split("\t");
  const observed = lines.map(line => {
    const cells=line.split("\t");
    assert.equal(cells.length, keys.length, "every occurrence must contain its actual fields");
    return JSON.parse("{"+keys.map((key,index)=>key+":"+cells[index]).join(",")+"}");
  });
  assert.deepEqual(observed, records);
});
