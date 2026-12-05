import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const archive = process.argv[2];
assert.ok(archive, "Pass the log from Hexclave run 47321529831");
const jobRow = /^lint_and_build \(24\)\t[^\t]+\t\uFEFF?\d{4}-\d{2}-\d{2}T[\d:.]+Z /u;
const rows = readFileSync(archive, "utf8").split("\n").filter(line => jobRow.test(line))
  .map(line => line.replace(jobRow, ""));
const from = rows.indexOf("   • Running build in 39 packages") - 2;
const totals = rows.indexOf(" Tasks:    32 successful, 32 total", from);
assert.ok(from >= 0 && totals > from && rows[totals + 3] === "");
const original = rows.slice(from, totals + 4).map(line => line
  .replace(/^##\[group\](?=\S+:(?:build|codegen)$)/u, "::group::")
  .replace(/^##\[endgroup\]$/u, "::endgroup::"));
const before = original.join("\n") + "\n";

const cli = fileURLToPath(new URL("../../dist/cli/index.js", import.meta.url));
function filter(exitCode) {
  const result = spawnSync(process.execPath, [cli, "filter", "--command", "turbo build",
    "--complete", "--exit-code", String(exitCode)], { input: before, encoding: "utf8", maxBuffer: 4 * 1024 * 1024 });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout;
}

const after = filter(0);
assert.equal(filter(1), before, "A nonzero exit must preserve the whole capture");
const display = line => line.replace(/\x1b\[[\d;]*m/gu, "");
const output = after.slice(0, -1).split("\n");
const indexStart = output.indexOf("Warnings by package (examples)");
const indexEnd = output.indexOf("Task output");
assert.ok(indexStart >= 0 && indexEnd > indexStart);
assert.deepEqual(output.slice(0, indexStart), original.slice(0, indexStart));
const retained = output.slice(indexEnd + 1);

const warnings = /\bwarn(?:ing)?s?\b|⚠|\[(?:SOURCEMAP_BROKEN|MIXED_EXPORTS|PLUGIN_TIMINGS|INEFFECTIVE_DYNAMIC_IMPORT)\]/iu;
let cursor = 0;
let removed = 0;
const groups = new Map();
let task;
let warningsInBody = 0;
for (let i = indexStart; i < original.length; i++) {
  const line = original[i];
  const plain = display(line);
  if (line.startsWith("::group::")) {
    task = line.slice("::group::".length);
    assert.ok(!groups.has(task));
    groups.set(task, new Map());
  }
  if (line === "::endgroup::") task = undefined;
  const artifact = plain.startsWith("ℹ ") && / (?:dist|build)\/\S+\s+\d/u.test(plain) &&
    / (?:B|kB|MB|GB)\s*$/u.test(plain);
  if (task && !artifact && warnings.test(plain)) warningsInBody++;
  if (task && !groups.get(task).has(plain)) groups.get(task).set(plain, i + 1);
  if (line === retained[cursor]) {
    cursor++;
    continue;
  }
  // Independently verify omissions as successful build inventory, never diagnostic lines.
  assert.ok(task && artifact, `Unexpected omission at line ${i + 1}`);
  removed++;
}
assert.equal(cursor, retained.length, "Unexpected additions or a change in task order");
assert.equal(groups.size, 32);

const firstByPackage = new Map();
const samples = [];
for (let i = indexStart + 1; i < indexEnd - 1; i++) {
  const line = output[i];
  const boundary = line.indexOf(": ");
  const label = line.slice(0, boundary);
  const text = line.slice(boundary + 2);
  const oldLine = groups.get(label)?.get(text);
  assert.ok(oldLine, `Index sample has no exact source at line ${i + 1}`);
  const pkg = label.slice(0, label.lastIndexOf(":"));
  const location = { before: oldLine, after: i + 1 };
  if (!firstByPackage.has(pkg)) firstByPackage.set(pkg, location);
  if (/^(?:\([^()]+ plugin\) )?\[SOURCEMAP_BROKEN\]/u.test(text.trimStart())) samples.push({ task: label, ...location });
}
const locations = [...firstByPackage.values()];
assert.ok(locations.length > 0);
const median = values => values.sort((a, b) => a - b)[Math.floor(values.length / 2)];
const beforeBytes = Buffer.byteLength(before);
const afterBytes = Buffer.byteLength(after);
assert.ok(beforeBytes >= 1_000_000 && beforeBytes - afterBytes >= beforeBytes * 0.10);

console.log(JSON.stringify({
  sha256: createHash("sha256").update(before).digest("hex"),
  before: { bytes: beforeBytes, lines: original.length },
  after: { bytes: afterBytes, lines: output.length },
  reductionPct: Number((100 * (1 - afterBytes / beforeBytes)).toFixed(2)),
  artifactRowsRemoved: removed,
  tasksVerified: groups.size,
  warningLikeLinesRetained: warningsInBody,
  packagesIndexed: locations.length,
  indexLines: indexEnd - indexStart - 2,
  medianFirstExample: { before: median(locations.map(x => x.before)), after: median(locations.map(x => x.after)) },
  latestFirstExample: { before: Math.max(...locations.map(x => x.before)), after: Math.max(...locations.map(x => x.after)) },
  sourcemapExamples: samples,
  simulatedNonzeroExact: true,
}, null, 2));
