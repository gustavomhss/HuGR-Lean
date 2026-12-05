// Read-only preflight for controlled K3 captures. No inference or native execution.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { prototypeKubectlPods } from "../src/profiles/kubectl-pods.ts";
import { verifyVisibleObservations } from "./kubectl-pods-observations.mjs";

const runtimeRoot = fileURLToPath(new URL("../", import.meta.url));
const sources = ["kubectl-pods-model.ts", "kubectl-pods-parser.ts", "kubectl-pods.ts"]
  .map(name => "src/profiles/" + name);
const hash = bytes => createHash("sha256").update(bytes).digest("hex");
const git = (...args) => execFileSync("git", ["--no-optional-locks", "--no-replace-objects", "-C", runtimeRoot, ...args],
  { maxBuffer: 16 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"] });

function checkedFile(path, metadata, label, requireBytes = false) {
  assert.ok(metadata && /^[a-f0-9]{64}$/u.test(metadata.sha256), `${label}: missing SHA-256`);
  const bytes = readFileSync(path), sha256 = hash(bytes);
  assert.equal(sha256, metadata.sha256, `${label}: SHA-256 mismatch`);
  if (requireBytes || metadata.bytes !== undefined) {
    assert.ok(Number.isSafeInteger(metadata.bytes) && metadata.bytes >= 0, `${label}: invalid byte count`);
    assert.equal(bytes.length, metadata.bytes, `${label}: byte count mismatch`);
  }
  return { bytes, record: { path, sha256, bytes: bytes.length } };
}

function checkedWarnings(captures, caseId) {
  const namespace = dirname(caseId), path = join(captures, namespace, "warnings.txt");
  const receiptPath = path + ".receipt.json", receiptBytes = readFileSync(receiptPath);
  const receipt = JSON.parse(receiptBytes.toString("utf8"));
  assert.equal(receipt.exitCode, 0, "Warnings receipt: native command did not exit zero");
  assert.ok(Array.isArray(receipt.argv) && typeof receipt.argv[0] === "string" && receipt.argv[0].length > 0,
    "Warnings receipt: missing kubectl executable path");
  assert.deepEqual(receipt.argv.slice(1), ["events", "-n", namespace, "--types=Warning"],
    "Warnings receipt: argv or namespace differs from this case");
  const warnings = checkedFile(path, { sha256: receipt.stdoutSha256, bytes: receipt.stdoutBytes }, "Warnings", true);
  const stderrPath = path + ".stderr";
  let stderr = null;
  if (existsSync(stderrPath)) {
    stderr = checkedFile(stderrPath, { sha256: receipt.stderrSha256, bytes: receipt.stderrBytes }, "Warnings stderr", true).record;
  } else {
    assert.equal(receipt.stderrBytes, 0, "Warnings receipt: nonempty stderr file is missing");
    assert.equal(receipt.stderrSha256, hash(Buffer.alloc(0)), "Warnings receipt: absent stderr must have the empty hash");
  }
  return { warnings: warnings.record, warningsReceipt: { path: receiptPath, sha256: hash(receiptBytes), bytes: receiptBytes.length },
    warningsStderr: stderr };
}

/** Validate local, already captured input against the requested Git candidate.
 * Historical absolute paths in metrics are deliberately not used after relocation.
 * This is consistency evidence, not signed capture provenance or process admission. */
export function verifyK3Input(captureRoot, viewRoot, caseId, expectedCandidateSha) {
  assert.match(expectedCandidateSha, /^[a-f0-9]{40}$/u, "Expected candidate must be a full lowercase Git SHA");
  assert.match(caseId, /^[a-z0-9][a-z0-9.-]*\/pods-(?:default|events|no-events)\.txt$/u,
    "Expected CASE_ID such as checkout/pods-default.txt");
  const captures = resolve(captureRoot), views = resolve(viewRoot);
  const metricsPath = join(views, "metrics.json"), metricsBytes = readFileSync(metricsPath);
  const metrics = JSON.parse(metricsBytes.toString("utf8"));
  assert.equal(metrics.schema, "hugr-lean/kubectl-prototype-metrics/1", "Unsupported metrics schema");
  assert.equal(metrics.candidateSha, expectedCandidateSha, "Metrics candidate differs from expected candidate");
  assert.equal(metrics.workingTreeDirty, false, "Metrics were produced from a dirty working tree");
  assert.deepEqual(metrics.tokenizer, { package: "@dqbd/tiktoken", version: "1.0.22", encoding: "o200k_base" },
    "Metrics tokenizer differs from the pinned tokenizer");
  assert.equal(metrics.prototypeOnly, true, "Expected prototype-only metrics");
  assert.equal(metrics.activation, false, "Activation is outside this preflight");
  assert.ok(Array.isArray(metrics.inputs), "Metrics inputs must be a list");
  const selected = metrics.inputs.filter(input => input.id === caseId);
  assert.equal(selected.length, 1, "CASE_ID must select exactly one metrics input");
  const item = selected[0];
  assert.equal(item.admitted, true, "The metrics input was not admitted");
  assert.equal(item.truth?.status, "verified", "The metrics input has no verified truth snapshot");
  assert.deepEqual(item.truth.mismatches, [], "The metrics truth snapshot has mismatches");
  assert.equal(item.recovery?.verified, true, "The metrics input has no verified original copy");

  assert.equal(git("cat-file", "-t", expectedCandidateSha).toString("utf8").trim(), "commit",
    "Expected candidate must exist locally as a Git commit");
  assert.deepEqual(Object.keys(metrics.prototypeSourceHashes ?? {}).sort(), [...sources].sort(),
    "Metrics must pin all three prototype source files");
  const sourceMatches = Object.fromEntries(sources.map(path => {
    const candidateSha256 = hash(git("show", `${expectedCandidateSha}:${path}`));
    const runtimeSha256 = hash(readFileSync(join(runtimeRoot, path)));
    const metricSha256 = metrics.prototypeSourceHashes[path];
    assert.equal(metricSha256, candidateSha256, `${path}: source pin differs from candidate Git blob`);
    assert.equal(runtimeSha256, candidateSha256, `${path}: runtime source differs from candidate Git blob`);
    return [path, { metricSha256, candidateSha256, runtimeSha256 }];
  }));

  const input = checkedFile(join(captures, caseId), item.original, "Input", true);
  const view = checkedFile(join(views, caseId.replace(/\.txt$/u, ".lean.txt")), item.view, "View", true);
  const truth = checkedFile(join(captures, dirname(caseId), "truth.json"), item.truth, "Truth");
  const warnings = checkedWarnings(captures, caseId);
  const recallId = caseId.replace(/\.txt$/u, ".original.bin");
  const recall = checkedFile(join(views, recallId), item.recovery, "Recall");
  assert.ok(recall.bytes.equals(input.bytes), "Recall copy differs byte for byte from the original input");
  let raw;
  try { raw = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(input.bytes); }
  catch { throw new Error("Input is not valid UTF-8"); }
  assert.ok(Buffer.from(raw).equals(input.bytes), "Input decoding did not preserve original bytes");
  const prototype = prototypeKubectlPods(raw);
  assert.ok(prototype, "Runtime prototype did not admit the captured input");
  assert.ok(prototype.pods.every(pod => pod.namespace === dirname(caseId)),
    "Warnings receipt: case namespace differs from the described pods");
  const hint = `\nOriginal: ${recallId} (SHA-256 ${input.record.sha256}). Read this local file for complete evidence.\n`;
  const regenerated = Buffer.from(prototype.text + hint);
  assert.ok(regenerated.equals(view.bytes), "Regenerated prototype plus exact recall hint differs from the supplied view");
  const visibleVerification = verifyVisibleObservations(raw, prototype);
  const runtimeCommit = git("rev-parse", "--verify", "HEAD").toString("utf8").trim();
  const runtimeWorkingTreeDirty = Boolean(git("status", "--porcelain=v1", "--untracked-files=normal").toString("utf8").trim());
  return {
    schema: "hugr-lean/kubectl-k3-input-verification/1", status: "verified", caseId,
    candidateSha: expectedCandidateSha, runtimeCommit, runtimeWorkingTreeDirty,
    input: input.record, view: view.record, truth: truth.record, recall: recall.record, ...warnings,
    hint: { relativePath: recallId, sha256: hash(hint), bytes: Buffer.byteLength(hint) },
    metrics: { path: metricsPath, sha256: hash(metricsBytes), bytes: metricsBytes.length },
    sourceMatching: { status: "verified", sources: sourceMatches }, visibleVerification,
    scope: "Controlled-capture consistency only; no token recount, model comparison, activation or arbitrary native ownership proof",
  };
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try {
    assert.equal(process.argv.length, 6,
      "Usage: node --import tsx scripts/kubectl-pods-k3-input.mjs CAPTURE_ROOT VIEW_ROOT CASE_ID EXPECTED_CANDIDATE_SHA");
    console.log(JSON.stringify(verifyK3Input(...process.argv.slice(2))));
  } catch (error) {
    console.error(`K3 input verification failed: ${error.message}`);
    process.exitCode = 1;
  }
}
