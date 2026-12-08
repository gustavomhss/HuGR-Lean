#!/usr/bin/env node
import assert from "node:assert/strict";
import { readFile, writeFile, mkdir, mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { createRequire } from "node:module";
import { performance } from "node:perf_hooks";
import { ROOT, readCorpus, checkResult, assertCoverage } from "./benchmark.mjs";
import { templates, families, makeCase, checkCore } from "./benchmark-automatic.mjs";
import { cases as structuredCases, observation as structuredObservation } from "../tests/fixtures/structured-public-cases.ts";
import { inventory } from "./performance-ledger-inventory.mjs";
import { aggregate, verifyAccounting, hash, metric, measure } from "./performance-ledger-metrics.mjs";

const [pkg, tokenizerRoot, destination] = process.argv.slice(2);
assert.ok(pkg && tokenizerRoot && destination && process.argv.length === 5, "usage: node --import tsx scripts/performance-ledger.mjs PACKAGE_ROOT TOKENIZER_ROOT OUTPUT_DIR");
const expectedSha = "e48a79524644f3f4957059f84884a6fc3a59a442e1d2fe7626b61384abdd9687";
const sourceSha = "624da70d48e601b9e602790db987ecf7e57284d3";
const manifest = JSON.parse(await readFile(path.join(pkg, "package.json"), "utf8"));
assert.equal(manifest.name, "hugr-lean"); assert.equal(manifest.version, "0.8.0");
assert.equal(process.env.LEAN_VERIFIED_ARCHIVE_SHA256, expectedSha, "use the checksum-verified published tarball");
const mod = name => import(pathToFileURL(path.join(pkg, "dist", name + ".js")).href);
const core = await mod("core/index");
const profiles = (await mod("profiles/index")).profiles;
const automatic = (await mod("core/automatic-registry")).automaticReducers;
const activation = (await mod("cli/global")).globalPrograms;
const raw = await mod("raw/index");
const require = createRequire(path.join(tokenizerRoot, "package.json"));
const { get_encoding } = require("@dqbd/tiktoken");
const tokenizer = get_encoding("o200k_base");
const tokens = text => tokenizer.encode(text, [], []).length;
const bytes = text => Buffer.byteLength(text, "utf8");
const rows = [];
const catalog = await inventory(ROOT, { profiles: profiles.map(p => p.id), automatic: automatic.map(p => p.id),
  structured: [...core.structuredFormats], activation: [...activation] });
const corpus = await readCorpus(ROOT);
assertCoverage(profiles, corpus);

function record({ key, id, source, kind, boundary, input, run, check, facts, expectedStatus }) {
  const first = run(), output = check(first);
  assert.equal(typeof output, "string");
  const status = expectedStatus ?? first.status ?? (output === input ? "passthrough" : "reduced");
  if (status === "passthrough" || status === "unchanged") assert.equal(output, input);
  const wallMs = measure(run, r => assert.equal(check(r), output, id + ": nondeterministic output"));
  rows.push({ key, id, source, kind, boundary, facts, status, reason: first.reason ?? null,
    preservation: "checked", inputSha256: hash(input), outputSha256: hash(output),
    bytes: metric(input, output, bytes), tokens: metric(input, output, tokens), wallMs });
  return output;
}
function checkView(result, input, status, profile) {
  assert.equal(result.status, status);
  assert.equal(result.inputBytes, bytes(input));
  if (status === "passthrough") { assert.ok(!Object.hasOwn(result, "replacement")); assert.equal(result.outputBytes, bytes(input)); return input; }
  assert.equal(result.profile, profile);
  assert.equal(result.outputBytes, bytes(result.replacement));
  assert.ok(result.outputBytes < result.inputBytes);
  return result.replacement;
}
try {
  for (const entry of corpus) {
    const obs = entry.observation;
    const key = catalog.some(r => r.key === "profile/" + entry.family) ? "profile/" + entry.family :
      (catalog.some(r => r.key === "corpus-identity/" + entry.family) ? "corpus-identity/" : "corpus/") + entry.family;
    record({ key, id: entry.name, source: entry.provenance, kind: "retained-corpus-replay",
      boundary: "installed core.filter; fixture golden or exact passthrough; not a fresh producer call",
      input: obs.output, run: () => core.filter(obs), check: r => checkResult(entry, r),
      facts: { command: obs.command, termination: obs.termination, completeness: obs.completeness, family: entry.family } });
  }
  for (const family of families(await templates())) {
    if (family.roundTrip !== undefined) assert.equal(family.build(1).text, family.roundTrip);
    for (const scale of [1, 16]) {
      const expected = { status: "reduced", reason: "automatic_native_view", profile: family.profile };
      const entry = makeCase(family, scale, family.id + "@" + scale, expected);
      const obs = entry.observation, baseline = core.filterAutomatic(obs);
      const resultCheck = baseline.status === "reduced" ? r => checkCore(entry, r) : r => checkView(r, obs.output, "passthrough", family.profile);
      const kind = scale === 1 && family.roundTrip !== undefined ? "retained-capture-replay" : "controlled-capture-shape";
      record({ key: "automatic/" + family.profile, id: "auto/" + entry.name, source: entry.source,
        kind, boundary: "installed filterAutomatic, " + family.carrier + " text only; shared source-evidence check",
        input: obs.output, run: () => core.filterAutomatic(obs), check: resultCheck,
        facts: { tool: entry.tool, scale, workload: family.id } });
      const refused = { ...obs, completeness: "truncated" };
      record({ key: "automatic/" + family.profile, id: "auto/" + entry.name + "/truncated", source: entry.source,
        kind: "negative-control", boundary: "installed filterAutomatic; exact refusal",
        input: obs.output, run: () => core.filterAutomatic(refused), check: r => checkView(r, obs.output, "passthrough", family.profile),
        facts: { tool: entry.tool, scale, workload: family.id, completeness: "truncated" } });
    }
  }
  for (const file of ["darwin-ps-axo.json", "darwin-ps-eo.json", "darwin-ls-l.json", "darwin-ls-la.json", "darwin-ls-al.json",
    "darwin-ls-cwd.json", "darwin-ls-file.json", "darwin-ls-link.json", "darwin-ffmpeg.json", "darwin-ffmpeg-audio.json", "darwin-ffmpeg-file.json"]) {
    const source = "fixtures/automatic/cli/" + file;
    const capture = JSON.parse(await readFile(path.join(ROOT, source), "utf8"));
    assert.equal(hash(capture.original), capture.stdoutSha256);
    const command = capture.argv.map(a => /^[A-Za-z0-9_./:+,=-]+$/.test(a) ? a : "'" + a.replaceAll("'", "'\\''") + "'").join(" ");
    const obs = { source: "native", tool: "bash", args: { command }, output: capture.original,
      status: capture.exit === 0 ? "success" : "failure", completeness: "complete", metadata: { exit: capture.exit, truncated: false } };
    const first = core.filterAutomatic(obs);
    record({ key: "automatic/auto-cli", id: "auto-cli/" + file, source, kind: "retained-capture-replay",
      boundary: "installed filterAutomatic; historical Darwin observation", input: obs.output,
      run: () => core.filterAutomatic(obs), check: r => checkView(r, obs.output, first.status, "auto-cli"),
      facts: { command, exit: capture.exit, platform: capture.platform } });
  }
  const fsFixture = "fixtures/automatic/files/native.json";
  const fileCases = JSON.parse(await readFile(path.join(ROOT, fsFixture), "utf8"));
  for (const [id, tool, metadata] of [["glob", "glob", { count: 3 }], ["grep", "grep", { matches: 3 }],
    ["directory", "read", { display: "/workspace/project with spaces/日本語😀" }], ["file", "read", {}]]) {
    const obs = { source: "native", tool, output: fileCases[id], args: {}, metadata: { ...metadata, truncated: false },
      status: "success", completeness: "complete" };
    const first = core.filterAutomatic(obs);
    record({ key: "automatic/auto-files", id: "auto-files/" + id, source: fsFixture, kind: "controlled-grammar-fixture",
      boundary: "installed filterAutomatic; no host execution", input: obs.output, run: () => core.filterAutomatic(obs),
      check: r => checkView(r, obs.output, first.status, "auto-files"), facts: { tool, workload: id } });
    if (id === "file") assert.equal(first.status, "passthrough");
  }
  assert.deepEqual(Object.keys(structuredCases), [...core.structuredFormats]);
  for (const format of core.structuredFormats) {
    const obs = structuredObservation(format), test = structuredCases[format];
    record({ key: "structured/" + format, id: "structured/" + format + "/positive", source: "tests/fixtures/structured-public-cases.ts",
      kind: "controlled-schema-fixture", boundary: "installed filterStructured with independent public format oracle",
      input: obs.output, run: () => core.filterStructured(obs), check: r => {
        const output = checkView(r, obs.output, "reduced", "structured-" + format);
        test.check(output); return output;
      }, facts: { format, scopeRef: obs.scopeRef ?? null } });
    for (const [name, patch] of [["failure", { termination: { kind: "exited", code: 1 } }], ["truncated", { completeness: "truncated" }]]) {
      record({ key: "structured/" + format, id: "structured/" + format + "/" + name, source: "tests/structured-public.test.ts",
        kind: "negative-control", boundary: "installed filterStructured; exact refusal", input: obs.output,
        run: () => core.filterStructured({ ...obs, ...patch }), check: r => checkView(r, obs.output, "passthrough", "structured-" + format),
        facts: { format, control: name } });
    }
  }
  for (const length of [800, 4000]) {
    for (const exit of [0, 1]) {
      const original = Array.from({length}, (_, i) => "step " + i + " complete").join("\n") +
        "\nerror: sentinel diagnostic to preserve\n" + Array.from({length}, (_, i) => "tail " + i).join("\n");
      const obs = { tool: "bash", output: original, args: { command: "make" }, metadata: { exit, truncated: false } };
      const initial = core.summarize(obs);
      assert.equal(initial.status, "summarized");
      assert.ok(initial.replacement.includes("error: sentinel diagnostic to preserve"));
      const temp = await mkdtemp(path.join(os.tmpdir(), "lean-ledger-"));
      try {
        const store = new raw.RawStore({ directory: temp });
        const started = performance.now(), id = await store.put(original), saveMs = performance.now() - started;
        const readStarted = performance.now(), recovered = await store.get(id), recallMs = performance.now() - readStarted;
        assert.equal(recovered, original);
        const receipt = core.recoveryLine(id);
        record({ key: "surface/summarize()", id: "summary/bash/" + length + "/" + exit, source: "controlled long shell output",
          kind: "controlled-summary-fixture", boundary: "installed summarize() plus actual receipt; time excludes separately measured storage",
          input: original, run: () => core.summarize(obs), check: r => {
            assert.equal(r.status, "summarized"); assert.ok(r.replacement.includes("error: sentinel diagnostic to preserve"));
            return r.replacement + receipt;
          }, facts: { exit, linesPerHalf: length, exactRecovery: true, saveMs, recallMs,
            recoveryBytes: bytes(recovered), recoveryTokens: tokens(recovered) } });
      } finally { await rm(temp, { recursive: true, force: true }); }
    }
  }
  const rowsByKey = new Map();
  for (const row of rows) {
    assert.ok(catalog.some(c => c.key === row.key), "unregistered measurement key: " + row.key);
    const group = rowsByKey.get(row.key) ?? []; group.push(row); rowsByKey.set(row.key, group);
  }
  const summaries = catalog.map(item => {
    const group = rowsByKey.get(item.key) ?? [];
    const cohorts = [...new Set(group.map(r => r.kind))].map(kind => {
      const subset = group.filter(r => r.kind === kind);
      const metrics = aggregate(subset); verifyAccounting(subset, metrics);
      return { kind, metrics, workloadIds: subset.map(r => r.id) };
    });
    return { ...item, measurementStatus: cohorts.length ? "measured-for-stated-boundary" : "not-measured",
      cohorts, ...(cohorts.length ? {} : { reason: "No fresh measurement for this exact inventory/route; see independent evidence register." }) };
  });
  const report = { schema: "hugr-lean/performance-ledger/1", release: { version: manifest.version, sourceSha, archiveSha256: expectedSha },
    runner: { node: process.version, platform: process.platform, arch: process.arch, cpu: os.cpus()[0]?.model,
      runnerImage: process.env.ImageVersion ?? null, runId: process.env.GITHUB_RUN_ID ?? null, attempt: process.env.GITHUB_RUN_ATTEMPT ?? null,
      benchmarkCommit: process.env.GITHUB_SHA ?? null }, timestamp: new Date().toISOString(),
    method: { tokenizer: "@dqbd/tiktoken@1.0.22/o200k_base", tokenUnit: "local output tokens, not provider usage",
      byteUnit: "UTF-8", warmups: 20, samples: 100, latency: "local reducer only; per-case verification/tokenization outside timer",
      precision: "goldens/oracles/declared preservation checks; not model accuracy", recovery: "only where explicitly demonstrated",
      target: { weightedTokenFloorPercent: 40, preferredRangePercent: [70, 90], note: "diagnostic target; exact preservation and non-compression utilities are not failures" } },
    fixtureCount: corpus.length, workloadCount: rows.length, catalog: summaries };
  verifyAccounting(rows, aggregate(rows));
  await mkdir(destination, { recursive: true });
  await writeFile(path.join(destination, "performance-ledger.json"), JSON.stringify(report, null, 2) + "\n");
  await writeFile(path.join(destination, "performance-cases.json"), JSON.stringify(rows, null, 2) + "\n");
  console.log(JSON.stringify({ fixtureCount: corpus.length, workloadCount: rows.length, catalogRows: summaries.length,
    measuredRows: summaries.filter(x => x.cohorts.length).length,
    measuredByGroup: Object.fromEntries([...new Set(summaries.map(x => x.group))].map(group =>
      [group, summaries.filter(x => x.group === group && x.cohorts.length).length])),
    archiveSha256: expectedSha }, null, 2));
} finally { tokenizer.free(); }
