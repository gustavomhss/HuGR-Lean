// Offline mutation evidence. Mutants live only in a disposable copy; this
// repository's source, fixtures and dependencies are never changed by the probe.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { copyFile, mkdir, mkdtemp, readFile, realpath, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const CODEC = "scripts/observed-output/named-fields/codec.ts";
const TEST = "tests/observed-named-fields.test.ts";
const FILES = [CODEC, "scripts/observed-output/named-fields/syntax.ts", "src/core/structured-json.ts",
  "tests/helpers/named-fields-oracle.ts", TEST];
const hash = bytes => createHash("sha256").update(bytes).digest("hex");
const MUTATIONS = [
  { id: "corrupt-common-leaf", needle: 'shared.push(`${key}:${literal}`);',
    replacement: 'shared.push(`${key}:${literal === "null" ? "false" : "null"}`);' },
  { id: "wrong-occurrence-provenance", needle: 'values.forEach((value, row) => differences[row]!.push(`${key}:${raw(value)}`));',
    replacement: 'values.forEach((value, row) => differences[row]!.push(`${key}:${raw(values[(row + 1) % values.length]!)}`));' },
];

async function main() {
  assert.equal(process.argv.length, 3, "Usage: node scripts/observed-output/named-fields/mutation.mjs NEW_OUTPUT_DIRECTORY");
  const out = path.resolve(process.argv[2]); await mkdir(out);
  const original = await readFile(path.join(ROOT, CODEC)), before = hash(original);
  const temporary = await mkdtemp(path.join(tmpdir(), "lean-named-fields-mutations-"));
  const report = { schema: "named-fields-mutation-evidence-1", sourceSHA256: before,
    sourceUnchanged: false, externalModelCalls: 0, scope: "Disposable local source copy and synthetic tests", runs: [], pass: false };
  try {
    for (const file of FILES) {
      const target = path.join(temporary, file); await mkdir(path.dirname(target), { recursive: true });
      await copyFile(path.join(ROOT, file), target);
    }
    await writeFile(path.join(temporary, "package.json"), '{"type":"module"}\n');
    await symlink(await realpath(path.join(ROOT, "node_modules")), path.join(temporary, "node_modules"), "dir");
    async function run(id, expectedFailure) {
      const result = spawnSync(process.execPath, ["--import", "tsx", "--test", "--test-reporter=tap", TEST],
        { cwd: temporary, encoding: "utf8", maxBuffer: 4 * 1024 * 1024, timeout: 60_000 });
      const stdout = result.stdout ?? "", stderr = result.stderr ?? "";
      await writeFile(path.join(out, `${id}.stdout.tap`), stdout);
      await writeFile(path.join(out, `${id}.stderr.txt`), stderr);
      const fail = /(?:^|\n)# fail (\d+)/.exec(stdout), pass = /(?:^|\n)# pass (\d+)/.exec(stdout);
      const row = { id, expectedFailure, exitCode: result.status, signal: result.signal,
        testsPassed: pass ? Number(pass[1]) : null, testsFailed: fail ? Number(fail[1]) : null,
        testedSourceSHA256: hash(await readFile(path.join(temporary, CODEC))),
        stdoutSHA256: hash(stdout), stderrSHA256: hash(stderr) };
      report.runs.push(row);
      assert.equal(result.error, undefined, "The test process must complete normally");
      assert.equal(result.signal, null, "A signal is not a caught semantic mutation");
      assert.ok(row.testsPassed !== null && row.testsFailed !== null, "Complete test totals required");
      if (expectedFailure) {
        assert.ok(result.status !== 0 && row.testsFailed > 0, "A load-bearing mutation escaped the oracle/tests");
        assert.match(stdout, /Named fields changed a lexeme/, "Mutation must be caught by independent evidence reconstruction");
      } else assert.ok(result.status === 0 && row.testsFailed === 0, "The exact unmutated tests must pass");
    }
    await run("baseline", false);
    for (const mutation of MUTATIONS) {
      const source = original.toString("utf8");
      assert.equal(source.split(mutation.needle).length, 2, `Mutation target must occur exactly once: ${mutation.id}`);
      await writeFile(path.join(temporary, CODEC), source.replace(mutation.needle, mutation.replacement));
      await run(mutation.id, true);
      await writeFile(path.join(temporary, CODEC), original);
      assert.equal(hash(await readFile(path.join(temporary, CODEC))), before, "Restore exact original source bytes");
    }
    await run("restored", false);
    report.sourceUnchanged = hash(await readFile(path.join(ROOT, CODEC))) === before;
    assert.ok(report.sourceUnchanged, "Repository source changed during the probe"); report.pass = true;
  } finally {
    report.sourceUnchanged = hash(await readFile(path.join(ROOT, CODEC))) === before;
    await writeFile(path.join(out, "report.json"), JSON.stringify(report, null, 2) + "\n");
    await rm(temporary, { recursive: true, force: true });
  }
  console.log(JSON.stringify(report, null, 2));
}

await main();
