import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

// Adapted from scripts/kubectl-nodes-mutation.mjs at
// fc5f8ef87497d207f5458a29c9f3e93afc1b9744 in this MIT repository.
// The bounded probes now cover readable test reports and literal IaC events;
// partial TAP retention and exact finally restoration remain mandatory.
const output = resolve(process.argv[2] ?? "readable-reports-mutation-evidence");
mkdirSync(output, { recursive: true });
const mutations = [
  { name: "vitest-prior-failure", file: "src/profiles/test-report-summary.ts",
    before: 'emptyArray(member(node, "failureMessages"))', after: "true",
    test: "tests/test-report-summary.test.ts", pattern: "Test report archived summaries preserve every critical record and its source association",
    diagnostic: "original critical test record span changed" },
  { name: "critical-source-span", file: "src/profiles/test-report-summary.ts",
    before: "context.source.slice(...node.span)", after: "JSON.stringify(JSON.parse(context.source.slice(...node.span)))",
    test: "tests/test-report-summary.test.ts", pattern: "Test report critical records retain complete source spans",
    diagnostic: "original diagnostic source span changed" },
  { name: "playwright-output", file: "src/profiles/test-report-summary.ts",
    before: '!["errors", "stdout", "stderr", "annotations", "attachments"].every(key => emptyArray(member(result, key)))', after: "false",
    test: "tests/test-report-summary.test.ts", pattern: "Test report Playwright attempts, output, annotations and attachments stay literal",
    diagnostic: "Playwright non-silent record was abbreviated" },
  { name: "playwright-skip-annotations", file: "src/profiles/test-report-summary.ts",
    before: '(["tests", "results"].includes(entry.name) ? compact(entry.value) : source.slice(...entry.value.span))',
    after: '(["tests", "results"].includes(entry.name) ? compact(entry.value) : entry.name === "annotations" ? "[]" : source.slice(...entry.value.span))',
    test: "tests/test-report-summary.test.ts",
    pattern: "Test report known skips keep reasons and lexemes; ambiguous or diagnostic skips stay whole",
    diagnostic: "known skip lost a field or value" },
  { name: "jest-prior-invocation", file: "src/profiles/jest-json-summary.ts",
    before: 'exactInteger(source, member(node, "invocations")) === 1', after: "true",
    test: "tests/jest-json-summary.test.ts", pattern: "Jest retains non-silent pass records",
    diagnostic: "non-silent pass was grouped: invocations" },
  { name: "jest-retry-reason", file: "src/profiles/jest-json-summary.ts",
    before: '["failureDetails", "failureMessages", "retryReasons"].every', after: '["failureDetails", "failureMessages"].every',
    test: "tests/jest-json-summary.test.ts", pattern: "Jest retains non-silent pass records",
    diagnostic: "non-silent pass was grouped: retryReasons" },
  { name: "iac-literal-event", file: "src/profiles/iac-event-summary.ts",
    before: 'rendered.push(event.raw + "\\n"); continue;', after: "continue;",
    test: "tests/iac-event-summary.test.ts", pattern: "IaC literal diagnostics",
    diagnostic: "every source event and original field lexeme keeps its association and order" },
  { name: "iac-shared-provider", file: "src/profiles/iac-event-summary.ts",
    before: "const sharedProvider = providers.size === 1 ? [...providers][0] : undefined;",
    after: "const sharedProvider = providers.size > 0 ? [...providers][0] : undefined;",
    test: "tests/iac-event-summary.test.ts",
    pattern: "IaC shared provider requires identical original lexemes and preserves mixed-row association",
    diagnostic: "every source event and original field lexeme keeps its association and order" },
  { name: "reduction-fallback-accounting", file: "scripts/readable-reports-reduction.mjs",
    before: "const weightedPass = displayedBytes * 10 <= inputBytes * 3;", after: "const weightedPass = true;",
    test: "tests/readable-reports-reduction.test.ts",
    pattern: "readable report reduction counts a native fallback as zero savings instead of dropping it",
    diagnostic: "native fallback must remain in weighted reduction" },
];
const sha = bytes => createHash("sha256").update(bytes).digest("hex");
const records = [];
for (const mutation of mutations) {
  const originalBytes = readFileSync(mutation.file), original = originalBytes.toString("utf8");
  assert.equal(original.split(mutation.before).length, 2, mutation.name + " exact mutation site");
  const changed = original.replace(mutation.before, mutation.after);
  const run = label => {
    const result = spawnSync(process.execPath, ["--import", "tsx", "--test", "--test-reporter=tap",
      "--test-name-pattern=" + mutation.pattern, mutation.test], { encoding: "utf8", timeout: 30000 });
    // Retain partial output before checking timeout, launch or signal errors.
    writeFileSync(resolve(output, mutation.name + "-" + label + ".tap"), (result.stdout ?? "") + (result.stderr ?? ""));
    assert.ifError(result.error);
    assert.equal(result.signal, null, mutation.name + " " + label + " test was signaled");
    return result;
  };
  let rejected;
  try {
    writeFileSync(mutation.file, changed);
    rejected = run("mutated");
    assert.notEqual(rejected.status, 0, mutation.name + " mutation survived");
    assert.match(rejected.stdout, /not ok /u, "the protecting test must fail");
    assert.ok(rejected.stdout.includes("ERR_ASSERTION"), mutation.name + " must fail an assertion");
    assert.ok(rejected.stdout.includes(mutation.diagnostic), mutation.name + " must fail its preservation assertion");
  } finally { writeFileSync(mutation.file, originalBytes); }
  const restoredBytes = readFileSync(mutation.file);
  assert.deepEqual(restoredBytes, originalBytes, mutation.name + " original source bytes were not restored");
  const restored = run("restored");
  assert.equal(restored.status, 0, restored.stdout + restored.stderr);
  records.push({ name: mutation.name, file: mutation.file, test: mutation.test, pattern: mutation.pattern, diagnostic: mutation.diagnostic,
    originalSha256: sha(originalBytes), mutatedSha256: sha(changed), restoredSha256: sha(restoredBytes),
    mutatedStatus: rejected.status, restoredStatus: restored.status, restoredExactly: true });
}
writeFileSync(resolve(output, "result.json"), JSON.stringify({ schema: "hugr-lean/readable-reports-mutations/1",
  candidate: process.env.CANDIDATE_SHA, node: process.version, platform: process.platform, mutations: records }, null, 2) + "\n");
console.log(JSON.stringify({ mutations: records.length, killed: records.length, restoredExactly: true }));
