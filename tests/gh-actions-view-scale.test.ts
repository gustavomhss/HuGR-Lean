import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";

const profile = new URL("../src/profiles/gh-actions.js", import.meta.url).href;

// Run instrumentation in its own process: no other test observes patched array
// methods. This is a traversal bound for these regressions, not a universal
// wall-clock guarantee. The watchdog only prevents a broken test from hanging.
const worker = `
import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import { createGhActionsView } from ${JSON.stringify(profile)};
const mode = process.argv[1], large = 20000, siblings = 20000;
const row = (job, step, body) => job + "\\t" + step + "\\t2026-12-05T12:00:00.000Z " + body + "\\n";
const source = mode === "step-runs"
  ? row("windows", "Build", "##[error] initial failure") +
    row("windows", "Build", "original detail retained").repeat(large - 1) +
    row("linux", "Build", "Current runner version: repeated producer payload").repeat(siblings)
  : row("windows", "UNKNOWN STEP", "go test ./same").repeat(large) +
    row("windows", "UNKNOWN STEP", "##[error] initial failure") +
    (row("linux", "UNKNOWN STEP", "Current runner version: repeated producer payload") +
      row("linux", "UNKNOWN STEP", "go test ./same")).repeat(siblings);
const rows = mode === "step-runs" ? large + siblings : large + 1 + siblings * 2;
const inputBytes = Buffer.byteLength(source), maxVisits = rows * 64;
assert.ok(inputBytes < 16 * 1024 * 1024);
const iterator = Array.prototype[Symbol.iterator], filter = Array.prototype.filter;
let visits = 0;
const workItem = value => value && typeof value === "object" &&
  (typeof value.line === "number" && Array.isArray(value.span) ||
    value.anchor && typeof value.anchor.line === "number" && Array.isArray(value.rows));
const charge = () => {
  if (++visits > maxVisits) throw new Error("Repeated row/scope traversal exceeded the linear work budget");
};
Array.prototype[Symbol.iterator] = function () {
  const underlying = iterator.call(this);
  if (!workItem(this[0])) return underlying;
  return {
    next() {
      const result = underlying.next();
      if (!result.done) charge();
      return result;
    },
    [Symbol.iterator]() { return this; },
  };
};
Array.prototype.filter = function (predicate, thisArg) {
  if (!workItem(this[0])) return filter.call(this, predicate, thisArg);
  return filter.call(this, (value, index, array) => {
    charge();
    return predicate.call(thisArg, value, index, array);
  });
};
let view, failure;
const started = performance.now();
try { view = createGhActionsView(source); } catch (error) { failure = error; }
finally {
  Array.prototype[Symbol.iterator] = iterator;
  Array.prototype.filter = filter;
}
console.log(JSON.stringify({ mode, rows, inputBytes, visits, maxVisits,
  elapsedMs: Math.round(performance.now() - started), viewBytes: view ? Buffer.byteLength(view.text) : null }));
if (failure) throw failure;
assert.ok(view, "valid source should produce a bounded view");
assert.equal(view.jobs, siblings + 1, "two producer labels create distinct observed blocks");
assert.ok(view.text.includes("initial failure"), "the work limit must retain the original failure");
assert.ok(Buffer.byteLength(view.text) <= 16 * 1024);
`;

for (const mode of ["step-runs", "anchor-counts"]) {
  test(`gh view bounds repeated ${mode} scans across 20k sibling blocks`, { timeout: 35_000 }, () => {
    const result = spawnSync(process.execPath, ["--import", "tsx", "--input-type=module", "-e", worker, mode], {
      cwd: new URL("..", import.meta.url), encoding: "utf8", timeout: 30_000, maxBuffer: 1024 * 1024,
    });
    assert.equal(result.status, 0, `${String(result.error ?? "")}\n${result.stdout}\n${result.stderr}`);
    const measured = JSON.parse(result.stdout.trim());
    assert.equal(measured.mode, mode);
    assert.ok(measured.visits <= measured.maxVisits);
  });
}
