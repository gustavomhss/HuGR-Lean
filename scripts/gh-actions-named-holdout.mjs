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
import { loadNamedSourceSet, selectNamedSource, verifyNamedMetadata } from "./gh-actions-named-source.mjs";

/** API metadata fixes provenance only; actual native frames must establish the named pair. */
export function verifyNamedHoldout(original, view, run, jobs, expectation) {
  const sourceMetadata = verifyNamedMetadata(run, jobs, expectation);
  const named = verifyGhActionsNamedEvidence(original, view, expectation);
  return { status: "passed", ...named, sourceMetadata };
}

const sha = bytes => createHash("sha256").update(bytes).digest("hex");
const defaultExpectation = new URL("../fixtures/gh-actions/public-named-step-expectation.json", import.meta.url);

async function captureHoldout() {
  let expectationBytes = readFileSync(defaultExpectation), expectation = JSON.parse(expectationBytes);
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
  const candidateSha = process.env.CANDIDATE_SHA ?? execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
  let selected, selectionReceipt;
  const sourceSetMode = process.env.LEAN_NAMED_SOURCE_SET === "1";
  // The input set is frozen before any native capture and before importing the product.
  // The selected capture is never re-fetched for the pure-view oracle.
  if (sourceSetMode) {
    const manifest = new URL("../fixtures/gh-actions/public-named-source-set.json", import.meta.url);
    const sourceSet = loadNamedSourceSet(readFileSync(manifest),
      filename => readFileSync(new URL(filename, manifest)));
    const observation = await selectNamedSource(sourceSet, candidate => {
      const pin = candidate.expectation;
      const args = ["run", "view", pin.runId, "--log", "--repo", pin.repository, "--attempt", String(pin.attempt)];
      const endpoint = `repos/${pin.repository}/actions/runs/${pin.runId}/attempts/${pin.attempt}`;
      const captureStartedAt = new Date().toISOString(), fetchStart = performance.now(), result = gh(args);
      const fetchMs = performance.now() - fetchStart;
      const run = JSON.parse(gh(["api", endpoint]).stdout);
      const jobs = JSON.parse(gh(["api", endpoint + "/jobs?per_page=100"]).stdout);
      return { bytes: result.stdout, args, captureStartedAt, fetchMs,
        nativeStatus: result.status, nativeStderrBytes: result.stderr.length, run, jobs };
    }, receipt => writeFileSync(join(evidence, "named-source-selection.json"),
      JSON.stringify({ candidateSha, ...receipt }, null, 2) + "\n"));
    selected = observation.selected;
    selectionReceipt = observation.receipt;
    assert.ok(selected, "no independently pinned source has both native named-step results");
    expectationBytes = selected.expectationBytes;
    expectation = selected.expectation;

  }
  const report = { candidateSha,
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
    const captureStartedAt = selected?.captureStartedAt ?? new Date().toISOString(), fetchStart = performance.now();
    const result = selected ? { stdout: selected.bytes, stderr: { length: selected.nativeStderrBytes }, status: selected.nativeStatus } : gh(args);
    const fetchMs = selected?.fetchMs ?? performance.now() - fetchStart, bytes = result.stdout;
    if (selected) {
      assert.deepEqual(args, selected.args, "frozen selection command changed");
      assert.equal(sha(bytes), selected.originalSha256, "frozen selection bytes changed");
      report.sourceSetSelection = { filename: selected.filename, originalSha256: selected.originalSha256,
        expectationSha256: selected.expectationSha256, sourceSelectedBeforeRender: true };
    }
    const text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
    assert.ok(Buffer.from(text).equals(bytes), "native stdout is not exact UTF-8");
    writeFileSync(join(capture, expectation.name + ".log"), bytes, { mode: 0o600 });
    if (selected) {
      // Bind the exact selection to this checkout and the persisted source,
      // before loading or invoking the renderer.
      assert.ok(readFileSync(join(capture, expectation.name + ".log")).equals(bytes));
      writeFileSync(join(capture, "selected-public-named-expectation.json"), expectationBytes, { mode: 0o600, flag: "wx" });
      writeFileSync(join(capture, "selected-public-named-source.json"),
        JSON.stringify({ candidateSha, ...selectionReceipt.selected }, null, 2) + "\n",
        { mode: 0o600, flag: "wx" });
    }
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
    const run = selected?.run ?? JSON.parse(gh(["api", endpoint]).stdout);
    const jobs = selected?.jobs ?? JSON.parse(gh(["api", endpoint + "/jobs?per_page=100"]).stdout);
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
