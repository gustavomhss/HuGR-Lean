#!/usr/bin/env node
/**
 * Controlled native boundary only: real OpenCode accumulation, scripted local SSE.
 * MIT donors at HuGR-Lean 5b09c0340704356616da38c48964f86119db10bc:
 * scripts/{opencode-boundary,automatic-host-proof}.mjs and
 * scripts/observed-output/utility-client-dependencies.mjs (imported unchanged).
 * No frozen campaign is run. No model/provider credentials or installation occur.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { constants, createReadStream } from "node:fs";
import { access, mkdir, readFile, readlink, realpath, stat, writeFile } from "node:fs/promises";
import { networkInterfaces } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { isolatedEnvironment } from "../../opencode-boundary.mjs";
import { hostProcess } from "../../automatic-host-proof.mjs";
import { NATIVE_DEPENDENCIES_SPEC, prepareNativeDependencies, validateNativeDependencies,
  validatePreparedNativeDependencies } from "../utility-client-dependencies.mjs";
import { FIXTURE_PREFIX, FIXTURE_PROMPT, FIXTURE_KEY, capturedBody, createNativeProvider } from "./native-provider.mjs";

const ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const HOST = { version: "1.18.17", sha256: "2fee0aef0b324aee38da52198a39bc344737996a4f0a9fc7926daafe9a0a28c2" };
const SOURCE = "src/core/types.ts", MODES = ["identity", "probe", "disabled"];
const hash = value => createHash("sha256").update(value).digest("hex");
const json = value => JSON.stringify(value, null, 2) + "\n";
const git = (...args) => execFileSync("git", args, { cwd: ROOT, encoding: "utf8" }).trim();
const save = (directory, name, value) => writeFile(path.join(directory, name), json(value), { flag: "wx" });
async function digest(file) { const state = createHash("sha256"); for await (const bytes of createReadStream(file)) state.update(bytes); return state.digest("hex"); }

/** Bind the installed PATH dependency; this is observation, not a preregistered binary pin. */
export async function resolveRipgrep(searchPATH) {
  assert(typeof searchPATH === "string" && searchPATH.length, "Controlled PATH is required");
  const directories = searchPATH.split(path.delimiter);
  assert(directories.every(directory => path.isAbsolute(directory)), "PATH cannot resolve relative/current-directory executables");
  for (const directory of directories) {
    const lookupPath = path.join(directory, "rg");
    try {
      await access(lookupPath, constants.X_OK);
      const info = await stat(lookupPath); if (!info.isFile()) continue;
      const executable = await realpath(lookupPath);
      return { searchPATH, lookupPath, executable, bytes: info.size, sha256: await digest(executable) };
    } catch (error) { if (!["ENOENT", "ENOTDIR", "EACCES"].includes(error.code)) throw error; }
  }
  throw new Error("ripgrep must already be executable on the controlled PATH; host download fallback is not admitted");
}

export async function observeRipgrep(searchPATH, cwd) {
  const resolved = await resolveRipgrep(searchPATH);
  const output = execFileSync(resolved.executable, ["--version"], { cwd, timeout: 5000, maxBuffer: 65536,
    env: { PATH: searchPATH, LANG: "C.UTF-8", LC_ALL: "C.UTF-8" }, encoding: "utf8" });
  assert.match(output, /^ripgrep [^\r\n]+/);
  assert.deepEqual(await resolveRipgrep(searchPATH), resolved, "ripgrep changed during observation");
  return { ...resolved, version: output.trim().split(/\r?\n/)[0], versionOutput: output,
    versionOutputSHA256: hash(output), preregisteredBinaryPin: false,
    binding: "Observed installed PATH executable; exact resolution and content required before each native session" };
}

async function bindRipgrep(env, observed, directory, phase) {
  const actual = await resolveRipgrep(env.PATH);
  for (const key of ["searchPATH", "lookupPath", "executable", "bytes", "sha256"])
    assert.equal(actual[key], observed[key], `Isolated host ripgrep ${key} differs from the observed installed dependency`);
  await save(directory, `ripgrep-${phase}.json`, { ...actual, version: observed.version,
    versionOutputSHA256: observed.versionOutputSHA256, preregisteredBinaryPin: false });
}

async function networkReceipt() {
  const namespace = await readlink("/proc/self/ns/net");
  const devices = await readFile("/proc/self/net/dev", "utf8"), routes4 = await readFile("/proc/self/net/route", "utf8"), routes6 = await readFile("/proc/self/net/ipv6_route", "utf8");
  assert.deepEqual(devices.split("\n").filter(line => line.includes(":")).map(line => line.split(":")[0].trim()).sort(), ["lo"], "Execution requires a loopback-only network namespace");
  const addresses = networkInterfaces(); assert.deepEqual(Object.keys(addresses), ["lo"]);
  assert(addresses.lo.some(row => row.address === "127.0.0.1")); assert(addresses.lo.every(row => row.internal));
  assert(routes4.split("\n").every(line => !line.trim() || line.startsWith("Iface") || line.trim().split(/\s+/)[0] === "lo"));
  assert(routes6.split("\n").every(line => !line.trim() || line.trim().split(/\s+/).at(-1) === "lo"));
  assert.equal(await readlink("/proc/self/ns/net"), namespace);
  return { namespace, devices, addresses, routesIPv4: routes4, routesIPv6: routes6,
    scope: "Current namespace has only loopback; CI owns its creation and privilege drop" };
}

function observerSource(logFile, phase) {
  return `import { appendFile } from "node:fs/promises";
export default async () => ({
 "tool.execute.before": async (input, output) => { if (${JSON.stringify(phase)} === "before") await appendFile(${JSON.stringify(logFile)}, JSON.stringify({stage:"before",phase:${JSON.stringify(phase)},input,output})+"\\n"); },
 "tool.execute.after": async (input, output) => { await appendFile(${JSON.stringify(logFile)}, JSON.stringify({stage:"after",phase:${JSON.stringify(phase)},input,output})+"\\n"); }
});\n`;
}

async function lines(file, optional = false) {
  try { const text = await readFile(file, "utf8"); assert(text.endsWith("\n")); return text.trimEnd().split("\n").map(JSON.parse); }
  catch (error) { if (optional && error.code === "ENOENT") return []; throw error; }
}

/** Independent byte oracle for these canonical captured requests, not the boundary's lexical parser. */
export function verifyForwardedBody(original, forwarded, mode) {
  const { body } = capturedBody(Buffer.from(original));
  const slots = body.messages.flatMap((message, index) => message.role === "tool" ? [{ index, id: message.tool_call_id, text: message.content }] : []);
  assert(slots.every(slot => typeof slot.text === "string"));
  const expected = structuredClone(body);
  if (mode === "probe") for (const slot of slots) expected.messages[slot.index].content = FIXTURE_PREFIX + slot.text;
  assert.equal(forwarded, JSON.stringify(expected), "Forwarded bytes changed fields outside the declared marker transformation");
  const reverse = JSON.parse(forwarded);
  if (mode === "probe") for (const slot of slots) {
    assert(reverse.messages[slot.index].content.startsWith(FIXTURE_PREFIX));
    reverse.messages[slot.index].content = reverse.messages[slot.index].content.slice(FIXTURE_PREFIX.length);
  }
  assert.equal(JSON.stringify(reverse), original, "Independent reverse did not restore every original request byte");
  return { body, slots };
}

async function verifySession({ directory, mode, provider, execution, config, sourceSHA256 }) {
  await provider.drain();
  assert.equal(execution.code, 0, "Native process did not exit successfully"); assert.equal(execution.signal, null);
  assert.equal(provider.arrivals, 3); assert.equal(provider.active, false); assert.deepEqual(provider.errors, []);
  assert.equal(provider.requests.length, 3);
  const events = execution.stdout.split("\n").filter(line => line.startsWith("{")).map(JSON.parse);
  assert.equal(events.filter(event => event.type === "error").length, 0);
  const tools = events.filter(event => event.type === "tool_use"); assert.equal(tools.length, 2);
  const sessionIDs = new Set(tools.map(event => event.sessionID ?? event.part?.sessionID));
  assert.equal(sessionIDs.size, 1); const [sessionID] = sessionIDs; assert(typeof sessionID === "string" && /^ses_[A-Za-z0-9]+$/.test(sessionID));
  const hooks = await lines(path.join(directory, "hooks.jsonl")); assert.equal(hooks.length, 6);
  for (const [index, event] of tools.entries()) {
    const call = provider.calls[index], part = event.part;
    assert.equal(part.callID, call.id); assert.equal(part.tool, call.function.name);
    assert.equal(part.state.status, "completed"); assert.deepEqual(part.state.input, JSON.parse(call.function.arguments));
    assert.equal(typeof part.state.output, "string");
    const before = hooks.filter(row => row.stage === "after" && row.phase === "before" && row.input.callID === call.id);
    const after = hooks.filter(row => row.stage === "after" && row.phase === "after" && row.input.callID === call.id);
    assert.equal(before.length, 1); assert.equal(after.length, 1);
    assert.deepEqual(before[0].input, after[0].input); assert.deepEqual(before[0].output, after[0].output);
    assert.equal(before[0].input.sessionID, sessionID); assert.deepEqual(before[0].input.args, part.state.input);
    assert.equal(after[0].output.output, part.state.output);
    for (const request of provider.requests.slice(index + 1)) assert.equal(request.results[index].text, part.state.output, "Accumulated result differs from actual native completion");
  }
  const records = await lines(path.join(directory, "boundary-records.jsonl"), mode === "disabled");
  assert.equal(records.length, mode === "disabled" ? 0 : 3, "Custom fetch was not installed for every request");
  const requests = [];
  for (const [index, received] of provider.requests.entries()) {
    const wire = received.raw.toString("utf8"), record = records[index];
    const original = mode === "disabled" ? wire : record.original;
    assert.equal(typeof original, "string");
    if (record) { assert.equal(record.ordinal, index + 1); assert.equal(record.forwarded, wire, "Logged B1 differs from actual receiver bytes"); }
    const checked = verifyForwardedBody(original, wire, mode);
    assert.equal(checked.slots.length, index);
    for (const slot of checked.slots) {
      const tool = tools.find(event => event.part.callID === slot.id);
      assert(tool); assert.equal(slot.text, tool.part.state.output, "B0 was not the actual unmodified native result");
    }
    if (record) {
      assert.equal(record.changed, mode === "probe" && index > 0);
      assert.equal(record.reason, mode === "identity" ? "identity-control" : index ? "expansive-boundary-probe" : "no-tool-results");
      assert.deepEqual(record.slots.map(slot => ({ index: slot.messageIndex, id: slot.toolCallID })), checked.slots.map(({ index: i, id }) => ({ index: i, id })));
      for (const [position, slot] of record.slots.entries()) {
        assert(Number.isSafeInteger(slot.start) && Number.isSafeInteger(slot.end) && slot.start >= 0 && slot.end > slot.start);
        assert.equal(original.slice(slot.start, slot.end), JSON.stringify(checked.slots[position].text));
        if (position) assert(slot.start >= record.slots[position - 1].end);
      }
    }
    requests.push({ ordinal: index + 1, toolResults: index, boundaryOriginalObserved: Boolean(record),
      originalBytes: record ? Buffer.byteLength(original) : null, originalSHA256: record ? hash(original) : null,
      receivedBytes: received.raw.length, receivedSHA256: hash(received.raw), changed: record ? wire !== original : null,
      exactIndependentReconstruction: record ? true : null, modelRequestBuiltBy: "native OpenCode and its SDK" });
  }
  const report = { schema: "request-context-native-session-1", mode, pass: true, sessionID, providerID: config.model.split("/")[0],
    scriptedLocalModelResponses: 3, nativeToolCompletions: 2, sourceSHA256, boundaryRecords: records.length,
    requests, argumentAndOutputBindings: true, fullBodyByteReconstruction: mode === "disabled" ? null : true,
    productionCorpus: false, modelComprehensionProof: false, compressionClaim: false,
    providerUsage: null, providerBilling: null, control: mode === "disabled" ? "boundary plugin omitted" : "custom fetch installed and observed" };
  await save(directory, "report.json", report); return report;
}

async function session(options, mode, source) {
  const directory = path.join(options.out, mode), runtime = path.join(directory, "runtime"), cwd = path.join(runtime, "project");
  await mkdir(directory); await mkdir(path.join(cwd, "src/core"), { recursive: true });
  const env = isolatedEnvironment(runtime, { OPENCODE_DISABLE_PROJECT_CONFIG: "true", OPENCODE_TEST_HOME: path.join(runtime, "home"),
    OPENCODE_DISABLE_PRUNE: "true", OPENCODE_DISABLE_AUTOCOMPACT: "true", OPENCODE_DISABLE_CLAUDE_CODE: "true",
    OPENCODE_DISABLE_CLAUDE_CODE_PROMPT: "true" });
  for (const name of [env.HOME, env.XDG_CONFIG_HOME, env.XDG_DATA_HOME, env.XDG_CACHE_HOME, env.XDG_STATE_HOME, env.OPENCODE_CONFIG_DIR]) await mkdir(name, { recursive: true });
  await bindRipgrep(env, options.ripgrep, directory, "before-host");
  await writeFile(path.join(cwd, SOURCE), source, { flag: "wx" });
  const prepared = await prepareNativeDependencies({ dependenciesRoot: options.dependencies, configDirectory: env.OPENCODE_CONFIG_DIR, env });
  await save(directory, "prepared-dependencies.json", prepared);
  const stop = new AbortController(); let provider, execution;
  const terminate = () => stop.abort(new Error("Native boundary received SIGTERM"));
  const interrupt = () => stop.abort(new Error("Native boundary received SIGINT"));
  process.once("SIGTERM", terminate); process.once("SIGINT", interrupt);
  const timeout = setTimeout(() => stop.abort(new Error("Native boundary session exceeded 90000 ms")), 90000);
  try {
    provider = await createNativeProvider({ directory, cwd, mode, onFailure: error => stop.abort(error) });
    const providerID = "hugr-boundary-" + mode, logFile = path.join(directory, "boundary-records.jsonl");
    const observerPaths = [path.join(runtime, "before.mjs"), path.join(runtime, "after.mjs")];
    for (const [index, file] of observerPaths.entries()) await writeFile(file, observerSource(path.join(directory, "hooks.jsonl"), index ? "after" : "before"), { flag: "wx" });
    const config = { model: providerID + "/boundary", small_model: providerID + "/boundary", enabled_providers: [providerID],
      shell: "/bin/sh", autoupdate: false, snapshot: false, share: "disabled", instructions: [],
      permission: { "*": "deny", glob: "allow", read: "allow" }, compaction: { auto: false, prune: false }, lsp: false, formatter: false,
      agent: { title: { disable: true }, summary: { disable: true } }, mcp: {},
      provider: { [providerID]: { npm: "@ai-sdk/openai-compatible", options: { baseURL: provider.origin + "/v1", apiKey: FIXTURE_KEY },
        models: { boundary: { name: "Owned scripted boundary fixture", tool_call: true, limit: { context: 128000, output: 4096 } } } } },
      plugin: [pathToFileURL(observerPaths[0]).href, ...(mode === "disabled" ? [] : [[pathToFileURL(options.plugin).href, { providerID, origin: provider.origin, mode, logFile }]]), pathToFileURL(observerPaths[1]).href] };
    await writeFile(env.OPENCODE_CONFIG, json(config), { flag: "wx" }); await save(directory, "configuration.json", config);
    const validation = await validatePreparedNativeDependencies({ configDirectory: env.OPENCODE_CONFIG_DIR, env, receipt: prepared });
    await save(directory, "before-host-dependencies.json", validation);
    const version = await hostProcess(options.opencode, ["--version"], { cwd, env, timeout: 15000, signal: stop.signal, label: "version" }, directory);
    assert.equal(version.code, 0); assert.equal(version.stdout.trim(), HOST.version);
    const argv = ["run", "--format", "json", "--model", config.model, "--title", "Owned request boundary", FIXTURE_PROMPT];
    await save(directory, "invocation.json", { binary: options.opencode, argv, cwd, environmentKeys: Object.keys(env).sort(), ambientCredentialsInherited: false, nativeToolExecution: true });
    execution = await hostProcess(options.opencode, argv, { cwd, env, timeout: 60000, signal: stop.signal, label: "native" }, directory);
    stop.signal.throwIfAborted();
    await bindRipgrep(env, options.ripgrep, directory, "after-host");
    assert.equal(hash(await readFile(path.join(cwd, SOURCE))), hash(source), "Owned source file changed");
    return await verifySession({ directory, mode, provider, execution, config, sourceSHA256: hash(source) });
  } catch (error) {
    await save(directory, "failure.json", { mode, message: error.message, requests: provider?.arrivals ?? 0, providerErrors: provider?.errors ?? [],
      pass: false, completeBoundaryProof: false, modelComprehensionProof: false }); throw error;
  } finally {
    clearTimeout(timeout); process.removeListener("SIGTERM", terminate); process.removeListener("SIGINT", interrupt);
    if (provider) await provider.close();
  }
}

export async function runNativeBoundary(options) {
  assert.equal(process.platform, "linux"); assert.equal(process.version, NATIVE_DEPENDENCIES_SPEC.nodeRuntime.version);
  for (const key of ["out", "opencode", "dependencies", "plugin"]) { assert.equal(typeof options[key], "string"); options[key] = path.resolve(options[key]); }
  assert.match(options.expectedHead, /^[a-f0-9]{40}$/); assert.equal(git("rev-parse", "HEAD"), options.expectedHead);
  assert.equal(git("status", "--porcelain", "--untracked-files=no"), "", "Tracked source is not clean");
  assert(options.out.startsWith("/tmp/") && !options.out.startsWith(ROOT), "Use a fresh /tmp evidence directory outside the checkout");
  await mkdir(options.out, { recursive: false });
  const report = { schema: "request-context-native-boundary-1", pass: false, sourceCommit: options.expectedHead,
    sourceTree: git("rev-parse", "HEAD^{tree}"), startedAt: new Date().toISOString(), finishedAt: null,
    sourceFile: SOURCE, sourceSHA256: null, network: null, host: HOST, ripgrep: null, dependencySpec: NATIVE_DEPENDENCIES_SPEC,
    sessions: [], error: null, externalModelCalls: 0, scriptedFixtureOnly: true, productionActivation: false,
    compressionClaim: false, productionCorpus: false, semanticAcceptance: null };
  try {
    report.network = await networkReceipt();
    report.ripgrep = options.ripgrep = await observeRipgrep(process.env.PATH, options.out);
    await save(options.out, "ripgrep.json", report.ripgrep);
    assert.equal(await digest(process.execPath), NATIVE_DEPENDENCIES_SPEC.nodeRuntime.executableSHA256);
    options.opencode = await realpath(options.opencode); options.dependencies = await realpath(options.dependencies); options.plugin = await realpath(options.plugin);
    assert.equal(options.plugin, await realpath(path.join(ROOT, "scripts/observed-output/request-context/plugin.ts")), "Plugin must be the committed candidate entry");
    for (const name of ["native-host.mjs", "native-provider.mjs", "plugin.ts", "boundary.ts"])
      git("ls-files", "--error-unmatch", "scripts/observed-output/request-context/" + name);
    assert.equal(await digest(options.opencode), HOST.sha256);
    const dependencies = await validateNativeDependencies({ dependenciesRoot: options.dependencies }); await save(options.out, "source-dependencies.json", dependencies);
    const source = await readFile(path.join(ROOT, SOURCE)); assert(source.length < 16384); report.sourceSHA256 = hash(source);
    await save(options.out, "source-input.json", { file: SOURCE, sourceCommit: options.expectedHead, bytes: source.length, sha256: hash(source),
      pluginFile: options.plugin, pluginSHA256: await digest(options.plugin), fixtureModeSequence: MODES });
    for (const mode of MODES) report.sessions.push(await session(options, mode, source));
    assert.equal((await networkReceipt()).namespace, report.network.namespace);
    assert.equal(git("rev-parse", "HEAD"), options.expectedHead); assert.equal(git("status", "--porcelain", "--untracked-files=no"), "");
    report.pass = true;
  } catch (error) { report.error = error.message; }
  report.finishedAt = new Date().toISOString(); await save(options.out, "report.json", report);
  assert.equal(report.pass, true, `Native boundary failed; retained evidence: ${options.out}; ${report.error}`);
  return report;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({ options: { "expected-head": { type: "string" }, out: { type: "string" },
    opencode: { type: "string" }, dependencies: { type: "string" }, plugin: { type: "string" } } });
  runNativeBoundary({ expectedHead: values["expected-head"], out: values.out, opencode: values.opencode,
    dependencies: values.dependencies, plugin: values.plugin }).then(report => console.log(json({ pass: report.pass,
    sessions: report.sessions.map(row => ({ mode: row.mode, requests: row.requests.length, nativeTools: row.nativeToolCompletions })),
    externalModelCalls: 0, compressionClaim: false }))).catch(error => { console.error(error.message); process.exitCode = 1; });
}
