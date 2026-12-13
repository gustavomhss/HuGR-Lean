import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

// MIT: adapted from scripts/readable-reports-mutation.mjs at 9cf600113cab9a8693077e5eb8a35202c3bd0716.
// Changes: TAP failure preservation, full/range/literal recovery, marginal-display admission.
// Every source is restored in finally; assertion failures and restored passes are retained.
const output = resolve(process.argv[2] ?? "tap-economics-mutation-evidence");
mkdirSync(output, { recursive: true });
const probes = [
  { name: "drop-first-failure", file: "src/core/tap-summary.ts",
    before: "failures.push(output.slice(rows[start]!.span[0], rows[cursor - 1]!.span[1]));",
    after: "if (failed > 0) failures.push(output.slice(rows[start]!.span[0], rows[cursor - 1]!.span[1]));",
    test: "tests/tap-summary.test.ts", pattern: "real mixed Node TAP retains every failure byte" },
  { name: "truncate-stored-original", file: "src/raw/index.ts",
    before: "return record.text;", after: "return record.text.slice(1);",
    test: "tests/raw.test.ts", pattern: "exact recovery includes Unicode" },
  { name: "shift-range", file: "src/raw/index.ts",
    before: 'text.split("\\n").slice(start - 1, end === Infinity',
    after: 'text.split("\\n").slice(start, end === Infinity',
    test: "tests/recall-find.test.ts", pattern: "explicit recall tool adds find" },
  { name: "normalize-literal-recovery", file: "src/raw/recall-find.ts",
    before: 'text: selected.join("")', after: 'text: selected.join("").replaceAll("\\r\\n", "\\n")',
    test: "tests/recall-find.test.ts", pattern: "literal recall merges contextual ranges" },
  { name: "accept-marginal-display", file: "src/core/summarize.ts",
    before: "if (saved < 1024 || saved * 10 < inputBytes)", after: "if (false)",
    test: "tests/summarize-preservation.test.ts", pattern: "marginal mixed TAP keeps the complete original" },
];
const sha = data => createHash("sha256").update(data).digest("hex"), records = [];
for (const probe of probes) {
  const original = readFileSync(probe.file), source = original.toString("utf8");
  assert.equal(source.split(probe.before).length, 2, probe.name + ": unique mutation site");
  const mutated = source.replace(probe.before, probe.after);
  const run = label => {
    const result = spawnSync(process.execPath, ["--import", "tsx", "--test", "--test-reporter=tap",
      "--test-name-pattern=" + probe.pattern, probe.test], { encoding: "utf8", timeout: 30000 });
    writeFileSync(resolve(output, probe.name + "-" + label + ".tap"), (result.stdout ?? "") + (result.stderr ?? ""));
    assert.ifError(result.error);
    assert.equal(result.signal, null, probe.name + ": process was signaled");
    return result;
  };
  let rejected;
  try {
    writeFileSync(probe.file, mutated);
    rejected = run("mutated");
    assert.notEqual(rejected.status, 0, probe.name + ": mutation survived");
    assert.match(rejected.stdout, /not ok /u, probe.name + ": a protecting test must fail");
    assert.match(rejected.stdout, /ERR_ASSERTION/u, probe.name + ": expected an assertion failure");
  } finally { writeFileSync(probe.file, original); }
  const restored = readFileSync(probe.file);
  assert.deepEqual(restored, original, probe.name + ": source restoration failed");
  const passed = run("restored");
  assert.equal(passed.status, 0, passed.stdout + passed.stderr);
  records.push({ ...probe, originalSha256: sha(original), mutatedSha256: sha(mutated), restoredSha256: sha(restored),
    mutatedStatus: rejected.status, restoredStatus: passed.status, restoredExactly: true });
}
writeFileSync(resolve(output, "result.json"), JSON.stringify({ schema: "hugr-lean/tap-economics-mutations/1",
  candidate: process.env.CANDIDATE_SHA ?? null, node: process.version, platform: process.platform, probes: records }, null, 2) + "\n");
console.log(JSON.stringify({ probes: records.length, killed: records.length, restoredExactly: true }));
