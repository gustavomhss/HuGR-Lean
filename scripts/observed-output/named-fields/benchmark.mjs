// Fixed-corpus offline byte comparison. New model usage and semantic acceptance remain unobserved.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { historicalBudget, INPUT_BASE_COMMIT } from "./budget.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const HERE = "scripts/observed-output/named-fields";
const CORPUS = "fixtures/observed-output/named-fields/corpus.json";
const COPY_CASES = ["case-1-versions", "case-2-partial-fanout", "case-3-unrelated-equal", "case-4-no-gain"];
const FAMILIES = new Map([
  ["p13-copy", COPY_CASES], ["multihop-copy", COPY_CASES],
  ["kafka-search", ["difference", "identities", "limited", "no-gain"]],
]);
const hash = bytes => createHash("sha256").update(bytes).digest("hex");
const bytes = text => Buffer.byteLength(text, "utf8");
const json = value => `${JSON.stringify(value, null, 2)}\n`;
const percent = (native, compact) => 100 * (native - compact) / native;

function inside(root, relative) {
  assert(typeof relative === "string" && !path.isAbsolute(relative));
  assert(!relative.split(/[\\/]/).includes(".."), "Source paths must remain repository-relative");
  return path.join(root, relative);
}

async function pinned(root, pin) {
  const raw = await readFile(inside(root, pin.file));
  assert.equal(raw.length, pin.bytes, `Changed source size: ${pin.file}`);
  assert.equal(hash(raw), pin.sha256, `Changed source bytes: ${pin.file}`);
  return raw;
}

async function identity(root, file) {
  const raw = await readFile(inside(root, file));
  return { file, bytes: raw.length, sha256: hash(raw) };
}

function inventory(value) {
  const counts = { objects: 0, arrays: 0, namedMembers: 0, strings: 0, numbers: 0, booleans: 0, nulls: 0 };
  function visit(node) {
    if (node === null) counts.nulls++;
    else if (Array.isArray(node)) { counts.arrays++; node.forEach(visit); }
    else if (typeof node === "object") {
      counts.objects++; counts.namedMembers += Object.keys(node).length;
      Object.values(node).forEach(visit);
    } else counts[`${typeof node}s`]++;
  }
  visit(value);
  return counts;
}

async function dependencies(root) {
  const from = file => import(pathToFileURL(inside(root, file)).href);
  const [encoder, oracle, automatic, copy, search, copyOracle, searchOracle] = await Promise.all([
    from(`${HERE}/codec.ts`), from("tests/helpers/named-fields-oracle.ts"),
    from("src/core/automatic.ts"), from("src/profiles/auto-kafka-copy.ts"),
    from("src/profiles/auto-kafka-search.ts"), from("tests/helpers/kafka-copy-oracle.ts"),
    from("tests/helpers/kafka-search-oracle.ts"),
  ]);
  for (const fn of [encoder.encodeNamedFields, oracle.assertNamedFieldsEquivalent,
    oracle.reconstructNamedFields, automatic.filterAutomatic]) assert.equal(typeof fn, "function");
  return {
    encode: encoder.encodeNamedFields, assertEquivalent: oracle.assertNamedFieldsEquivalent,
    reconstruct: oracle.reconstructNamedFields, filter: automatic.filterAutomatic,
    reducers: { copy: copy.reduceAutomaticKafkaCopy, search: search.reduceAutomaticKafkaSearch },
    currentOracles: { copy: copyOracle.assertCopyEquivalent, search: searchOracle.assertKafkaSearchExact },
  };
}

async function sourceClosure(root, corpus) {
  const files = new Set(corpus.sourceFiles.map(pin => pin.file));
  for (const file of [CORPUS, "package.json", "package-lock.json", `${HERE}/benchmark.mjs`, `${HERE}/budget.mjs`, "tests/helpers/named-fields-oracle.ts"])
    files.add(file);
  async function collect(directory, accepts) {
    for (const entry of await readdir(inside(root, directory), { withFileTypes: true })) {
      const file = `${directory}/${entry.name}`;
      if (entry.isDirectory()) await collect(file, accepts);
      else if (entry.isFile() && accepts(entry.name)) files.add(file);
    }
  }
  // Retain all src TypeScript, including the registry/engine/profile transitive
  // imports, plus every local research script and data file present at execution.
  await Promise.all([
    collect("src", name => name.endsWith(".ts")),
    collect(HERE, name => /\.(?:ts|mjs|py|json|txt)$/.test(name)),
  ]);
  return Promise.all([...files].sort().map(file => identity(root, file)));
}

async function measure(root, entry, deps) {
  assert(["copy", "search"].includes(entry.kind));
  const native = (await pinned(root, entry.source)).toString("utf8");
  const requestRaw = await pinned(root, entry.request), request = JSON.parse(requestRaw);
  const args = entry.requestShape === "named-method-with-arguments" ? request.arguments : request;
  const originalArgs = structuredClone(args);
  const observation = { source: "mcp", tool: entry.tool, args, metadata: {},
    output: native, status: "success", completeness: "complete" };
  const currentResult = deps.filter(observation, { reducers: [{
    id: `auto-kafka-${entry.kind}`, reduce: deps.reducers[entry.kind],
  }] });
  assert.notEqual(currentResult.status, "failed_open", `${entry.id}: current research view failed`);
  const current = currentResult.status === "reduced" ? currentResult.replacement : native;
  assert.equal(currentResult.status, entry.current.status, `${entry.id}: historical current status drift`);
  assert.equal(bytes(current), entry.current.bytes, `${entry.id}: historical current size drift`);
  assert.equal(hash(current), entry.current.sha256, `${entry.id}: historical current bytes drift`);
  if (current !== native) deps.currentOracles[entry.kind](native, current);
  const defaultResult = deps.filter(observation);
  assert.equal(defaultResult.status, "passthrough", `${entry.id}: default research isolation changed`);
  const encoded = deps.encode(native);
  assert(encoded === undefined || typeof encoded === "string");
  const namedFields = encoded ?? native;
  let reconstructed = native;
  if (encoded !== undefined) {
    assert(bytes(encoded) < bytes(native), `${entry.id}: a changed complete view must be smaller`);
    deps.assertEquivalent(native, encoded);
    reconstructed = deps.reconstruct(encoded);
  } else assert.equal(namedFields, native);
  assert.deepEqual(args, originalArgs, `${entry.id}: input arguments mutated`);
  const document = JSON.parse(native);
  const occurrenceCount = (entry.kind === "copy" ? document.results : document.matches).length;
  return {
    texts: { native, current, namedFields },
    row: {
      id: entry.id, family: entry.family, caseID: entry.caseID, kind: entry.kind,
      source: entry.source, request: entry.request, tool: entry.tool,
      singletonControl: entry.singletonControl, emptyControl: entry.emptyControl,
      occurrenceCount, originalInventory: inventory(document),
      defaultDelivery: { status: defaultResult.status, originalPreserved: true, installedHostProof: false },
      preservation: {
        independentOracle: encoded !== undefined,
        method: encoded === undefined ? "unchanged-byte-identity" : "independent-lexical-reconstruction",
        allFieldLexemesTypesOrderAndOccurrences: true,
        nativeBytesRecoveredExactly: reconstructed === native,
        reconstructedSHA256: hash(reconstructed),
        meaning: encoded === undefined
          ? "The exact original bytes are retained; no reconstruction oracle is invoked. This does not measure model comprehension."
          : "Complete lexical reconstruction is checked independently; only presentation whitespace may differ. This does not measure model comprehension.",
      },
      views: Object.fromEntries([
        ["native", "native", native, "unchanged"],
        ["current", "current", current, currentResult.status],
        ["namedFields", "named-fields", namedFields, encoded === undefined ? "passthrough" : "reduced"],
      ].map(([key, label, text, status]) => [key, {
        file: `views/${entry.family}/${entry.caseID}/${label}.txt`,
        bytes: bytes(text), sha256: hash(text), status,
      }])),
      byteReduction: { currentVsNativePercent: percent(bytes(native), bytes(current)),
        namedFieldsVsNativePercent: percent(bytes(native), bytes(namedFields)),
        namedFieldsVsCurrentPercent: percent(bytes(current), bytes(namedFields)) },
      newProviderUsage: { inputTokens: null, outputTokens: null, completeTokens: null },
      newSemanticAcceptance: null,
    },
  };
}

/** Does not execute producers, native hosts, providers, tokenizers or repository mutations. */
export async function buildBenchmark(root = ROOT) {
  const corpusBytes = await readFile(inside(root, CORPUS)), corpus = JSON.parse(corpusBytes);
  assert.equal(corpus.schema, "named-fields-frozen-corpus-1");
  assert.equal(corpus.inputBaseCommit, INPUT_BASE_COMMIT);
  assert.equal(corpus.cases.length, 12);
  assert.deepEqual(corpus.cases.map(entry => entry.id), [...FAMILIES].flatMap(([family, cases]) => cases.map(id => `${family}/${id}`)));
  for (const entry of corpus.cases) {
    assert(FAMILIES.get(entry.family)?.includes(entry.caseID), `Unknown family/case pair: ${entry.id}`);
    assert.equal(entry.id, `${entry.family}/${entry.caseID}`, "Case identity must match its family and case ID");
  }
  await Promise.all(corpus.sourceFiles.map(pin => pinned(root, pin)));
  const deps = await dependencies(root), measured = [];
  for (const entry of corpus.cases) measured.push(await measure(root, entry, deps));
  const cases = measured.map(item => item.row);
  const families = [...FAMILIES.keys()].map(family => {
    const rows = cases.filter(row => row.family === family);
    const totals = Object.fromEntries(["native", "current", "namedFields"].map(key =>
      [key, rows.reduce((sum, row) => sum + row.views[key].bytes, 0)]));
    return { family, cases: rows.length, controlsIncluded: true, totals,
      currentVsNativeByteReductionPercent: percent(totals.native, totals.current),
      namedFieldsVsNativeByteReductionPercent: percent(totals.native, totals.namedFields),
      namedFieldsVsCurrentByteReductionPercent: percent(totals.current, totals.namedFields) };
  });
  const report = {
    schema: "named-fields-offline-byte-benchmark-1", inputBaseCommit: INPUT_BASE_COMMIT,
    corpus: { file: CORPUS, bytes: corpusBytes.length, sha256: hash(corpusBytes) },
    runtime: { node: process.version, platform: process.platform, arch: process.arch },
    sourceFiles: await sourceClosure(root, corpus),
    scope: "Fixed native evidence only. Three families are reported separately; no new cases or synthetic repetitions are generated.",
    conditions: { native: "Original native producer text", current: corpus.currentMeaning,
      namedFields: "Offline named-field representation including its entire format rule and envelope" },
    tokenScope: "This report measures UTF-8 bytes only. Separately calibrated official local input counts, if available, remain distinct from unobserved new provider input, output and semantic quality.",
    newModelCalls: 0, newNativeExecutions: 0, defaultActivation: false,
    families, cases, candidateMeetsCompleteTokenMinimum: null, candidateMeetsCompleteTokenTarget: null,
    limitations: [
      "These controlled cases were previously inspected and are not a holdout or production distribution.",
      "No family, failure, partial result or no-gain control is discarded from its aggregate.",
      "Exact reconstruction is a preservation check, not evidence that a model reads the representation correctly.",
      "No scalar bytes-to-token ratio or substitute tokenizer is applied.",
      "The historical P13 token budget is a separate diagnostic; no new complete-workflow token result is claimed.",
    ],
  };
  return { report, budget: await historicalBudget(root), measured };
}

async function main() {
  const { values } = parseArgs({ options: { root: { type: "string" }, out: { type: "string" }, help: { type: "boolean" } } });
  if (values.help) {
    console.log("node --import tsx scripts/observed-output/named-fields/benchmark.mjs --out NEW_DIR [--root REPO]\nWrites report.json, budget.json and complete native/current/named-fields views. Offline only.");
    return;
  }
  assert(values.out, "--out NEW_DIR is required");
  const root = path.resolve(values.root ?? ROOT), out = path.resolve(values.out);
  const historical = path.join(root, "fixtures/observed-output") + path.sep;
  assert(!out.startsWith(historical) || out.startsWith(path.join(root, "fixtures/observed-output/named-fields") + path.sep), "Do not write into historical evidence directories");
  const { report, budget, measured } = await buildBenchmark(root);
  await mkdir(out); // Existing directories are intentionally refused; original receipts stay intact.
  for (const { row, texts } of measured) for (const [key, text] of Object.entries(texts)) {
    const filename = inside(out, row.views[key].file);
    await mkdir(path.dirname(filename), { recursive: true });
    await writeFile(filename, text, { flag: "wx" });
  }
  await writeFile(path.join(out, "budget.json"), json(budget), { flag: "wx" });
  await writeFile(path.join(out, "report.json"), json(report), { flag: "wx" });
  console.log(json({ out, cases: report.cases.length, families: report.families,
    preservation: "passed independent reconstruction or unchanged byte identity", completeNewProviderTokens: null, semanticAcceptance: null }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) await main();
