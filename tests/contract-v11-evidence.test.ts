import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, mkdir, readFile, readdir, rm, symlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
// @ts-expect-error Research helpers do not ship declarations.
import { verifyArchive, retainedFile } from "../scripts/observed-output/contract-v11/archive-evidence.mjs";
// @ts-expect-error Research helpers do not ship declarations.
import { verifyCIRecords, verifyReviewReceipt, verifyQualificationMembers } from "../scripts/observed-output/contract-v11/admission-evidence.mjs";
// @ts-expect-error Research helpers do not ship declarations.
import { verifyRawNativeControl } from "../scripts/observed-output/contract-v11/native-evidence.mjs";
// @ts-expect-error Research helpers do not ship declarations.
import { artifact, hash, json, readContracts } from "../scripts/observed-output/contract-v11/plan.mjs";
import type { Data } from "./contract-v11-fixtures.js";
const testLinux = process.platform === "linux" ? test : test.skip;

test("actual ZIP, complete index and unpacked bytes must agree; replacements, extras and symlinks fail", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "contract-v11-evidence-"));
  try {
    await mkdir(path.join(root, "ci/unpacked/native"), { recursive: true });
    const content = Buffer.from('{"syntheticOnly":true,"evidence":"exact bytes"}\n');
    await writeFile(path.join(root, "ci/unpacked/native/report.json"), content);
    execFileSync("python3", ["-c", "import pathlib,sys,zipfile; p=pathlib.Path(sys.argv[1]); z=zipfile.ZipFile(p/'ci/artifact.zip','w',zipfile.ZIP_DEFLATED); z.write(p/'ci/unpacked/native/report.json','native/report.json'); z.close()", root]);
    const zip = await readFile(path.join(root, "ci/artifact.zip"));
    const index = Buffer.from(json({ archive: "artifact.zip", bytes: zip.length, sha256: hash(zip), files: [artifact("native/report.json", content)] }));
    await writeFile(path.join(root, "ci/index.json"), index);
    const evidence = { archive: artifact("ci/artifact.zip", zip), index: artifact("ci/index.json", index), unpackedDirectory: "ci/unpacked" };
    const valid = await verifyArchive(root, evidence); assert.equal(valid.verified.members, 1); assert.deepEqual(valid.files.get("native/report.json"), content);
    await writeFile(path.join(root, "ci/artifact.zip"), Buffer.concat([zip, Buffer.from("changed")]));
    await assert.rejects(() => verifyArchive(root, evidence), /Changed retained evidence/); await writeFile(path.join(root, "ci/artifact.zip"), zip);
    await writeFile(path.join(root, "ci/unpacked/native/report.json"), "substituted report");
    await assert.rejects(() => verifyArchive(root, evidence)); await writeFile(path.join(root, "ci/unpacked/native/report.json"), content);
    await writeFile(path.join(root, "ci/unpacked/unindexed.json"), "{}"); await assert.rejects(() => verifyArchive(root, evidence));
    await rm(path.join(root, "ci/unpacked/unindexed.json"));
    await symlink("native/report.json", path.join(root, "ci/unpacked/link.json")); await assert.rejects(() => verifyArchive(root, evidence));
    await assert.rejects(() => retainedFile(root, { ...evidence.index, file: "../index.json" }));
  } finally { await rm(root, { recursive: true, force: true }); }
});
function serviceFixture() {
  const candidateSHA = "a".repeat(40), repository = "gustavomhss/HuGR-Lean", bytes = Buffer.from("synthetic archive bytes for service binding test");
  const ci = { id: 123, head_sha: candidateSHA, status: "completed", conclusion: "success", event: "push", run_attempt: 1,
    path: ".github/workflows/response-contract-study.yml", repository: { full_name: repository }, head_commit: { id: candidateSHA },
    url: `https://api.github.com/repos/${repository}/actions/runs/123`, html_url: `https://github.com/${repository}/actions/runs/123` };
  const q = { platform: "linux", identity: { head: candidateSHA, workflowSHA: candidateSHA, runId: "123", runAttempt: "1" } };
  const metadata = { id: 456, expired: false, name: `response-contract-study-proof-${candidateSHA}`, size_in_bytes: bytes.length,
    digest: "sha256:" + hash(bytes), archive_download_url: `https://api.github.com/repos/${repository}/actions/artifacts/456/zip`, workflow_run: { id: 123, head_sha: candidateSHA } };
  const admission = { ci: { ...ci, platform: "linux" }, artifactSHA256: hash(bytes) };
  return { pins: { candidateSHA, repository }, bytes, ci, q, metadata, admission };
}
test("retained service run/head/attempt and artifact metadata must match actual qualification and archive", () => {
  const fixture = serviceFixture(), { admission, pins, q, ci, metadata, bytes } = fixture;
  verifyCIRecords(admission, pins, q, ci, metadata, bytes);
  assert.throws(() => verifyCIRecords(admission, pins, q, ci, metadata, Buffer.from("replacement archive")));
  for (const mutate of [
    (f: Data) => { f.q.identity.runId = "999"; }, (f: Data) => { f.q.identity.runAttempt = "2"; },
    (f: Data) => { f.q.identity.workflowSHA = "b".repeat(40); }, (f: Data) => { f.ci.head_commit.id = "b".repeat(40); },
    (f: Data) => { f.metadata.workflow_run.id = 999; }, (f: Data) => { f.metadata.digest = "sha256:" + "0".repeat(64); },
    (f: Data) => { f.ci.conclusion = f.admission.ci.conclusion = "failure"; },
  ]) {
    const changed = structuredClone(fixture); mutate(changed);
    assert.throws(() => verifyCIRecords(changed.admission, changed.pins, changed.q, changed.ci, changed.metadata, bytes));
  }
});
test("two real review receipt files bind approval and the exact frozen task/bundle/qualification/output", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "contract-v11-review-"));
  try {
    const admission = { manifestSHA256: "a".repeat(64), pinsSHA256: "b".repeat(64), candidateSHA: "c".repeat(40), qualificationSHA256: "d".repeat(64),
      artifactSHA256: "e".repeat(64), taskRevisionSHA256: "f".repeat(64), outputDirectory: "/tmp/synthetic-fixed-output", ci: { id: 123, run_attempt: 1 } };
    for (const reviewer of ["independent-one", "independent-two"]) {
      const { ci, ...bound } = admission;
      const receipt = { schema: "contract-v11-method-review-1", reviewer, independent: true, decision: "approved", ...bound, ciRunID: ci.id, runAttempt: ci.run_attempt };
      const bytes = Buffer.from(json(receipt)), file = reviewer + ".json", declared = { reviewer, decision: "approved", receiptSHA256: hash(bytes), receipt: artifact(file, bytes) };
      await writeFile(path.join(root, file), bytes); verifyReviewReceipt(await retainedFile(root, declared.receipt), declared, admission);
      await writeFile(path.join(root, file), bytes.toString().replace('"approved"', '"hold"'));
      await assert.rejects(() => retainedFile(root, declared.receipt), /Changed retained evidence/);
      const altered = Buffer.from(json({ ...receipt, taskRevisionSHA256: "0".repeat(64) }));
      assert.throws(() => verifyReviewReceipt(altered, { ...declared, receiptSHA256: hash(altered), receipt: artifact(file, altered) }, admission));
    }
  } finally { await rm(root, { recursive: true, force: true }); }
});
test("qualification bytes substituted under an otherwise valid digest-shaped declaration are rejected first", () => {
  const original = Buffer.from('{"syntheticOnly":true,"candidate":"one"}'), changed = Buffer.from('{"syntheticOnly":true,"candidate":"two"}');
  assert.throws(() => verifyQualificationMembers(new Map([["native/report.json", changed]]), {}, original, { qualificationSHA256: hash(original) }), /differs byte-for-byte/);
});
test("raw native reanalysis checks actual archived SDK usage, SSE/export, HTTP system and process receipts", async () => {
  // Closed P10 synthetic infrastructure evidence exercises shared raw decoders only; it is never P11 utility evidence.
  const archive = path.resolve("fixtures/observed-output/codemode/v10/admission/source-56206214/ci-proof.zip"), root = await mkdtemp(path.join(os.tmpdir(), "contract-v11-raw-"));
  try {
    const { systems } = await readContracts();
    execFileSync("python3", ["-c", "import pathlib,sys,zipfile; p=pathlib.Path(sys.argv[2]); z=zipfile.ZipFile(sys.argv[1]); prefix='native/normal-a/'; [(p/pathlib.PurePosixPath(n).name).write_bytes(z.read(n)) for n in z.namelist() if n.startswith(prefix) and not n.endswith('/') and '/' not in n[len(prefix):]]", archive, root]);
    const files = new Map<string, Buffer>(); for (const file of await readdir(root)) files.set(file, await readFile(path.join(root, file)));
    const report = JSON.parse(files.get("report.json")!.toString()), input = JSON.parse(files.get("generation-input.json")!.toString());
    const read = (name: string) => { assert(files.has(name)); return files.get(name)!; }, options = { user: input.user, system: input.system, variants: systems };
    assert.equal(verifyRawNativeControl(read, report, options).knownTokens, 49);
    for (const [file, mutate] of [
      ["sdk-spans.json", (value: Data[]) => { value.find(span => span.name === "ai.streamText.doStream")!.attributes["ai.usage.inputTokens"]++; }],
      ["backend-process.json", (value: Data) => { value.forced = true; }],
      ["requests.json", (value: Data[]) => { value[0]!.messages.find((message: Data) => message.role === "system").content = systems.explicit; }],
    ] as [string, (value: any) => void][]) {
      const before = read(file), changed = JSON.parse(before.toString()); mutate(changed); files.set(file, Buffer.from(json(changed)));
      assert.throws(() => verifyRawNativeControl(read, report, options)); files.set(file, before);
    }
  } finally { await rm(root, { recursive: true, force: true }); }
});
