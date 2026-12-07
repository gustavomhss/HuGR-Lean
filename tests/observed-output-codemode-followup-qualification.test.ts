import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
// @ts-expect-error Repository research scripts are runtime JavaScript.
import { qualificationAccounting, retainCaseEvidence } from "../scripts/observed-output/codemode-followup-qualification.mjs";

test("the failed canonical CI worker retains its actual saved request, usage and ownership without passing", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "codemode-failed-qualification-"));
  try {
    const archive = path.resolve("fixtures/observed-output/codemode/v10/qualification-blocks/source-11c0ea1/ci-proof.zip");
    assert.equal(createHash("sha256").update(await readFile(archive)).digest("hex"), "ecc344b45596536bbc566315cac1f0b631c32957d6ed6351c099a34969d2c493");
    execFileSync("python3", ["-c", "import pathlib,sys,zipfile; z=zipfile.ZipFile(sys.argv[1]); root=pathlib.Path(sys.argv[2]); [(root/name).parent.mkdir(parents=True,exist_ok=True) or (root/name).write_bytes(z.read(name)) for name in ['native/normal-a/report.json','native/normal-a-supervision/descendants.json']]", archive, root]);
    const workerFailure = { name: "Error", message: "Canonical native worker exited unsuccessfully", code: 1 };
    const result = await retainCaseEvidence(path.join(root, "native/normal-a"), path.join(root, "native/normal-a-supervision"), workerFailure);
    assert.deepEqual(result.failure, workerFailure); assert.deepEqual(result.evidenceErrors, []);
    assert.equal(result.report.requests, 1); assert.equal(result.report.knownPhysicalSubtotal, 49);
    assert.equal(result.report.observation.complete, false);
    assert.equal(result.report.observed.analysis.usage.primaryTokens, null);
    assert.equal(result.report.observed.backendReceipt.forced, true);
    assert.equal(result.ownership.workerReturnCode, 1);
    assert.equal(result.ownership.cleanupComplete, true); assert.deepEqual(result.ownership.remainingChildren, []);
    assert.deepEqual(qualificationAccounting([{ attempted: true, report: result.report }, { attempted: false, report: null }]),
      { syntheticRequests: 1, knownSyntheticRequestSubtotal: 1, knownSyntheticTokenSubtotal: 49 });
  } finally { await rm(root, { recursive: true, force: true }); }
});

test("a missing report never erases a surviving cleanup receipt or becomes zero-cost success", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "codemode-missing-qualification-"));
  try {
    await mkdir(path.join(root, "supervision"));
    await writeFile(path.join(root, "supervision/descendants.json"), JSON.stringify({ workerReturnCode: 1, cleanupComplete: true }));
    const result = await retainCaseEvidence(path.join(root, "missing-case"), path.join(root, "supervision"), null);
    assert.equal(result.report, null); assert.equal(result.ownership.workerReturnCode, 1);
    assert.equal(result.failure.name, "EvidenceReadError"); assert.equal(result.evidenceErrors.length, 1);
    assert.equal(result.evidenceErrors[0].artifact, "report.json");
    assert.deepEqual(qualificationAccounting([{ attempted: true, report: null }]),
      { syntheticRequests: null, knownSyntheticRequestSubtotal: 0, knownSyntheticTokenSubtotal: 0 });
  } finally { await rm(root, { recursive: true, force: true }); }
});
