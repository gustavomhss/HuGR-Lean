import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const output = resolve(process.argv[2] ?? "node-mutation-evidence");
mkdirSync(output, { recursive: true });
const mutations = [
  { name: "cluster-scope", file: "src/profiles/kubectl-nodes.ts",
    before: '(namespace !== undefined && scalar(namespace) !== "")', after: "false",
    test: "tests/kubectl-nodes.test.ts", pattern: "Node identity, generation and envelope guards",
    diagnostic: "unexpected Node namespace" },
  { name: "spec-source-span", file: "src/profiles/kubectl-nodes.ts",
    before: "source.slice(...spec.span)", after: "JSON.stringify(JSON.parse(source.slice(...spec.span)))",
    test: "tests/kubectl-nodes.test.ts", pattern: "Node spec and non-image status preserve exact lexical spans",
    diagnostic: "original Node spec span changed" },
  { name: "status-source-span", file: "src/profiles/kubectl-nodes.ts",
    before: "source.slice(...entry.value.span)", after: "JSON.stringify(JSON.parse(source.slice(...entry.value.span)))",
    test: "tests/kubectl-nodes.test.ts", pattern: "Node spec and non-image status preserve exact lexical spans",
    diagnostic: "original non-image status span changed" },
];
const records = [];
for (const mutation of mutations) {
  const original = readFileSync(mutation.file, "utf8");
  assert.equal(original.split(mutation.before).length, 2, mutation.name + " exact mutation site");
  const run = label => {
    const result = spawnSync(process.execPath, ["--import", "tsx", "--test", "--test-reporter=tap",
      "--test-name-pattern=" + mutation.pattern, mutation.test], { encoding: "utf8", timeout: 30000 });
    // Retain partial output even if the test runner fails to finish.
    writeFileSync(resolve(output, mutation.name + "-" + label + ".tap"), (result.stdout ?? "") + (result.stderr ?? ""));
    assert.ifError(result.error);
    assert.equal(result.signal, null);
    return result;
  };
  let rejected;
  try {
    writeFileSync(mutation.file, original.replace(mutation.before, mutation.after));
    rejected = run("mutated");
    assert.notEqual(rejected.status, 0, mutation.name + " mutation survived");
    assert.match(rejected.stdout, /not ok /u, "the protecting test must fail");
    assert.ok(rejected.stdout.includes(mutation.diagnostic), mutation.name + " must fail its preservation assertion");
  } finally { writeFileSync(mutation.file, original); }
  assert.equal(readFileSync(mutation.file, "utf8"), original);
  const restored = run("restored");
  assert.equal(restored.status, 0, restored.stdout + restored.stderr);
  records.push({ name: mutation.name, file: mutation.file, pattern: mutation.pattern, diagnostic: mutation.diagnostic,
    originalSha256: createHash("sha256").update(original).digest("hex"),
    mutatedStatus: rejected.status, restoredStatus: restored.status, restoredExactly: true });
}
writeFileSync(resolve(output, "result.json"), JSON.stringify({ candidate: process.env.CANDIDATE_SHA, mutations: records }, null, 2) + "\n");
console.log(JSON.stringify({ mutations: records.length, killed: records.length, restoredExactly: true }));
