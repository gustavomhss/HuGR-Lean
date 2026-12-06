#!/usr/bin/env node
// Protocol 9 research driver. Default is sealed preparation; only --run calls a model.
import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { setTimeout as delay } from "node:timers/promises";
import { CLIENT, MODEL, clientEnvironment, validateConfiguration, validateModel, execute } from "./utility-client.mjs";
import { CONTROLS, CASE_IDS, SYSTEM, json, hash, put, verified, finalPrompt, prepare, validateBundle, validateRuntime } from "./utility-codemode-plan.mjs";

export { prepare, validateBundle } from "./utility-codemode-plan.mjs";
const positive = value => Number.isSafeInteger(value) && value > 0;
const shapeProblem = "final model answer incomplete or differs from session export";
const ordinary = value => value && typeof value === "object" && !Array.isArray(value);
const failure = (code, detail) => ({ valid: false, error: { code, detail } });
/** The old analyzer combines response shape and observation. Only its exact shape
 * problem can be released, after independently checking the final text/attempt. */
export function observationStatus(result) {
  const a = result?.analysis, problems = [], check = (ok, why) => { if (!ok) problems.push(why); };
  check(result?.attempted === true && !result.error && typeof result.evidenceReadyAt === "string", "Native observation barrier incomplete");
  check(a && Array.isArray(a.problems) && a.problems.every(p => p === shapeProblem), "Native evidence/prompt/history problem");
  check(Array.isArray(a?.accountingProblems) && a.accountingProblems.length === 0 && a.policyViolation === false, "Accounting or model/provider policy failed");
  check(typeof result?.nativeSessionID === "string" && a?.sessionID === result.nativeSessionID, "Native session identity differs");
  const attempts = Array.isArray(a?.attempts) ? a.attempts : [], last = attempts.at(-1);
  check(attempts.length > 0 && a?.observedModelCalls === attempts.length && Number.isSafeInteger(a?.nativeRetries) && a.nativeRetries >= 0, "Unknown SDK attempt inventory");
  check(attempts.every(item => positive(item.usage?.primaryTokens)) && positive(a?.usage?.primaryTokens) && attempts.reduce((sum, item) => sum + (item.usage?.primaryTokens ?? 0), 0) === a?.usage?.primaryTokens, "Unknown or unreconciled cost");
  check(typeof a?.answer === "string" && last?.text === a.answer && ["stop", "length"].includes(last?.finishReason) && attempts.slice(0, -1).every(item => item.failed === true), "Final native text/attempt mismatch");
  const process = result?.execution, backend = result?.backendReceipt, stream = result?.nativeEventsStatus;
  check(process?.spawned === true && process.exitCode === 0 && process.signal === null && process.timedOut === false && process.truncated === false && process.forced === false && !process.failure, "Native attached client cleanup failed");
  check(backend?.cleanupRequested === true && backend.spawned === true && backend.timedOut === false && backend.truncated === false && backend.forced === false && !backend.failure &&
    (backend.exitCode === 0 && !backend.signal || backend.exitCode === null && backend.signal === "SIGTERM"), "Native backend cleanup failed");
  check(stream?.ended === true && stream.intentionalClose === true && stream.termination?.expected === true && Array.isArray(stream.errors) && stream.errors.length === 0, "Native event cleanup incomplete");
  return { complete: problems.length === 0, problems };
}
export function parseGeneration(row) {
  if (row.attempts?.at(-1)?.finishReason === "length") return { ...failure("generation_length_limit", "The native generator reached its output cap; its code is not executed."), rawAnswer: row.answer };
  if (row.attempts?.at(-1)?.failed !== false) return { ...failure("generation_native_failure", "The final SDK attempt failed; its code is not executed."), rawAnswer: row.answer };
  try {
    const value = JSON.parse(row.answer);
    assert(ordinary(value) && Object.keys(value).sort().join(",") === "answer,limitations");
    assert(ordinary(value.answer) && Object.keys(value.answer).join(",") === "code");
    assert(typeof value.answer.code === "string" && value.answer.code.trim().length > 0);
    assert(Array.isArray(value.limitations) && value.limitations.length === 0);
    return { valid: true, code: value.answer.code };
  } catch { return { ...failure("invalid_generation", "Expected exactly JSON {answer:{code:nonempty string},limitations:[]}; no stripping, repair or retry."), rawAnswer: row.answer }; }
}
export function finalAnswerValid(row) {
  if (row.attempts?.at(-1)?.finishReason !== "stop" || row.attempts?.at(-1)?.failed !== false) return false;
  try { const value = JSON.parse(row.answer); return ordinary(value) && Object.hasOwn(value, "answer") && value.answer !== null && value.answer !== "" && Object.hasOwn(value, "limitations"); } catch { return false; }
}
export function runtimeStatus(supervised, pins, descriptor) {
  const problems = [], check = (ok, why) => { if (!ok) problems.push(why); }, process = supervised?.process, receipt = supervised?.execution;
  check(process?.exitCode === 0 && process.signalCode === null && process.timedOut === false && process.forcedKill === false && !process.spawnError && process.remainingProcessGroupObserved === false && process.cleanupComplete === true, "Code Mode process cleanup failed");
  const descendants = process?.descendants;
  check(descendants?.mechanism === "linux-prctl-child-subreaper" && descendants.subreaper === true && descendants.workerReturnCode === 0 &&
    descendants.timedOut === false && descendants.cleanupComplete === true && Array.isArray(descendants.remainingChildren) && descendants.remainingChildren.length === 0 &&
    Array.isArray(descendants.killedPids) && descendants.killedPids.length === 0, "Detached descendant ownership/cleanup failed");
  check(process?.capMilliseconds === CONTROLS.cap.runtimeProcessMilliseconds && Number.isFinite(process.elapsedMilliseconds) && process.elapsedMilliseconds >= 0 &&
    process.elapsedMilliseconds <= CONTROLS.cap.runtimeProcessMilliseconds, "Supervised process cap differs or was exceeded");
  check(supervised?.transport?.ok === true && !supervised.transportError && receipt && ordinary(receipt.runtime), "Missing or untransportable official execution evidence");
  if (receipt) {
    check(json(receipt.descriptor) === json(descriptor), "Official descriptor changed");
    for (const key of ["versions", "officialEntrySha256", "bundleSha256", "browserVersion"]) check(json(receipt.runtime?.[key]) === json(pins.runtime[key]), `Runtime identity changed: ${key}`);
    const lifecycle = receipt.lifecycle;
    check(lifecycle?.cleanupComplete === true && lifecycle.forcedKill === false && lifecycle.launchPending === false && lifecycle.wallTimedOut === false &&
      Array.isArray(lifecycle.cleanupErrors) && lifecycle.cleanupErrors.length === 0, "Official runtime cleanup/evidence incomplete");
    const delivery = receipt.programDeliveryError, rejectedDelivery = delivery?.name === "ProgramDeliveryError" &&
      ["unsupported_value", "payload_too_large"].includes(delivery.reason) && delivery.limitBytes === CONTROLS.cap.encodedOfficialDeliveryBytes &&
      delivery.outcomeRetained === false && typeof delivery.logsRetained === "boolean" && typeof delivery.message === "string";
    check(delivery === null || rejectedDelivery, "Unsupported delivery result");
    check(typeof receipt.browserDeliveryWire === "string" && Buffer.byteLength(receipt.browserDeliveryWire) <= CONTROLS.cap.encodedOfficialDeliveryBytes, "Missing or oversized browser delivery wire");
    check(Array.isArray(receipt.reader?.attempts) && Array.isArray(receipt.reader?.violations) && receipt.reader.closed === true &&
      (Array.isArray(receipt.toolCalls) || rejectedDelivery && receipt.toolCalls === null), "Reader/official call evidence incomplete");
  }
  // Rejected generated calls, no read, errors and official timeouts are strategy
  // failures. Their complete known costs and final error answer remain in the study.
  return { complete: problems.length === 0, problems, executionValid: problems.length === 0 && receipt.policyViolation === false && !receipt.error && !receipt.programDeliveryError && !receipt.officialExecution?.error };
}
export function publicExecution(supervised, status, encode) {
  const receipt = supervised.execution;
  const payload = { status: status.executionValid ? "completed" : "program_failed", output: receipt.output, error: receipt.error, programDeliveryError: receipt.programDeliveryError,
    retainedOfficialMetadata: receipt.retainedOfficialMetadata,
    resultPresence: receipt.resultPresence, boundaryFailure: receipt.policyViolation ? {
      acceptedReads: receipt.reader.acceptedReads, violations: receipt.reader.violations,
      unexpectedTools: receipt.toolCalls === null ? null : receipt.toolCalls.filter(call => !call.expectedTool), networkRequests: receipt.lifecycle.networkRequests,
    } : null };
  if (receipt.error || receipt.programDeliveryError || receipt.officialExecution?.error || receipt.output === null) payload.officialExecution = receipt.officialExecution;
  return encode(payload);
}
export function studySummary(manifest, rows) {
  const ids = new Set(manifest.workflows.map(item => item.id)); assert.equal(new Set(rows.map(row => row.id)).size, rows.length, "Duplicate workflow row");
  assert(rows.every(row => ids.has(row.id)), "Unplanned workflow row"); const phases = rows.flatMap(row => row.phases ?? []), totals = {};
  const complete = (planned, row) => row?.observationComplete === true && row.phases.length === planned.phases.length &&
    row.phases.every((phase, index) => phase.id === planned.phases[index] && phase.observationComplete === true && positive(phase.usage?.primaryTokens));
  for (const condition of ["native", "lean", "codemode"]) {
    const selected = manifest.workflows.filter(item => item.condition === condition);
    totals[condition] = selected.length === 8 && selected.every(item => complete(item, rows.find(row => row.id === item.id))) ?
      selected.reduce((sum, item) => sum + rows.find(row => row.id === item.id).phases.reduce((n, phase) => n + phase.usage.primaryTokens, 0), 0) : null;
  }
  const completedWorkflows = rows.filter(row => complete(manifest.workflows.find(item => item.id === row.id), row)).length;
  const knownAttempts = new Map();
  for (const phase of phases) for (const [index, attempt] of (phase.attempts ?? []).entries()) {
    if (!positive(attempt.usage?.primaryTokens)) continue;
    const id = typeof attempt.traceId === "string" && typeof attempt.spanId === "string" ? `${attempt.traceId}/${attempt.spanId}` : `${phase.id}/attempt-${index}`;
    if (!knownAttempts.has(id)) knownAttempts.set(id, attempt.usage.primaryTokens);
  }
  return { protocol: 9, status: completedWorkflows === manifest.workflows.length ? "completed; unpromoted; independent semantic grading required" : "incomplete; missing or unqualified workflow observations", plannedWorkflows: manifest.workflows.length,
    plannedFreshRequests: manifest.phases.length, plannedFinalAnswers: manifest.workflows.length,
    attemptedRequests: phases.some(row => row.attempted == null) ? null : phases.filter(row => row.attempted).length,
    knownAttemptedRequests: phases.filter(row => row.attempted === true).length,
    observedModelCalls: phases.some(row => row.attempted == null || row.attempted && !Number.isSafeInteger(row.observedModelCalls)) ? null : phases.reduce((n, row) => n + (row.observedModelCalls ?? 0), 0),
    nativeRetries: phases.some(row => row.attempted == null || row.attempted && !Number.isSafeInteger(row.nativeRetries)) ? null : phases.reduce((n, row) => n + (row.nativeRetries ?? 0), 0),
    providerRequestCount: null, primaryTotals: totals, primaryTokens: Object.values(totals).every(positive) ? Object.values(totals).reduce((a, b) => a + b, 0) : null,
    knownPhysicalSubtotal: [...knownAttempts.values()].reduce((sum, cost) => sum + cost, 0),
    completedWorkflows,
    structurallySuccessfulWorkflows: rows.filter(row => row.strategySuccess === true).length,
    reductionLeanVsNative: totals.native > 0 && totals.lean !== null ? 1 - totals.lean / totals.native : null,
    reductionLeanVsCodeMode: totals.codemode > 0 && totals.lean !== null ? 1 - totals.lean / totals.codemode : null,
    allCriticalAnswersCorrect: null, limitation: "Whole-workflow SDK usage includes generation, final answers and all native retries; incomplete workflow totals stay unknown. No provider HTTP request count or semantic pass is inferred." };
}
/** Injectable I/O is confined to this research orchestrator for fake-run tests.
 * The CLI binds it only to the pinned native observer and official supervisor. */
export async function executeStudy({ manifest, pins, descriptor, loadPrompt, observe, replay, encode, decode, save, signal,
  now = () => performance.now(), sleep = (ms, signal) => delay(ms, undefined, { signal }) }) {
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
        if (lastSubmissionStart !== undefined) { const wait = CONTROLS.cap.minimumSubmissionIntervalMilliseconds - (now() - lastSubmissionStart); if (wait > 0) { assert(wait < deadline - now(), "Workflow cap exhausted before scheduled submission"); await sleep(Math.ceil(wait), signal); } }
        assert(!signal?.aborted, "Study interrupted");
        const user = phase.dynamic ? finalPrompt(entry, generation, execution) : await loadPrompt(phase);
        await save(`${phaseId}/prompt.txt`, user); await save(`${phaseId}/system.txt`, manifest.system);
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
export async function run({ bundle, out, opencode, dependenciesRoot, executablePath, manifestSHA256, pinsSHA256 }) {
  assert.equal(process.platform, "linux"); bundle = path.resolve(bundle); out = path.resolve(out); opencode = path.resolve(opencode);
  const checked = await validateBundle(bundle, manifestSHA256, pinsSHA256), { manifest, pins, config, descriptor } = checked;
  assert.equal(hash(await readFile(opencode)), CLIENT.binarySHA256); assert(executablePath, "Pinned browser executable required");
  await validateRuntime({ dependenciesRoot, executablePath, pins });
  const { describeCodeMode } = await import(pathToFileURL(path.join(bundle, "harness/codemode-runtime.mjs")).href);
  assert.deepEqual(await describeCodeMode({ dependenciesRoot, expectedRuntime: pins.runtime }), descriptor); await validateRuntime({ dependenciesRoot, executablePath, pins, descriptor });
  const { observeNativeSession } = await import(pathToFileURL(path.join(bundle, "harness/utility-client.mjs")).href);
  const { runSupervisedReplay, encodeReplayValue } = await import(pathToFileURL(path.join(bundle, "harness/codemode-supervisor.mjs")).href);
  const { decodeReplayValue } = await import(pathToFileURL(path.join(bundle, "harness/codemode-delivery.mjs")).href);
  await mkdir(out); const runtime = path.join(out, "native-runtime"), cwd = path.join(runtime, "cwd");
  await mkdir(cwd, { recursive: true }); await mkdir(path.join(runtime, "config/opencode"), { recursive: true });
  const env = clientEnvironment(runtime, config), stop = new AbortController(), save = (name, bytes) => put(out, name, bytes);
  const interrupt = () => stop.abort(); process.once("SIGINT", interrupt); process.once("SIGTERM", interrupt); let rows;
  await save("manifest.json", checked.raw); await save("run.json", json({ startedAt: new Date().toISOString(), manifestSHA256, pinsSHA256, client: CLIENT, scope: CONTROLS.scope, availabilityRequests: 0 }));
  try {
    const version = await execute(opencode, ["--version"], { cwd, env, timeout: 30000, signal: stop.signal }); assert.equal(version.exitCode, 0); assert.equal(version.stdout.trim(), CLIENT.version);
    const metadata = await execute(opencode, ["models", MODEL.providerID, "--verbose"], { cwd, env, timeout: 60000, signal: stop.signal }); assert.equal(metadata.exitCode, 0); validateModel(metadata.stdout, JSON.parse(checked.modelBytes));
    const cfg = await execute(opencode, ["debug", "config"], { cwd, env, timeout: 60000, signal: stop.signal });
    const agent = await execute(opencode, ["debug", "agent", "utility-replay"], { cwd, env, timeout: 60000, signal: stop.signal }); assert.equal(cfg.exitCode, 0); assert.equal(agent.exitCode, 0);
    validateConfiguration(JSON.parse(cfg.stdout), JSON.parse(agent.stdout), config); await save("configuration-validation.json", json({ valid: true, expected: config, allToolsDisabled: true }));
    rows = await executeStudy({ manifest, pins, descriptor, save, signal: stop.signal, encode: encodeReplayValue, decode: decodeReplayValue,
      loadPrompt: async phase => (await verified(bundle, phase.prompt)).toString("utf8"),
      observe: args => observeNativeSession({ ...args, opencode, cwd, env, expectedResponseModel: pins.expectedResponseModel, expectedResponseProvider: pins.expectedResponseProvider }),
      replay: async ({ entry, code, workflow }) => {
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
  const keys = ["candidate-root", "qualification", "pins", "pins-sha", "dependencies-root", "out", "bundle", "manifest-sha", "opencode", "browser"];
  const { values: options } = parseArgs({ args: argv, options: { ...Object.fromEntries(keys.map(key => [key, { type: "string" }])), run: { type: "boolean" }, help: { type: "boolean" } } });
  if (options.help) { console.log("Prepare offline with node --import tsx: --candidate-root DIR --qualification FILE --pins FILE --pins-sha REVIEWED_SHA --dependencies-root DIR --out NEW_DIR\nRun: --run --bundle DIR --manifest-sha REVIEWED_SHA --pins-sha REVIEWED_SHA --dependencies-root DIR --opencode PINNED_BINARY --browser PINNED_BINARY --out NEW_DIR"); return; }
  assert(options.out && options["pins-sha"] && options["dependencies-root"], "Fresh output, reviewed pins and explicit runtime dependencies are required");
  const common = { out: options.out, pinsSHA256: options["pins-sha"], dependenciesRoot: options["dependencies-root"] };
  if (options.run) {
    for (const key of ["candidate-root", "qualification", "pins"]) assert(!options[key], "Preparation options cannot alter replay");
    for (const key of ["bundle", "manifest-sha", "opencode", "browser"]) assert(options[key], `Missing --${key}`);
    await run({ ...common, bundle: options.bundle, manifestSHA256: options["manifest-sha"], opencode: options.opencode, executablePath: options.browser });
  } else {
    for (const key of ["bundle", "manifest-sha", "opencode", "browser"]) assert(!options[key], "Native execution requires --run");
    for (const key of ["candidate-root", "qualification", "pins"]) assert(options[key], `Missing --${key}`);
    await prepare({ ...common, candidateRoot: options["candidate-root"], qualification: options.qualification, pins: options.pins });
    console.log("Prepared 24 workflows, 32 fresh requests and 24 final answers; no model or code execution.");
  }
}
if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) main().catch(error => { console.error(error.message); process.exitCode = 1; });
