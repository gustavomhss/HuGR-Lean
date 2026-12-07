#!/usr/bin/env node
// Prospective default-registry proof; retained study sources and evidence are never changed.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
assert.equal(process.argv.length, 3, "Usage: node integration-isolation-probe.mjs NEW_OUTPUT_DIRECTORY");
const out = resolve(process.argv[2]); mkdirSync(out, { recursive: false });
const file = join(root, "src/core/automatic-registry.ts"), original = readFileSync(file);
const sha256 = bytes => createHash("sha256").update(bytes).digest("hex");
const records = [];
function run(name) {
  const started = Date.now();
  const result = spawnSync(process.execPath, ["--import", "tsx", "--test", "--test-reporter=tap",
    "tests/observed-output-default-isolation.test.ts"], { cwd: root, encoding: "utf8", timeout: 60000, maxBuffer: 8 * 1024 * 1024 });
  writeFileSync(join(out, `${name}.tap`), result.stdout ?? "");
  writeFileSync(join(out, `${name}.stderr.log`), result.stderr ?? "");
  const record = { name, status: result.status, signal: result.signal, error: result.error?.message ?? null,
    elapsedMilliseconds: Date.now() - started, sourceSHA256: sha256(readFileSync(file)),
    stdoutSHA256: sha256(result.stdout ?? ""), stderrSHA256: sha256(result.stderr ?? "") };
  records.push(record); assert.equal(result.error, undefined); assert.equal(result.signal, null);
  return result;
}
let failure;
try {
  assert.equal(run("baseline").status, 0, "Default-isolation baseline failed");
  for (const [family, symbol] of [["search", "reduceAutomaticKafkaSearch"], ["copy", "reduceAutomaticKafkaCopy"]]) {
    const id = `auto-kafka-${family}`, anchor = '  { id: "auto-json", reduce: reduceAutomaticJson },';
    assert.equal(original.toString().split(anchor).length, 2, "Registry insertion anchor changed");
    const mutation = `import { ${symbol} } from "../profiles/${id}.js";\n` + original.toString().replace(anchor,
      `  { id: "${id}", reduce: ${symbol} },\n${anchor}`);
    assert.notEqual(mutation, original.toString()); writeFileSync(file, mutation);
    try {
      const red = run(`enabled-${family}`);
      assert.equal(red.status, 1, `${id}: default activation escaped the regression`);
      assert.match(red.stdout, /not ok .*default public core keeps every Kafka candidate/);
      assert.match(red.stdout, /not ok .*default public plugin keeps Kafka experiments isolated/);
    } finally { writeFileSync(file, original); }
  }
} catch (error) { failure = error; }
finally {
  writeFileSync(file, original); assert.deepEqual(readFileSync(file), original);
  try { assert.equal(run("restored").status, 0, "Restored default isolation failed"); }
  catch (error) { failure ??= error; }
  writeFileSync(join(out, "report.json"), JSON.stringify({ schema: 1, qualified: !failure,
    scope: "Both held reducers independently reactivated; public core and plugin regressions must fail",
    originalSHA256: sha256(original), restoredSHA256: sha256(readFileSync(file)), records,
    error: failure?.message ?? null }, null, 2) + "\n");
}
if (failure) throw failure;
console.log(`Default isolation preserved: two RED mutations and exact-restoration GREEN (${out})`);
