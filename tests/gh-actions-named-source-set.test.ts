import assert from "node:assert/strict";
import { test } from "node:test";
import { createHash } from "node:crypto";
const { loadNamedSourceSet, selectNamedSource } = await import(new URL("../scripts/gh-actions-named-source.mjs", import.meta.url).href);
const { verifyNamedHoldout } = await import(new URL("../scripts/gh-actions-named-holdout.mjs", import.meta.url).href);
const sha = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");
const filename = (i: number) => "public-named-step-expectation.fixture-" + i + ".json";
const manifest = (names: string[]) => Buffer.from(JSON.stringify({
  schema: "hugr-lean/named-source-set/1", selectionRule: "first-eligible-in-declared-order", candidates: names,
}));
const pin = (i: number) => ({ name: "public-named", repository: "fixture/public", runId: String(100 + i), attempt: 1,
  headSha: "a".repeat(40), workflowPath: ".github/workflows/test.yml", totalJobs: 2,
  jobs: [{ id: 45 + i * 10, label: "fast", conclusion: "failure", stepNumber: 3 },
    { id: 46 + i * 10, label: "full", conclusion: "success", stepNumber: 4 }],
  step: "Test", failedJobs: ["fast"], siblingJobs: ["full"], failureBody: "FAILED test_case", siblingBody: "100 passed" });
function fixtures(count = 3) {
  const pins = Array.from({length: count}, (_, i) => pin(i + 1));
  const names = pins.map((_, i) => filename(i + 1));
  const data = new Map(names.map((name, i) => [name, Buffer.from(JSON.stringify(pins[i]))]));
  const set = loadNamedSourceSet(manifest(names), (name: string) => data.get(name)!);
  return { set, names, data };
}
function observed(p: ReturnType<typeof pin>, step = "Test") {
  const run = { id: Number(p.runId), head_sha: p.headSha, run_attempt: p.attempt, path: p.workflowPath,
    repository: { full_name: p.repository, private: false }, status: "completed" };
  const jobs = { total_count: 2, jobs: p.jobs.map(job => ({ id: job.id, run_id: Number(p.runId), name: job.label,
    status: "completed", conclusion: job.conclusion, completed_at: "2026-12-07T10:00:00Z",
    steps: [{ name: p.step, number: job.stepNumber, conclusion: job.conclusion }] })) };
  const bytes = Buffer.from("fast\t" + step + "\t2026-12-07T09:59:59Z " + p.failureBody + "\n" +
    "full\t" + step + "\t2026-12-07T09:59:59Z " + p.siblingBody + "\n");
  return { bytes, run, jobs, nativeStatus: 0 };
}
test("source set validates the entire fixed list before touching native transport", () => {
  const { names, data } = fixtures();
  const read = (name: string) => data.get(name)!;
  for (const bad of [[], [...names, names[0]!], ["../public-named-step-expectation.json"], Array.from({length:7}, (_,i)=>filename(i+1))]) {
    assert.throws(() => loadNamedSourceSet(manifest(bad), read));
  }
  const duplicate = new Map(data); duplicate.set(names[1]!, data.get(names[0]!)!);
  assert.throws(() => loadNamedSourceSet(manifest(names), (name: string) => duplicate.get(name)!),
    /duplicate source-set run\/attempt/);
  const invalid = new Map(data); invalid.set(names[0]!, Buffer.from(JSON.stringify({...pin(1), step:"UNKNOWN STEP"})));
  assert.throws(() => loadNamedSourceSet(manifest(names), (name: string) => invalid.get(name)!));
});
test("first eligible source is selected by raw evidence alone; every observation retained before rendering", async () => {
  const { set, names } = fixtures();
  const calls: string[] = [], published: any[] = [];
  const first = observed(pin(1), "UNKNOWN STEP"), second = observed(pin(2)), third = observed(pin(3));
  const original = Buffer.from(second.bytes);
  const { selected, receipt } = await selectNamedSource(set, (candidate: any) => {
    calls.push(candidate.filename);
    if (candidate.filename === names[0]) return first;
    if (candidate.filename === names[1]) return second;
    second.bytes.fill(0); // the selected source must own its capture
    return third;
  }, (r: any) => published.push(JSON.parse(JSON.stringify(r))));
  assert.deepEqual(calls, names);
  assert.deepEqual(receipt.candidates.map((r: any) => r.status), ["named-source-unavailable","eligible","eligible"]);
  assert.equal(receipt.selected.filename, names[1]);
  assert.deepEqual(selected.bytes, original);
  assert.equal(receipt.selected.originalSha256, sha(original));
  assert.equal(receipt.qualification, false);
  assert.equal(receipt.rendererInvoked, false);
  assert.equal(receipt.rawUploaded, false);
  assert.equal(published.at(-1).status, "source-selected");
  // A selected source does not pass the strict view gate just because it has
  // both native rows. The renderer failure is not a reason to select #3.
  assert.throws(() => verifyNamedHoldout(selected.original, "", selected.run, selected.jobs, selected.expectation));
  assert.equal(receipt.selected.filename, names[1]);
  assert.equal(calls.length, 3);
});
test("source unavailable, incorrect metadata, nonzero native status and encoding failure never qualify", async () => {
  const { set } = fixtures(6);
  const statuses = [
    observed(pin(1),"UNKNOWN STEP"),
    {...observed(pin(2)),run:{...observed(pin(2)).run,head_sha:"b".repeat(40)}},
    {...observed(pin(3)),nativeStatus:1},
    {...observed(pin(4)),bytes:Buffer.from([0xff])},
    {...observed(pin(5)),bytes:Buffer.alloc(16*1024*1024+1)},
  ];
  let i=0;
  const { selected, receipt } = await selectNamedSource(set, () => {
    const value = statuses[i++];
    if (!value) throw new Error("PRIVATE_EXCEPTION_CANARY");
    return value;
  });
  assert.equal(selected, undefined);
  assert.equal(receipt.status,"no-eligible-source");
  assert.equal(receipt.selected,null);
  assert.deepEqual(receipt.candidates.map((r: any)=>r.status),
    ["named-source-unavailable","metadata-rejected","transport-unavailable","source-encoding-rejected","source-size-rejected","transport-unavailable"]);
  assert.ok(!JSON.stringify(receipt).includes("PRIVATE_EXCEPTION_CANARY"));
});
test("one exact native row, wrong job, wrong step or altered result body cannot admit a source", async () => {
  const { set } = fixtures(1);
  const original = observed(pin(1));
  for (const change of [
    original.bytes.toString().replace("100 passed","101 passed"),
    original.bytes.toString().replace("full\tTest","fast\tTest"),
    original.bytes.toString().replace("full\tTest","full\tOther"),
    original.bytes.toString().split("\n")[0]!,
  ]) {
    const { selected, receipt } = await selectNamedSource(set, () => ({...original, bytes: Buffer.from(change)}));
    assert.equal(selected,undefined);
    assert.equal(receipt.candidates[0].status,"named-source-unavailable");
  }
});
