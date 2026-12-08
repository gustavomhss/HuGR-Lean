import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { performance } from "node:perf_hooks";

export const hash = text => createHash("sha256").update(text).digest("hex");
const total = values => values.reduce((a, b) => a + b, 0);
export function percent(before, after) {
  assert.ok(Number.isSafeInteger(before) && Number.isSafeInteger(after) && before >= 0 && after >= 0);
  return before === 0 ? (after === 0 ? 0 : null) : 100 * (before - after) / before;
}
export function distribution(values) {
  if (!values.length) return null;
  assert.ok(values.every(Number.isFinite));
  const s = [...values].sort((a, b) => a - b);
  const q = p => s[Math.max(0, Math.ceil(s.length * p) - 1)];
  return { min: s[0], median: (s[Math.floor((s.length - 1) / 2)] + s[Math.floor(s.length / 2)]) / 2,
    mean: total(s) / s.length, max: s.at(-1), p50: q(.5), p95: q(.95), p99: q(.99), samples: s.length };
}
export function measure(run, verify, warmups = 20, samples = 100) {
  for (let i = 0; i < warmups; i++) verify(run());
  const ms = [];
  for (let i = 0; i < samples; i++) {
    const start = performance.now();
    const result = run();
    ms.push(performance.now() - start);
    verify(result);
  }
  return ms;
}
export function metric(before, after, count) {
  const a = count(before), b = count(after);
  return { before: a, after: b, saved: a - b, reductionPercent: percent(a, b) };
}
export function aggregate(rows) {
  if (!rows.length) return null;
  const summarize = key => {
    const values = rows.map(row => row[key]);
    assert.ok(values.every(v => v && Number.isSafeInteger(v.before) && Number.isSafeInteger(v.after)));
    const before = total(values.map(v => v.before)), after = total(values.map(v => v.after));
    return { before, after, saved: before - after, weightedReductionPercent: percent(before, after),
      distribution: distribution(values.map(v => v.reductionPercent).filter(v => v !== null)) };
  };
  return { cases: rows.length, reducedBytes: rows.filter(r => r.bytes.saved > 0).length,
    unchanged: rows.filter(r => r.inputSha256 === r.outputSha256).length,
    tokenExpansions: rows.filter(r => r.tokens.saved < 0).length,
    bytes: summarize("bytes"), tokens: summarize("tokens"),
    latencyMs: distribution(rows.flatMap(r => r.wallMs ?? [])),
    preservation: rows.every(r => r.preservation === "checked") ? "all declared checks passed" : "mixed; see case receipts",
    modelAccuracy: null };
}
export function verifyAccounting(rows, summary) {
  assert.deepEqual(summary, aggregate(rows));
  assert.equal(new Set(rows.map(r => r.id)).size, rows.length, "duplicate workload");
  for (const row of rows) {
    for (const unit of ["bytes", "tokens"]) {
      const m = row[unit];
      assert.equal(m.saved, m.before - m.after);
      assert.equal(m.reductionPercent, percent(m.before, m.after));
    }
    if (row.status === "passthrough") assert.equal(row.outputSha256, row.inputSha256);
  }
}
