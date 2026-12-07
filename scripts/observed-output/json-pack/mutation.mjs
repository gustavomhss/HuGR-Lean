// Offline semantic mutations run only in a disposable source copy. The original
// source, dependencies, producer, provider and historical evidence are untouched.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { copyFile, mkdir, mkdtemp, readFile, realpath, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const CODEC = "scripts/observed-output/json-pack/codec.ts";
const LEXICAL = "scripts/observed-output/json-pack/lexical.ts";
const TEST = "tests/observed-json-pack.test.ts";
const SOURCES = [CODEC, LEXICAL];
const FILES = [...SOURCES, "scripts/observed-output/json-pack/syntax.ts", "src/core/structured-json.ts",
  "tests/helpers/json-pack-oracle.ts", TEST];
const hash = value => createHash("sha256").update(value).digest("hex");
const MUTATIONS = [
  { id: "wrong-occurrence-provenance", file: CODEC, needle: "yield slot.values[index]!;",
    replacement: "yield slot.values[(index + 1) % slot.values.length]!;" },
  { id: "corrupt-shared-fragment", file: LEXICAL, needle: "prefix: quote(first.slice(1, prefix + 1)),",
    replacement: "prefix: quote('CORRUPTED:' + first.slice(1, prefix + 1))," },
  { id: "present-null-becomes-string", file: CODEC, needle: "else yield raw(source);",
    replacement: 'else yield raw(source) === "null" ? \'"null"\' : raw(source);' },
  { id: "drop-ordered-occurrence", file: CODEC, needle: "for (let index = 0; index < nodes.length; index++) {",
    replacement: "for (let index = 0; index < nodes.length - 1; index++) {" },
  { id: "normalize-string-lexemes", file: LEXICAL,
    needle: 'export const raw = ({ node, text }: SourceRef): string => text.slice(...node.span);',
    replacement: 'export const raw = ({ node, text }: SourceRef): string => node.kind === "scalar" && typeof node.value === "string" ? JSON.stringify(node.value) : text.slice(...node.span);' },
];

async function main() {
  assert.equal(process.argv.length, 3, "Usage: node scripts/observed-output/json-pack/mutation.mjs NEW_OUTPUT_DIRECTORY");
  const out = path.resolve(process.argv[2]); await mkdir(out);
  const originals = new Map(await Promise.all(SOURCES.map(async file => [file, await readFile(path.join(ROOT, file))])));
  const identities = Object.fromEntries([...originals].map(([file, raw]) => [file, hash(raw)]));
  const temporary = await mkdtemp(path.join(tmpdir(), "lean-json-pack-mutations-"));
  const report = { schema: "json-pack-mutation-evidence-1", sourceSHA256: identities, sourceUnchanged: false,
    externalModelCalls: 0, scope: "Disposable source copy and synthetic preservation tests", runs: [], pass: false };
  async function sourceUnchanged() {
    for (const file of SOURCES) if (hash(await readFile(path.join(ROOT, file))) !== identities[file]) return false;
    return true;
  }
  try {
    for (const file of FILES) {
      const target = path.join(temporary, file); await mkdir(path.dirname(target), { recursive: true });
      await copyFile(path.join(ROOT, file), target);
    }
    await writeFile(path.join(temporary, "package.json"), '{"type":"module"}\n');
    await symlink(await realpath(path.join(ROOT, "node_modules")), path.join(temporary, "node_modules"), "dir");
    async function run(id, expectedFailure) {
      const result = spawnSync(process.execPath, ["--import", "tsx", "--test", "--test-reporter=tap", TEST],
        { cwd: temporary, encoding: "utf8", maxBuffer: 8 * 1024 * 1024, timeout: 60_000 });
      const stdout = result.stdout ?? "", stderr = result.stderr ?? "";
      await writeFile(path.join(out, `${id}.stdout.tap`), stdout); await writeFile(path.join(out, `${id}.stderr.txt`), stderr);
      const pass = /(?:^|\n)# pass (\d+)/.exec(stdout), fail = /(?:^|\n)# fail (\d+)/.exec(stdout);
      const tested = {};
      for (const file of SOURCES) tested[file] = hash(await readFile(path.join(temporary, file)));
      const row = { id, expectedFailure, exitCode: result.status, signal: result.signal,
        testsPassed: pass ? Number(pass[1]) : null, testsFailed: fail ? Number(fail[1]) : null,
        testedSourceSHA256: tested, stdoutSHA256: hash(stdout), stderrSHA256: hash(stderr) };
      report.runs.push(row);
      assert.equal(result.error, undefined, "The test process must complete normally");
      assert.equal(result.signal, null, "A signal is not a caught semantic mutation");
      assert.ok(row.testsPassed !== null && row.testsFailed !== null, "Complete test totals are required");
      if (expectedFailure) {
        assert.ok(result.status !== 0 && row.testsFailed > 0, "A load-bearing mutation escaped the tests");
        assert.match(stdout, /JSON pack changed a lexeme/, "Independent original-evidence reconstruction must catch the mutation");
      } else assert.ok(result.status === 0 && row.testsFailed === 0, "Unmutated preservation tests must pass");
    }
    await run("baseline", false);
    for (const mutation of MUTATIONS) {
      const original = originals.get(mutation.file), source = original.toString("utf8");
      assert.equal(source.split(mutation.needle).length, 2, `Mutation target must occur once: ${mutation.id}`);
      await writeFile(path.join(temporary, mutation.file), source.replace(mutation.needle, mutation.replacement));
      await run(mutation.id, true);
      await writeFile(path.join(temporary, mutation.file), original);
      for (const file of SOURCES) assert.equal(hash(await readFile(path.join(temporary, file))), identities[file], "Exact source restoration");
    }
    await run("restored", false); report.sourceUnchanged = await sourceUnchanged();
    assert.ok(report.sourceUnchanged, "Repository source changed during the mutation probe"); report.pass = true;
  } finally {
    report.sourceUnchanged = await sourceUnchanged();
    await writeFile(path.join(out, "report.json"), JSON.stringify(report, null, 2) + "\n");
    await rm(temporary, { recursive: true, force: true });
  }
  console.log(JSON.stringify(report, null, 2));
}

await main();
