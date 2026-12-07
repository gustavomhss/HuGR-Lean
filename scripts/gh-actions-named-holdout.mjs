/** A strict, independently pinned public named-step holdout. Raw bytes stay private. */
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, relative, resolve, sep } from "node:path";
import { performance } from "node:perf_hooks";
import { fileURLToPath, pathToFileURL } from "node:url";
import { verifyGhActionsNamedEvidence } from "./gh-actions-named-proof.mjs";

/** API metadata fixes provenance only; actual native frames must establish the named pair. */
export function verifyNamedHoldout(original, view, run, jobs, expectation) {
  assert.equal(String(run.id), expectation.runId, "holdout run ID changed");
  assert.equal(run.head_sha, expectation.headSha, "holdout source head changed");
  assert.equal(run.run_attempt, expectation.attempt, "holdout attempt changed");
  assert.equal(run.path, expectation.workflowPath, "holdout workflow changed");
  assert.equal(run.repository?.full_name, expectation.repository, "holdout repository changed");
  assert.equal(run.repository?.private, false, "holdout source must be public");
  assert.equal(run.status, "completed", "holdout run must be complete");
  assert.equal(jobs.total_count, expectation.totalJobs, "holdout job count changed");
  assert.equal(jobs.jobs.length, expectation.totalJobs, "holdout job page is incomplete");
  assert.equal(expectation.failedJobs.length, 1, "holdout must select one explicit failed job");
  assert.equal(expectation.siblingJobs.length, 1, "holdout must select one explicit sibling job");
  const relevantJobs = expectation.jobs.map(expected => {
    const found = jobs.jobs.filter(job => job.id === expected.id);
    assert.equal(found.length, 1, "pinned holdout job is missing or repeated");
    const job = found[0];
    assert.equal(String(job.run_id), expectation.runId, "holdout job belongs to another run");
    assert.equal(job.name, expected.label, "holdout job label changed");
    assert.equal(jobs.jobs.filter(other => other.name === expected.label).length, 1,
      "native job label is ambiguous across API job IDs");
    assert.equal(job.status, "completed", "holdout job must be complete");
    assert.equal(job.conclusion, expected.conclusion, "holdout job conclusion changed");
    const steps = job.steps.filter(step => step.name === expectation.step);
    assert.equal(steps.length, 1, "pinned holdout step is missing or ambiguous");
    assert.equal(steps[0].number, expected.stepNumber, "holdout step number changed");
    assert.equal(steps[0].conclusion, expected.conclusion, "holdout step conclusion changed");
    return { id: job.id, label: job.name, conclusion: job.conclusion, completedAt: job.completed_at,
      step: { name: steps[0].name, number: steps[0].number, conclusion: steps[0].conclusion } };
  });
  for (const [field, conclusion] of [["failedJobs", "failure"], ["siblingJobs", "success"]]) {
    assert.ok(relevantJobs.some(job => job.label === expectation[field][0] && job.conclusion === conclusion),
      "selected named pair contradicts pinned metadata");
  }
  const completedAt = jobs.jobs.map(job => job.completed_at).sort().at(-1);
  assert.ok(Number.isFinite(Date.parse(completedAt)), "holdout completion time is missing");
  const named = verifyGhActionsNamedEvidence(original, view, expectation);
  return { status: "passed", ...named, sourceMetadata: { totalJobs: jobs.total_count, relevantJobs, completedAt,
    scope: "API provenance is separate; only the displayed pair is qualified from native rows",
    siblingMeaning: expectation.siblingMeaning } };
}

const sha = bytes => createHash("sha256").update(bytes).digest("hex");
const defaultExpectation = new URL("../fixtures/gh-actions/public-named-step-expectation.json", import.meta.url);

async function captureHoldout() {
  const expectationBytes = readFileSync(defaultExpectation), expectation = JSON.parse(expectationBytes);
  const capture = resolve(process.env.CAPTURE_DIR ?? ".gh-actions-captures");
  const evidence = resolve(process.env.EVIDENCE_DIR ?? ".gh-actions-evidence");
  const inside = (parent, child) => { const path = relative(parent, child); return path === "" || (!path.startsWith(".." + sep) && path !== ".." && !path.startsWith(sep)); };
  assert.ok(!inside(capture, evidence) && !inside(evidence, capture), "capture and artifact directories must be separate");
  mkdirSync(capture, { recursive: true, mode: 0o700 });
  mkdirSync(evidence, { recursive: true });
  const native = args => spawnSync("gh", args, { encoding: null, maxBuffer: 64 * 1024 * 1024, timeout: 240_000 });
  const gh = args => {
    const result = native(args);
    assert.equal(result.error, undefined, "native gh spawn failed");
    assert.equal(result.status, 0, "native gh command failed");
    return result;
  };
  const version = gh(["--version"]).stdout.toString("utf8").split("\n")[0];
  assert.match(version, /^gh version 2\.79\.0(?: |$)/u, "holdout requires pinned gh 2.79.0");
  const report = { candidateSha: process.env.CANDIDATE_SHA ?? execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(),
    name: expectation.name, repository: expectation.repository, runId: expectation.runId, attempt: expectation.attempt,
    runHeadSha: expectation.headSha, workflowPath: expectation.workflowPath, nativeVersion: version,
    platform: process.platform, arch: process.arch, node: process.version, sourceKind: "genuine-public-external-run",
    scope: "native public stdout, pure view, named-pair source oracle and byte-exact RawStore; installed PTY measured separately",
    sourceLicense: expectation.sourceLicense, sourceLicenseUrl: expectation.sourceLicenseUrl,
    expectationSha256: sha(expectationBytes),
    rawUploaded: false, status: "started" };
  const publish = () => writeFileSync(join(evidence, "named-holdout-measurements.json"), JSON.stringify(report, null, 2) + "\n");
  let tokenizer;
  try {
    if (process.env.TOKENIZER_ROOT) {
      const require = createRequire(join(process.env.TOKENIZER_ROOT, "package.json"));
      tokenizer = require("@dqbd/tiktoken").get_encoding("o200k_base");
    }
    const metric = text => ({ bytes: Buffer.byteLength(text), tokens: tokenizer ? tokenizer.encode(text, [], []).length : null });
    report.tokenizer = tokenizer ? "@dqbd/tiktoken@1.0.22 o200k_base" : null;
    const args = ["run", "view", expectation.runId, "--log", "--repo", expectation.repository, "--attempt", String(expectation.attempt)];
    const captureStartedAt = new Date().toISOString(), fetchStart = performance.now(), result = gh(args);
    const fetchMs = performance.now() - fetchStart, bytes = result.stdout;
    const text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
    assert.ok(Buffer.from(text).equals(bytes), "native stdout is not exact UTF-8");
    writeFileSync(join(capture, expectation.name + ".log"), bytes, { mode: 0o600 });
    writeFileSync(join(evidence, expectation.name + ".native-first-screen.txt"), bytes.subarray(0, 16 * 1024));
    const stepCounts = {};
    for (const line of text.split("\n")) {
      const fields = /^[^\t\r\n]+\t([^\t\r\n]+)\t/u.exec(line);
      if (fields) stepCounts[fields[1]] = (stepCounts[fields[1]] ?? 0) + 1;
    }
    Object.assign(report, { args, nativeLogInvocations: 1, nativeStatus: result.status, original: metric(text),
      sourceInputLimitBytes: 16 * 1024 * 1024,
      originalSha256: sha(bytes), captureStartedAt, fetchMs, nativeStderrBytes: result.stderr.length, nativeStepCounts: stepCounts });
    publish();
    // Preserve bounded cache metadata even when native labels cannot qualify the named pair.
    // This diagnoses archive shape only; it cannot supply labels or satisfy the source oracle.
    const archive = spawnSync("python3", [join(dirname(fileURLToPath(import.meta.url)), "gh-actions-archive-proof.py"),
      "--run-id", expectation.runId, "--output", join(evidence, expectation.name + ".archive-inventory.json")],
    { encoding: "utf8", timeout: 30_000, maxBuffer: 128 * 1024 });
    assert.equal(archive.status, 0, "named holdout archive diagnostic failed");
    assert.ok(bytes.length <= report.sourceInputLimitBytes, "named holdout exceeds the collector's 16 MiB source limit");
    const endpoint = `repos/${expectation.repository}/actions/runs/${expectation.runId}/attempts/${expectation.attempt}`;
    const run = JSON.parse(gh(["api", endpoint]).stdout), jobs = JSON.parse(gh(["api", endpoint + "/jobs?per_page=100"]).stdout);
    const { createGhActionsView } = await import("../dist/profiles/gh-actions.js");
    const { RawStore } = await import("../dist/raw/index.js");
    const beforeRss = process.memoryUsage().rss, times = [];
    let view;
    for (let attempt = 0; attempt < 3; attempt++) {
      const started = performance.now();
      view = createGhActionsView(text, { logFailed: false, maxViewBytes: 12 * 1024 });
      times.push(performance.now() - started);
    }
    assert.ok(view, "named holdout was not recognized");
    assert.ok(Buffer.byteLength(view.text) <= 16 * 1024 && Buffer.byteLength(view.text) < bytes.length,
      "named holdout must fit in a smaller first view");
    writeFileSync(join(evidence, expectation.name + ".lean-first-screen.txt"), view.text);
    report.qualification = verifyNamedHoldout(text, view.text, run, jobs, expectation);
    const originalLines = text.split("\n"), viewLines = view.text.split("\n");
    const visibility = location => {
      const before = originalLines.slice(0, location.line - 1).join("\n");
      const byteStart = Buffer.byteLength(before) + (location.line > 1 ? 1 : 0);
      const byteEnd = byteStart + Buffer.byteLength(originalLines[location.line - 1]);
      return { ...location, nativeByteStart: byteStart, nativeByteEnd: byteEnd,
        nativeFirstScreenVisible: byteEnd <= 16 * 1024,
        compactDisplayLine: viewLines.findIndex(line => line.startsWith(`  L${location.line} `)) + 1 };
    };
    report.firstViewEvidence = { budgetBytes: 16 * 1024, nativeWindowBytes: Math.min(bytes.length, 16 * 1024),
      compactWindowBytes: Buffer.byteLength(view.text),
      failure: visibility(report.qualification.named.failure), sibling: visibility(report.qualification.named.comparison),
      scope: "objective evidence visibility and source locations; no human reading-time or statistical speedup claim" };
    report.captureAgeAfterCompletionMs = Date.parse(captureStartedAt) - Date.parse(report.qualification.sourceMetadata.completedAt);
    const directory = join(capture, "raw-" + expectation.name), raw = new RawStore({ directory });
    const saveStart = performance.now(), id = await raw.put(text), recovered = await raw.get(id);
    assert.ok(typeof recovered === "string" && Buffer.from(recovered).equals(bytes), "named holdout recovery differs from native bytes");
    assert.equal(statSync(directory).mode & 0o777, 0o700, "raw directory must be owner-only");
    assert.equal(statSync(join(directory, id + ".json")).mode & 0o777, 0o600, "raw file must be owner-only");
    Object.assign(report, { view: metric(view.text), viewSha256: sha(view.text), recoveredSha256: sha(Buffer.from(recovered)),
      byteExact: true, viewLatencyMs: times, saveAndReadbackMs: performance.now() - saveStart,
      rssDeltaBytes: process.memoryUsage().rss - beforeRss, peakRssKiB: process.resourceUsage().maxRSS,
      rawDirectoryMode: "0700", rawFileMode: "0600" });
    report.status = "passed";
  } catch (error) {
    report.status = "failed";
    report.failure = error instanceof Error ? error.message.slice(0, 1000) : "named holdout qualification failed";
    throw error;
  } finally {
    tokenizer?.free();
    publish();
  }
  process.stdout.write(JSON.stringify(report) + "\n");
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  captureHoldout().catch(error => {
    process.stderr.write(JSON.stringify({ error: error instanceof Error ? error.message.slice(0, 1000) : "named holdout failed" }) + "\n");
    process.exitCode = 1;
  });
}
