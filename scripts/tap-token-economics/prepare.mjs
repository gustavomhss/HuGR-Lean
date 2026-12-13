/** MIT adaptation of model-utility-residual/prepare{,-tap}.mjs at
 * 20f1208968cfc09f96b6bf7db2b072ff1b1cf26d. Three installed arms, frozen archives,
 * unchanged-candidate support, shared optional benchmark access. No inference.
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync, spawnSync } from "node:child_process";
import { chmodSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { rawOracle } from "./oracle.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../..");
const sha = bytes => createHash("sha256").update(bytes).digest("hex");
const json = value => JSON.stringify(value, null, 2) + "\n";
const read = file => JSON.parse(readFileSync(file, "utf8"));
const save = (file, value) => writeFileSync(file, json(value), { flag: "wx" });
const policy = read(path.join(HERE, "policy.json"));
const task = read(path.join(HERE, "task.json"));

export function normalize(value, id) {
  if (typeof value === "string") return value.split(id).join("<RAW_ID>");
  if (Array.isArray(value)) return value.map(item => normalize(item, id));
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, normalize(v, id)]));
  return value;
}

function inventory(root, prefix = "") {
  const result = [];
  for (const name of readdirSync(root).sort()) {
    const full = path.join(root, name), relative = path.posix.join(prefix, name), stat = lstatSync(full);
    assert(!stat.isSymbolicLink(), "no symlinked package/harness files");
    if (stat.isDirectory()) result.push(...inventory(full, relative));
    else if (stat.isFile()) result.push({ path: relative, bytes: stat.size, sha256: sha(readFileSync(full)) });
  }
  return result;
}

function packageRecord(root, archive, source) {
  const bytes = readFileSync(archive), manifestBytes = readFileSync(path.join(root, "package.json"));
  const manifest = JSON.parse(manifestBytes), files = inventory(path.join(root, "dist"))
    .sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
  assert.equal(manifest.name, "hugr-lean");
  assert.equal(manifest.version, "0.10.2");
  return { source, version: manifest.version, archiveSha256: sha(bytes), archiveBytes: bytes.length,
    manifestSha256: sha(manifestBytes), distributionSha256: sha(JSON.stringify(files)), distribution: files };
}

function prompt(row, arm) {
  const access = "\n\nOriginal available: hugr-lean recall " + row.recovery.rawId
    + ". Inspection is optional; full, range and literal search are available.";
  return row.context + "\n\n" + row.question + access + "\n\nBEGIN OBSERVATION\n" + row[arm] + "\nEND OBSERVATION";
}

function preflight(root, output, rawId, directory, original, arm) {
  const env = { ...process.env };
  for (const key of ["OPENROUTER_API_KEY", "LEAN_OPENROUTER_NATIVE_TEST_KEY"]) delete env[key];
  const probes = [{ kind: "full", options: [] }, { kind: "range", options: ["--lines", "220-243"] },
    { kind: "literal", options: ["--find", "ok 4"] }];
  return probes.map(({ kind, options }) => {
    const relative = `preflight/${arm}/${kind}`, folder = path.join(output, relative);
    mkdirSync(folder, { recursive: true });
    const command = [path.join(root, "dist/cli/index.js"), "recall", rawId, "--directory", directory, ...options];
    const result = spawnSync(process.execPath, command, { env, timeout: 15000, maxBuffer: 2 ** 20 });
    const stdout = result.stdout ?? Buffer.alloc(0), stderr = result.stderr ?? Buffer.alloc(0);
    writeFileSync(path.join(folder, "stdout.bin"), stdout);
    writeFileSync(path.join(folder, "stderr.bin"), stderr);
    save(path.join(folder, "receipt.json"), { arm, kind, options, rawId, exitCode: result.status,
      errorType: result.error?.code ?? null, bytes: stdout.length, stdoutSha256: sha(stdout),
      stderrBytes: stderr.length, stderrSha256: sha(stderr),
      command: ["node", "dist/cli/index.js", "recall", rawId, "--directory", "recovery/tap-mixed-triage", ...options] });
    assert.equal(result.error, undefined, "installed recovery process failed");
    assert.equal(result.status, 0, "installed recovery nonzero");
    assert.equal(stderr.length, 0, "installed recovery stderr");
    if (kind === "full") assert.deepEqual(stdout, Buffer.from(original), "installed full recovery differs");
    else if (kind === "range") assert.deepEqual(stdout, Buffer.from(original.split("\n").slice(219, 243).join("\n")),
      "installed range recovery differs from original source");
    else {
      const found = JSON.parse(stdout.toString("utf8")), rows = original.match(/[^\n]*\n|[^\n]+$/gu) ?? [];
      const matching = rows.flatMap((row, i) => row.includes("ok 4") ? [i + 1] : []);
      assert.equal(found.status, "complete"); assert.equal(found.truncated, false);
      assert.equal(found.totalLines, rows.length); assert.equal(found.matchedLines, matching.length);
      assert.equal(found.returnedMatchedLines, matching.length); assert.equal(found.contextLines, 2);
      assert.equal(found.limit, "none"); assert(stdout.length <= 8192 && found.ranges.length <= 10);
      let previous = 0;
      for (const range of found.ranges) {
        assert(Number.isInteger(range.startLine) && Number.isInteger(range.endLine)
          && previous < range.startLine && range.startLine <= range.endLine && range.endLine <= rows.length);
        assert.equal(range.text, rows.slice(range.startLine - 1, range.endLine).join(""), "literal recovery changed source bytes");
        previous = range.endLine;
      }
      assert(matching.every(line => found.ranges.some(range => range.startLine <= line && line <= range.endLine)),
        "literal recovery lost a matching source row");
    }
    return { arm, kind, path: relative + "/receipt.json", stdoutSha256: sha(stdout), bytes: stdout.length };
  });
}

export async function main() {
  const args = {};
  for (let i = 2; i < process.argv.length; i += 2) {
    assert(process.argv[i].startsWith("--") && process.argv[i + 1], "expected --name value pairs");
    const key = process.argv[i].slice(2);
    assert(!(key in args), "duplicate argument");
    args[key] = process.argv[i + 1];
  }
  for (const key of ["source", "published", "candidate", "published-archive", "candidate-archive", "output", "freeze-file", "reviewed-file"]) {
    assert(args[key], `missing --${key}`); args[key] = path.resolve(args[key]);
  }
  const freezing = args.mode === "freeze";
  assert(freezing || args.mode === "verify", "--mode must be freeze or verify");
  assert(!freezing || !process.env.GITHUB_ACTIONS, "freeze locally before CI");
  const frozen = freezing ? null : read(args["freeze-file"]);
  const candidateSource = freezing ? args["candidate-source"] : frozen.candidateSource;
  assert.match(candidateSource, /^[a-f0-9]{40}$/u);
  const output = args.output;
  mkdirSync(output, { recursive: true });
  assert.equal(readdirSync(output).length, 0, "use a fresh preparation directory");
  const originalBytes = readFileSync(path.join(args.source, task.source.path));
  assert.equal(originalBytes.length, policy.rawBytes);
  assert.equal(sha(originalBytes), policy.rawSha256);
  const original = new TextDecoder("utf-8", { fatal: true }).decode(originalBytes);
  assert.deepEqual(Buffer.from(original), originalBytes);
  // The independent raw oracle receives no product summary.
  const oracle = rawOracle(original);
  const packages = Object.fromEntries(["published", "candidate"].map(arm => [arm,
    packageRecord(args[arm], args[arm + "-archive"], arm === "candidate" ? candidateSource : "npm:hugr-lean@0.10.2")]));
  mkdirSync(path.join(output, "packages"));
  for (const arm of ["published", "candidate"]) writeFileSync(path.join(output, "packages", arm + ".tgz"), readFileSync(args[arm + "-archive"]));
  assert.equal(packages.published.archiveSha256, policy.publishedArchiveSha256, "published npm archive changed");
  const publishedCore = await import(pathToFileURL(path.join(args.published, "dist/core/index.js")));
  const candidateCore = await import(pathToFileURL(path.join(args.candidate, "dist/core/index.js")));
  const raw = await import(pathToFileURL(path.join(args.published, "dist/raw/index.js")));
  const observation = { tool: "bash", output: original, metadata: { exit: 1, truncated: false } };
  const publishedResult = publishedCore.summarize(observation), candidateResult = candidateCore.summarize(observation);
  // Preserve the old preparer's transformed-view assertion for B.
  assert.equal(publishedResult.status, "summarized");
  assert.equal(publishedResult.reason, "shell_tap_successes");
  assert.equal(sha(publishedResult.replacement + publishedCore.recoveryLine("0".repeat(32))), policy.publishedTemplateSha256);
  // The one offline-selected candidate returns the real original path.
  assert.equal(candidateResult.status, "unchanged");
  assert(!Object.hasOwn(candidateResult, "replacement"), "unchanged candidate invented a replacement");
  assert.equal(candidateResult.inputBytes, originalBytes.length);
  assert.equal(candidateResult.outputBytes, originalBytes.length);
  const directory = "recovery/tap-mixed-triage", folder = path.join(output, directory);
  mkdirSync(folder, { recursive: true, mode: 0o700 }); chmodSync(folder, 0o700);
  const store = new raw.RawStore({ directory: folder }), rawId = await store.put(original);
  assert.match(rawId, /^[a-f0-9]{32}$/u);
  assert.equal(await store.get(rawId), original);
  chmodSync(path.join(folder, rawId + ".json"), 0o600);
  const published = publishedResult.replacement + publishedCore.recoveryLine(rawId);
  assert.equal(Buffer.byteLength(published), policy.publishedDisplayBytes);
  const row = { ...task, ...oracle, original, published, candidate: original,
    recovery: { rawId, directory, original },
    presentation: { original: { status: "original", bytes: originalBytes.length, productReceipt: false },
      published: { ...publishedResult, replacement: undefined, bytes: Buffer.byteLength(published), productReceipt: true },
      candidate: { ...candidateResult, bytes: originalBytes.length, productReceipt: false } },
    benchmarkAccess: { sharedAcrossArms: true, productStorageClaimForOriginalOrUnchanged: false,
      explanation: "The common optional-access prefix is benchmark instrumentation. Only B has a product recovery footer. A and C display exact original bytes." } };
  const cases = [JSON.parse(json(row))], normalized = normalize(cases, rawId);
  const templates = Object.fromEntries(policy.arms.map(arm => [arm, { ...policy.config,
    messages: [{ role: "system", content: policy.system }, { role: "user", content: prompt(row, arm) }],
    tools: [policy.tool], tool_choice: "auto" }]));
  assert.deepEqual(templates.original, templates.candidate, "identity arms must have identical initial requests");
  const normalizedTemplates = normalize(templates, rawId);
  const harnessFiles = inventory(HERE).filter(file => !file.path.includes("__pycache__") && !file.path.endsWith(".pyc"));
  const specification = { schema: "hugr-lean/tap-token-economics-freeze/v1", candidateSource,
    policySha256: sha(readFileSync(path.join(HERE, "policy.json"))), policy, packages,
    harnessFiles, reviewedCasesSha256: sha(json(normalized)), requestTemplatesSha256: sha(json(normalizedTemplates)),
    candidateOriginalIdentity: true, productScope: "explicit-summary-only", freshConversations: true,
    inferenceMayBeginOnlyAfter: "This specification, reviewed cases, archives and harness are committed and reviewed." };
  if (freezing) {
    assert(!existsSync(args["freeze-file"]) && !existsSync(args["reviewed-file"]), "never overwrite an existing freeze");
    save(args["reviewed-file"], normalized); save(args["freeze-file"], specification);
  } else {
    assert.deepEqual(specification, frozen, "frozen protocol/package/harness/template changed");
    assert.deepEqual(normalized, read(args["reviewed-file"]), "reviewed case changed beyond raw ID");
  }
  const checks = ["published", "candidate"].flatMap(arm => preflight(args[arm], output, rawId, folder, original, arm));
  for (const kind of ["full", "range", "literal"]) assert.equal(checks.find(x => x.arm === "published" && x.kind === kind).stdoutSha256,
    checks.find(x => x.arm === "candidate" && x.kind === kind).stdoutSha256, "installed recovery differs between packages");
  save(path.join(output, "cases.json"), cases); save(path.join(output, "request-templates.json"), templates);
  save(path.join(output, "freeze.json"), specification);
  const head = execFileSync("git", ["-C", ROOT, "rev-parse", "HEAD"], { encoding: "utf8" }).trim();
  const provenance = { candidateSource, executorSource: head, packages, preflight: checks,
    observations: policy.arms.map(arm => ({ arm, bytes: Buffer.byteLength(row[arm]), sha256: sha(row[arm]) })),
    node: process.version, platform: process.platform, run: process.env.GITHUB_RUN_ID ?? null,
    attempt: process.env.GITHUB_RUN_ATTEMPT ?? null, workflowSource: process.env.GITHUB_WORKFLOW_SHA ?? null,
    freezeSha256: sha(json(specification)), reviewedCasesSha256: sha(json(normalized)),
    recordSha256: sha(readFileSync(path.join(folder, rawId + ".json"))) };
  save(path.join(output, "provenance.json"), provenance);
  save(path.join(output, "plan.json"), { ...policy, schema: "hugr-lean/tap-token-economics-plan/v1",
    candidateSource, executorSource: head, freezeSha256: sha(json(specification)),
    casesSha256: sha(json(cases)), provenanceSha256: sha(json(provenance)),
    requestTemplatesSha256: sha(json(templates)), systemSha256: sha(policy.system),
    executorSha256: sha(readFileSync(path.join(HERE, "run.py"))), packages, localPreparationOnly: freezing });
  console.log(json({ status: "prepared-no-inference", candidateSource, tasks: 9,
    packageHashes: Object.fromEntries(Object.entries(packages).map(([k, v]) => [k, v.archiveSha256])),
    originalCandidateRequestsIdentical: true, observations: provenance.observations }));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
