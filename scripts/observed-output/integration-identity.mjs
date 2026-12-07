#!/usr/bin/env node
// New delivery qualification: record the actual integrated tree without changing historical pins.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const STUDY = "3b7c46bc3e785dbf5f3c92fb23ed390a6f41cfe3";
const DELIVERY = "0639699d0db929d31ba139e3785dfdab2b0237bf";
const env = process.env, errors = [];
const git = (...args) => execFileSync("git", args, { cwd: ROOT, encoding: "utf8", timeout: 10000 }).trim();
const report = { schema: 1, scope: "Prospective Linux delivery integration, not historical study readmission",
  status: "rejected", candidateSHA: env.CANDIDATE_SHA ?? null, githubSHA: env.GITHUB_SHA ?? null,
  workflowSHA: env.GITHUB_WORKFLOW_SHA ?? null, workflowRef: env.GITHUB_WORKFLOW_REF ?? null,
  repository: env.GITHUB_REPOSITORY ?? null, event: env.GITHUB_EVENT_NAME ?? null,
  ref: env.GITHUB_REF ?? null, runId: env.GITHUB_RUN_ID ?? null, runAttempt: env.GITHUB_RUN_ATTEMPT ?? null,
  platform: process.platform, arch: process.arch, node: process.version,
  nodeSHA256: createHash("sha256").update(readFileSync(process.execPath)).digest("hex"),
  historicalStudy: STUDY, requiredDelivery: DELIVERY, recordedAt: new Date().toISOString(), errors };
function verify(name, action) { try { action(); } catch (error) { errors.push({ check: name, message: error.message }); } }
verify("exact candidate", () => {
  for (const value of [report.candidateSHA, report.githubSHA, report.workflowSHA]) assert.match(value ?? "", /^[0-9a-f]{40}$/);
  report.checkoutSHA = git("rev-parse", "HEAD"); report.sourceTree = git("rev-parse", "HEAD:src");
  report.tree = git("rev-parse", "HEAD^{tree}");
  assert.equal(report.candidateSHA, report.githubSHA); assert.equal(report.candidateSHA, report.workflowSHA);
  assert.equal(report.candidateSHA, report.checkoutSHA);
  assert.equal(git("diff", "--name-only", "HEAD"), "", "Tracked candidate files are modified");
});
verify("workflow and platform", () => {
  assert.equal(report.repository, "gustavomhss/HuGR-Lean"); assert.equal(process.platform, "linux");
  assert.equal(process.arch, "x64"); assert.equal(env.RUNNER_OS, "Linux");
  assert.equal(report.node, "v24.22.3");
  assert.equal(report.nodeSHA256, "a7ec1b37e6ff9d187e4198c5b6df9a4eb1c74dd31804fb3bac55cc4ceca1ac01",
    "Use the complete official distribution selected by integration-runtime.sh");
  assert(["push", "workflow_dispatch"].includes(report.event));
  assert.equal(report.workflowRef, `gustavomhss/HuGR-Lean/.github/workflows/observed-output-integration.yml@${report.ref}`);
  if (report.event === "push") assert.match(report.ref ?? "", /^refs\/heads\/codex\/lean-observed-integration-.+/);
});
verify("published ancestors and retained curl delivery", () => {
  git("merge-base", "--is-ancestor", STUDY, "HEAD"); git("merge-base", "--is-ancestor", DELIVERY, "HEAD");
  assert.equal(git("diff", "--name-only", DELIVERY, "HEAD", "--", "src/cli", "package.json", "package-lock.json"), "",
    "The integration changed delivery CLI behavior or package dependencies");
});
verify("immutable historical study materials", () => {
  assert.equal(git("diff", "--no-renames", "--name-only", "--diff-filter=MDT", STUDY, "HEAD", "--",
    "fixtures/observed-output", "docs/plans/observed-output", "scripts/observed-output", ".github/workflows"), "",
  "Previously published research sources, fixtures, protocols or workflows changed");
});
report.status = errors.length ? "rejected" : "verified";
assert(env.INTEGRATION_IDENTITY_PATH, "INTEGRATION_IDENTITY_PATH is required");
mkdirSync(dirname(resolve(env.INTEGRATION_IDENTITY_PATH)), { recursive: true });
writeFileSync(env.INTEGRATION_IDENTITY_PATH, JSON.stringify(report, null, 2) + "\n", { flag: "wx" });
assert.equal(errors.length, 0, JSON.stringify(errors));
console.log(`Integrated candidate verified: ${report.checkoutSHA}; source tree ${report.sourceTree}`);
