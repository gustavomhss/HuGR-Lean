import assert from "node:assert/strict";
import test from "node:test";
import { createGhActionsView } from "../src/profiles/gh-actions.js";

const { verifyGhActionsRenderedEvidence: rendered } = await import(new URL("../scripts/gh-actions-render-proof.mjs", import.meta.url).href);
const { verifyGhActionsNamedEvidence: named } = await import(new URL("../scripts/gh-actions-named-proof.mjs", import.meta.url).href);

// Original controlled evidence; reproduces budget starvation without copying public logs.
const step = "Test browser";
const stamp = "2026-12-07T11:00:00.000Z";
const row = (job: string, body: string) => `${job}\t${step}\t${stamp} ${body}\n`;
const header = (job: string) => ["##[group]Run pnpm run test-browser", "\x1b[36;1mpnpm run test-browser\x1b[0m",
  "shell: /usr/bin/bash -e {0}", "##[endgroup]"].map(body => row(job, body)).join("");
const detail = (job: string, count: number, width: number) => Array.from({ length: count }, (_, n) =>
  row(job, `    at frame${n} (${String(n).padStart(2, "0")}${"x".repeat(width)}.ts:42:5)`)).join("");
const noise = (job: string) => Array.from({ length: 60 }, (_, n) => row(job, `progress ${n} ${"z".repeat(120)}`)).join("");
const aggregate = "\x1b[2m      Tests \x1b[22m \x1b[1m\x1b[32m899 passed\x1b[39m\x1b[22m\x1b[2m | \x1b[22m\x1b[33m515 skipped\x1b[39m\x1b[2m | \x1b[22m\x1b[90m57 todo\x1b[39m\x1b[90m (1471)\x1b[39m";

function matrix(primaryFrames = 18) {
  const primary = "Build and browser tests: windows, Node 26";
  const siblings = ["Node 24, Ubuntu", "Node 20, Ubuntu", "Node 22, Ubuntu", "Node 26, macOS", "Node 26, Ubuntu"]
    .map(matrix => `Build and browser tests: ${matrix}`);
  const failure = "Error: browser update never arrived";
  const blocks = siblings.map((job, i) => header(job) + noise(job) +
    (i === 1 ? row(job, "Error: unrelated handled transport disconnect") + detail(job, 28, 110) : "") +
    row(job, aggregate) + row(job, "Duration 54.12s") + row(job, ""));
  blocks.splice(3, 0, header(primary) + noise(primary) + row(primary, failure) + detail(primary, primaryFrames, 130) +
    row(primary, "##[error]Process completed with exit code 1."));
  return { source: blocks.join(""), primary, siblings, failure };
}

test("a late named-step sibling retains its aggregate despite earlier large unrelated diagnostics", () => {
  const { source, primary, siblings, failure } = matrix();
  const view = createGhActionsView(source)!;
  assert.ok(view);
  assert.ok(Buffer.byteLength(view.text) <= 12 * 1024);
  assert.ok(rendered(source, view.text).renderedRows > 0);
  assert.ok(view.text.includes(failure), "the primary original diagnostic remains in the first view");
  for (const sibling of siblings) {
    assert.doesNotThrow(() => named(source, view.text, { step, failedJobs: [primary], siblingJobs: [sibling],
      failureBody: failure, siblingBody: aggregate }), `eligible comparison for ${sibling} must not be starved by earlier diagnostic details`);
  }
  assert.ok(view.text.indexOf("Reported step comparison:") < view.text.indexOf("Error: unrelated handled transport disconnect"),
    "sibling context precedes the secondary original diagnostic");
});

test("reserving siblings retains exact primary source spans and a complete continuation locator", () => {
  for (const ending of ["\n", "\r\n"]) {
    const sample = matrix(60), source = sample.source.replaceAll("\n", ending);
    const view = createGhActionsView(source)!;
    assert.ok(view && Buffer.byteLength(view.text) <= 12 * 1024);
    const first = view.excerpts[0]!;
    assert.equal(first.job, sample.primary);
    const lines = source.match(/[^\n]*\n|[^\n]+$/gu)!;
    assert.equal(source.slice(...first.span), lines.slice(first.lineStart - 1, first.lineEnd).join(""));
    const end = lines.findIndex(line => line.startsWith(sample.primary + "\t") &&
      line.includes("##[error]Process completed with exit code 1.")) + 1;
    assert.ok(first.lineEnd < end);
    assert.ok(view.text.includes(`Failure continuation: L${first.lineEnd + 1}–L${end} in the original recovery entry.`));
    for (const sibling of sample.siblings) named(source, view.text, { step, failedJobs: [sample.primary],
      siblingJobs: [sibling], failureBody: sample.failure, siblingBody: aggregate });
    assert.ok(rendered(source, view.text).renderedRows > 0);
  }
});
