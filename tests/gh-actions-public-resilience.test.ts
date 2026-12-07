import assert from "node:assert/strict";
import { test } from "node:test";
const { capturePublicBaseline, collectPublicSamples } = await import(new URL("../scripts/gh-actions-public-resilience.mjs", import.meta.url).href);

const repo = "fixture/project", runId = "123";
const args = ["run", "view", runId, "-R", repo, "--log"];
const errorText = "failed to get jobs: HTTP 502: Server Error (https://api.github.com/repos/fixture/project/actions/runs/123/jobs?per_page=100)\n";
const failure = { status: 1, signal: null, stdout: Buffer.alloc(0), stderr: Buffer.from(errorText) };
const success = { status: 0, signal: null, stdout: Buffer.from("native source"), stderr: Buffer.alloc(0) };
type NativeResult = { status: number; signal: string | null; stdout: Buffer; stderr: Buffer; error?: Error };
async function run(items: NativeResult[]) {
  const calls: string[][] = [], attempts: any[] = [];
  let delays = 0;
  const result = await capturePublicBaseline((actual: string[]) => {
    calls.push([...actual]); return items[calls.length - 1]!;
  }, args, repo, runId, attempts, async () => { delays++; });
  return { calls, attempts, delays, result };
}

test("public baseline retries only the observed empty-output jobs HTTP 502 and retains the original attempt", async () => {
  const r = await run([failure, success]);
  assert.equal(r.result, success);
  assert.deepEqual(r.calls, [args, args]);
  assert.equal(r.delays, 1);
  assert.deepEqual(r.attempts.map(a => [a.ordinal, a.status, a.outcome, a.stdoutBytes]),
    [[1, 1, "github-jobs-http-502", 0], [2, 0, "success", success.stdout.length]]);
  assert.equal(JSON.stringify(r.attempts).includes(errorText.trim()), false);
});
test("two transport failures exhaust the fixed limit", async () => {
  const r = await run([failure, failure, success]);
  assert.equal(r.result, failure); assert.equal(r.calls.length, 2); assert.equal(r.delays, 1);
  assert.deepEqual(r.attempts.map(a => a.outcome), ["github-jobs-http-502", "github-jobs-http-502"]);
});
test("partial bytes, wrong endpoint, other HTTP errors, timeout, signal and ordinary results never retry", async () => {
  for (const item of [
    { ...failure, stdout: Buffer.from("partial") },
    { ...failure, stderr: Buffer.from(errorText.replace("/123/", "/456/")) },
    { ...failure, stderr: Buffer.from(errorText.replace("502", "403")) },
    { ...failure, stderr: Buffer.from(errorText + "unexpected private detail") },
    { ...failure, error: new Error("timeout") },
    { ...failure, signal: "SIGTERM" },
    success,
  ]) {
    const r = await run([item, success]);
    assert.equal(r.result, item); assert.equal(r.calls.length, 1); assert.equal(r.delays, 0);
  }
});
test("failed independent samples cannot stop later samples or make the aggregate green", async () => {
  const report: any = {}, receipts: any[] = [], visited: string[] = [];
  const samples = [["first"], ["bad"], ["last"]];
  await assert.rejects(collectPublicSamples(samples, report, async ([name]: string[], record: any) => {
    assert.ok(name);
    visited.push(name);
    record.stage = "source-provenance";
    if (name === "bad") throw new Error("private capture canary");
  }, () => receipts.push(JSON.parse(JSON.stringify(report)))), /bad@source-provenance/);
  assert.deepEqual(visited, ["first", "bad", "last"]);
  assert.equal(report.status, "failed");
  assert.deepEqual(report.sampleAttempts.map((x: any) => x.status), ["passed", "failed", "passed"]);
  assert.equal(JSON.stringify(receipts).includes("private capture canary"), false);
});
test("all successful independent samples qualify and a failed receipt publication is not swallowed", async () => {
  const report: any = {};
  await collectPublicSamples([["one"], ["two"]], report, async () => {}, () => {});
  assert.equal(report.status, "passed");
  assert.deepEqual(report.sampleAttempts.map((x: any) => x.stage), ["complete", "complete"]);
  await assert.rejects(collectPublicSamples([["one"]], {}, async () => {}, () => {
    throw new Error("cannot publish");
  }), /cannot publish/);
});
