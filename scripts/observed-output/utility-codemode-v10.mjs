#!/usr/bin/env node
// Protocol 10 research driver: explicit generation envelope, capture context and
// separately qualified native lifecycle. No model request without --run.
// The small execution loop/setup are based on Protocol 9 at 18649ab; strict
// parsing, accounting and observation/runtime rejection helpers are reused.
import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { setTimeout as delay } from "node:timers/promises";
import { CLIENT, MODEL, clientEnvironment, validateConfiguration, validateModel } from "./utility-client.mjs";
import { CONTROLS, json, hash, put, verified, prepare, validateBundle, validateRuntime, validateSetupReceipt, validateCurrentNode, validateNativeDependencySource } from "./utility-codemode-v10-plan.mjs";
import { finalPrompt, validateGenerationPrompt } from "./utility-codemode-generation-contract.mjs";
import { observationStatus, parseGeneration, finalAnswerValid, runtimeStatus, publicExecution, studySummary as legacySummary } from "./utility-codemode.mjs";

export { prepare, validateBundle } from "./utility-codemode-v10-plan.mjs";
export { CONTROLS, validateSetupReceipt } from "./utility-codemode-v10-plan.mjs";
export { observationStatus, parseGeneration, finalAnswerValid, runtimeStatus, publicExecution } from "./utility-codemode.mjs";
export function studySummary(manifest, rows) {
  assert.equal(manifest.protocol, 10);
  return { ...legacySummary(manifest, rows), protocol: 10 };
}
export async function executeStudy({ manifest, pins, descriptor, loadPrompt, observe, replay, encode, decode, save, signal,
  beforeSubmission = async () => {},
  now = () => performance.now(), sleep = (ms, signal) => delay(ms, undefined, { signal }) }) {
  assert.equal(manifest.protocol, 10); assert.deepEqual(manifest.cap, CONTROLS.cap, "Changed phase/workflow limits");
  assert.deepEqual(manifest.nodeRuntime, CONTROLS.nodeRuntime, "Changed admitted Node runtime");
  assert.deepEqual(manifest.nativeDependencies, CONTROLS.nativeDependencies, "Changed admitted native dependency tree");
  const rows = [], usedSessions = new Set(); let blocked = false, lastSubmissionStart;
  try {
  for (const planned of manifest.workflows) {
    const started = now(), deadline = started + CONTROLS.cap.workflowMilliseconds, row = { id: planned.id, phases: [], observationComplete: false, strategySuccess: false };
    rows.push(row);
    const entry = manifest.cases.find(item => item.id === planned.case); let generation, execution, executionValid = planned.condition !== "codemode";
    for (const phaseId of planned.phases) {
      const phase = manifest.phases.find(item => item.id === phaseId); let result, entered = false;
      let phaseRow = { id: phaseId, attempted: false, observationComplete: false, usage: { primaryTokens: null } };
      if (blocked || signal?.aborted) phaseRow.error = "not attempted after access, accounting, identity, evidence, cleanup or interruption block";
      else try {
        await validateCurrentNode(manifest.nodeRuntime);
        if (lastSubmissionStart !== undefined) { const wait = CONTROLS.cap.minimumSubmissionIntervalMilliseconds - (now() - lastSubmissionStart); if (wait > 0) { assert(wait < deadline - now(), "Workflow cap exhausted before scheduled submission"); await sleep(Math.ceil(wait), signal); } }
        assert(!signal?.aborted, "Study interrupted");
        const user = phase.dynamic ? finalPrompt(entry, generation, execution) : await loadPrompt(phase);
        if (phase.kind === "generation") validateGenerationPrompt(user);
        await save(`${phaseId}/prompt.txt`, user); await save(`${phaseId}/system.txt`, manifest.system);
        await beforeSubmission(phase);
        const limit = Math.min(phase.kind === "generation" ? CONTROLS.cap.generationMilliseconds : deadline - now(), deadline - now());
        const timeout = Math.floor(limit - CONTROLS.cap.observerCleanupReserveMilliseconds); assert(timeout > 0, "Workflow cap lacks native cleanup reserve");
        const phaseStarted = now(), phaseStop = new AbortController(), timer = setTimeout(() => phaseStop.abort(), timeout);
        const phaseSignal = AbortSignal.any([phaseStop.signal, signal].filter(Boolean)); lastSubmissionStart = phaseStarted; entered = true;
        try { result = await observe({ user, system: manifest.system, timeout, signal: phaseSignal,
          onAccessBlock: () => { blocked = true; }, save: (name, bytes) => save(`${phaseId}/${name}`, bytes) }); }
        finally { clearTimeout(timer); }
        const status = observationStatus(result);
        if (now() - phaseStarted > limit || now() > deadline) { status.complete = false; status.problems.push("Native phase/workflow cap exceeded including cleanup"); }
        if (usedSessions.has(result.nativeSessionID)) { status.complete = false; status.problems.push("Native session reused"); } usedSessions.add(result.nativeSessionID);
        phaseRow = { ...phaseRow, ...result.analysis, attempted: result.attempted, nativeSessionID: result.nativeSessionID, observationComplete: status.complete,
          observationProblems: status.problems, error: result.error, elapsedMilliseconds: now() - phaseStarted };
        if (!status.complete || blocked) { blocked = true; phaseRow.observationComplete = false; }
        else if (phase.kind === "generation") {
          generation = parseGeneration(phaseRow); phaseRow.generationValid = generation.valid;
          await save(`${planned.id}/generation.json`, json(generation));
          if (generation.valid) {
            await save(`${planned.id}/program.js`, generation.code);
            assert(deadline - now() >= CONTROLS.cap.runtimeProcessMilliseconds, "Workflow cap lacks full official execution budget");
            const runtimeStart = now(), supervised = await replay({ entry, code: generation.code, workflow: planned.id });
            const runtime = runtimeStatus(supervised, pins, descriptor);
            if (runtime.complete) try {
              assert.deepEqual(supervised.transport.receipt, encode(supervised.execution), "Official transport and decoded receipt differ");
              const delivered = decode(JSON.parse(supervised.execution.browserDeliveryWire));
              const fields = ["officialExecution", "output", "error", "toolCalls", "resultPresence", "programDeliveryError", "retainedOfficialMetadata"];
              assert.deepEqual(encode(delivered), encode(Object.fromEntries(fields.map(key => [key, supervised.execution[key]]))), "Browser delivery and decoded receipt differ");
            } catch (error) { runtime.complete = false; runtime.problems.push(error.message); }
            if (now() - runtimeStart > CONTROLS.cap.runtimeProcessMilliseconds || now() > deadline) { runtime.complete = false; runtime.problems.push("Official process/workflow cap exceeded"); }
            await save(`${planned.id}/execution-validation.json`, json(runtime));
            if (!runtime.complete) { blocked = true; row.executionError = runtime.problems; }
            else { executionValid = runtime.executionValid; execution = publicExecution(supervised, runtime, encode); }
          } else { executionValid = false; execution = { status: "not_executed", error: generation.error, output: { encoding: "json-with-special-values-v1", value: null, specialValues: [{ path: "", type: "undefined" }] } }; }
        } else phaseRow.finalAnswerValid = finalAnswerValid(phaseRow);
      } catch (error) {
        phaseRow.error = error.message; if (entered && !result) phaseRow.attempted = null; phaseRow.observationComplete = false; blocked = true;
      }
      row.phases.push(phaseRow); await save(`${phaseId}/result.json`, json(phaseRow));
    }
    row.elapsedMilliseconds = now() - started;
    row.observationComplete = row.phases.every(phase => phase.observationComplete) && !row.executionError && row.elapsedMilliseconds <= CONTROLS.cap.workflowMilliseconds;
    row.strategySuccess = row.observationComplete && row.phases.at(-1).finalAnswerValid && executionValid && (planned.condition !== "codemode" || generation?.valid === true);
    if (row.elapsedMilliseconds > CONTROLS.cap.workflowMilliseconds) { blocked = true; row.error = "Workflow cap exceeded including evidence persistence"; }
    await save(`${planned.id}/workflow.json`, json(row));
    if (now() > deadline) { row.observationComplete = false; row.strategySuccess = false; blocked = true;
      await save(`${planned.id}/workflow-cap.json`, json({ exceeded: true, elapsedMilliseconds: now() - started, includesEvidencePersistence: true })); }
  }
  } catch (error) { error.partialRows = rows; throw error; }
  return rows;
}
export async function run({ bundle, out, opencode, dependenciesRoot, nativeDependenciesRoot, executablePath, manifestSHA256, pinsSHA256 }) {
  const nodeRuntime = await validateCurrentNode();
  assert.equal(process.platform, "linux"); bundle = path.resolve(bundle); out = path.resolve(out); opencode = path.resolve(opencode);
  const checked = await validateBundle(bundle, manifestSHA256, pinsSHA256), { manifest, pins, config, descriptor } = checked;
  assert.equal(hash(await readFile(opencode)), CLIENT.binarySHA256); assert(executablePath, "Pinned browser executable required");
  await validateRuntime({ dependenciesRoot, executablePath, pins });
  const { describeCodeMode } = await import(pathToFileURL(path.join(bundle, "harness/codemode-runtime.mjs")).href);
  assert.deepEqual(await describeCodeMode({ dependenciesRoot, expectedRuntime: pins.runtime }), descriptor); await validateRuntime({ dependenciesRoot, executablePath, pins, descriptor });
  const { observeNativeSession, LIFECYCLE } = await import(pathToFileURL(path.join(bundle, "harness/utility-client-lifecycle.mjs")).href);
  assert.deepEqual(LIFECYCLE, manifest.lifecycle, "Native lifecycle changed after admission");
  const { execute } = await import(pathToFileURL(path.join(bundle, "harness/utility-client-lifecycle-process.mjs")).href);
  const nativeDependencies = await import(pathToFileURL(path.join(bundle, "harness/utility-client-dependencies.mjs")).href);
  assert.deepEqual(nativeDependencies.NATIVE_DEPENDENCIES_SPEC, pins.nativeDependencies);
  const localDependencies = await nativeDependencies.validateNativeDependencies({ dependenciesRoot: nativeDependenciesRoot });
  validateNativeDependencySource(pins, checked.localNativeDependencies.installation, localDependencies, nativeDependenciesRoot);
  assert(Date.parse(checked.localNativeDependencies.dependencies.validatedAt) <= Date.parse(localDependencies.validatedAt), "Native run validation precedes frozen preparation");
  const { runSupervisedReplay, encodeReplayValue } = await import(pathToFileURL(path.join(bundle, "harness/codemode-supervisor.mjs")).href);
  const { decodeReplayValue } = await import(pathToFileURL(path.join(bundle, "harness/codemode-delivery.mjs")).href);
  await mkdir(out); const runtime = path.join(out, "native-runtime"), cwd = path.join(runtime, "cwd");
  await mkdir(cwd, { recursive: true }); await mkdir(path.join(runtime, "config/opencode"), { recursive: true });
  const env = clientEnvironment(runtime, config), stop = new AbortController(), save = (name, bytes) => put(out, name, bytes);
  const configDirectory = path.join(runtime, "config/opencode"); let preparedDependencies;
  const setup = async (name, argv, timeout) => {
    await validateCurrentNode(manifest.nodeRuntime);
    const checked = await nativeDependencies.validatePreparedNativeDependencies({ configDirectory, env, receipt: preparedDependencies });
    await save(`setup/${name}-dependencies.json`, json(checked));
    const receipt = await execute(opencode, argv, { cwd, env, timeout, signal: stop.signal, shutdownGrace: 1500 });
    await save(`setup/${name}.json`, json({ ...receipt, stdout: undefined, stderr: undefined,
      stdoutSHA256: hash(receipt.stdout), stderrSHA256: hash(receipt.stderr) }));
    return validateSetupReceipt(receipt);
  };
  const interrupt = () => stop.abort(); process.once("SIGINT", interrupt); process.once("SIGTERM", interrupt); let rows;
  await save("manifest.json", checked.raw); await save("run.json", json({ startedAt: new Date().toISOString(), manifestSHA256, pinsSHA256, nodeRuntime, nativeDependencies: pins.nativeDependencies, client: CLIENT, scope: CONTROLS.scope, availabilityRequests: 0 }));
  await save("setup/native-dependency-source.json", json({ installationSHA256: hash(await readFile(path.join(bundle, "native-dependencies/local-installation.json"))), validation: localDependencies }));
  try {
    preparedDependencies = await nativeDependencies.prepareNativeDependencies({ dependenciesRoot: nativeDependenciesRoot, configDirectory, env });
    await save("setup/native-dependencies.json", json(preparedDependencies));
    const version = await setup("version", ["--version"], 30000); assert.equal(version.stdout.trim(), CLIENT.version);
    const metadata = await setup("models", ["models", MODEL.providerID, "--verbose"], 60000); validateModel(metadata.stdout, JSON.parse(checked.modelBytes));
    const cfg = await setup("config", ["debug", "config"], 60000);
    const agent = await setup("agent", ["debug", "agent", "utility-replay"], 60000);
    validateConfiguration(JSON.parse(cfg.stdout), JSON.parse(agent.stdout), config); await save("configuration-validation.json", json({ valid: true, expected: config, allToolsDisabled: true }));
    rows = await executeStudy({ manifest, pins, descriptor, save, signal: stop.signal, encode: encodeReplayValue, decode: decodeReplayValue,
      beforeSubmission: async phase => {
        const receipt = await nativeDependencies.validatePreparedNativeDependencies({ configDirectory, env, receipt: preparedDependencies });
        await save(`${phase.id}/native-dependencies.json`, json(receipt));
      },
      loadPrompt: async phase => (await verified(bundle, phase.prompt)).toString("utf8"),
      observe: args => observeNativeSession({ ...args, opencode, cwd, env, expectedResponseModel: pins.expectedResponseModel, expectedResponseProvider: pins.expectedResponseProvider }),
      replay: async ({ entry, code, workflow }) => {
        await validateCurrentNode(manifest.nodeRuntime);
        await validateRuntime({ dependenciesRoot, executablePath, pins, descriptor });
        return runSupervisedReplay({ dependenciesRoot, expectedRuntime: pins.runtime, call: entry.call, text: (await verified(bundle, entry.original)).toString("utf8"), code, executablePath,
          out: path.join(out, workflow, "official-runtime"), executorTimeoutMilliseconds: CONTROLS.cap.executorMilliseconds,
          wallTimeoutMilliseconds: CONTROLS.cap.runtimeWallMilliseconds, shutdownGraceMilliseconds: CONTROLS.cap.runtimeShutdownMilliseconds,
          processTimeoutMilliseconds: CONTROLS.cap.runtimeProcessMilliseconds });
      } });
  } catch (error) {
    await save("setup-error.json", json({ message: error.message }));
    if (!rows) rows = manifest.workflows.map(item => {
      const partial = error.partialRows?.find(row => row.id === item.id);
      return { id: item.id, ...partial, observationComplete: false, strategySuccess: false,
        phases: item.phases.map(id => partial?.phases.find(phase => phase.id === id) ?? { id, attempted: partial ? null : false,
          observationComplete: false, usage: { primaryTokens: null }, error: partial ? "unknown after evidence persistence failure" : "not attempted after setup/evidence block" }) };
    });
  } finally { process.removeListener("SIGINT", interrupt); process.removeListener("SIGTERM", interrupt); }
  await save("grading-template.json", json(manifest.workflows.map(item => ({ workflow: item.id, finalPhase: item.phases.at(-1), reviewers: [], correctness: null,
    critical: manifest.cases.find(entry => entry.id === item.case).critical.map(criterion => ({ criterion, answered: null, correct: null, evidence: "" })), unsupportedClaims: [], notes: "" }))));
  await save("report.json", json(studySummary(manifest, rows))); return { manifest, rows };
}
export async function main(argv = process.argv.slice(2)) {
  const keys = ["candidate-root", "qualification", "native-qualification", "pins", "pins-sha", "dependencies-root", "native-dependencies-root", "native-dependencies-install-report", "out", "bundle", "manifest-sha", "opencode", "browser"];
  const { values: options } = parseArgs({ args: argv, options: { ...Object.fromEntries(keys.map(key => [key, { type: "string" }])), run: { type: "boolean" }, help: { type: "boolean" } } });
  if (options.help) { console.log("Prepare offline with the qualified node --import tsx: --candidate-root DIR --qualification FILE --native-qualification FILE --pins FILE --pins-sha REVIEWED_SHA --dependencies-root DIR --native-dependencies-root DIR --native-dependencies-install-report FILE --out NEW_DIR\nRun: --run --bundle DIR --manifest-sha REVIEWED_SHA --pins-sha REVIEWED_SHA --dependencies-root DIR --native-dependencies-root DIR --opencode PINNED_BINARY --browser PINNED_BINARY --out NEW_DIR"); return; }
  assert(options.out && options["pins-sha"] && options["dependencies-root"] && options["native-dependencies-root"], "Fresh output, reviewed pins and explicit runtime dependencies are required");
  const common = { out: options.out, pinsSHA256: options["pins-sha"], dependenciesRoot: options["dependencies-root"], nativeDependenciesRoot: options["native-dependencies-root"] };
  if (options.run) {
    for (const key of ["candidate-root", "qualification", "native-qualification", "pins", "native-dependencies-install-report"]) assert(!options[key], "Preparation options cannot alter replay");
    for (const key of ["bundle", "manifest-sha", "opencode", "browser"]) assert(options[key], `Missing --${key}`);
    await run({ ...common, bundle: options.bundle, manifestSHA256: options["manifest-sha"], opencode: options.opencode, executablePath: options.browser });
  } else {
    for (const key of ["bundle", "manifest-sha", "opencode", "browser"]) assert(!options[key], "Native execution requires --run");
    for (const key of ["candidate-root", "qualification", "native-qualification", "pins", "native-dependencies-install-report"]) assert(options[key], `Missing --${key}`);
    await prepare({ ...common, candidateRoot: options["candidate-root"], qualification: options.qualification, nativeQualification: options["native-qualification"], pins: options.pins, nativeDependencyInstallationFile: options["native-dependencies-install-report"] });
    console.log("Prepared 24 workflows, 32 fresh requests and 24 final answers; no model or code execution.");
  }
}
if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) main().catch(error => { console.error(error.message); process.exitCode = 1; });
