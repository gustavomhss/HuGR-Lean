#!/usr/bin/env node
// Deterministic offline byte diagnostics. No host, provider, tokenizer or network client.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const INPUTS = "fixtures/observed-output/local-groups/inputs.json";
const INPUT_SHA256 = "1f6ca6c885e35b31226d11cbdfc011f0dd3cfe6d87fc28946f9e6ac89117e92e";
const ACCOUNTING = "fixtures/observed-output/readable-kafka/review/accounting.json";
const ACCOUNTING_SHA256 = "37ddb67e3b048d7c54234f4f60c8f5f3629a8bbba473ac930bbdaf04b9aa9e8f";
const BASIS = ["scripts/observed-output/kafka-local-groups.ts", "tests/helpers/kafka-local-groups-oracle.ts",
  "scripts/observed-output/local-groups-feasibility.mjs", "tests/observed-output-kafka-local-groups.test.ts",
  "tests/observed-output-local-groups-report.test.ts", "src/profiles/auto-kafka-search.ts",
  "src/core/automatic.ts", "src/core/structured-json.ts", "src/core/structured-render.ts",
  "tests/helpers/kafka-search-oracle.ts"];
const json = value => JSON.stringify(value, null, 2) + "\n";
const hash = value => createHash("sha256").update(value).digest("hex");
const bytes = value => Buffer.byteLength(value, "utf8");
const artifact = (file, data) => ({ file, bytes: bytes(data), sha256: hash(data) });
const read = file => readFile(path.join(ROOT, file));

/** Validate the externally frozen inventory before importing the prototype. */
export async function frozenInputs(readSource = read) {
  const raw = await readSource(INPUTS);
  assert.equal(hash(raw), INPUT_SHA256, "Changed frozen input inventory");
  const manifest = JSON.parse(raw);
  assert.equal(manifest.phase, "local-groups-offline-feasibility-v1");
  assert.equal(manifest.baseCommit, "262990886dfb76af0cd98271ba06fdf685835ba1");
  assert.equal(manifest.cases.length, 8);
  assert.deepEqual(manifest.caseOrder, manifest.cases.map(entry => entry.id));
  const sources = new Map();
  for (const item of [...manifest.sourceFiles, manifest.plan]) {
    const data = await readSource(item.file);
    assert.equal(bytes(data), item.bytes, `Changed source length: ${item.file}`);
    assert.equal(hash(data), item.sha256, `Changed source digest: ${item.file}`);
    sources.set(item.file, data);
  }
  const inputs = manifest.cases.map(entry => {
    const data = sources.get(entry.source.file); assert.ok(data, "Missing frozen source");
    let original;
    if (entry.source.kind === "file") {
      original = data.toString("utf8");
      assert.deepEqual(JSON.parse(sources.get(entry.argumentsFile)), entry.call.arguments);
    } else {
      assert.equal(entry.source.kind, "corpus-case");
      const found = JSON.parse(data).cases.filter(row => row.id === entry.source.caseId);
      assert.equal(found.length, 1); original = found[0].original;
      assert.deepEqual(found[0].call, entry.call);
    }
    assert.equal(bytes(original), entry.inputBytes); assert.equal(hash(original), entry.inputSHA256);
    return { ...entry, original };
  });
  return { manifest, inputs };
}

function observedView(original, result, oracle) {
  assert.equal(result.inputBytes, bytes(original));
  const view = result.status === "reduced" ? result.replacement : original;
  assert.equal(result.outputBytes, bytes(view));
  if (result.status === "reduced") { assert(bytes(view) < bytes(original)); oracle(original, view); }
  else { assert.equal(result.status, "passthrough"); assert.equal(view, original); }
  return view;
}

export async function measure() {
  const { manifest, inputs } = await frozenInputs();
  const { formatKafkaLocalGroups } = await import("./kafka-local-groups.ts");
  const { assertKafkaLocalGroupsExact } = await import("../../tests/helpers/kafka-local-groups-oracle.ts");
  const { filterAutomatic } = await import("../../src/core/automatic.ts");
  const { assertKafkaSearchExact } = await import("../../tests/helpers/kafka-search-oracle.ts");
  const files = new Map(), rows = [];
  const keep = (name, data) => { assert(!files.has(name)); files.set(name, data); return artifact(name, data); };
  for (const entry of inputs) {
    const observation = { source: "mcp", tool: entry.call.name, args: entry.call.arguments,
      metadata: {}, output: entry.original, status: "success", completeness: "complete" };
    const prior = filterAutomatic(observation), local = formatKafkaLocalGroups(observation);
    if (prior.status === "reduced") assert.equal(prior.profile, "auto-kafka-search");
    const priorView = observedView(entry.original, prior, assertKafkaSearchExact);
    const localView = observedView(entry.original, local, assertKafkaLocalGroupsExact);
    if (entry.unchangedControl) { assert.equal(priorView, entry.original); assert.equal(localView, entry.original); }
    let groupSizes = [];
    if (local.status === "reduced") {
      const wrapper = JSON.parse(localView).matches;
      assert.equal(wrapper.groupEncoding, manifest.groupEncoding);
      groupSizes = wrapper.items.filter(item => Object.hasOwn(item, "shared")).map(item => item.records.length);
      assert.equal(local.groups, groupSizes.length);
      assert.equal(local.groupedRecords, groupSizes.reduce((sum, size) => sum + size, 0));
    }
    rows.push({ id: entry.id, stratum: entry.stratum, unchangedControl: entry.unchangedControl,
      returnedRecords: JSON.parse(entry.original).matches.length,
      original: keep(`inputs/${entry.id}.json`, entry.original),
      protocol8: { ...keep(`views/${entry.id}.protocol-8.json`, priorView), status: prior.status },
      localGroups: { ...keep(`views/${entry.id}.local-groups.json`, localView), status: local.status,
        reason: local.status === "reduced" ? null : local.reason, groupSizes,
        groupedRecords: groupSizes.reduce((sum, size) => sum + size, 0),
        savedBytes: bytes(entry.original) - bytes(localView),
        reduction: 1 - bytes(localView) / bytes(entry.original),
        independentLexicalReconstruction: local.status === "reduced",
        unchangedBytes: local.status !== "reduced" } });
  }
  const summaries = ["retained-native", "seen-protocol-8"].map(stratum => {
    const selected = rows.filter(row => row.stratum === stratum); assert.equal(selected.length, 4);
    const total = field => selected.reduce((sum, row) => sum + row[field].bytes, 0);
    const originalBytes = total("original"), protocol8Bytes = total("protocol8"), localGroupsBytes = total("localGroups");
    return { stratum, cases: selected.length, originalBytes, protocol8Bytes, localGroupsBytes,
      protocol8SavedBytes: originalBytes - protocol8Bytes, localGroupsSavedBytes: originalBytes - localGroupsBytes,
      protocol8Reduction: 1 - protocol8Bytes / originalBytes, localGroupsReduction: 1 - localGroupsBytes / originalBytes,
      localGroupsBytesMinusProtocol8: localGroupsBytes - protocol8Bytes,
      reducedCases: selected.filter(row => row.localGroups.status === "reduced").length,
      unchangedCases: selected.filter(row => row.localGroups.unchangedBytes).length };
  });
  const accountingRaw = await read(ACCOUNTING);
  assert.equal(hash(accountingRaw), ACCOUNTING_SHA256, "Changed historical SDK accounting");
  const accounting = JSON.parse(accountingRaw), original = accounting.totals.native;
  const controlsInput = ["literal-no-gain", "empty-no-gain"].reduce((sum, id) => sum + accounting.byCase[id].native.inputTokens, 0);
  const maximumTotal = Math.floor(original.primaryTokens * (1 - accounting.minimumRequiredReduction));
  const maximumInput = maximumTotal - original.outputTokens, requiredInputSaving = original.inputTokens - maximumInput;
  const basis = [];
  for (const file of BASIS) basis.push(artifact(file, await read(file)));
  const report = { phase: manifest.phase, baseCommit: manifest.baseCommit, productionSourceTree: manifest.productionSourceTree,
    inputInventory: artifact(INPUTS, await read(INPUTS)), frozenPlan: manifest.plan, implementationAndOracle: basis,
    scope: { prototypeRegistered: false, newlyCapturedNativeExecutions: 0, newModelSessions: 0,
      sdkTokenCost: null, modelComprehension: null, freshHoldout: false,
      comparison: "Complete UTF-8 tool-result bytes; all legend/schema/container overhead included; no byte-to-token conversion.",
      preservation: "Independent scalar/key lexemes and member/array order; only insignificant JSON whitespace normalized; passthrough byte-exact." },
    historicalCostPlanning: { source: artifact(ACCOUNTING, accountingRaw), protocol: 8,
      assumption: "Original output length held fixed; this is planning arithmetic for the CLOSED prior matrix, not a new cost result.",
      originalInputTokens: original.inputTokens, originalOutputTokens: original.outputTokens,
      originalTotalTokens: original.primaryTokens, maximumCandidateTotalTokens: maximumTotal,
      maximumCandidateInputTokens: maximumInput, requiredInputSaving, controlsInputTokens: controlsInput,
      requiredAllInputReduction: requiredInputSaving / original.inputTokens,
      requiredChangedCasesInputReduction: requiredInputSaving / (original.inputTokens - controlsInput) },
    rows, summaries, files: [...files].map(([name, data]) => artifact(name, data)) };
  files.set("report.json", json(report));
  files.set("SHA256SUMS", [...files].map(([name, data]) => `${hash(data)}  ${name}\n`).join(""));
  return { report, files };
}

async function names(root, relative = "") {
  const found = [];
  for (const item of await readdir(path.join(root, relative), { withFileTypes: true })) {
    const name = path.join(relative, item.name);
    if (item.isDirectory()) found.push(...await names(root, name));
    else { assert(item.isFile(), "No symlinks or special files in evidence"); found.push(name); }
  }
  return found.sort();
}

async function main() {
  const { values } = parseArgs({ options: { output: { type: "string" }, verify: { type: "string" } }, strict: true });
  const { report, files } = await measure();
  if (values.verify) {
    const target = path.resolve(values.verify);
    assert.deepEqual(await names(target), [...files.keys()].sort(), "Published evidence inventory mismatch");
    for (const [name, data] of files) assert.deepEqual(await readFile(path.join(target, name)), Buffer.from(data), `Published evidence changed: ${name}`);
  }
  if (values.output) {
    const target = path.resolve(values.output);
    await mkdir(path.dirname(target), { recursive: true }); await mkdir(target);
    for (const [name, data] of files) {
      await mkdir(path.dirname(path.join(target, name)), { recursive: true });
      await writeFile(path.join(target, name), data, { flag: "wx" });
    }
  }
  console.log(json({ phase: report.phase, summaries: report.summaries, reportSHA256: hash(files.get("report.json")),
    evidenceFiles: files.size, independentReconstructionOrExactPassthrough: report.rows.length,
    newModelSessions: 0, verifiedPublishedEvidence: Boolean(values.verify) }).trim());
}
if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url)
  main().catch(error => { console.error(error); process.exitCode = 1; });
