import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
// @ts-expect-error Research-only JavaScript helpers do not ship declarations.
import { CONTROLS, SOURCE_FILES, REQUIRED_HARNESS, NATIVE_QUALIFICATION_SOURCES, CLEANUP_BOUNDS, NODE_RUNTIME, SYSTEM, json, hash, buildCorpus, studyPlan, checkedPins, validateQualification, validateNativeQualification, validateNativePrompt, validateNodeIdentity, validateCurrentNode, validateNativeDependencySource } from "../scripts/observed-output/utility-codemode-v10-plan.mjs";
// @ts-expect-error Research-only JavaScript helpers do not ship declarations.
import { studyPlan as oldPlan, CONTROLS as OLD_CONTROLS } from "../scripts/observed-output/utility-codemode-plan.mjs";
// @ts-expect-error Research-only JavaScript helpers do not ship declarations.
import { GENERATION_INSTRUCTION, FINAL_CONTEXT, finalPrompt, validateGenerationPrompt } from "../scripts/observed-output/utility-codemode-generation-contract.mjs";
// @ts-expect-error Research-only JavaScript helpers do not ship declarations.
import { executeStudy, studySummary, parseGeneration, observationStatus, validateSetupReceipt } from "../scripts/observed-output/utility-codemode-v10.mjs";
// @ts-expect-error Research-only JavaScript helpers do not ship declarations.
import { encodeReplayValue, decodeReplayValue } from "../scripts/observed-output/codemode-delivery.mjs";
// @ts-expect-error The unchanged research client does not ship declarations.
import { CLIENT } from "../scripts/observed-output/utility-client.mjs";
// @ts-expect-error Research-only dependency guards do not ship declarations.
import { NATIVE_DEPENDENCIES_SPEC } from "../scripts/observed-output/utility-client-dependencies.mjs";

type Data = Record<string, any>;
const ROOT = fileURLToPath(new URL("../", import.meta.url));
const descriptor = { name: "codemode", description: "Complete synthetic descriptor for offline orchestration tests only.", inputSchema: { type: "object" }, outputSchema: { type: "object" } };
const runtime = { versions: { "@cloudflare/codemode": "0.5.7" }, officialEntrySha256: "a".repeat(64), bundleSha256: "b".repeat(64), browserVersion: "synthetic-test-browser" };
const pins = { runtime };
const NESTED = '{"answer":{"code":"<nonempty JavaScript program>"},"limitations":[]}';
async function plan() {
  const sources = new Map<string, Buffer>();
  for (const file of SOURCE_FILES) sources.set(file, await readFile(path.join(ROOT, "fixtures/observed-output/multihop/native", file)));
  const oracle = JSON.parse(await readFile(path.join(ROOT, "fixtures/observed-output/multihop/oracle.json"), "utf8"));
  const rubric = JSON.parse(await readFile(path.join(ROOT, "docs/plans/observed-output/utility-grading.json"), "utf8"));
  const corpus = buildCorpus(oracle, rubric, sources), views = new Map(corpus.map((entry: Data) => [entry.id, Buffer.from(entry.original)]));
  const current = studyPlan(corpus, views, descriptor);
  return { corpus, current, previous: oldPlan(corpus, views, descriptor), manifest: { ...CONTROLS, ...current } };
}
function observed(id: number, answer = '{"answer":{"ok":true},"limitations":[]}', cost = 100): Data {
  return { attempted: true, evidenceReadyAt: "2026-12-06T00:00:00.000Z", nativeSessionID: `ses_v10test${id}`,
    execution: { spawned: true, exitCode: 0, signal: null, timedOut: false, truncated: false, forced: false },
    backendReceipt: { cleanupRequested: true, spawned: true, exitCode: null, signal: "SIGTERM", timedOut: false, truncated: false, forced: false },
    nativeEventsStatus: { ended: true, intentionalClose: true, termination: { expected: true }, errors: [] },
    analysis: { sessionID: `ses_v10test${id}`, structuralSuccess: true, policyViolation: false, problems: [], accountingProblems: [],
      attempts: [{ traceId: `v10-trace-${id}`, spanId: `v10-span-${id}`, text: answer, finishReason: "stop", failed: false, usage: { primaryTokens: cost } }],
      observedModelCalls: 1, nativeRetries: 0, usage: { primaryTokens: cost }, answer } };
}
function processReceipt(pid = 101): Data {
  return { spawned: true, exitCode: 0, signal: null, timedOut: false, truncated: false, forced: false, requestedSignal: null,
    mechanism: "linux-prctl-child-subreaper", subreaper: true, cleanupComplete: true, remainingProcessGroupObserved: false,
    remainingChildren: [], killedPids: [], pid, supervisorPID: pid - 1, worker: { pid, ppid: pid - 1, pgid: pid },
    supervisor: { pid: pid - 1, exitCode: 0, signal: null, inheritedPipesForced: false }, shutdownGraceMilliseconds: 1500 };
}
function supervised(): Data {
  const result: Data = { process: { exitCode: 0, signalCode: null, timedOut: false, forcedKill: false, remainingProcessGroupObserved: false, cleanupComplete: true, capMilliseconds: 45000, elapsedMilliseconds: 40,
    descendants: { mechanism: "linux-prctl-child-subreaper", subreaper: true, workerReturnCode: 0, timedOut: false, cleanupComplete: true, remainingChildren: [], killedPids: [] } },
    execution: { runtime, descriptor, officialExecution: { result: "complete synthetic evidence", logs: ["exact log\n"] },
      output: { result: "complete synthetic evidence", logs: ["exact log\n"] }, error: null, programDeliveryError: null, retainedOfficialMetadata: null,
      resultPresence: { officialExecution: "present", output: "present" }, policyViolation: false, toolCalls: [{ expectedTool: true }],
      reader: { acceptedReads: 1, attempts: [{ ordinal: 1, accepted: true }], violations: [], closed: true },
      lifecycle: { cleanupComplete: true, forcedKill: false, launchPending: false, wallTimedOut: false, cleanupErrors: [], networkRequests: [] } } };
  const fields = ["officialExecution", "output", "error", "toolCalls", "resultPresence", "programDeliveryError", "retainedOfficialMetadata"];
  result.execution.browserDeliveryWire = JSON.stringify(encodeReplayValue(Object.fromEntries(fields.map(key => [key, result.execution[key]]))));
  result.transport = { ok: true, receipt: encodeReplayValue(result.execution) }; return result;
}
async function fakeRun(mutate?: (result: Data, phase: Data) => void, beforeSubmission?: (phase: Data) => Promise<void>) {
  const setup = await plan(), saved = new Map<string, string>(), delivered: Data[] = []; let time = 0, calls = 0, replays = 0;
  const rows = await executeStudy({ manifest: setup.manifest, pins, descriptor, encode: encodeReplayValue, decode: decodeReplayValue,
    beforeSubmission,
    now: () => time, sleep: async (ms: number) => { time += ms; },
    save: async (name: string, bytes: string | Buffer) => { assert(!saved.has(name), "No overwrites or repair"); saved.set(name, bytes.toString()); },
    loadPrompt: async (phase: Data) => setup.current.prompts.get(phase.prompt.file).toString(),
    observe: async (args: Data) => {
      const phase = setup.current.phases[calls]; calls++; delivered.push({ phase, user: args.user, system: args.system, start: time, timeout: args.timeout }); time += 25;
      const answer = phase.kind === "generation" ? json({ answer: { code: "return 'complete synthetic evidence';" }, limitations: [] }) : undefined;
      const result = observed(calls, answer); mutate?.(result, phase);
      await args.save("sdk-spans.json", json(result.analysis.attempts)); return result;
    },
    replay: async () => { replays++; time += 40; return supervised(); },
  });
  return { ...setup, rows, saved, delivered, calls, replays, report: studySummary(setup.manifest, rows) };
}
async function pinFixture(): Promise<Data> {
  const old = JSON.parse(await readFile(path.join(ROOT, "fixtures/observed-output/codemode/study/metadata-qualified/pins.json"), "utf8"));
  return { ...old, protocol: 10, nodeRuntime: NODE_RUNTIME, nativeDependencies: NATIVE_DEPENDENCIES_SPEC, nativeLifecycleQualificationSHA256: "e".repeat(64),
    generationContractSHA256: hash(GENERATION_INSTRUCTION), finalContextSHA256: hash(FINAL_CONTEXT),
    harnessSHA256: Object.fromEntries(REQUIRED_HARNESS.map((file: string) => [file, "d".repeat(64)])) };
}

test("P10 actual generation prompt binds the explicit nested example to the unchanged parser", async () => {
  const { current, previous, corpus } = await plan();
  assert.equal(CONTROLS.protocol, 10); assert.deepEqual(CONTROLS.cap, { ...OLD_CONTROLS.cap, observerCleanupReserveMilliseconds: 10000 });
  assert.deepEqual(current.workflows, previous.workflows); assert.deepEqual(current.cases, previous.cases);
  assert.equal(current.workflows.length, 24); assert.equal(current.phases.length, 32);
  const oldInstruction = "Return exactly a JSON object with answer containing only a nonempty code string and limitations equal to [].";
  for (const phase of current.phases) {
    const user = current.prompts.get(phase.prompt.file).toString(), old = previous.prompts.get(phase.prompt.file).toString();
    const entry = corpus.find((item: Data) => item.id === phase.case);
    assert(user.includes(entry.question)); assert(user.includes(JSON.stringify(entry.call)));
    if (phase.kind === "generation") {
      assert.equal(user, old.replace(oldInstruction, GENERATION_INSTRUCTION));
      const example = user.split("\n").find((line: string) => line === NESTED);
      assert.equal(example, NESTED, "Actual planned prompt must deliver the explicit nested example");
      assert(user.includes("answer is an object with exactly one property, code"));
      assert.deepEqual(validateGenerationPrompt(user), { example: NESTED, parserAccepted: true });
      assert.deepEqual(parseGeneration(observed(1, example).analysis), { valid: true, code: "<nonempty JavaScript program>" });
      assert(user.includes(json(descriptor))); assert(!user.includes(entry.original));
      assert(!user.includes(entry.expected.criticalInterpretation));
    } else if (!phase.dynamic) assert.equal(user, old, "Native and Lean prompt bytes remain unchanged");
  }
});

test("string answers, extra or missing fields and malformed JSON remain costed strict generation failures", () => {
  const invalid = ['{"answer":"return 1;","limitations":[]}', '{"answer":{"code":"return 1;","extra":true},"limitations":[]}',
    '{"answer":{"code":"return 1;"},"limitations":[],"extra":true}', '{"answer":{"code":"return 1;"}}', '{"limitations":[]}',
    '{"answer":{"code":"  "},"limitations":[]}', '{"answer":{"code":4},"limitations":[]}', '{"answer":{"code":"return 1;"},"limitations":["hint"]}',
    '```json\n{"answer":{"code":"return 1;"},"limitations":[]}\n```', '{"answer":'];
  for (const raw of invalid) {
    const row = observed(1, raw), result = parseGeneration(row.analysis);
    assert.equal(result.valid, false); assert.equal(result.error.code, "invalid_generation"); assert.equal(result.rawAnswer, raw);
    assert.equal(observationStatus(row).complete, true, "Strict shape failure does not erase complete observation or known cost");
  }
  const nativeFailure = observed(1, NESTED).analysis; nativeFailure.attempts[0].failed = true;
  assert.equal(parseGeneration(nativeFailure).error.code, "generation_native_failure");
  nativeFailure.attempts[0].failed = false; nativeFailure.attempts[0].finishReason = "length";
  assert.equal(parseGeneration(nativeFailure).error.code, "generation_length_limit");
});

test("every assembled Code Mode final carries the same neutral earlier-capture context", async () => {
  const { current, corpus } = await plan();
  const exact = "This task concerns an immutable response captured from an earlier producer call. The code and execution status below describe analysis of that capture, not a new producer call. Determine facts about the earlier operation from returned evidence; if necessary evidence is missing, say so.";
  assert.equal(FINAL_CONTEXT, exact);
  for (const phase of current.phases.filter((item: Data) => item.dynamic)) {
    const entry = corpus.find((item: Data) => item.id === phase.case);
    for (const status of ["completed", "program_failed", "not_executed"]) {
      const generation = status === "not_executed" ? { valid: false, rawAnswer: "original invalid text" } : { valid: true, code: "return '{{EXECUTION_JSON}}';" };
      const text = finalPrompt(entry, generation, { status, output: { result: "unabridged evidence" } });
      assert.equal(text.split(exact).length, 2); assert(text.includes(entry.question)); assert(text.includes(JSON.stringify(entry.call)));
      assert(text.includes(json(generation).trimEnd())); assert(text.includes("unabridged evidence"));
      assert(!exact.includes(entry.expected.criticalInterpretation));
    }
  }
});

test("P10 sends the frozen generation bytes and clarified finals through the actual orchestration loop", async () => {
  const run = await fakeRun(); assert.equal(run.calls, 32); assert.equal(run.replays, 8); assert.equal(run.report.protocol, 10);
  assert.deepEqual(run.report.primaryTotals, { native: 800, lean: 800, codemode: 1600 }); assert.equal(run.report.primaryTokens, 3200);
  assert(run.delivered.slice(1).every((item: Data, index: number) => item.start - run.delivered[index]!.start >= 10000));
  for (const item of run.delivered) {
    const user = item.user as string; assert.equal(typeof user, "string");
    assert.equal(user, run.saved.get(`${item.phase.id}/prompt.txt`)); assert.equal(item.system, SYSTEM);
    if (item.phase.kind === "generation") { assert.equal(user, run.current.prompts.get(item.phase.prompt.file).toString()); assert(user.includes(NESTED)); assert.equal(item.timeout, 110000); }
    if (item.phase.dynamic) { assert.equal(user.split(FINAL_CONTEXT).length, 2); assert(user.includes("exact log\\n")); }
  }
  assert.equal(run.report.providerRequestCount, null); assert.equal(run.report.allCriticalAnswersCorrect, null);
});

test("bad generation format reaches the clarified final once, executes no program and retains both costs", async () => {
  const run = await fakeRun((result, phase) => {
    if (phase.kind === "generation") result.analysis.answer = result.analysis.attempts[0].text = '{"answer":"return 1;","limitations":[]}';
  });
  assert.equal(run.calls, 32); assert.equal(run.replays, 0); assert.equal(run.report.primaryTokens, 3200);
  assert.equal(run.report.completedWorkflows, 24); assert.equal(run.report.structurallySuccessfulWorkflows, 16);
  for (const row of run.rows.filter((item: Data) => item.phases.length === 2)) {
    assert.equal(row.strategySuccess, false); assert.equal(row.phases[1].attempted, true); assert(!run.saved.has(`${row.id}/program.js`));
    const final = run.saved.get(`${row.phases[1].id}/prompt.txt`)!;
    assert(final.includes("invalid_generation")); assert(final.includes(FINAL_CONTEXT)); assert(final.includes("not_executed"));
  }
});

test("forced native cleanup stops the next submission and retains the known attempt with unknown phase and condition totals", async () => {
  const run = await fakeRun((result, phase) => {
    if (phase.id !== "multihop-case-1-versions-codemode-1-generation") return;
    result.backendReceipt.forced = true; result.backendReceipt.signal = "SIGKILL";
    result.analysis.usage.primaryTokens = null; result.analysis.structuralSuccess = false;
    result.analysis.problems = result.analysis.accountingProblems = ["native backend cleanup failed or exceeded its bound"];
  });
  assert.equal(run.calls, 3); assert.equal(run.replays, 0); assert.equal(run.report.knownPhysicalSubtotal, 300);
  assert.equal(run.rows.flatMap((row: Data) => row.phases).filter((p: Data) => p.attempted === false).length, 29);
  const stopped = run.rows[2].phases[0]; assert.equal(stopped.usage.primaryTokens, null); assert.equal(stopped.attempts[0].usage.primaryTokens, 100);
  assert.equal(stopped.observationComplete, false); assert.equal(run.rows[2].phases[1].attempted, false);
  assert.deepEqual(run.report.primaryTotals, { native: null, lean: null, codemode: null }); assert.equal(run.report.primaryTokens, null);
  assert.equal(run.report.reductionLeanVsNative, null); assert.equal(run.report.reductionLeanVsCodeMode, null);
});

test("P10 pins require the new observer and exact generation and final context contracts", async () => {
  const fixture = await pinFixture();
  const check = (value: Data) => { const bytes = Buffer.from(json(value)); return checkedPins(bytes, hash(bytes)); };
  assert.deepEqual(check(fixture), fixture);
  for (const key of ["nativeLifecycleQualificationSHA256", "generationContractSHA256", "finalContextSHA256"]) {
    const missing = structuredClone(fixture); delete missing[key]; assert.throws(() => check(missing));
  }
  const missingObserver = structuredClone(fixture); delete missingObserver.harnessSHA256["utility-client-lifecycle.mjs"];
  assert.throws(() => check(missingObserver));
  for (const key of ["generationContractSHA256", "finalContextSHA256"]) assert.throws(() => check({ ...fixture, [key]: "f".repeat(64) }));
  const missingNode = structuredClone(fixture); delete missingNode.nodeRuntime; assert.throws(() => check(missingNode));
  const missingDependencies = structuredClone(fixture); delete missingDependencies.nativeDependencies; assert.throws(() => check(missingDependencies));
  assert.throws(() => check({ ...fixture, nativeDependencies: { ...NATIVE_DEPENDENCIES_SPEC, treeSHA256: "0".repeat(64) } }));
  assert.throws(() => check({ ...fixture, nodeRuntime: { ...NODE_RUNTIME, version: "v22.17.1" } }));
  assert.throws(() => check({ ...fixture, protocol: 9 }));
});

test("Node admission binds the actual executable and rejects version or byte identity drift before submission", async () => {
  assert.equal(NODE_RUNTIME.version, "v24.22.3"); assert.deepEqual(CONTROLS.nodeRuntime, NODE_RUNTIME);
  assert.deepEqual(await validateCurrentNode(), NODE_RUNTIME);
  assert.throws(() => validateNodeIdentity({ ...NODE_RUNTIME, version: "v22.17.1" }));
  assert.throws(() => validateNodeIdentity({ ...NODE_RUNTIME, executableSHA256: "0".repeat(64) }));
  assert.throws(() => validateNodeIdentity(NODE_RUNTIME, { ...NODE_RUNTIME, executableSHA256: "0".repeat(64) }));
  const fixture = await plan(); let calls = 0;
  await assert.rejects(() => executeStudy({ manifest: { ...fixture.manifest, nodeRuntime: { ...NODE_RUNTIME, version: "v22.17.1" } },
    observe: async () => { calls++; throw new Error("No submission is allowed"); } }), /Changed admitted Node runtime/);
  assert.equal(calls, 0);
});

test("native setup exit zero cannot hide forced descendants, inherited pipes or missing ownership", () => {
  const receipt = processReceipt();
  assert.deepEqual(validateSetupReceipt(receipt), receipt);
  for (const mutate of [
    (r: Data) => { r.forced = true; }, (r: Data) => { r.timedOut = true; }, (r: Data) => { r.killedPids = [102]; },
    (r: Data) => { r.remainingChildren = [102]; }, (r: Data) => { r.remainingProcessGroupObserved = true; },
    (r: Data) => { r.supervisor.inheritedPipesForced = true; }, (r: Data) => { r.supervisor.exitCode = 1; },
    (r: Data) => { r.worker.ppid = 99; }, (r: Data) => { delete r.subreaper; },
  ]) { const copy = structuredClone(receipt); mutate(copy); assert.throws(() => validateSetupReceipt(copy)); }
});

test("a dependency preflight failure blocks before entering the native submission and preserves unattempted slots", async () => {
  let checks = 0;
  const run = await fakeRun(undefined, async () => { checks++; throw new Error("Native dependency tree differs"); });
  assert.equal(checks, 1); assert.equal(run.calls, 0); assert.equal(run.replays, 0);
  const phases = run.rows.flatMap((row: Data) => row.phases);
  assert.equal(phases.length, 32); assert(phases.every((phase: Data) => phase.attempted === false));
  assert.equal(run.report.knownPhysicalSubtotal, 0); assert.equal(run.report.primaryTokens, null);
});

async function nativeQualificationFixture() {
  const pins = await pinFixture(), setup = await plan(), lifecycle = { version: "synthetic-qualification-test", bounds: CLEANUP_BOUNDS };
  const synthetic = JSON.parse(await readFile(path.join(ROOT, "fixtures/observed-output/codemode/v10/unit/synthetic-native-installation.json"), "utf8"));
  assert.equal(synthetic.syntheticOnly, true);
  const installation = synthetic.installation;
  installation.sourceSHA256 = { installer: pins.harnessSHA256["codemode-native-dependencies-install.mjs"],
    supervisor: pins.harnessSHA256["codemode-process-supervisor.py"], dependencyHelper: pins.harnessSHA256["utility-client-dependencies.mjs"] };
  const phase = setup.current.phases.find((item: Data) => item.kind === "generation");
  const cases = [];
  for (const [index, [id, mode]] of [["normal-a", "normal"], ["normal-b", "normal"], ["malformed", "malformed"], ["forced", "forced"]].entries()) {
    const result = observed(index + 1, mode === "malformed" ? '{"answer":' : json({ answer: { code: "return 1;" }, limitations: [] }), 49);
    Object.assign(result.analysis.attempts[0], { usage: { inputTokens: 42, outputTokens: 7, primaryTokens: 49 }, reportedCost: 0,
      responseModel: "offline-fixture-response", responseProvider: "Offline fixture provider" });
    result.execution = processReceipt(101 + index * 30); result.exportReceipt = processReceipt(111 + index * 30);
    result.backendReceipt = { ...processReceipt(121 + index * 30), cleanupRequested: true, requestedSignal: 15,
      shutdownGraceMilliseconds: 5000, exitCode: null, signal: "SIGTERM", readyAt: "2026-12-06T00:00:00.000Z", terminationRequestedAt: "2026-12-06T00:00:00.000Z", closedAt: "2026-12-06T00:00:00.000Z" };
    const configDirectory = `/tmp/synthetic-native-case-${index}/config/opencode`;
    const preparation = { ...structuredClone(installation.validation), stage: "prepared", directory: configDirectory,
      sourceDirectory: installation.directory, sourceTreeSHA256: NATIVE_DEPENDENCIES_SPEC.treeSHA256,
      isolation: { projectConfigDisabled: true, globalConfigDirectory: configDirectory, configuredDirectory: configDirectory,
        homeConfigDirectory: "/synthetic/original-home/.opencode", homeConfigAbsent: true, configDirectories: [configDirectory] } };
    const beforeBackend = { ...structuredClone(preparation), stage: "before-backend" };
    result.lifecycle = { version: lifecycle.version, errors: [], ...Object.fromEntries(["eventsCloseRequestedAt", "eventsClosedAt", "backendCloseRequestedAt", "backendClosedAt", "receiverCloseRequestedAt", "receiverClosedAt"].map(key => [key, "2026-12-06T00:00:00.000Z"])) };
    if (mode === "malformed") { result.analysis.structuralSuccess = false; result.analysis.problems = ["final model answer incomplete or differs from session export"]; }
    let matrixControl = null;
    if (mode === "forced") {
      result.backendReceipt.forced = true; result.backendReceipt.signal = "SIGKILL"; result.analysis.usage.primaryTokens = null;
      result.analysis.structuralSuccess = false; result.analysis.problems = result.analysis.accountingProblems = ["native backend cleanup failed or exceeded its bound"];
      const manifest = { protocol: 10, cap: CONTROLS.cap, nodeRuntime: CONTROLS.nodeRuntime, nativeDependencies: CONTROLS.nativeDependencies, system: SYSTEM, cases: [{ id: "synthetic", question: "synthetic", call: {} }],
        workflows: [0, 1].map(n => ({ id: `control-${n}`, case: "synthetic", condition: "native", phases: [`control-${n}-final`] })),
        phases: [0, 1].map(n => ({ id: `control-${n}-final`, kind: "final", dynamic: false })) };
      let invocations = 0, nativeDependencyGuards = 0;
      const rows = await executeStudy({ manifest, pins: {}, descriptor: {}, loadPrompt: async () => "synthetic", save: async () => {},
        beforeSubmission: async () => { nativeDependencyGuards++; },
        now: () => 0, sleep: async () => {}, observe: async () => { assert.equal(++invocations, 1); return result; },
        replay: async () => { throw new Error("No official execution in cleanup test"); } });
      const summary = studySummary(manifest, rows);
      matrixControl = { invocations, nativeDependencyGuards, nextSubmissionBlocked: true, knownPhysicalSubtotal: summary.knownPhysicalSubtotal, primaryTokens: summary.primaryTokens, rows, summary };
    }
    cases.push({ id, mode, passed: true, failure: null,
      ownership: { mechanism: "linux-prctl-child-subreaper", subreaper: true, workerReturnCode: 0, timedOut: false, requestedSignal: null,
        capMilliseconds: 75000, elapsedMilliseconds: 100, cleanupComplete: true, remainingChildren: [], killedPids: [] },
      report: { schema: "native-lifecycle-qualification-1", mode, binarySHA256: CLIENT.binarySHA256, lifecycle,
        nativeDependencies: { preparation, beforeBackend },
        inputSHA256: "f".repeat(64), promptSHA256: phase.prompt.sha256, requests: 1, failures: [], deliveredPromptMatches: true, deliveredExampleParserAccepted: true,
        syntheticUsage: { input: 42, output: 7, total: 49 }, sourceSHA256: Object.fromEntries(NATIVE_QUALIFICATION_SOURCES.map((file: string) => [file, pins.harnessSHA256[file]])),
        remainingProcessGroupObserved: false, remainingOwnedIdentities: [], observed: result, observation: observationStatus(result), generation: parseGeneration(result.analysis),
        knownPhysicalSubtotal: 49, nextSubmissionBlocked: matrixControl?.nextSubmissionBlocked ?? null, matrixControl,
        forcedControl: mode === "forced" ? { ownershipRechecked: true, productionObserverFaultHook: false } : null } });
  }
  const qualification = { candidateSHA: pins.candidateSHA, artifactSHA256: "a".repeat(64) };
  const report = { protocol: 10, phase: "codemode-followup-native-qualification-v1", status: "qualified", candidateSHA: pins.candidateSHA, sourceTree: pins.sourceTree,
    artifactSHA256: qualification.artifactSHA256, evidenceIndexSHA256: "b".repeat(64), platform: "linux", node: NODE_RUNTIME.version, nodeRuntime: NODE_RUNTIME,
    nativeDependencies: NATIVE_DEPENDENCIES_SPEC, nativeDependencyInstallation: installation, nativeDependenciesValidation: structuredClone(installation.validation),
    modelRequests: 0, kafkaProducerCalls: 0, syntheticRequests: 4,
    binarySHA256: CLIENT.binarySHA256, inputSHA256: "f".repeat(64), promptSHA256: phase.prompt.sha256,
    generationContractSHA256: pins.generationContractSHA256, finalContextSHA256: pins.finalContextSHA256, lifecycle,
    contract: { example: NESTED, parserAccepted: true }, cases };
  const check = (value: Data) => { const bytes = Buffer.from(json(value)); return validateNativeQualification({ ...pins, nativeLifecycleQualificationSHA256: hash(bytes) }, bytes, qualification); };
  return { pins, setup, report: JSON.parse(json(report)), qualification, check };
}

test("local dependency admission binds the actual source directory, completed installation, chronology and exact installer sources", async () => {
  const fixture = await nativeQualificationFixture(), installation = fixture.report.nativeDependencyInstallation;
  const dependencies = fixture.report.nativeDependenciesValidation;
  assert.doesNotThrow(() => validateNativeDependencySource(fixture.pins, installation, dependencies, installation.directory));
  assert.throws(() => validateNativeDependencySource(fixture.pins, installation, dependencies, "/another/installed/tree"));
  assert.throws(() => validateNativeDependencySource(fixture.pins, installation, { ...dependencies, directory: "/another/installed/tree" }));
  assert.throws(() => validateNativeDependencySource(fixture.pins, installation, { ...dependencies, validatedAt: "2026-12-05T00:00:00.000Z" }));
  for (const key of ["installer", "supervisor", "dependencyHelper"]) {
    const changed = structuredClone(installation); changed.sourceSHA256[key] = "0".repeat(64);
    assert.throws(() => validateNativeDependencySource(fixture.pins, changed, dependencies));
  }
});

test("native admission reconciles four raw control receipts, owned cleanup and a real orchestration stop ledger", async () => {
  const fixture = await nativeQualificationFixture(); assert.deepEqual(fixture.check(fixture.report), fixture.report);
  validateNativePrompt(fixture.report, fixture.setup.current);
  const wrongPrompt = { ...fixture.report, promptSHA256: "0".repeat(64) };
  assert.throws(() => validateNativePrompt(wrongPrompt, fixture.setup.current));
  const bytes = Buffer.from(json(fixture.report));
  assert.throws(() => validateNativeQualification({ ...fixture.pins, nativeLifecycleQualificationSHA256: "0".repeat(64) }, bytes, fixture.qualification));
  const alias = structuredClone(fixture.report) as Data;
  for (const item of alias.cases) { item.report.sourceSHA256.studyModule = item.report.sourceSHA256["utility-codemode-v10.mjs"]; delete item.report.sourceSHA256["utility-codemode-v10.mjs"]; }
  assert.doesNotThrow(() => fixture.check(alias));
});

test("native declared counters cannot substitute for missing, contradictory or failed control evidence", async () => {
  const fixture = await nativeQualificationFixture();
  const mutations = [
    (q: Data) => { q.protocol = 9; }, (q: Data) => { q.candidateSHA = "0".repeat(40); }, (q: Data) => { q.artifactSHA256 = "0".repeat(64); },
    (q: Data) => { q.modelRequests = 1; }, (q: Data) => { q.node = "v22.17.1"; }, (q: Data) => { q.lifecycle.bounds.reserveMilliseconds = 6500; },
    (q: Data) => { delete q.nodeRuntime; }, (q: Data) => { q.nodeRuntime.version = "v22.17.1"; },
    (q: Data) => { q.nodeRuntime.executableSHA256 = "0".repeat(64); },
    (q: Data) => { delete q.nativeDependencies; }, (q: Data) => { delete q.nativeDependencyInstallation; },
    (q: Data) => { q.nativeDependencyInstallation.process.forcedKill = true; },
    (q: Data) => { q.nativeDependencyInstallation.ownership.remainingChildren = [{ pid: 123 }]; },
    (q: Data) => { q.nativeDependencyInstallation.sourceSHA256.installer = "0".repeat(64); },
    (q: Data) => { q.nativeDependenciesValidation.treeSHA256 = "0".repeat(64); },
    (q: Data) => { delete q.cases[0].report.nativeDependencies; },
    (q: Data) => { q.cases[0].report.nativeDependencies.preparation.treeSHA256 = "0".repeat(64); },
    (q: Data) => { q.cases[0].report.nativeDependencies.beforeBackend.isolation.homeConfigAbsent = false; },
    (q: Data) => { q.cases[0].report.nativeDependencies.beforeBackend.sourceDirectory = "/different/source"; },
    (q: Data) => { q.cases[0].report.nativeDependencies.beforeBackend.validatedAt = "2026-12-07T00:00:00.000Z"; },
    (q: Data) => { q.cases.pop(); }, (q: Data) => { q.cases[1].id = "normal-a"; }, (q: Data) => { q.cases[0].passed = false; },
    (q: Data) => { q.cases[0].ownership.remainingChildren = [123]; }, (q: Data) => { q.cases[0].ownership.killedPids = [123]; },
    (q: Data) => { q.cases[0].report.deliveredPromptMatches = false; }, (q: Data) => { q.cases[0].report.promptSHA256 = "0".repeat(64); },
    (q: Data) => { delete q.cases[0].report.sourceSHA256["utility-client-lifecycle-process.py"]; },
    (q: Data) => { q.cases[0].report.sourceSHA256["utility-codemode-v10.mjs"] = "0".repeat(64); },
    (q: Data) => { q.cases[0].report.observed.backendReceipt.forced = true; },
    (q: Data) => { q.cases[0].report.observed.backendReceipt.cleanupComplete = false; },
    (q: Data) => { q.cases[0].report.observed.backendReceipt.remainingChildren = [{ pid: 99999 }]; },
    (q: Data) => { q.cases[0].report.observed.backendReceipt.supervisorPID = 99999; },
    (q: Data) => { q.cases[0].report.observed.execution.cleanupComplete = false; },
    (q: Data) => { q.cases[0].report.observed.exportReceipt.cleanupComplete = false; },
    (q: Data) => { delete q.cases[0].report.observed.exportReceipt; },
    (q: Data) => { q.cases[0].report.observed.lifecycle.backendCloseRequestedAt = "2026-12-05T00:00:00.000Z"; },
    (q: Data) => { q.cases[3].report.observed.analysis.usage.primaryTokens = 49; },
    (q: Data) => { q.cases[3].report.observed.analysis.attempts[0].usage.primaryTokens = 0; },
    (q: Data) => { q.cases[3].report.observed.backendReceipt.cleanupComplete = false; },
    (q: Data) => { q.cases[3].report.matrixControl = null; }, (q: Data) => { q.cases[3].report.matrixControl.knownPhysicalSubtotal = 0; },
    (q: Data) => { q.cases[3].report.matrixControl.rows[1].phases[0].attempted = true; },
    (q: Data) => { q.cases[3].report.matrixControl.rows[1].phases[0].usage.primaryTokens = 0; },
    (q: Data) => { q.cases[3].report.matrixControl.nativeDependencyGuards = 2; },
  ];
  for (const mutate of mutations) { const copy = structuredClone(fixture.report); mutate(copy); assert.throws(() => fixture.check(copy)); }
});

test("P10 retains exact-head official replay qualification and all nineteen controls", async () => {
  const pins = await pinFixture();
  const previous = JSON.parse(await readFile(path.join(ROOT, "fixtures/observed-output/codemode/study/metadata-qualified/qualification.json"), "utf8"));
  const qualification = { ...previous, protocol: 10, replayReport: { ...previous.replayReport, node: NODE_RUNTIME.version },
    identity: { head: previous.candidateSHA, workflowSHA: previous.candidateSHA, sourceTree: previous.sourceTree, platform: "linux",
      node: NODE_RUNTIME.version, nodeExecutableSHA256: NODE_RUNTIME.executableSHA256, runId: String(previous.ciRun.id), runAttempt: String(previous.ci.run_attempt) } };
  const check = (value: Data) => { const bytes = Buffer.from(json(value)); return validateQualification({ ...pins, qualificationSHA256: hash(bytes) }, bytes); };
  assert.deepEqual(check(qualification), qualification);
  assert.throws(() => check({ ...qualification, protocol: 9 }));
  const badHead = structuredClone(qualification); badHead.ci.workflow_sha = "0".repeat(40); assert.throws(() => check(badHead));
  const wrongNode = structuredClone(qualification); wrongNode.identity.nodeExecutableSHA256 = "0".repeat(64); assert.throws(() => check(wrongNode));
  const wrongVersion = structuredClone(qualification); wrongVersion.identity.node = "v22.17.1"; assert.throws(() => check(wrongVersion));
  const wrongReplay = structuredClone(qualification); wrongReplay.replayReport.node = "v22.17.1"; assert.throws(() => check(wrongReplay));
  const missing = structuredClone(qualification); missing.replayReport.outcomes = missing.replayReport.outcomes.filter((item: Data) => item.id !== "supervisor-preemption");
  assert.throws(() => check(missing));
});
