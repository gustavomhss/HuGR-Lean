#!/usr/bin/env node
// Local synthetic provider qualification only. No live-provider credentials are used.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile, readdir, readlink } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import { CLIENT, MODEL, ENVIRONMENT, OPENROUTER_BODY, clientConfig, clientEnvironment,
  observeNativeSession as observeLegacy } from "./utility-client.mjs";
import { observeNativeSession, LIFECYCLE } from "./utility-client-lifecycle.mjs";
import { NATIVE_DEPENDENCIES_SPEC, prepareNativeDependencies, validatePreparedNativeDependencies } from "./utility-client-dependencies.mjs";

const hash = bytes => createHash("sha256").update(bytes).digest("hex");
const json = value => JSON.stringify(value, null, 2) + "\n";
const HERE = path.dirname(fileURLToPath(import.meta.url));
const responseModel = "offline-fixture-response", responseProvider = "Offline fixture provider";
const syntheticUsage = { input: 42, output: 7, total: 49 };

async function processIdentity(pid) {
  try {
    const stat = await readFile(`/proc/${pid}/stat`, "utf8"), parts = stat.slice(stat.lastIndexOf(") ") + 2).split(" ");
    const status = await readFile(`/proc/${pid}/status`, "utf8");
    return { pid, state: parts[0], ppid: Number(parts[1]), pgid: Number(parts[2]), session: Number(parts[3]), starttime: parts[19],
      signals: Object.fromEntries(status.split("\n").filter(line => /^(SigPnd|ShdPnd|SigBlk|SigIgn|SigCgt):/.test(line)).map(line => line.trim().split(/:\s*/))) };
  } catch (error) { if (error.code === "ENOENT" || error.code === "ESRCH") return null; throw error; }
}
async function processTable() {
  const rows = await Promise.all((await readdir("/proc")).filter(name => /^\d+$/.test(name)).map(name => processIdentity(Number(name))));
  return rows.filter(Boolean);
}
async function localSockets(pid) {
  try {
    const links = await Promise.all((await readdir(`/proc/${pid}/fd`)).map(async fd => { try { return await readlink(`/proc/${pid}/fd/${fd}`); } catch { return ""; } }));
    const inodes = new Set(links.flatMap(link => /^socket:\[(\d+)\]$/.exec(link)?.slice(1) ?? [])), sockets = [];
    for (const family of ["tcp", "tcp6"]) {
      const table = await readFile(`/proc/${pid}/net/${family}`, "utf8");
      for (const line of table.trim().split("\n").slice(1)) {
        const cells = line.trim().split(/\s+/); if (!inodes.has(cells[9])) continue;
        sockets.push({ family, local: cells[1], remote: cells[2], state: cells[3], inode: cells[9] });
      }
    }
    return { available: true, sockets };
  } catch (error) {
    const owner = await processIdentity(pid);
    if (!owner || owner.state === "Z") return { available: false, reason: "owner exited during socket snapshot", code: error.code };
    throw error;
  }
}
function groupExists(pgid) {
  try { process.kill(-pgid, 0); return true; } catch (error) { if (error.code === "ESRCH") return false; throw error; }
}

export async function runLifecycleSmoke({ binary, out, input, mode, studyModule, nativeDependenciesRoot }) {
  assert.equal(process.platform, "linux", "Owned-process qualification requires Linux");
  assert(["legacy", "normal", "malformed", "forced"].includes(mode), "Unknown synthetic qualification mode");
  binary = path.resolve(binary); out = path.resolve(out); input = path.resolve(input); studyModule = path.resolve(studyModule);
  assert(nativeDependenciesRoot, "An installed, pinned native dependency source is required"); nativeDependenciesRoot = path.resolve(nativeDependenciesRoot);
  const binarySHA256 = hash(await readFile(binary)); assert.equal(binarySHA256, CLIENT.binarySHA256);
  const { CONTROLS, observationStatus, parseGeneration, executeStudy, studySummary } = await import(pathToFileURL(studyModule).href);
  assert.deepEqual(CONTROLS.nativeDependencies, NATIVE_DEPENDENCIES_SPEC, "Study and smoke native dependencies differ");
  const inputBytes = await readFile(input), { user, system } = JSON.parse(inputBytes);
  assert(typeof user === "string" && user && typeof system === "string" && system);
  const example = user.split("Return exactly one JSON object with this shape:\n")[1]?.split("\n")[0];
  assert.equal(example, '{"answer":{"code":"<nonempty JavaScript program>"},"limitations":[]}');
  const exampleParsed = parseGeneration({ answer: example, attempts: [{ finishReason: "stop", failed: false }] });
  assert.equal(exampleParsed.valid, true); assert.equal(exampleParsed.code, "<nonempty JavaScript program>");
  await mkdir(out);
  for (const name of ["cwd", "config/opencode", "data", "cache", "state"]) await mkdir(path.join(out, name), { recursive: true });
  const cwd = path.join(out, "cwd"), requests = [], failures = [], snapshots = [];
  let owner, monitor, sampling = Promise.resolve(), monitorBusy = false, forcedControl, observed, error;
  const write = async (name, bytes) => {
    assert(!path.isAbsolute(name) && !name.split(/[\\/]/).includes(".."));
    const file = path.join(out, name); await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, bytes, { flag: "wx", mode: 0o444 });
  };
  const verifyOwner = async () => {
    const actual = await processIdentity(owner.pid);
    assert(actual && actual.ppid === (owner.supervisorPID ?? process.pid) && actual.pgid === actual.pid && actual.starttime === owner.starttime, "Owned backend identity changed");
    if (owner.supervisorPID) {
      const supervisor = await processIdentity(owner.supervisorPID);
      assert(supervisor && supervisor.ppid === process.pid && supervisor.starttime === owner.supervisorStarttime, "Owned supervisor identity changed");
    }
    assert.equal(await readlink(`/proc/${owner.pid}/exe`), binary); assert.equal(await readlink(`/proc/${owner.pid}/cwd`), cwd);
    return actual;
  };
  const snapshot = async label => {
    if (!owner) return;
    const table = await processTable(), ids = new Set([owner.pid]);
    for (let changed = true; changed;) { changed = false; for (const row of table) if (ids.has(row.ppid) && !ids.has(row.pid)) { ids.add(row.pid); changed = true; } }
    const rows = table.filter(row => ids.has(row.pid) || row.pgid === owner.pid);
    snapshots.push({ label, receivedAt: new Date().toISOString(), processes: rows, sockets: await localSockets(owner.pid) });
  };
  const save = async (name, bytes) => {
    await write(name, bytes);
    if (name === "backend-ready.json") {
      const candidates = [];
      const readiness = JSON.parse(bytes);
      const supervisor = readiness.ownership ? await processIdentity(readiness.ownership.supervisorPID) : null;
      if (readiness.ownership) assert(supervisor && supervisor.ppid === process.pid && readiness.ownership.worker.ppid === supervisor.pid, "Missing exact owned supervisor ancestry");
      for (const row of (await processTable()).filter(item => item.ppid === (supervisor?.pid ?? process.pid))) {
        try { if (await readlink(`/proc/${row.pid}/exe`) === binary && await readlink(`/proc/${row.pid}/cwd`) === cwd) candidates.push(row); } catch {}
      }
      assert.equal(candidates.length, 1, "Need one directly owned pinned native backend"); owner = candidates[0];
      if (supervisor) { assert.equal(owner.pid, readiness.pid); owner.supervisorPID = supervisor.pid; owner.supervisorStarttime = supervisor.starttime; }
      await verifyOwner(); await write("backend-ownership.json", json({ ...owner, executableSHA256: binarySHA256, cwdMatches: true, directChild: !supervisor, parentChainVerified: true }));
      await snapshot("backend-ready");
      monitor = setInterval(() => {
        if (monitorBusy) return; monitorBusy = true;
        sampling = snapshot("periodic").catch(failure => failures.push(failure.message)).finally(() => { monitorBusy = false; });
      }, 100);
    }
    if (name === "native-evidence-barrier.json") {
      await verifyOwner(); await snapshot("evidence-barrier");
      if (mode === "forced") {
        const before = await verifyOwner(); process.kill(owner.pid, "SIGSTOP");
        let stopped;
        for (let attempt = 0; attempt < 100; attempt++) { stopped = await verifyOwner(); if (stopped.state === "T") break; await delay(10); }
        assert.equal(stopped.state, "T", "Synthetic owned backend did not enter stopped state");
        forcedControl = { mechanism: "synthetic-only SIGSTOP after complete evidence barrier", signal: "SIGSTOP", before, stopped,
          injectedAt: new Date().toISOString(), ownershipRechecked: true, productionObserverFaultHook: false };
        await write("forced-control.json", json(forcedControl)); await snapshot("synthetic-stopped-after-barrier");
      }
    }
  };
  const answer = mode === "malformed" ? '{"answer":' : JSON.stringify({ answer: { code: 'return { evidence: "local synthetic fixture" };' }, limitations: [] });
  const server = createServer(async (req, res) => {
    try {
      assert.equal(req.method, "POST"); assert.equal(req.url, "/v1/chat/completions");
      let size = 0; const chunks = [];
      for await (const chunk of req) { size += chunk.length; assert(size <= 1024 * 1024); chunks.push(chunk); }
      const body = JSON.parse(Buffer.concat(chunks).toString("utf8")); requests.push(body); assert.equal(requests.length, 1, "Unexpected synthetic request");
      assert.equal(body.model, MODEL.modelID); assert.equal(body.temperature, 0); assert.equal(body.max_tokens, 4096);
      assert.deepEqual(body.provider, OPENROUTER_BODY.provider); assert.deepEqual(body.reasoning, OPENROUTER_BODY.reasoning);
      assert.deepEqual(body.usage, { include: true }); assert.equal(body.stream, true); assert(!body.tools?.length);
      assert.equal(body.models, undefined); assert.equal(body.route, undefined);
      assert.deepEqual(body.messages.filter(message => message.role === "user"), [{ role: "user", content: user }]);
      const chunk = (delta, finish_reason = null) => ({ id: "offline-lifecycle-fixture", object: "chat.completion.chunk", created: 1,
        model: responseModel, provider: responseProvider, choices: [{ index: 0, delta, finish_reason }] });
      const done = chunk({}, "stop"); done.usage = { prompt_tokens: 42, completion_tokens: 7, total_tokens: 49, cost: 0,
        prompt_tokens_details: { cached_tokens: 12 }, completion_tokens_details: { reasoning_tokens: 2 } };
      res.writeHead(200, { "content-type": "text/event-stream", connection: "close" });
      res.end("data: " + JSON.stringify(chunk({ role: "assistant", content: answer })) + "\n\ndata: " + JSON.stringify(done) + "\n\ndata: [DONE]\n\n");
    } catch (failure) { failures.push(failure.message); res.writeHead(500).end(json({ error: { message: failure.message } })); }
  });
  await new Promise((resolve, reject) => { server.once("error", reject); server.listen(0, "127.0.0.1", resolve); });
  const config = { ...clientConfig(system), small_model: MODEL.native, lsp: false, formatter: false,
    provider: { openrouter: { options: { baseURL: `http://127.0.0.1:${server.address().port}/v1`, apiKey: "local-fixture-only", extraBody: structuredClone(OPENROUTER_BODY) } } } };
  const inherited = clientEnvironment(out, config), permitted = new Set([...Object.keys(ENVIRONMENT), "PATH", "LANG", "LC_ALL", "TZ", "TMPDIR", "PWD",
    "XDG_CONFIG_HOME", "OPENCODE_CONFIG_DIR", "OPENCODE_CONFIG_CONTENT", "OTEL_EXPORTER_OTLP_ENDPOINT"]);
  const env = Object.fromEntries(Object.entries(inherited).filter(([key]) => permitted.has(key)));
  Object.assign(env, { XDG_DATA_HOME: path.join(out, "data"), XDG_CACHE_HOME: path.join(out, "cache"), XDG_STATE_HOME: path.join(out, "state") });
  await write("generation-input.json", inputBytes); await write("prompt.txt", user); await write("system.txt", system); await write("config.json", json(config));
  const configDirectory = path.join(out, "config/opencode"), nativeDependencies = { preparation: null, beforeBackend: null };
  try {
    nativeDependencies.preparation = await prepareNativeDependencies({ dependenciesRoot: nativeDependenciesRoot, configDirectory, env });
    nativeDependencies.beforeBackend = await validatePreparedNativeDependencies({ configDirectory, env, receipt: nativeDependencies.preparation });
    observed = await (mode === "legacy" ? observeLegacy : observeNativeSession)({ opencode: binary, cwd, env, user, system,
      model: MODEL.native, title: "Utility lifecycle synthetic qualification", timeout: 60000, save,
      expectedResponseModel: responseModel, expectedResponseProvider: responseProvider, allowedResponseModels: [responseModel] });
  } catch (failure) { error = failure.message; }
  finally {
    clearInterval(monitor); await sampling; await snapshot("observer-returned");
    server.closeAllConnections(); await new Promise(resolve => server.close(resolve));
  }
  await write("native-dependencies.json", json(nativeDependencies));
  const remainingProcessGroupObserved = owner ? groupExists(owner.pid) : null;
  const remainingOwnedIdentities = [];
  for (const row of [owner, observed?.execution].filter(Boolean)) if (await processIdentity(row.pid)) remainingOwnedIdentities.push(row.pid);
  const observation = observationStatus(observed), generation = parseGeneration(observed?.analysis ?? {});
  let matrixControl = null;
  if (mode === "forced" && observed) {
    let invocations = 0, nativeDependencyGuards = 0;
    const manifest = { protocol: 10, nodeRuntime: CONTROLS.nodeRuntime, nativeDependencies: CONTROLS.nativeDependencies,
      cap: structuredClone(CONTROLS.cap), system, cases: [{ id: "synthetic-lifecycle", question: "synthetic", call: {} }],
      workflows: [0, 1].map(index => ({ id: `synthetic-${index}`, condition: "native", case: "synthetic-lifecycle", phases: [`synthetic-${index}-final`] })),
      phases: [0, 1].map(index => ({ id: `synthetic-${index}-final`, kind: "final", dynamic: false })) };
    const rows = await executeStudy({ manifest, pins: {}, descriptor: {}, loadPrompt: async () => user,
      beforeSubmission: async () => { nativeDependencyGuards++; return validatePreparedNativeDependencies({ configDirectory, env, receipt: nativeDependencies.preparation }); },
      observe: async () => { assert.equal(++invocations, 1, "Next submission was not blocked after forced cleanup"); return observed; },
      replay: async () => { throw new Error("Synthetic cleanup control must not execute a program"); }, encode: value => value, decode: value => value,
      save: (name, bytes) => write("matrix-control/" + name, bytes) });
    const summary = studySummary(manifest, rows);
    assert.equal(nativeDependencyGuards, 1, "The blocked next submission must not pass another native dependency guard");
    matrixControl = { invocations, nativeDependencyGuards, nextSubmissionBlocked: invocations === 1 && rows[1].phases[0].attempted === false,
      knownPhysicalSubtotal: summary.knownPhysicalSubtotal, primaryTokens: summary.primaryTokens, rows, summary };
    await write("matrix-control.json", json(matrixControl));
  }
  const sourceSHA256 = {};
  for (const name of ["utility-client-lifecycle.mjs", "utility-client-lifecycle-smoke.mjs", "utility-client-lifecycle-receiver.mjs", "utility-client-lifecycle-process.mjs", "utility-client-lifecycle-process.py", "utility-client-dependencies.mjs", "utility-client.mjs", "utility-client-native-events.mjs", "utility-client-evidence.mjs", "utility-codemode-plan.mjs"])
    sourceSHA256[name] = hash(await readFile(path.join(HERE, name)));
  sourceSHA256.studyModule = hash(await readFile(studyModule));
  for (const name of ["utility-codemode-v10-plan.mjs", "utility-codemode-generation-contract.mjs"]) sourceSHA256[name] = hash(await readFile(path.join(path.dirname(studyModule), name)));
  const report = { schema: "native-lifecycle-qualification-1", scope: "local synthetic provider only; not model utility or historical root-cause proof", mode,
    binarySHA256, sourceSHA256, lifecycle: mode === "legacy" ? "historical observer" : LIFECYCLE, nativeDependencies,
    inputSHA256: hash(inputBytes), promptSHA256: hash(user), requests: requests.length, failures, error, syntheticUsage,
    deliveredPromptMatches: requests.length === 1 && requests[0].messages.filter(message => message.role === "user").length === 1 && requests[0].messages.find(message => message.role === "user").content === user,
    deliveredExampleParserAccepted: exampleParsed.valid, observation, generation,
    nextSubmissionBlocked: matrixControl?.nextSubmissionBlocked ?? null, knownPhysicalSubtotal: observed?.analysis?.attempts?.reduce((sum, attempt) => sum + (attempt.usage?.primaryTokens ?? 0), 0) ?? null,
    remainingProcessGroupObserved, remainingOwnedIdentities, forcedControl, matrixControl, observed };
  await write("requests.json", json(requests)); await write("owned-process-snapshots.json", json(snapshots)); await write("report.json", json(report));
  assert.equal(error, undefined); assert.deepEqual(failures, []); assert.equal(requests.length, 1);
  assert.equal(report.deliveredPromptMatches, true); assert.equal(report.deliveredExampleParserAccepted, true);
  assert.equal(observed?.analysis?.observedModelCalls, 1); assert.equal(report.knownPhysicalSubtotal, 49);
  assert.equal(observed?.analysis?.attempts?.[0].usage.inputTokens, 42); assert.equal(observed?.analysis?.attempts?.[0].usage.outputTokens, 7);
  assert.equal(observed?.analysis?.attempts?.[0].reportedCost, 0); assert.equal(observed?.analysis?.answer, answer);
  assert.equal(remainingProcessGroupObserved, false); assert.deepEqual(remainingOwnedIdentities, []);
  if (mode === "forced") {
    assert(forcedControl); assert.equal(observation.complete, false); assert.equal(observed.backendReceipt.forced, true); assert.equal(observed.backendReceipt.signal, "SIGKILL");
    assert.equal(observed.backendReceipt.shutdownGraceMilliseconds, 5000); assert.equal(observed.analysis.structuralSuccess, false);
    assert.equal(matrixControl.nextSubmissionBlocked, true); assert.equal(matrixControl.knownPhysicalSubtotal, 49); assert.equal(matrixControl.primaryTokens, null);
  } else {
    assert.equal(observation.complete, true, json(observation.problems)); assert.equal(generation.valid, mode !== "malformed");
    assert.equal(observed.backendReceipt.forced, false); assert.equal(observed.analysis.usage.primaryTokens, 49);
  }
  return report;
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const [binary, out, input, mode, studyModule, nativeDependenciesRoot] = process.argv.slice(2);
  assert(binary && out && input && mode && studyModule && nativeDependenciesRoot, "Usage: utility-client-lifecycle-smoke.mjs /pinned/opencode /new/out /generation-input.json legacy|normal|malformed|forced /study-module.mjs /installed/native-dependencies");
  const report = await runLifecycleSmoke({ binary, out, input, mode, studyModule, nativeDependenciesRoot });
  console.log(json({ status: "passed", mode, requests: report.requests, observationComplete: report.observation.complete,
    generationValid: report.generation.valid, knownPhysicalSubtotal: report.knownPhysicalSubtotal, nextSubmissionBlocked: report.nextSubmissionBlocked }));
}
