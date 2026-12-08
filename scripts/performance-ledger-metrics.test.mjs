import test from "node:test";
import assert from "node:assert/strict";
import { aggregate, distribution, percent, verifyAccounting, metric } from "./performance-ledger-metrics.mjs";
const make = (id, before, after, beforeTokens, afterTokens, exact = false) => ({
  id, status: exact ? "passthrough" : "reduced", preservation: "checked",
  inputSha256: id, outputSha256: exact ? id : id + "-out",
  bytes: { before, after, saved: before - after, reductionPercent: percent(before, after) },
  tokens: { before: beforeTokens, after: afterTokens, saved: beforeTokens - afterTokens, reductionPercent: percent(beforeTokens, afterTokens) },
  wallMs: [1, 2, 3],
});
test("weighted, median and negative token reductions include exact controls", () => {
  const rows = [make("large", 1000, 200, 300, 60), make("small", 20, 18, 4, 5), make("exact", 100, 100, 25, 25, true)];
  const s = aggregate(rows);
  assert.equal(s.bytes.weightedReductionPercent, percent(1120, 318));
  assert.equal(s.tokens.weightedReductionPercent, percent(329, 90));
  assert.equal(s.tokens.distribution.min, -25);
  assert.equal(s.tokens.distribution.median, 0);
  assert.equal(s.tokenExpansions, 1);
  assert.equal(s.unchanged, 1);
  assert.equal(s.latencyMs.p99, 3);
  verifyAccounting(rows, s);
});
test("zero denominators, empty cohorts and mutation rejection", () => {
  assert.equal(percent(0, 0), 0); assert.equal(percent(0, 1), null);
  assert.equal(aggregate([]), null); assert.equal(distribution([]), null);
  const rows = [make("a", 10, 10, 4, 4, true)];
  const s = aggregate(rows);
  assert.throws(() => verifyAccounting(rows, {...s, cases: 2}));
  const corrupt = [{...rows[0], outputSha256: "different"}];
  assert.throws(() => verifyAccounting(corrupt, aggregate(corrupt)));
  const duplicate = [...rows, ...rows];
  assert.throws(() => verifyAccounting(duplicate, aggregate(duplicate)));
  assert.deepEqual(metric("é", "e", x => Buffer.byteLength(x)), { before: 2, after: 1, saved: 1, reductionPercent: 50 });
});
