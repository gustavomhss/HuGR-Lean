// Installed-package qualification. MIT, repository-owned generated fixtures.
// No network, model inference, token estimation or changes to the historical capture.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { compactPassIdentities, tapEconomicsCases, utf8Bytes } from "./tap-economics-fixtures.mjs";

const [candidatePath, evidencePath, publishedPath] = process.argv.slice(2);
assert(candidatePath && evidencePath && process.argv.length <= 5,
  "Usage: node scripts/tap-economics-qualification.mjs <packageRoot> <emptyOutputDir> [publishedPackageRoot]");
const destination = resolve(evidencePath);
await mkdir(destination, { recursive: true, mode: 0o700 });
assert.deepEqual(await readdir(destination), [], "Refusing to overwrite existing qualification evidence");
const sha256 = value => createHash("sha256").update(value).digest("hex");
const pinned = await readFile(new URL("../fixtures/summarize/node-tap-real-failure.txt", import.meta.url), "utf8");
assert.equal(sha256(pinned), "4c590a20881ca871fc798547801eec593c79a50acb97d726da6faf33ed9f254b");

async function installed(directory) {
  const root = resolve(directory), packageText = await readFile(join(root, "package.json"), "utf8");
  const manifest = JSON.parse(packageText);
  assert.equal(manifest.name, "hugr-lean");
  const exported = async key => {
    const target = manifest.exports[key].import;
    assert.equal(typeof target, "string"); assert.ok(target.startsWith("./dist/"));
    return import(pathToFileURL(join(root, target)).href);
  };
  const [plugin, core, raw] = await Promise.all([exported("."), exported("./core"), exported("./raw")]);
  const modules = {};
  for (const area of ["core", "raw"]) {
    for (const name of (await readdir(join(root, "dist", area))).filter(name => name.endsWith(".js")).sort()) {
      modules[`dist/${area}/${name}`] = sha256(await readFile(join(root, "dist", area, name)));
    }
  }
  return { plugin, core, raw, identity: { version: manifest.version, packageJsonSha256: sha256(packageText), modules } };
}

async function presentation(pkg, fixture, arm) {
  const directory = join(destination, "raw-stores", arm, fixture.id);
  await mkdir(directory, { recursive: true, mode: 0o700 });
  assert.deepEqual(await readdir(directory), []);
  const hooks = await pkg.plugin.default({}, { mode: "summarize", raw: { directory } });
  assert.equal(typeof hooks["tool.execute.after"], "function");
  const args = { command: "node --test --test-reporter=tap synthetic-economics.mjs" };
  const metadata = fixture.metadata ?? { exit: fixture.exit, truncated: false };
  const input = { tool: "bash", args }, output = { title: "host-owned", output: fixture.output, metadata };
  const beforeInput = structuredClone(input), beforeMetadata = structuredClone(metadata);
  const result = pkg.core.summarize({ tool: "bash", output: fixture.output, args, metadata });
  await hooks["tool.execute.after"](input, output);
  assert.deepEqual(input, beforeInput); assert.deepEqual(output.metadata, beforeMetadata);
  assert.equal(output.title, "host-owned");
  const receipt = /\n\[full output: hugr-lean recall ([a-f0-9]{32})\]$/.exec(output.output);
  const files = await readdir(directory);
  // The existing all-pass profile runs before summarize in the installed hook.
  // Keep that control and identify its actual display instead of attributing its
  // distinct reduction to this change in the explicit mixed-failure API.
  const profileControl = fixture.id === "all-pass" && !receipt && output.output !== fixture.output;
  if (profileControl) assert.equal(output.output, fixture.header + fixture.footer);
  else assert.equal(utf8Bytes(output.output), result.outputBytes, "pure size must count the actual installed mixed display");
  const resultRow = { status: profileControl ? "profile" : result.status,
    reason: profileControl ? "existing_lossless_profile" : result.reason,
    coreAnalysis: { status: result.status, reason: result.reason, outputBytes: result.outputBytes },
    displayedBytes: utf8Bytes(output.output),
    savedBytes: utf8Bytes(fixture.output) - utf8Bytes(output.output), displayedSha256: sha256(output.output),
    receipt: Boolean(receipt), storedRecords: files.filter(file => file.endsWith(".json")).length,
    fullRecovery: "not_applicable", rangeRecovery: "not_applicable", literalRecovery: "not_applicable" };
  if (!profileControl && result.status === "unchanged") {
    assert.equal(output.output, fixture.output); assert.equal(receipt, null); assert.deepEqual(files, []);
  } else if (result.status === "summarized" || profileControl) {
    let recoveryId = receipt?.[1];
    if (profileControl) {
      // Explicit raw opt-in already stores material profile reductions. The
      // normal raw list supplies its ID; no summary receipt is invented.
      const entries = await new pkg.raw.RawStore({ directory }).list();
      assert.equal(entries.length, 1); recoveryId = entries[0].id;
      resultRow.recoveryAddressSource = "existing_raw_list";
    } else {
      assert.ok(receipt, "the installed product must create its own receipt");
      assert.equal(output.output, result.replacement + pkg.core.recoveryLine(receipt[1]));
      resultRow.recoveryAddressSource = "product_receipt";
    }
    assert.equal(resultRow.storedRecords, 1);
    const full = await hooks.tool.lean_recall.execute({ id: recoveryId });
    assert.ok(Buffer.from(full, "utf8").equals(Buffer.from(fixture.output, "utf8")));
    assert.equal(sha256(full), sha256(fixture.output)); resultRow.fullRecovery = "pass";
    const rows = fixture.output.match(/[^\n]*\n|[^\n]+$/g) ?? [];
    const matched = rows.findIndex(row => /^ok \d+ - /.test(row));
    assert.ok(matched >= 0, "summary qualification needs an actual silent pass");
    const start = Math.max(1, matched), end = Math.min(rows.length, matched + 4);
    const selected = await hooks.tool.lean_recall.execute({ id: recoveryId, lines: `${start}-${end}` });
    assert.equal(selected, fixture.output.split("\n").slice(start - 1, end).join("\n"));
    resultRow.rangeRecovery = "pass";
    const literal = rows[matched].replace(/\r?\n$/, "");
    const found = JSON.parse(await hooks.tool.lean_recall.execute({ id: recoveryId, find: literal }));
    assert.equal(found.status, "complete"); assert.equal(found.truncated, false);
    assert.equal(found.matchedLines, 1); assert.equal(found.returnedMatchedLines, 1);
    assert.deepEqual(found.ranges, [{ startLine: Math.max(1, matched - 1), endLine: Math.min(rows.length, matched + 3),
      text: rows.slice(Math.max(0, matched - 2), Math.min(rows.length, matched + 3)).join("") }]);
    resultRow.literalRecovery = "pass";
    const shown = profileControl ? output.output : result.replacement;
    for (const failure of fixture.failureBlocks ?? []) assert.ok(shown.includes(failure));
    if (fixture.footer) assert.ok(shown.endsWith(fixture.footer));
    await writeFile(join(destination, `${fixture.id}.${arm}.recall.json`), JSON.stringify({
      fullSha256: sha256(full), range: { start, end, text: selected }, find: { literal, result: found },
    }, null, 2) + "\n");
  } else assert.fail(`Unexpected installed result: ${result.status}`);
  await writeFile(join(destination, `${fixture.id}.${arm}.display.txt`), output.output);
  return { row: resultRow, replacement: profileControl ? output.output : result.status === "unchanged" ? fixture.output : result.replacement };
}

const report = {
  schema: "hugr-lean/tap-economics-qualification/1", node: process.version,
  sourceSha: process.env.TAP_QUALIFICATION_SOURCE_SHA ?? null, status: "incomplete",
  fixtureSha256: sha256(pinned), candidate: null, published: null, cases: [],
  policy: "Mixed failed TAP requires at least 1024 UTF-8 bytes and 10% net reduction, including the real receipt.",
  limitations: [
    "The material-benefit rule is a presentation heuristic; bytes are not model tokens or task cost.",
    "Synthetic variants qualify admission and preservation, not population-level model behavior.",
    "The compact-identity alternative below is an optimistic lower bound without an explanatory notice, not shipped code.",
    "stderr cases represent diagnostic text combined with stdout; native separate-channel behavior is outside this explicit API change.",
    "If published is null, this run contains candidate qualification only; it is not an installed A/B model comparison.",
  ],
};
try {
  const candidate = await installed(candidatePath), published = publishedPath ? await installed(publishedPath) : undefined;
  report.candidate = candidate.identity;
  if (published) { assert.equal(published.identity.version, "0.10.2"); report.published = published.identity; }
  for (const fixture of tapEconomicsCases(pinned)) {
    await writeFile(join(destination, `${fixture.id}.original.txt`), fixture.output);
    const candidateResult = await presentation(candidate, fixture, "candidate");
    const publishedResult = published ? await presentation(published, fixture, "published") : undefined;
    const row = { id: fixture.id, originalBytes: utf8Bytes(fixture.output), originalSha256: sha256(fixture.output),
      expected: fixture.expected, candidate: candidateResult.row, published: publishedResult?.row ?? null };
    report.cases.push(row);
    assert.equal(candidateResult.row.coreAnalysis.status, fixture.expected, fixture.id);
    if (fixture.id === "all-pass" && publishedResult) assert.equal(candidateResult.replacement, publishedResult.replacement,
      "the existing installed all-pass profile remains byte-identical");
    if (fixture.id === "pinned") {
      assert.equal(candidateResult.row.displayedBytes, 10895);
      if (publishedResult) {
        assert.equal(publishedResult.row.status, "summarized");
        assert.equal(publishedResult.row.displayedBytes, 10615, "published baseline must remain the actual transformed view");
      }
      report.compactIdentitiesLowerBound = { displayedBytes: utf8Bytes(compactPassIdentities(pinned) + candidate.core.recoveryLine("0".repeat(32))),
        explanation: "Only pass result lines retained; recovery included; an additional truthful notice would increase size." };
    }
    if (fixture.exit === 1 && candidateResult.row.status === "summarized") {
      assert.ok(candidateResult.row.savedBytes >= 1024);
      assert.ok(candidateResult.row.savedBytes * 10 >= row.originalBytes);
      if (publishedResult) assert.equal(candidateResult.replacement, publishedResult.replacement,
        `${fixture.id}: eligible rendering must retain existing byte savings`);
    }
    if (fixture.id === "noisy-mixed-1000") {
      assert.ok(candidateResult.row.savedBytes / row.originalBytes > 0.9);
      assert.equal(candidateResult.replacement, fixture.omitted);
    }
  }
  report.status = "pass";
} catch (error) {
  report.status = "fail";
  report.error = { name: error.name, message: error.message };
  process.exitCode = 1;
} finally {
  await writeFile(join(destination, "qualification.json"), JSON.stringify(report, null, 2) + "\n");
  console.log(JSON.stringify({ status: report.status, cases: report.cases.length,
    report: join(destination, "qualification.json"), ...(report.error ? { error: report.error } : {}) }));
}
