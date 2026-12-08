import assert from "node:assert/strict";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import { performance } from "node:perf_hooks";
import { hash, metric, measure, aggregate, verifyAccounting } from "./performance-ledger-metrics.mjs";
import { expandJsonReferences, jsonLexemes } from "../tests/json-reference-proof.ts";

const [lane, pkg, dependencyRoot, inputDir, destination] = process.argv.slice(2);
assert.ok(["docker", "turbo", "kubernetes", "http-json"].includes(lane) && pkg && dependencyRoot && inputDir && destination);
const digest = "e48a79524644f3f4957059f84884a6fc3a59a442e1d2fe7626b61384abdd9687";
assert.equal(process.env.LEAN_VERIFIED_ARCHIVE_SHA256, digest);
assert.equal(JSON.parse(await readFile(path.join(pkg, "package.json"), "utf8")).version, "0.8.0");
const require = createRequire(path.join(dependencyRoot, "package.json"));
const enc = require("@dqbd/tiktoken").get_encoding("o200k_base");
const tokens = s => enc.encode(s, [], []).length, bytes = s => Buffer.byteLength(s, "utf8");
const text = async file => new TextDecoder("utf-8", {fatal:true, ignoreBOM:true}).decode(await readFile(file));
const mod = id => import(pathToFileURL(path.join(pkg, "dist", id + ".js")).href);
const rows = [], unavailable = [];
function add(id, source, kind, boundary, before, after, wallMs = [], facts = {}) {
  rows.push({ id, source, kind, boundary, facts, status: before === after ? "passthrough" : "reduced",
    preservation: "checked", inputSha256: hash(before), outputSha256: hash(after),
    bytes: metric(before, after, bytes), tokens: metric(before, after, tokens), wallMs });
}
function cli(args, input) {
  return spawnSync(process.execPath, [path.join(pkg, "dist/cli/index.js"), ...args], {
    input, encoding: "utf8", maxBuffer: 16 * 1024 * 1024, timeout: 60000
  });
}
try {
  if (lane === "docker") {
    const receipt = JSON.parse(await text(path.join(inputDir, "receipt.json")));
    assert.equal(receipt.captureState, "complete");
    for (const check of receipt.checks.filter(r => r.name.startsWith("terminal-") && r.visibleSHA256)) {
      const stdout = await text(path.join(inputDir, check.name + ".native.stdout"));
      const stderr = await text(path.join(inputDir, check.name + ".native.stderr"));
      const visible = await text(path.join(inputDir, check.name + ".visible"));
      assert.equal(hash(stdout), check.nativeStdoutSHA256);
      assert.equal(hash(stderr), check.nativeStderrSHA256);
      assert.equal(hash(visible), check.visibleSHA256);
      assert.equal(stderr, "", "Do not concatenate streams into a fictitious token boundary");
      assert.equal(check.executions, 1); assert.equal(check.fieldEquivalence, true);
      assert.equal(bytes(stdout), check.inputBytes); assert.equal(bytes(visible), check.outputBytes);
      if (!check.reduced) assert.equal(stdout, visible);
      add("docker/" + check.name, "same-invocation Docker native receipt", "native-terminal", "producer stdout vs visible terminal logical text (no echo/prompt, CRLF normalized)",
        stdout, visible, [], { command: check.command, status: check.status, oneExecution: true, fieldEquivalence: true, activation: check.onActivations, sourceBoundary: check.sourceBoundary });
    }
    assert.ok(rows.some(r => r.status === "reduced") && rows.some(r => r.status === "passthrough"));
  } else if (lane === "turbo") {
    const status = JSON.parse(await text(path.join(inputDir, "status.json")));
    if (!status.available) unavailable.push({ id: "turbo/hexclave-47321529831", reason: status.reason });
    else {
      const result = JSON.parse(await text(path.join(inputDir, "proof.json")));
      const before = await text(path.join(inputDir, "native.txt")), after = await text(path.join(inputDir, "lean.txt"));
      assert.equal(hash(before), "12cabdea2a9cc0de21c7cc6c204bcaa835ea1814e918a87f7c7d93f87b675cee");
      assert.equal(result.sha256, hash(before)); assert.equal(result.before.bytes, bytes(before)); assert.equal(result.after.bytes, bytes(after));
      assert.equal(result.tasksVerified, 32); assert.equal(result.warningLikeLinesRetained, 522); assert.equal(result.simulatedNonzeroExact, true);
      add("turbo/hexclave-47321529831", "https://github.com/hexclave/hexclave/actions/runs/47321529831", "retained-capture-replay",
        "published CLI filter, independently checked native task report; not a live Turbo terminal execution", before, after, [], { proof: result });
    }
  } else if (lane === "kubernetes") {
    const { prototypeKubectlPodsJsonV2, decodeKubectlPodsJsonV2 } = await mod("profiles/kubectl-pods-json-v2");
    for (const version of ["v1.32.2", "v1.37.0"]) {
      const dir = path.join(inputDir, version);
      const manifest = JSON.parse(await text(path.join(dir, "fixtures.json")));
      assert.equal(manifest.clientVersion, version);
      for (const name of ["cart", "dispatch"]) {
        const original = await text(path.join(dir, name + ".json"));
        assert.equal(hash(original), manifest.files[name].sha256);
        const run = () => prototypeKubectlPodsJsonV2(original);
        const first = run(); assert.ok(first && first.selfContained);
        assert.equal(decodeKubectlPodsJsonV2(first.text), original);
        const recoveryStart = performance.now(), result = cli(["recover", "kubectl-pods-json-v2"], first.text), recoveryMs = performance.now() - recoveryStart;
        assert.equal(result.status, 0); assert.equal(result.stdout, original); assert.equal(result.stderr, "");
        const damaged = cli(["recover", "kubectl-pods-json-v2"], first.text.slice(0, Math.floor(first.text.length / 2)));
        assert.notEqual(damaged.status, 0); assert.equal(damaged.stdout, "");
        const ms = measure(run, r => assert.equal(r?.text, first.text));
        add("kubernetes/" + version + "/" + name, "run 47840848045 artifact " + manifest.archive.id,
          "retained-capture-replay", "published pure v2 renderer, full self-contained view and CLI inverse; not live native kubectl", original, first.text, ms,
          { client: version, captureArchiveSha256: manifest.archive.sha256, exactRecovery: true, truncatedRefusal: true, recoveryMs, includesRecovery: true });
      }
    }
  } else {
    const { jsonReferences } = await mod("profiles/json-references");
    const cases = [
      ["github-repos", "https://api.github.com/orgs/denoland/repos?per_page=20"],
      ["github-issues", "https://api.github.com/repos/denoland/deno/issues?state=closed&per_page=15"],
      ["world-bank", "https://api.worldbank.org/v2/country/BRA/indicator/SP.POP.TOTL?format=json&date=1990:2020"],
      ["pokemon", "https://pokeapi.co/api/v2/pokemon?limit=50"],
      ["world-bank-countries", "https://api.worldbank.org/v2/country?format=json&per_page=50"],
      ["npm-registry", "https://registry.npmjs.org/typescript/5.9.3"]
    ];
    for (const [id, url] of cases) {
      const response = spawnSync("curl", ["-q", "-fsS", "--proto", "=https", "--max-time", "35", "--max-filesize", "4194304", url],
        { encoding: "utf8", maxBuffer: 5*1024*1024, timeout: 40000 });
      if (response.status !== 0) { unavailable.push({ id, url, reason: "public request failed", exit: response.status }); continue; }
      const original = response.stdout;
      try { JSON.parse(original); } catch { unavailable.push({ id, url, reason: "response not a complete JSON document" }); continue; }
      const run = () => jsonReferences(original);
      const first = run(), after = first ?? original;
      if (first !== undefined) assert.equal(jsonLexemes(expandJsonReferences(first)), jsonLexemes(original));
      const ms = measure(run, r => assert.equal(r, first));
      add("http-json/" + id, url, "fresh-public-capture-replay", "one complete current response; installed pure reference renderer; lexical roundtrip, not live wrapper/byte inverse",
        original, after, ms, { captureAt: new Date().toISOString(), oneRequest: true, lexicalRoundtrip: true, fullRecovery: false });
    }
  }
  const cohorts = [...new Set(rows.map(x=>x.kind))].map(kind => {
    const cases = rows.filter(x=>x.kind===kind), stats = aggregate(cases);
    verifyAccounting(cases, stats); return {kind, stats, ids:cases.map(x=>x.id)};
  });
  const report = {schema:"hugr-lean/performance-extensions/1", version:"0.8.0", archiveSha256:digest, sourceSha:"624da70d48e601b9e602790db987ecf7e57284d3",
    lane, tokenizer:"@dqbd/tiktoken@1.0.22/o200k_base", runId:process.env.GITHUB_RUN_ID, attempt:process.env.GITHUB_RUN_ATTEMPT,
    benchmarkCommit:process.env.GITHUB_SHA, cohorts, cases:rows, unavailable,
    limitation:"Output tokens only, never provider usage. No model inference. No latency claim where there were no local timing samples."};
  await mkdir(destination,{recursive:true});
  await writeFile(path.join(destination,lane+".json"),JSON.stringify(report,null,2)+"\n");
  console.log(JSON.stringify({lane,cases:rows.length,unavailable,cohorts:cohorts.map(c=>({kind:c.kind,cases:c.stats.cases,tokens:c.stats.tokens,bytes:c.stats.bytes}))},null,2));
} finally { enc.free(); }
