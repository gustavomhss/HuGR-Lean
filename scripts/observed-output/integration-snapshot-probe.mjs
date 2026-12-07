#!/usr/bin/env node
// Retain the existing public-profile snapshot preservation gate with raw RED/GREEN evidence.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
assert.equal(process.argv.length, 3, "Usage: node integration-snapshot-probe.mjs NEW_OUTPUT_DIRECTORY");
const out = resolve(process.argv[2]); mkdirSync(out, { recursive: false });
const file = join(root, "src/core/profile-selection.ts"), original = readFileSync(file);
const mutant = original.toString().replace("Object.freeze({ id, match, reduce })", "({ id, match, reduce })");
const digest = bytes => createHash("sha256").update(bytes).digest("hex");
assert.notEqual(mutant, original.toString(), "Snapshot mutation did not engage");
function run(name) {
  const result = spawnSync(process.execPath, ["--import", "tsx", "--test", "--test-reporter=tap", "tests/profile-selection.test.ts"],
    { cwd: root, encoding: "utf8", timeout: 60000, maxBuffer: 4 * 1024 * 1024 });
  writeFileSync(join(out, `${name}.tap`), result.stdout ?? "");
  writeFileSync(join(out, `${name}.stderr.log`), result.stderr ?? "");
  assert.equal(result.error, undefined); assert.equal(result.signal, null); return result;
}
let failure;
try {
  writeFileSync(file, mutant); const red = run("mutable-snapshot");
  assert.equal(red.status, 1, "Mutable public snapshot escaped the preservation test");
  assert.match(red.stdout, /not ok.*public snapshots/);
} catch (error) { failure = error; }
finally {
  writeFileSync(file, original); assert.deepEqual(readFileSync(file), original);
  try { assert.equal(run("restored").status, 0); } catch (error) { failure ??= error; }
  writeFileSync(join(out, "report.json"), JSON.stringify({ qualified: !failure,
    originalSHA256: digest(original), mutatedSHA256: digest(mutant), restoredSHA256: digest(readFileSync(file)),
    error: failure?.message ?? null }, null, 2) + "\n");
}
if (failure) throw failure;
console.log(`Public snapshot preservation passed (${out})`);
