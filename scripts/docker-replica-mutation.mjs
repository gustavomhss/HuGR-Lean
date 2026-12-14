import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
const file = new URL("../src/profiles/docker-replica-summary.ts", import.meta.url), original = readFileSync(file);
const run = () => spawnSync(process.execPath, ["--import", "tsx", "--test", "tests/docker-replica-summary.test.ts"], { encoding: "utf8", timeout: 30000 });
for (const [before, after] of [["!sameFields(first, row)", "false"], ["Math.abs(step) !== 1", "false"]]) {
  assert.ok(original.toString().includes(before));
  try {
    writeFileSync(file, original.toString().replace(before, after));
    const result = run(); assert.ifError(result.error); assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stdout, /not ok.*(?:exact contiguous replicas|never fills gaps)/);
  } finally { writeFileSync(file, original); }
  assert.deepEqual(readFileSync(file), original);
  const green = run(); assert.ifError(green.error); assert.equal(green.status, 0, green.stdout + green.stderr);
  console.log("Mutation killed, exact source restored:", before);
}
