#!/usr/bin/env node
// Diagnostic adaptation of contract-v11/qualification-smoke.mjs at
// 3ca6ca31fd295cd8d313da84e31062392cf8b7be
// (HuGR-Lean, MIT). Reuses its local SSE response and strict delivery checks.
// Changes: P12 directory layout, current-contract preflight, continuous owned
// resource/signal receipts, exactly one workflow, no forced-control/matrix loop.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createServer } from "node:http";
import { mkdir, readFile, writeFile, readlink, lstat, realpath } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { startResourceSampling } from "./resource-sampler.mjs";
import { ownedProcessProbe } from "./owned-process-probe.mjs";
import { CI_NETWORK_MECHANISM, readProcessIdentity, requireUnprivilegedIdentity, requireStandardDescriptors } from "./ci-network-identity.mjs";
import { ENVIRONMENT, MODEL, OPENROUTER_BODY, clientConfig, validateConfiguration, validateModel } from "../../scripts/observed-output/utility-client.mjs";
import { execute } from "../../scripts/observed-output/utility-client-lifecycle-process.mjs";
import { prepareNativeDependencies, validatePreparedNativeDependencies } from "../../scripts/observed-output/utility-client-dependencies.mjs";
import { deliveredMessages } from "../../scripts/observed-output/contract-v11/qualification-checks.mjs";
import { observationStatus } from "../../scripts/observed-output/contract-v11/accounting.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, "../..");
const hash = value => createHash("sha256").update(value).digest("hex");
const json = value => JSON.stringify(value, null, 2) + "\n";
const [binary, nativeDependenciesRoot, out, observerChoice = "baseline"] = process.argv.slice(2);
assert(binary && nativeDependenciesRoot && out);
assert(["baseline", "diagnostic"].includes(observerChoice));
assert.equal(path.resolve(out), path.join(HERE, "run-1"), "Only the reserved single-run output is allowed");
const observerFile = observerChoice === "baseline"
  ? path.join(ROOT, "scripts/observed-output/utility-client-lifecycle.mjs")
  : path.join(ROOT, "scripts/observed-output/native-stop-diagnostic/observer.mjs");
const pins = JSON.parse(await readFile(path.join(ROOT, "fixtures/observed-output/contract-p12/admission/source-3ca6ca31/pins.json")));
for (const [name, expected] of Object.entries(pins.sourcesSHA256)) assert.equal(hash(await readFile(path.join(ROOT, name))), expected, name);
assert.equal(hash(await readFile(process.execPath)), "a7ec1b37e6ff9d187e4198c5b6df9a4eb1c74dd31804fb3bac55cc4ceca1ac01");
assert.equal(hash(await readFile(binary)), "2fee0aef0b324aee38da52198a39bc344737996a4f0a9fc7926daafe9a0a28c2");
const { observeNativeSession } = await import(pathToFileURL(observerFile));
assert.equal(typeof observeNativeSession, "function");
const inputBytes = await readFile(path.join(HERE, "input.json")), input = JSON.parse(inputBytes);
const { user, system, variants } = input;
assert.equal(Buffer.byteLength(user), 23712); assert.equal(hash(user), "6c20d1abb773f983a2ca2c4ac870de6810753236fd37dfd7d206b7740fd29539");
assert.equal(hash(system), "d15b8a36d5de61e1b41bd4b5166b79515f78892391b5b57ae5891703c05172a3");
assert.deepEqual(input.originalConfig, clientConfig(system), "Input config differs from the frozen native contract");
assert.equal(input.provenance.qualifiedMethodCommit, "3ca6ca31fd295cd8d313da84e31062392cf8b7be");
assert.equal(input.provenance.deliveredIntegrationCommit, "80c272530e37173669b3d5192e2d7b6d383e447d");
const helperSHA256 = Object.fromEntries(await Promise.all(["launch-one.py", "run-one.mjs", "owned-process-probe.mjs", "resource-sampler.mjs", "runtime_guard.py", "ci_network_bootstrap.py", "ci-network-identity.mjs"]
  .map(async name => [name, hash(await readFile(path.join(HERE, name)))])));
const effectiveProcessFile = observerChoice === "baseline"
  ? path.join(ROOT, "scripts/observed-output/utility-client-lifecycle-process.mjs")
  : path.join(ROOT, "scripts/observed-output/native-stop-diagnostic/process.mjs");
const effectiveSources = { observer: { file: observerFile, sha256: hash(await readFile(observerFile)) },
  process: { file: effectiveProcessFile, sha256: hash(await readFile(effectiveProcessFile)) } };
const isolation = JSON.parse(await readFile(path.join(out, "network-isolation.json")));
assert.equal(await readlink("/proc/self/ns/net"), isolation.netns);
assert.deepEqual(isolation.interfaces, ["lo"]); assert.deepEqual(isolation.externalInterfaces, []);
assert(["user-net", "ci-network-only"].includes(isolation.isolation));
let nodeIdentity = null;
if (isolation.isolation === "ci-network-only") {
  const launch = JSON.parse(await readFile(path.join(out, "launch-intent.json")));
  const bootstrap = JSON.parse(await readFile(path.join(out, "ci-network-bootstrap.json")));
  assert.equal(launch.isolation, "ci-network-only"); assert.equal(bootstrap.schema, "native-stop-ci-network-bootstrap-1");
  assert.equal(bootstrap.isolation, "ci-network-only"); assert.equal(isolation.mechanism, CI_NETWORK_MECHANISM);
  assert.deepEqual(bootstrap.originalIdentity, launch.originalIdentity);
  assert.equal(bootstrap.bootstrapSHA256, helperSHA256["ci_network_bootstrap.py"]);
  assert.equal(isolation.bootstrapSHA256, bootstrap.bootstrapSHA256); assert.equal(bootstrap.inheritedFDsClosed, true);
  requireUnprivilegedIdentity(bootstrap.droppedIdentity, launch.originalIdentity);
  requireUnprivilegedIdentity(isolation.launcherIdentity, launch.originalIdentity);
  const identity = requireUnprivilegedIdentity(readProcessIdentity(), launch.originalIdentity);
  assert.equal(identity.namespaces.net, isolation.netns);
  const standardFDs = requireStandardDescriptors();
  nodeIdentity = { schema: "native-stop-ci-node-identity-1", isolation: "ci-network-only", identity,
    bootstrapSHA256: bootstrap.bootstrapSHA256, observedAtUtc: new Date().toISOString(), standardFDs };
  await writeFile(path.join(out, "node-identity.json"), json(nodeIdentity), { flag: "wx" });
}
const runtimePreparation = JSON.parse(await readFile(path.join(out, "runtime-preparation.json")));
const runtimeRoot = runtimePreparation.runtimeRoot;
assert.equal(path.dirname(runtimeRoot), await realpath("/tmp")); assert(path.basename(runtimeRoot).startsWith("louis100-native-stop-"));
assert.equal(await realpath(runtimeRoot), runtimeRoot); const rootStat = await lstat(runtimeRoot); assert(rootStat.isDirectory());
assert.equal(rootStat.dev, runtimePreparation.identity.device); assert.equal(rootStat.ino, runtimePreparation.identity.inode);
if (nodeIdentity) {
  assert.equal(rootStat.uid, nodeIdentity.identity.uid[0]); assert.equal(rootStat.gid, nodeIdentity.identity.gid[0]);
}
const runtime = path.join(runtimeRoot, "native-runtime"), cwd = path.join(runtime, "cwd"), context = path.join(runtime, "current");
const configDirectory = path.join(context, "config/opencode");
for (const directory of [cwd, configDirectory, "data", "cache", "state", "home"].map(value => path.isAbsolute(value) ? value : path.join(context, value)))
  await mkdir(directory, { recursive: true });
const checkedAncestors = [];
for (let directory = await realpath(cwd);;) {
  let marker;
  try { marker = await lstat(path.join(directory, ".git")); } catch (error) { if (error.code !== "ENOENT") throw error; }
  assert.equal(marker, undefined, "Neutral native cwd has a Git ancestor"); checkedAncestors.push(directory);
  const parent = path.dirname(directory); if (parent === directory) break; directory = parent;
}
let nativeSessionScope = null;
const save = async (name, bytes) => {
  assert(!path.isAbsolute(name) && !name.split(/[\\/]/).includes(".."));
  const target = path.join(out, name); await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, bytes, { flag: "wx" });
  // The historical observer writes this during finally. Preserve every raw
  // receipt first; fail the final diagnostic gate if scope is not global.
  if (name === "native-session.json") nativeSessionScope = JSON.parse(bytes).created?.projectID ?? null;
};
const getOwnedPids = ownedProcessProbe(path.join(out, "owned-process-signals.ndjson"));
const sampler = startResourceSampling({ outputPath: path.join(out, "resources.ndjson"), getOwnedPids, intervalMs: 100 });
const stop = new AbortController(), signals = [], requests = [], failures = [], wire = [];
const onSignal = signal => { signals.push({ signal, receivedAtUtc: new Date().toISOString(), monotonicMs: performance.now() }); stop.abort(); };
const handlers = Object.fromEntries(["SIGINT", "SIGTERM", "SIGHUP"].map(signal => [signal, () => onSignal(signal)]));
for (const [signal, handler] of Object.entries(handlers)) process.on(signal, handler);
const answer = JSON.stringify({ answer: { evidence: "local synthetic fixture" }, limitations: [] });
const responseModel = "offline-fixture-response", responseProvider = "Offline fixture provider";
const server = createServer(async (req, res) => {
  const receipt = { receivedAtUtc: new Date().toISOString(), monotonicMs: performance.now(), method: req.method, path: req.url,
    remoteAddress: req.socket.remoteAddress, remotePort: req.socket.remotePort };
  wire.push(receipt);
  try {
    assert.equal(req.socket.remoteAddress, "127.0.0.1");
    assert.equal(req.method, "POST"); assert.equal(req.url, "/v1/chat/completions");
    assert.equal(req.headers.authorization, "Bearer local-fixture-only", "Only the synthetic key may reach the controller");
    let size = 0; const chunks = [];
    for await (const chunk of req) { size += chunk.length; assert(size <= 1024 * 1024); chunks.push(chunk); }
    const bodyBytes = Buffer.concat(chunks), body = JSON.parse(bodyBytes); requests.push(body);
    receipt.bodyBytes = bodyBytes.length; receipt.bodySHA256 = hash(bodyBytes);
    assert.equal(requests.length, 1, "A second synthetic request is outside this one-workflow diagnostic");
    assert.equal(body.model, MODEL.modelID); assert.equal(body.temperature, 0); assert.equal(body.max_tokens, 4096);
    assert.deepEqual(body.provider, OPENROUTER_BODY.provider); assert.deepEqual(body.reasoning, OPENROUTER_BODY.reasoning);
    assert.deepEqual(body.usage, { include: true }); assert.equal(body.stream, true); assert(!body.tools?.length);
    assert.equal(body.models, undefined); assert.equal(body.route, undefined);
    receipt.delivery = deliveredMessages(body.messages, user, system, variants);
    const chunk = (delta, finish_reason = null) => ({ id: "offline-lifecycle-fixture", object: "chat.completion.chunk", created: 1,
      model: responseModel, provider: responseProvider, choices: [{ index: 0, delta, finish_reason }] });
    const done = chunk({}, "stop"); done.usage = { prompt_tokens: 42, completion_tokens: 7, total_tokens: 49, cost: 0,
      prompt_tokens_details: { cached_tokens: 12 }, completion_tokens_details: { reasoning_tokens: 2 } };
    res.writeHead(200, { "content-type": "text/event-stream", connection: "close" });
    res.end("data: " + JSON.stringify(chunk({ role: "assistant", content: answer })) + "\n\ndata: " + JSON.stringify(done) + "\n\ndata: [DONE]\n\n");
    receipt.responseWrittenAtUtc = new Date().toISOString();
  } catch (error) {
    receipt.error = error.message; failures.push(error.message); res.writeHead(400).end(json({ error: { message: error.message } })); stop.abort();
  }
});
let observed, config, env, prepared, beforeBackend, failure = null;
const preflight = [], started = performance.now(), deadline = started + 60000;
try {
  await new Promise((resolve, reject) => { server.once("error", reject); server.listen(0, "127.0.0.1", resolve); });
  const baseURL = `http://127.0.0.1:${server.address().port}/v1`;
  config = { ...structuredClone(input.originalConfig), small_model: MODEL.native, lsp: false, formatter: false,
    provider: { openrouter: { options: { baseURL, apiKey: "local-fixture-only", extraBody: structuredClone(OPENROUTER_BODY) } } } };
  assert.equal(new URL(config.provider.openrouter.options.baseURL).hostname, "127.0.0.1");
  assert.deepEqual(config.enabled_providers, ["openrouter"]);
  // Construct the child environment from safe fields. Never spread process.env,
  // call clientEnvironment(), read auth.json/global data, or forward a real key.
  env = { ...ENVIRONMENT, PATH: process.env.PATH, LANG: "C.UTF-8", LC_ALL: "C.UTF-8", TZ: "UTC", TMPDIR: path.join(runtimeRoot, "tmp"), PWD: cwd,
    XDG_CONFIG_HOME: path.join(context, "config"), OPENCODE_CONFIG_DIR: configDirectory,
    XDG_DATA_HOME: path.join(context, "data"), XDG_CACHE_HOME: path.join(context, "cache"), XDG_STATE_HOME: path.join(context, "state"),
    OPENCODE_TEST_HOME: path.join(context, "home"), OPENCODE_CONFIG_CONTENT: json(config), OTEL_EXPORTER_OTLP_ENDPOINT: "" };
  await save("input.json", inputBytes); await save("prompt.txt", user); await save("system.txt", system); await save("config.json", json(config));
  await save("runtime.json", json({ observerChoice, effectiveSources, helperSHA256, qualifiedSourceHashes: pins.sourcesSHA256,
    binary, nativeDependenciesRoot, runtimeRoot, runtimePreparation, nodeIdentity, neutralCwdAncestry: { checkedAncestors, gitMarkersFound: [] },
    cwd, configDirectory, environmentKeys: Object.keys(env).sort(), inheritedProviderCredentials: false,
    homeIsolation: env.OPENCODE_TEST_HOME, dataIsolation: env.XDG_DATA_HOME, inputSHA256: hash(inputBytes), promptSHA256: hash(user),
    historicalCandidateSourceTree: input.historicalCandidateSourceTree, inputProvenance: input.provenance, sdk: MODEL.sdk,
    nodeRuntime: { executable: process.execPath, version: process.version },
    limits: { workflows: 1, outerMilliseconds: 75000, workMilliseconds: 60000, cleanupReserveMilliseconds: 10000, retriesByOperator: 0 },
    differencesFromP12: [isolation.isolation === "ci-network-only" ? "synthetic loopback provider in fresh network namespace; original runner identity without privileges" : "synthetic loopback provider in fresh user/network namespace", "no real key; fresh isolated data/cache/state/home",
      "only current contract context is prepared", "small model fixed to same local route; LSP/formatter disabled as in qualified fixture",
      "60s diagnostic work cap within75s outer cap; same native cleanup bounds", "100ms resource/process sampling; no ptrace", "synthetic42/7 token usage is not model evidence"] }));
  prepared = await prepareNativeDependencies({ dependenciesRoot: nativeDependenciesRoot, configDirectory, env });
  for (const [name, argv] of [["version", ["--version"]], ["models", ["models", "openrouter", "--verbose"]],
    ["config", ["debug", "config"]], ["agent", ["debug", "agent", "utility-replay"]]]) {
    const dependencies = await validatePreparedNativeDependencies({ configDirectory, env, receipt: prepared });
    const timeout = Math.min(15000, Math.floor(deadline - performance.now() - 10000)); assert(timeout > 0);
    const receipt = await execute(binary, argv, { cwd, env, timeout, signal: stop.signal });
    preflight.push({ name, argv, ...receipt, stdout: undefined, stderr: undefined });
    await save(`preflight/${name}.json`, json({ ...receipt, stdout: undefined, stderr: undefined }));
    await save(`preflight/${name}.stdout`, receipt.stdout); await save(`preflight/${name}.stderr`, receipt.stderr);
    await save(`preflight/${name}-dependencies.json`, json(dependencies));
    assert(receipt.exitCode === 0 && !receipt.signal && !receipt.failure && !receipt.forced && receipt.cleanupComplete === true, `Preflight ${name} failed`);
    if (name === "version") assert.equal(receipt.stdout.trim(), "1.18.17");
    if (name === "models") validateModel(receipt.stdout, JSON.parse(await readFile(path.join(ROOT, "docs/plans/observed-output/client-model-nemotron-codemode.json"))));
    if (name === "agent") validateConfiguration(JSON.parse(await readFile(path.join(out, "preflight/config.stdout"))), JSON.parse(receipt.stdout), config);
  }
  assert.equal(requests.length, 0, "Preflight must not invoke even the local model");
  beforeBackend = await validatePreparedNativeDependencies({ configDirectory, env, receipt: prepared });
  const timeout = Math.floor(deadline - performance.now() - 10000); assert(timeout > 0);
  observed = await observeNativeSession({ opencode: binary, cwd, env, user, system, model: MODEL.native, title: "Utility replay",
    timeout, signal: stop.signal, save, expectedResponseModel: responseModel, expectedResponseProvider: responseProvider, allowedResponseModels: [responseModel] });
} catch (error) { failure = { name: error.name, message: error.message }; }
finally {
  server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); sampler.stop();
  for (const [signal, handler] of Object.entries(handlers)) process.removeListener(signal, handler);
  await save("requests.json", json(requests)); await save("local-http-receipts.json", json(wire));
  await save("native-dependencies.json", json({ preparation: prepared ?? null, beforeBackend: beforeBackend ?? null }));
}
const observation = observationStatus(observed);
const expectedSyntheticUsage = { inputTokens: 42, outputTokens: 7, primaryTokens: 49, reportedCost: 0 };
const attempt = observed?.analysis?.attempts?.[0];
const observedSyntheticUsage = attempt ? { inputTokens: attempt.usage?.inputTokens ?? null, outputTokens: attempt.usage?.outputTokens ?? null,
  primaryTokens: attempt.usage?.primaryTokens ?? null, reportedCost: attempt.reportedCost ?? null } : null;
const syntheticProblems = [];
for (const [label, check] of [
  ["exactly one local HTTP request", requests.length === 1],
  ["exactly one observed SDK model call", observed?.analysis?.observedModelCalls === 1],
  ["exactly one observed SDK attempt", observed?.analysis?.attempts?.length === 1],
  ["exact synthetic answer", observed?.analysis?.answer === answer],
  ["synthetic model identity", attempt?.responseModel === responseModel && attempt?.responseProvider === responseProvider],
  ["native session belongs to global neutral scope", nativeSessionScope === "global"],
  ...Object.entries(expectedSyntheticUsage).map(([field, value]) => [`observed ${field} equals synthetic expectation`, observedSyntheticUsage?.[field] === value]),
]) if (!check) syntheticProblems.push(label);
const syntheticChecks = { valid: syntheticProblems.length === 0, problems: syntheticProblems };
const passed = observation.complete && !failure && !failures.length && syntheticChecks.valid;
const report = { schema: "p12-offline-native-diagnostic-1", scope: "one new local synthetic workflow; not a P12 retry or quality result",
  campaignState: "P12 remains STOP", observerChoice, requests: requests.length, failures, failure, signals, preflight, observation,
  elapsedMilliseconds: performance.now() - started, observed: observed ?? null, passed, syntheticChecks,
  expectedSyntheticAnswer: answer, expectedSyntheticUsage, observedSyntheticUsage, helperSHA256, effectiveSources,
  runtimeRoot, neutralCwdAncestry: { checkedAncestors, gitMarkersFound: [] }, expectedNativeProjectID: "global", observedNativeProjectID: nativeSessionScope,
  promptSHA256: hash(user), systemSHA256: hash(system), fullPromptBytes: Buffer.byteLength(user), networkIsolation: isolation,
  limitations: ["No provider request, acceptance, quality or cost inference", "No kernel signal sender or OOM proof; unavailable cgroup files recorded explicitly", "One controlled workflow; sampling and isolation change execution conditions"] };
await save("report.json", json(report));
console.log(json({ status: passed ? "local fixture complete" : "local fixture incomplete", passed,
  observerChoice, requests: requests.length, observationComplete: observation.complete, failure, problems: observation.problems, syntheticChecks }));
process.exitCode = passed ? 0 : 1;
