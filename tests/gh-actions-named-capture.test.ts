import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const pythonAvailable = spawnSync("python3", ["--version"], { timeout: 5_000 }).status === 0;
const options = { skip: pythonAvailable ? false : "Python 3 is required for the archive inventory proof", timeout: 30_000 };
const sha = (bytes: string | Buffer) => createHash("sha256").update(bytes).digest("hex");

// Controlled local transport and ZIP data test the collector, not public qualification.
function fixture(unknown: boolean) {
  const directory = mkdtempSync(join(tmpdir(), "gh-named-capture-"));
  const expectation = { name: "controlled", repository: "fixture/matrix", runId: "123", attempt: 1,
    headSha: "a".repeat(40), workflowPath: ".github/workflows/test.yml", totalJobs: 2,
    jobs: [{ id: 45, label: "fast", conclusion: "failure", stepNumber: 3 },
      { id: 67, label: "full", conclusion: "success", stepNumber: 3 }],
    step: "Test", failedJobs: ["fast"], siblingJobs: ["full"], failureBody: "FAILED test_case - worker crashed",
    siblingBody: "100 passed", siblingMeaning: "Controlled sibling aggregate.", sourceLicense: "MIT", sourceLicenseUrl: "controlled" };
  const run = { id: 123, head_sha: expectation.headSha, run_attempt: 1, path: expectation.workflowPath,
    repository: { full_name: expectation.repository, private: false }, status: "completed" };
  const jobs = { total_count: 2, jobs: expectation.jobs.map(job => ({ id: job.id, run_id: 123, name: job.label,
    status: "completed", conclusion: job.conclusion, completed_at: "2026-12-07T10:00:00Z",
    steps: [{ name: "Test", number: job.stepNumber, conclusion: job.conclusion }] })) };
  const step = unknown ? "UNKNOWN STEP" : "Test", timestamp = "2026-12-07T09:59:59.000Z";
  const source = expectation.jobs.map(job => {
    const bodies = [...Array.from({ length: 100 }, (_, index) => `preparation ${index} ${"x".repeat(150)}`),
      "##[group]Run pnpm test", "\x1b[36;1mpnpm test\x1b[0m", "shell: /usr/bin/bash -e {0}", "##[endgroup]",
      job.conclusion === "failure" ? expectation.failureBody : expectation.siblingBody];
    return bodies.map(body => `${job.label}\t${step}\t${timestamp} ${body}\n`).join("");
  }).join("");
  for (const name of ["scripts", "fixtures/gh-actions", "dist/profiles", "dist/raw", "cache/gh"]) {
    mkdirSync(join(directory, name), { recursive: true });
  }
  writeFileSync(join(directory, "package.json"), '{"type":"module"}\n');
  for (const script of ["gh-actions-named-holdout.mjs", "gh-actions-named-proof.mjs", "gh-actions-named-source.mjs", "gh-actions-render-proof.mjs", "gh-actions-archive-proof.py"]) {
    copyFileSync(join(root, "scripts", script), join(directory, "scripts", script));
  }
  writeFileSync(join(directory, "fixtures/gh-actions/public-named-step-expectation.json"), JSON.stringify(expectation));
  writeFileSync(join(directory, "dist/profiles/gh-actions.js"),
    `export { createGhActionsView } from ${JSON.stringify(new URL("../src/profiles/gh-actions.ts", import.meta.url).href)};\n`);
  writeFileSync(join(directory, "dist/raw/index.js"),
    `export { RawStore } from ${JSON.stringify(new URL("../src/raw/index.ts", import.meta.url).href)};\n`);
  const transport = join(directory, "transport.mjs");
  writeFileSync(transport, `import cp from "node:child_process";
import { syncBuiltinESMExports } from "node:module";
const original = cp.spawnSync;
cp.spawnSync = (file, args, options) => {
  if (file !== "gh") return original(file, args, options);
  let result;
  if (JSON.stringify(args) === JSON.stringify(["--version"])) result = "gh version 2.79.0 (controlled)\\n";
  else if (JSON.stringify(args) === JSON.stringify(["run", "view", "123", "--log", "--repo", "fixture/matrix", "--attempt", "1"])) result = ${JSON.stringify(source)};
  else if (JSON.stringify(args) === JSON.stringify(["api", "repos/fixture/matrix/actions/runs/123/attempts/1"])) result = ${JSON.stringify(JSON.stringify(run))};
  else if (JSON.stringify(args) === JSON.stringify(["api", "repos/fixture/matrix/actions/runs/123/attempts/1/jobs?per_page=100"])) result = ${JSON.stringify(JSON.stringify(jobs))};
  else throw new Error("Unexpected controlled gh invocation");
  return { status: 0, stdout: Buffer.from(result), stderr: Buffer.alloc(0) };
};
syncBuiltinESMExports();\n`);
  const archive = join(directory, "cache/gh/run-log-123-1.zip"), canary = "PRIVATE_ZIP_PAYLOAD_MUST_NOT_ENTER_INVENTORY";
  const zip = spawnSync("python3", ["-c", "import sys,zipfile\nwith zipfile.ZipFile(sys.argv[1],'w') as z:\n z.writestr('0_fast.txt',sys.argv[2])\n z.writestr('1_full.txt',sys.argv[2])", archive, canary],
    { encoding: "utf8", timeout: 5_000 });
  assert.equal(zip.status, 0, zip.stderr);
  return { directory, transport, archive, canary, source };
}

for (const unknown of [true, false]) {
  test(`named collector retains bounded archive metadata before ${unknown ? "UNKNOWN STEP rejection" : "successful qualification"}`, { ...options, skip: !unknown && process.platform === "win32"
    ? "Successful native holdout requires POSIX owner-only 0700/0600 modes" : options.skip }, () => {
    const f = fixture(unknown), evidence = join(f.directory, "evidence"), capture = join(f.directory, "capture");
    try {
      const child = spawnSync(process.execPath, ["--import", "tsx", "--import", pathToFileURL(f.transport).href,
        join(f.directory, "scripts/gh-actions-named-holdout.mjs")], { cwd: root, encoding: "utf8", timeout: 20_000,
        env: { PATH: process.env.PATH, XDG_CACHE_HOME: join(f.directory, "cache"),
          CANDIDATE_SHA: "b".repeat(40), CAPTURE_DIR: capture, EVIDENCE_DIR: evidence } });
      assert.equal(child.error, undefined);
      assert.equal(child.status, unknown ? 1 : 0, child.stderr);
      const report = JSON.parse(readFileSync(join(evidence, "named-holdout-measurements.json"), "utf8"));
      assert.equal(report.status, unknown ? "failed" : "passed");
      if (unknown) {
        assert.equal(report.failure, "capture lacks the expected native named-step failure");
        assert.deepEqual(report.nativeStepCounts, { "UNKNOWN STEP": 210 });
        assert.equal(report.qualification, undefined);
      } else {
        assert.equal(report.qualification.status, "passed");
        assert.equal(report.byteExact, true);
      }
      const inventoryPath = join(evidence, "controlled.archive-inventory.json");
      assert.ok(existsSync(inventoryPath), "archive metadata must survive named-step qualification failure");
      const inventoryBytes = readFileSync(inventoryPath), inventory = JSON.parse(inventoryBytes.toString("utf8"));
      assert.ok(inventoryBytes.length <= 65536);
      assert.equal(inventoryBytes.includes(Buffer.from(f.canary)), false);
      assert.equal(inventory.payloads_extracted, false);
      assert.equal(inventory.api_matching, "not_performed");
      assert.equal(inventory.unknown_step_cause, "not_determined");
      assert.deepEqual(inventory.archives[0].filename_shape_counts, { job: 2, step: 0, directory: 0, other: 0 });
      assert.equal(inventory.archives[0].sha256, sha(readFileSync(f.archive)));
      assert.equal(report.originalSha256, sha(f.source));
      assert.equal(readFileSync(join(capture, "controlled.log"), "utf8"), f.source);
      assert.equal(report.rawUploaded, false);
      assert.deepEqual(readdirSync(evidence).sort(), ["controlled.archive-inventory.json", "controlled.lean-first-screen.txt",
        "controlled.native-first-screen.txt", "named-holdout-measurements.json"]);
    } finally { rmSync(f.directory, { recursive: true, force: true }); }
  });
}
