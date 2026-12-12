import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const output = resolve(process.argv[2] ?? "replicaset-mutation-evidence");
mkdirSync(output, { recursive: true });
const mutations = [
  { name: "namespace", file: "src/cli/kubectl-replicasets.ts",
    before: "if (!view || view.namespaces.some(value => value !== namespace)) return;",
    after: "if (!view) return;",
    test: "tests/kubectl-replicasets-cli.test.ts", pattern: "ReplicaSet namespace mismatch", diagnostic: "1 !== 0" },
  { name: "owner-source-span", file: "src/profiles/kubectl-replicasets.ts",
    before: '(owners === undefined ? "absent" : source.slice(...owners.span))',
    after: '(owners === undefined ? "absent" : JSON.stringify(JSON.parse(source.slice(...owners.span))))',
    test: "tests/kubectl-replicasets.test.ts", pattern: "ReplicaSet ownerReferences and status retain complete source spans",
    diagnostic: "original ownerReferences span changed" },
  { name: "status-source-span", file: "src/profiles/kubectl-replicasets.ts",
    before: '(status === undefined ? "absent" : source.slice(...status.span))',
    after: '(status === undefined ? "absent" : JSON.stringify(JSON.parse(source.slice(...status.span))))',
    test: "tests/kubectl-replicasets.test.ts", pattern: "ReplicaSet ownerReferences and status retain complete source spans",
    diagnostic: "original status span changed" },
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
