#!/usr/bin/env node
// Archive and inspect the exact delivery package through its public exports.
import assert from "node:assert/strict";
import { spawnSync, execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { assertPack } from "../package-smoke.mjs";
import { PACKAGE_API_INSPECT } from "../package-api.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
assert.equal(process.argv.length, 4, "Usage: node integration-package.mjs NEW_OUTPUT_DIRECTORY IDENTITY_JSON");
const out = resolve(process.argv[2]), identity = JSON.parse(readFileSync(process.argv[3], "utf8"));
const git = (...args) => execFileSync("git", args, { cwd: ROOT, encoding: "utf8", timeout: 10000 }).trim();
const sha256 = bytes => createHash("sha256").update(bytes).digest("hex");
assert.equal(identity.status, "verified"); assert.equal(identity.candidateSHA, git("rev-parse", "HEAD"));
assert.equal(identity.tree, git("rev-parse", "HEAD^{tree}")); assert.equal(git("diff", "--name-only", "HEAD"), "");
mkdirSync(out, { recursive: false });
function run(name, command, args, cwd = ROOT) {
  const result = spawnSync(command, args, { cwd, encoding: "utf8", timeout: 120000, maxBuffer: 16 * 1024 * 1024 });
  writeFileSync(join(out, `${name}.stdout.log`), result.stdout ?? "");
  writeFileSync(join(out, `${name}.stderr.log`), result.stderr ?? "");
  assert.equal(result.error, undefined, name); assert.equal(result.signal, null, name); assert.equal(result.status, 0, name);
  return result.stdout;
}
const pack = JSON.parse(run("pack", "npm", ["pack", "--ignore-scripts", "--json", "--pack-destination", out]));
writeFileSync(join(out, "pack.json"), JSON.stringify(pack, null, 2) + "\n");
const entry = assertPack(pack), archive = readFileSync(join(out, entry.filename));
const consumer = join(out, "consumer"); mkdirSync(consumer);
writeFileSync(join(consumer, "package.json"), '{"private":true,"type":"module"}\n');
run("install", "npm", ["install", join(out, entry.filename), "--ignore-scripts", "--no-audit", "--no-fund", "--package-lock=false"], consumer);
run("public-api", process.execPath, ["--input-type=module", "-e", PACKAGE_API_INSPECT], consumer);
const fixtures = join(ROOT, "fixtures/observed-output"), read = file => readFileSync(join(fixtures, file), "utf8");
const cases = [
  ...["difference", "identities", "limited", "no-gain"].map(name => ({ tool: "kafka_search_messages",
    args: JSON.parse(read(`kafka/native/${name}.arguments.json`)), output: read(`kafka/native/${name}.text.json`) })),
  ...["case-1-versions", "case-2-partial-fanout", "case-3-unrelated-equal", "case-4-no-gain"].map(name => ({ tool: "kafka_copy_message",
    args: JSON.parse(read(`multihop/native/${name}.request.json`)).arguments, output: read(`multihop/native/${name}.txt`) })),
];
writeFileSync(join(consumer, "isolation-inputs.json"), JSON.stringify(cases) + "\n");
const inspector = String.raw`
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import plugin from "hugr-lean";
import { filterAutomatic } from "hugr-lean/core";
import { reduceAutomaticJson } from "./node_modules/hugr-lean/dist/profiles/auto-json.js";
const cases = JSON.parse(readFileSync(new URL("./isolation-inputs.json", import.meta.url)));
const rows = [], generic = [{ id: "auto-json", reduce: reduceAutomaticJson }];
for (const item of cases) {
  const observation = { ...item, source: "mcp", metadata: {}, status: "success", completeness: "complete" };
  const baseline = filterAutomatic(observation, { reducers: generic }), actual = filterAutomatic(observation);
  assert.deepEqual(actual, baseline, item.tool + ": held reducer reached installed public core");
  const expected = "replacement" in baseline ? baseline.replacement : item.output;
  for (const options of [{ raw: { directory: "./raw" } }, { mode: "lossless", raw: { directory: "./raw" } }]) {
    const hook = (await plugin({}, options))["tool.execute.after"]; assert.equal(typeof hook, "function");
    const input = { tool: item.tool, args: structuredClone(item.args) }, before = structuredClone(input);
    const structuredContent = { retained: "native fact", applied: false };
    const output = { content: [{ type: "text", text: item.output }], structuredContent };
    await hook(input, output); assert.equal(output.content[0].text, expected);
    assert.deepEqual(input, before); assert.equal(output.structuredContent, structuredContent);
  }
  rows.push({ tool: item.tool, defaultProfile: actual.profile ?? null, status: actual.status,
    inputBytes: Buffer.byteLength(item.output), modelBytes: Buffer.byteLength(expected), pluginModes: 2 });
}
const literal = ' { "int64": 9007199254740993, "literal": "sameAs =0" } ',
  compact = '{"int64":9007199254740993,"literal":"sameAs =0"}';
const control = filterAutomatic({ source: "mcp", tool: "ordinary_inventory", args: {}, metadata: {},
  output: literal, status: "success", completeness: "complete" });
assert.equal(control.status, "reduced"); assert.equal(control.profile, "auto-json"); assert.equal(control.replacement, compact);
console.log(JSON.stringify({ qualified: true, cases: rows, genericLexicalControl: true }));
`;
writeFileSync(join(consumer, "isolation-inspector.mjs"), inspector);
const isolation = JSON.parse(run("default-isolation", process.execPath, ["isolation-inspector.mjs"], consumer));
writeFileSync(join(out, "default-isolation.json"), JSON.stringify(isolation, null, 2) + "\n");
const materials = entry.files.filter(file => file === "LICENSE" || file === "NOTICE" || file.startsWith("licenses/") || file.endsWith("/SOURCES.md"));
const notes = git("ls-files", "fixtures").split("\n").filter(file => file.endsWith("/SOURCES.md"));
for (const file of ["LICENSE", "NOTICE", "licenses/TRS-MIT.txt", ...notes]) assert(materials.includes(file), `Missing packed material ${file}`);
for (const file of [...materials, ...entry.files.filter(file => file.startsWith("dist/"))]) {
  const source = readFileSync(join(ROOT, file)), installed = readFileSync(join(consumer, "node_modules/hugr-lean", file));
  assert.deepEqual(installed, source, `Installed candidate differs: ${file}`);
  if (materials.includes(file)) { const target = join(out, "licenseRoot", file); mkdirSync(dirname(target), { recursive: true }); cpSync(join(ROOT, file), target); }
}
assert.equal(pack[0].integrity, "sha512-" + createHash("sha512").update(archive).digest("base64"));
const provenance = { schema: 1, candidateSHA: identity.candidateSHA, sourceTree: identity.sourceTree, tree: identity.tree,
  runId: identity.runId, runAttempt: identity.runAttempt, version: pack[0].version, filename: entry.filename,
  bytes: archive.length, sha256: sha256(archive), integrity: pack[0].integrity,
  materials: materials.map(file => ({ file, sha256: sha256(readFileSync(join(ROOT, file))) })), defaultIsolation: isolation.qualified };
writeFileSync(join(out, "package-provenance.json"), JSON.stringify(provenance, null, 2) + "\n");
cpSync(process.argv[3], join(out, "candidate-identity.json"));
console.log(JSON.stringify(provenance));
