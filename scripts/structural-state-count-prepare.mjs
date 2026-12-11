// Replay frozen native observations through installed production functions.
// No model calls, producer execution, oracle selectors or HOME changes.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

assert.equal(process.argv.length, 5, "Usage: node structural-state-count-prepare.mjs planDir installedDist outDir");
const [planDir, dist, out] = process.argv.slice(2).map(p => resolve(p));
const sha = bytes => createHash("sha256").update(bytes).digest("hex");
const planBytes = await readFile(join(planDir, "plan.json"));
assert.equal(sha(planBytes), "062eb2906ce387befc42f80f51f91483ad8d012c2ccff967f02e78075c4b46be");
const { records: sourceRecords } = JSON.parse(planBytes);
assert.equal(sourceRecords.length, 6);
assert.equal(new Set(sourceRecords.map(r => r.key)).size, 6);
assert.ok(sourceRecords.every(r => /^[a-z0-9-]+$/.test(r.key)));

const files = ["cli/structural-hybrid-docker.js", "cli/structural-bound-docker.js", "raw/index.js",
  "profiles/structural/docker-bound-decode.js", "profiles/structural/docker-operational-read.js"];
const [hybrid, bound, rawModule, strictReader, partialReader] = await Promise.all(
  files.map(file => import(pathToFileURL(join(dist, file)).href)));
const hashFiles = [...files, "profiles/structural/docker-state-summary.js",
  "profiles/structural/docker-state-summary-read.js", "profiles/structural/docker-bound-admission.js",
  "profiles/structural/docker-operational-encode.js"];
const tokenizerFile = join(dist, "cli/structural-tokenizer-assets/tokenizer.cjs");
const tokenizerHash = sha(await readFile(tokenizerFile));
assert.equal(tokenizerHash, "e9e4dbd9f7c2a9c82cb1dc9369d319db3f96c28489337a0ea2c0c28979f2ccff");
const encoder = createRequire(import.meta.url)(tokenizerFile).open();
const count = text => encoder.encode(text, [], []).length;
function presentation(view) {
  const first = view.split("\n")[0];
  if (first.startsWith("State counts: ")) return "prefix";
  if (/^docker ps(?: -a| --all)? partial roster \([1-9]\d{0,2} rows, native name order; raw line=position\+1\)$/.test(first)) return "blocks";
  if (/^(?:Docker9[RG]|Docker running) \([1-9]\d{0,2} rows; /.test(first) ||
    /^(?:CRLF )?Docker scoped \([1-9]\d{0,2} rows, ID order; /.test(first) ||
    /^docker ps(?: -a| --all)? partial (?:operations|roster) \([1-9]\d{0,2} rows, raw line=row\+1; /.test(first)) return "header";
  return "none";
}
const packageBytes = await readFile(resolve(dist, "..", "package.json"));
const packageInfo = JSON.parse(packageBytes);
assert.equal(packageInfo.name, "hugr-lean");

await mkdir(out, { recursive: false });
const result = {
  complete: false,
  scope: "Frozen Docker snapshot replay through installed admission and recovery functions; no native process or CLI invocation, no model calls",
  planSHA256: sha(planBytes),
  installedDist: dist,
  installedPackage: { name: packageInfo.name, version: packageInfo.version, manifestSHA256: sha(packageBytes) },
  reportedSource: { commit: process.env.GITHUB_SHA ?? null, run: process.env.GITHUB_RUN_ID ?? null,
    runAttempt: process.env.GITHUB_RUN_ATTEMPT ?? null },
  installedModuleSHA256: Object.fromEntries(await Promise.all(hashFiles.map(async file => [file, sha(await readFile(join(dist, file)))]))),
  tokenizerSHA256: tokenizerHash,
  records: {}, exactRecoveries: 0, summarySnapshots: 0, localNativeTokens: 0, localCompactTokens: 0,
};
if (process.env.LEAN_STATE_PACKAGE_SHA256) {
  assert.match(process.env.LEAN_STATE_PACKAGE_SHA256, /^[a-f0-9]{64}$/);
  result.reportedPackageSHA256 = process.env.LEAN_STATE_PACKAGE_SHA256;
}
const checkpoint = () => writeFile(join(out, "views.json"), JSON.stringify(result, null, 2) + "\n");
await checkpoint();

for (const record of sourceRecords) {
  const input = join(planDir, "cases", record.key);
  const nativeBytes = await readFile(join(input, "native.stdout"));
  const previousView = await readFile(join(input, "compact.stdout"));
  assert.equal(sha(nativeBytes), record.rawHash, record.key + " native identity");
  assert.equal(sha(previousView), record.viewHash, record.key + " previous view identity");
  const native = new TextDecoder("utf-8", { fatal: true }).decode(nativeBytes);
  assert.deepEqual(Buffer.from(native), nativeBytes);
  const header = /^(docker ps(?: -a| --all)?) partial /.exec(previousView.toString("utf8"));
  assert.ok(header || record.kind === "strict", record.key + " command metadata");
  const command = header?.[1] ?? "docker ps -a";
  const observation = { source: "shell", command, output: native, completeness: "complete",
    presentation: "unknown", termination: { kind: "exited", code: 0 } };
  const directory = join(out, "stores", record.key);
  const boundDirectory = join(directory, "bound");
  const store = new rawModule.RawStore({ directory: join(directory, "raw") });
  let rawPublications = 0, bindRequests = 0, publishedId;
  const decision = await hybrid.prepareHybridDocker(observation, count, {
    bind: async view => {
      assert.equal(++bindRequests, 1, "one strict binding per observation");
      return bound.persistBoundDocker(view, native, boundDirectory);
    },
    raw: async () => {
      assert.equal(++rawPublications, 1, "one actual raw locator per observation");
      publishedId = await store.put(native);
      if (await store.get(publishedId) !== native) return { status: "readback" };
      return { status: "stored", id: publishedId };
    },
  });
  assert.equal(decision.admitted, true, record.key + ": " + decision.reason);
  const view = decision.selected, originalTokens = count(native), selectedTokens = count(view);
  assert.equal(originalTokens, record.nativeTokens, record.key + " retained tokenizer measurement");
  assert.equal(originalTokens, decision.originalTokens);
  assert.equal(selectedTokens, decision.selectedTokens);
  assert.ok(BigInt(selectedTokens) * 10n <= BigInt(originalTokens) * 3n, record.key + " complete-view floor");
  assert.ok(Buffer.byteLength(view) < nativeBytes.length);
  let recovered;
  if (decision.kind === "strict") {
    assert.equal(bindRequests, 1); assert.equal(rawPublications, 0);
    assert.equal(strictReader.decodeBoundDocker(view)?.raw, native);
    recovered = await bound.recoverBoundDocker(view, boundDirectory);
  } else {
    assert.equal(bindRequests, 0); assert.equal(rawPublications, 1);
    const parsed = partialReader.readDockerOperationalView(view);
    assert.ok(parsed);
    assert.equal(parsed.tier, decision.kind); assert.equal(parsed.id, publishedId);
    assert.ok(partialReader.verifyDockerOperationalView(view, observation, publishedId));
    recovered = await store.get(parsed.id);
    assert.deepEqual((await store.list()).map(entry => entry.id), [publishedId]);
  }
  assert.equal(typeof recovered, "string");
  const recoveredBytes = Buffer.from(recovered);
  assert.deepEqual(recoveredBytes, nativeBytes, record.key + " exact recovery");
  const caseDir = join(out, "cases", record.key);
  await mkdir(caseDir, { recursive: true });
  await Promise.all([
    writeFile(join(caseDir, "native.stdout"), nativeBytes),
    writeFile(join(caseDir, "compact.stdout"), view),
    writeFile(join(caseDir, "recovered.stdout"), recoveredBytes),
  ]);
  const statePresentation = presentation(view), summaryIncluded = statePresentation !== "none";
  result.records[record.key] = { view, kind: decision.kind, command,
    commandSource: header ? "retained partial-view header" : "declared docker ps -a replay for strict snapshot",
    nativeHash: sha(nativeBytes), viewHash: sha(Buffer.from(view)), recoveredHash: sha(recoveredBytes),
    originalTokens, selectedTokens, reductionPercent: 100 * (1 - selectedTokens / originalTokens),
    summaryIncluded, statePresentation, rawPublications, bindRequests, rawId: publishedId ?? null };
  result.exactRecoveries++;
  result.summarySnapshots += Number(summaryIncluded);
  result.localNativeTokens += originalTokens;
  result.localCompactTokens += selectedTokens;
  await checkpoint();
  console.log(JSON.stringify({ key: record.key, kind: decision.kind, summaryIncluded, statePresentation, originalTokens, selectedTokens,
    exactRecovery: true, rawPublications, bindRequests }));
}
result.complete = true;
await checkpoint();
console.log(JSON.stringify({ complete: true, exactRecoveries: result.exactRecoveries,
  summarySnapshots: result.summarySnapshots, localNativeTokens: result.localNativeTokens,
  localCompactTokens: result.localCompactTokens }));
