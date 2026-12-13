import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
const file = new URL("../src/profiles/turbo-shared-inventory.ts", import.meta.url);
const original = readFileSync(file);
const run = () => spawnSync(process.execPath, ["--import", "tsx", "--test", "tests/turbo-shared-inventory.test.ts"], { encoding: "utf8", timeout: 30000 });
const before = "const list = groups.get(task.inventory.literal) ?? [];";
const after = "const list = [...groups.values()][0] ?? [];";
const target = original.toString();
assert.ok(target.includes(before));
try {
  writeFileSync(file, target.replace(before, after));
  const red = run(); assert.ifError(red.error); assert.equal(red.status, 1, red.stdout + red.stderr);
  assert.match(red.stdout, /not ok.*differing inventories/);
} finally { writeFileSync(file, original); }
assert.deepEqual(readFileSync(file), original);
const green = run(); assert.ifError(green.error); assert.equal(green.status, 0, green.stdout + green.stderr);
console.log("Mutation killed: distinct inventory sharing; exact source restored; focused tests PASS.");
