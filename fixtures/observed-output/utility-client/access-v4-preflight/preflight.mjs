#!/usr/bin/env node
// One ordinary availability check outside the frozen corpus; shared protocol 4 observer.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile, lstat } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

const [bundleArg, binaryArg, outArg] = process.argv.slice(2);
assert(bundleArg && binaryArg && outArg);
const bundle = path.resolve(bundleArg), binary = path.resolve(binaryArg), out = path.resolve(outArg);
const hash = bytes => createHash("sha256").update(bytes).digest("hex");
const json = value => JSON.stringify(value, null, 2) + "\n";
const raw = await readFile(path.join(bundle, "manifest.json"));
assert.equal(hash(raw), "42b943bb3fdef83d931710e70db4de833225d114494a6312c0bd06ef0dabf003");
assert.equal(hash(raw), (await readFile(path.join(bundle, "manifest.sha256"), "utf8")).trim());
const manifest = JSON.parse(raw);
const verified = async item => {
  assert(typeof item.file === "string" && !path.isAbsolute(item.file) && !item.file.split(/[\\/]/).includes(".."));
  const file = path.join(bundle, item.file);
  assert((await lstat(file)).isFile());
  const bytes = await readFile(file);
  assert.equal(bytes.length, item.bytes); assert.equal(hash(bytes), item.sha256);
  return bytes;
};
for (const file of manifest.files) await verified(file);
const H = await import(pathToFileURL(path.join(bundle, "harness/utility-client.mjs")).href);
assert.equal(process.platform, "linux");
assert.equal(manifest.protocol, 4); assert.equal(manifest.sourceManifestSHA256, H.SOURCE_MANIFEST);
assert.deepEqual(manifest.client, H.CLIENT); assert.deepEqual(manifest.argv, H.ARGV);
assert.deepEqual(manifest.environment, H.ENVIRONMENT); assert.deepEqual(manifest.lifecycle, H.LIFECYCLE);
assert.equal(manifest.sessions.length, 34); assert.equal(manifest.cells.length, 40);
assert.equal(hash(await readFile(path.join(bundle, "historical/manifest.json"))), H.SOURCE_MANIFEST);
const config = JSON.parse(await verified(manifest.config));
assert.deepEqual(config, H.clientConfig(manifest.system));
const modelBytes = await verified(manifest.nativeModel);
assert.equal(hash(modelBytes), H.MODEL_METADATA_SHA256);
const binarySHA256 = hash(await readFile(binary)); assert.equal(binarySHA256, H.CLIENT.binarySHA256);

await mkdir(out);
const runtime = path.join(out, "runtime"), cwd = path.join(runtime, "cwd"), files = [];
await mkdir(cwd, { recursive: true });
await mkdir(path.join(runtime, "config/opencode"), { recursive: true });
const save = async (name, bytes) => {
  assert(!path.isAbsolute(name) && !name.split(/[\\/]/).includes(".."));
  const file = path.join(out, name); await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, bytes, { flag: "wx", mode: 0o444 });
  files.push({ file: name, bytes: Buffer.byteLength(bytes), sha256: hash(bytes) });
};

// Same environment construction as the corpus runner; native data and access identity stay inherited.
const env = { ...process.env };
for (const key of Object.keys(env)) if (key.startsWith("OTEL_") || key.startsWith("OPENCODE_EXPERIMENTAL_")) delete env[key];
for (const key of ["OPENCODE_CONFIG", "OPENCODE_CONFIG_CONTENT", "OPENCODE_CONFIG_DIR", "OPENCODE_MODELS_URL", "OPENCODE_MODELS_PATH", "OPENCODE_PLUGIN_META_FILE", "OPENCODE_WORKSPACE_ID"]) delete env[key];
assert(!env.OPENCODE_CLIENT || env.OPENCODE_CLIENT === "cli", "Use the native CLI identity");
Object.assign(env, H.ENVIRONMENT, { PWD: cwd, XDG_CONFIG_HOME: path.join(runtime, "config"),
  OPENCODE_CONFIG_DIR: path.join(runtime, "config/opencode"), OPENCODE_CONFIG_CONTENT: json(config), OTEL_EXPORTER_OTLP_ENDPOINT: "" });

const user = 'Return exactly {"answer":"OK","limitations":[]} as a JSON object.\n';
await save("prompt.txt", user);
await save("preflight.mjs", await readFile(process.argv[1]));
await save("client-manifest.json", raw);
await save("requested-config.json", json(config));
await save("client-model.json", modelBytes);
const stop = new AbortController(), accessBlocks = [];
const interrupt = () => stop.abort();
process.once("SIGINT", interrupt); process.once("SIGTERM", interrupt);
let observed, error, observerInvoked = false;
const check = async (name, argv, timeout) => {
  const result = await H.execute(binary, argv, { cwd, env, timeout, signal: stop.signal });
  await save("checks/" + name + ".json", json({ ...result, argv, stdout: undefined, stderr: undefined,
    stdoutBytes: Buffer.byteLength(result.stdout), stdoutSHA256: hash(result.stdout),
    stderrBytes: Buffer.byteLength(result.stderr), stderrSHA256: hash(result.stderr) }));
  assert(result.spawned && result.exitCode === 0 && !result.signal && !result.timedOut &&
    !result.truncated && !result.forced && !result.failure, name + " failed");
  return result.stdout;
};
try {
  assert.equal((await check("version", ["--version"], 30000)).trim(), H.CLIENT.version);
  H.validateModel(await check("models", ["models", "opencode", "--verbose"], 60000), JSON.parse(modelBytes));
  const actual = JSON.parse(await check("config", ["debug", "config"], 60000));
  const agent = JSON.parse(await check("agent", ["debug", "agent", "utility-replay"], 60000));
  H.validateConfiguration(actual, agent, config);
  await save("configuration-validation.json", json({ valid: true, expected: config,
    agentName: "utility-replay", model: "opencode/big-pickle", allToolsDisabled: true }));
  observerInvoked = true;
  observed = await H.observeNativeSession({ opencode: binary, cwd, env, user, system: manifest.system,
    title: "Utility access preflight", signal: stop.signal, onAccessBlock: block => accessBlocks.push(block), save });
} catch (failure) { error = failure.message; }
finally { process.removeListener("SIGINT", interrupt); process.removeListener("SIGTERM", interrupt); }

let exactAnswer = false;
try { assert.deepEqual(JSON.parse(observed?.analysis?.answer), { answer: "OK", limitations: [] }); exactAnswer = true; } catch {}
const primary = observed?.analysis?.usage?.primaryTokens;
const complete = !error && accessBlocks.length === 0 && !observed?.error && observed?.attempted === true &&
  observed?.analysis?.structuralSuccess === true && Number.isSafeInteger(primary) && primary > 0 && exactAnswer;
await save("report.json", json({ scope: "one normal native availability preflight; outside corpus",
  protocol: 4, client: H.CLIENT, binarySHA256, manifestSHA256: hash(raw), corpusTrials: 0,
  observerInvoked, cliInvocations: observed ? (observed.attempted ? 1 : 0) : (observerInvoked ? null : 0),
  providerRequestCount: null, accessBlocks, error, exactAnswer, complete, observed: observed ?? null,
  promotion: "blocked pending corpus and review" }));
await save("evidence-manifest.json", json({ files }));
assert(complete, "Native availability is not qualified; preserve the evidence and stop without retrying");
console.log(JSON.stringify({ availability: "observed", corpusTrials: 0, observedModelCalls: observed.analysis.observedModelCalls,
  primaryTokens: primary, providerRequestCount: null }));
