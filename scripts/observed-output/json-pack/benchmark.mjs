// Offline composition study. Every view is complete; no inference or producer call.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { buildBenchmark as predecessorBenchmark } from "../named-fields/benchmark.mjs";
import { encodeJsonPack } from "./codec.ts";
import { assertJsonPackEquivalent, reconstructJsonPack } from "../../../tests/helpers/json-pack-oracle.ts";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const HERE = "scripts/observed-output/json-pack";
const BASE = "e67de6d67e331b7f9381620e001c31297f9483ca";
const hash = value => createHash("sha256").update(value).digest("hex");
const bytes = value => Buffer.byteLength(value, "utf8");
const json = value => `${JSON.stringify(value, null, 2)}\n`;
const MODES = Array.from({ length: 8 }, (_, mask) => ({
  id: `pack-${mask}`, options: {
    openJsonStrings: Boolean(mask & 1), factorStrings: Boolean(mask & 2), shareEqualSlots: Boolean(mask & 4),
  },
}));

function inside(root, relative) {
  assert(typeof relative === "string" && !path.isAbsolute(relative) && !relative.split(/[\\/]/).includes(".."));
  return path.join(root, relative);
}

async function pinned(root, pin) {
  const raw = await readFile(inside(root, pin.file));
  assert.equal(raw.length, pin.bytes, `Changed size: ${pin.file}`);
  assert.equal(hash(raw), pin.sha256, `Changed source: ${pin.file}`);
  return raw;
}

async function identity(root, file) {
  const raw = await readFile(inside(root, file));
  return { file, bytes: raw.length, sha256: hash(raw) };
}

async function closure(root, inherited) {
  const files = new Set(inherited.map(pin => pin.file));
  for (const file of ["tests/helpers/json-pack-oracle.ts", "tests/observed-json-pack.test.ts",
    "fixtures/observed-output/json-pack/corpus.json", "package.json", "package-lock.json"]) files.add(file);
  async function scan(relative) {
    for (const item of await readdir(inside(root, relative), { withFileTypes: true })) {
      const file = `${relative}/${item.name}`;
      if (item.isDirectory() && item.name !== "__pycache__") await scan(file);
      else if (item.isFile() && /\.(?:ts|mjs|py|json|txt)$/.test(item.name)) files.add(file);
    }
  }
  await scan(HERE);
  return Promise.all([...files].sort().map(file => identity(root, file)));
}

function variants(original, folder) {
  const views = {}, texts = {};
  const add = (id, text, status, mode, proof) => {
    texts[id] = text;
    views[id] = { file: `${folder}/${id}.txt`, bytes: bytes(text), sha256: hash(text), status,
      options: mode, preservation: proof };
  };
  add("native", original, "unchanged", null, { method: "unchanged-byte-identity", byteExact: true });
  for (const mode of MODES) {
    const encoded = encodeJsonPack(original, mode.options), text = encoded ?? original;
    let restored = original;
    if (encoded !== undefined) {
      assert(bytes(encoded) < bytes(original), `${mode.id}: complete byte gate`);
      assertJsonPackEquivalent(original, encoded);
      restored = reconstructJsonPack(encoded);
    }
    add(mode.id, text, encoded === undefined ? "passthrough" : "reduced", mode.options, {
      method: encoded === undefined ? "unchanged-byte-identity" : "independent-lexical-reconstruction",
      byteExact: restored === original, reconstructedSHA256: hash(restored),
    });
  }
  const defaultResult = encodeJsonPack(original) ?? original;
  assert.equal(defaultResult, texts["pack-7"], "Default must mean all features enabled, not an undisclosed selector");
  const bestBytes = Object.keys(views).reduce((best, id) => views[id].bytes < views[best].bytes ? id : best, "native");
  return { views, texts, bestBytes, defaultMode: "pack-7" };
}

/** Fixed ablation set; selection never uses ground truth, model answers or case names. */
export async function buildJsonPackBenchmark(root = ROOT) {
  assert.equal(path.resolve(root), ROOT, "Source hashes must describe the statically imported implementation");
  const manifestPin = await identity(root, "fixtures/observed-output/json-pack/corpus.json");
  const manifest = JSON.parse(await pinned(root, manifestPin));
  assert.equal(manifest.schema, "json-pack-development-corpus-1");
  assert.equal(manifest.inputBaseCommit, BASE);
  assert.equal(manifest.cases, 12);
  assert.deepEqual(manifest.families, ["p13-copy", "multihop-copy", "kafka-search"]);
  assert.equal(manifest.sourceCorpus.file, "fixtures/observed-output/named-fields/corpus.json");
  await pinned(root, manifest.sourceCorpus);
  const prior = await predecessorBenchmark(root);
  assert.equal(prior.report.cases.length, 12);
  const cases = [], deliveries = [];
  for (const { row, texts } of prior.measured) {
    const result = variants(texts.native, `views/${row.family}/${row.caseID}/result`);
    for (const id of ["current", "namedFields"]) {
      result.texts[id] = texts[id];
      result.views[id] = { ...row.views[id], file: `views/${row.family}/${row.caseID}/result/${id}.txt`,
        meaning: "Unchanged retained experimental baseline; not installed default activation" };
    }
    let call = null;
    if (row.family === "p13-copy") {
      const requestRaw = await pinned(root, row.request), request = JSON.parse(requestRaw);
      assert.deepEqual(Object.keys(request), ["name", "arguments"]);
      assert.equal(request.name, "copy_message");
      // Exactly the historical prompt serializer. tokens.py verifies equality to the recorded gateway body.
      const display = JSON.stringify(request);
      call = variants(display, `views/${row.family}/${row.caseID}/call`);
    }
    const entry = {
      id: row.id, family: row.family, caseID: row.caseID, source: row.source, request: row.request,
      occurrenceCount: row.occurrenceCount, originalInventory: row.originalInventory,
      legacySingletonControl: row.singletonControl, emptyControl: row.emptyControl,
      defaultDelivery: row.defaultDelivery,
      result: { views: result.views, defaultMode: result.defaultMode, selectedByBytes: result.bestBytes },
      call: call === null ? null : { views: call.views, defaultMode: call.defaultMode, selectedByBytes: call.bestBytes,
        scope: "Presentation-only diagnostic. Actual arguments/invocation stay unchanged; current MCP hook cannot rewrite this display." },
      newProviderUsage: { inputTokens: null, outputTokens: null, completeTokens: null }, newSemanticAcceptance: null,
    };
    cases.push(entry);
    deliveries.push({ entry, resultTexts: result.texts, callTexts: call?.texts ?? null });
  }
  const families = prior.report.families.map(({ family }) => {
    const rows = cases.filter(row => row.family === family);
    assert.equal(rows.length, 4);
    const totals = Object.fromEntries(["native", "current", "namedFields", ...MODES.map(mode => mode.id)].map(id =>
      [id, rows.reduce((sum, row) => sum + row.result.views[id].bytes, 0)]));
    totals.selectedByBytes = rows.reduce((sum, row) => sum + row.result.views[row.result.selectedByBytes].bytes, 0);
    return { family, cases: 4, allControlsIncluded: true, resultBytes: totals };
  });
  return {
    report: { schema: "json-pack-offline-composition-benchmark-1", inputBaseCommit: BASE, manifest: manifestPin,
      runtime: { node: process.version, platform: process.platform, arch: process.arch },
      sourceFiles: await closure(root, prior.report.sourceFiles), cases, families, modes: MODES,
      corpusStatus: "Previously inspected development captures; not a holdout or production distribution",
      defaultMode: "pack-7", byteSelection: "Smallest complete candidate among native and the eight fixed feature combinations; native wins ties",
      tokenSelection: "Measured separately with the calibrated official tokenizer. No byte-to-token conversion is used.",
      scope: "Result-only is the primary existing-hook scope. Call-plus-result is a separate display diagnostic with original invocation/arguments intact.",
      newInferenceCalls: 0, newNativeExecutions: 0, installedHostProof: false, productionActivation: false,
      completeMinimumAchieved: null, completeTargetAchieved: null, semanticAcceptance: null,
    },
    historicalBudget: prior.budget, deliveries,
  };
}

async function main() {
  const { values } = parseArgs({ options: { out: { type: "string" }, help: { type: "boolean" } } });
  if (values.help) {
    console.log("node --import tsx scripts/observed-output/json-pack/benchmark.mjs --out NEW_DIRECTORY"); return;
  }
  assert(values.out, "--out is required");
  const out = path.resolve(values.out), historical = path.join(ROOT, "fixtures/observed-output") + path.sep;
  assert(!out.startsWith(historical) || out.startsWith(path.join(ROOT, "fixtures/observed-output/json-pack") + path.sep));
  const { report, historicalBudget, deliveries } = await buildJsonPackBenchmark();
  await mkdir(out);
  for (const { entry, resultTexts, callTexts } of deliveries) {
    for (const [kind, texts] of [["result", resultTexts], ["call", callTexts]]) {
      if (texts === null) continue;
      for (const [id, text] of Object.entries(texts)) {
        const filename = inside(out, entry[kind].views[id].file);
        await mkdir(path.dirname(filename), { recursive: true });
        await writeFile(filename, text, { flag: "wx" });
      }
    }
  }
  await writeFile(path.join(out, "report.json"), json(report), { flag: "wx" });
  await writeFile(path.join(out, "historical-budget.json"), json(historicalBudget), { flag: "wx" });
  console.log(json({ out, cases: report.cases.length, families: report.families, newInferenceCalls: 0,
    completeMinimumAchieved: null, semanticAcceptance: null }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) await main();
