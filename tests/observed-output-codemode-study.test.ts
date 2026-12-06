import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
// @ts-expect-error Research-only JavaScript helpers do not ship declarations.
import { CASE_IDS, SOURCE_FILES, SOURCE_TREE, INPUT_MANIFEST_SHA256, CONTROLS, SYSTEM, json, hash, buildCorpus, studyPlan, finalPrompt, checkedPins, validateQualification } from "../scripts/observed-output/utility-codemode-plan.mjs";
// @ts-expect-error Research-only JavaScript driver does not ship declarations.
import { executeStudy, observationStatus, parseGeneration, finalAnswerValid, runtimeStatus, publicExecution, studySummary } from "../scripts/observed-output/utility-codemode.mjs";

type Data = Record<string, any>;
const ROOT = fileURLToPath(new URL("../", import.meta.url));
const descriptor = { name: "codemode", description: "Synthetic descriptor used only by fake-run tests.", inputSchema: { type: "object" }, outputSchema: { type: "object" } };
const runtime = { versions: { "@cloudflare/codemode": "0.5.7" }, officialEntrySha256: "a".repeat(64), bundleSha256: "b".repeat(64), browserVersion: "synthetic-test-browser" };
const pins = { runtime };
async function plan() {
  const sources = new Map<string, Buffer>();
  for (const file of SOURCE_FILES) sources.set(file, await readFile(path.join(ROOT, "fixtures/observed-output/multihop/native", file)));
  const oracle = JSON.parse(await readFile(path.join(ROOT, "fixtures/observed-output/multihop/oracle.json"), "utf8"));
  const rubric = JSON.parse(await readFile(path.join(ROOT, "docs/plans/observed-output/utility-grading.json"), "utf8"));
  const corpus = buildCorpus(oracle, rubric, sources), views = new Map(corpus.map((entry: Data) => [entry.id, Buffer.from(entry.original)]));
  const result = studyPlan(corpus, views, descriptor); return { corpus, sources, oracle, rubric, ...result, manifest: { ...CONTROLS, ...result } };
}
function observed(id: number, answer = '{"answer":{"ok":true},"limitations":[]}', cost = 100): Data {
  return { attempted: true, evidenceReadyAt: "2026-12-06T00:00:00.000Z", nativeSessionID: `ses_test${id}`, elapsedMilliseconds: 25,
    execution: { spawned: true, exitCode: 0, signal: null, timedOut: false, truncated: false, forced: false },
    backendReceipt: { cleanupRequested: true, spawned: true, exitCode: null, signal: "SIGTERM", timedOut: false, truncated: false, forced: false },
    nativeEventsStatus: { ended: true, intentionalClose: true, termination: { expected: true }, errors: [] },
    analysis: { sessionID: `ses_test${id}`, structuralSuccess: true, policyViolation: false, problems: [], accountingProblems: [],
      attempts: [{ traceId: `trace-${id}`, spanId: `span-${id}`, text: answer, finishReason: "stop", failed: false, usage: { primaryTokens: cost } }], observedModelCalls: 1, nativeRetries: 0,
      usage: { primaryTokens: cost }, answer } };
}
function supervised(): Data {
  const result: Data = { process: { exitCode: 0, signalCode: null, timedOut: false, forcedKill: false, remainingProcessGroupObserved: false, cleanupComplete: true, capMilliseconds: 45000, elapsedMilliseconds: 40,
    descendants: { mechanism: "linux-prctl-child-subreaper", subreaper: true, workerReturnCode: 0, timedOut: false, cleanupComplete: true, remainingChildren: [], killedPids: [] } },
    execution: { runtime, descriptor, officialExecution: { result: { value: "all evidence" }, logs: ["exact log\n"] },
      output: { result: { value: "all evidence" }, logs: ["exact log\n"] }, error: null, programDeliveryError: null, retainedOfficialMetadata: null,
      resultPresence: { officialExecution: "present", output: "present" }, policyViolation: false, toolCalls: [{ expectedTool: true }],
      reader: { acceptedReads: 1, attempts: [{ ordinal: 1, accepted: true }], violations: [], closed: true },
      lifecycle: { cleanupComplete: true, forcedKill: false, launchPending: false, wallTimedOut: false, cleanupErrors: [], networkRequests: [] } } };
  return refreshDelivery(result);
}
const encode = (value: unknown) => ({ encoding: "synthetic-test-encoding", value });
function refreshDelivery(result: Data) {
  const fields = ["officialExecution", "output", "error", "toolCalls", "resultPresence", "programDeliveryError", "retainedOfficialMetadata"];
  result.execution.browserDeliveryWire = JSON.stringify(encode(Object.fromEntries(fields.map(key => [key, result.execution[key]]))));
  result.transport = { ok: true, receipt: encode(result.execution) }; return result;
}
async function fakeRun(options: Data = {}) {
  const setup = await plan(), saved = new Map<string, string>(), starts: number[] = [], timeouts: number[] = []; let time = 0, calls = 0, replays = 0;
  const rows = await executeStudy({ manifest: setup.manifest, pins, descriptor, encode, decode: (value: Data) => value.value, now: () => time,
    sleep: async (ms: number) => { time += ms; }, save: async (name: string, bytes: string | Buffer) => { assert(!saved.has(name), "No overwrites"); saved.set(name, bytes.toString()); },
    loadPrompt: async (phase: Data) => setup.prompts.get(phase.prompt.file).toString(),
    observe: async (args: Data) => {
      starts.push(time); timeouts.push(args.timeout); time += 25; calls++;
      const generation = args.user.includes("Official full tool descriptor:");
      const result = observed(calls, generation ? '{"answer":{"code":"return {value: \\\"all evidence\\\"};"},"limitations":[]}' : undefined);
      if (generation) { result.analysis.answer = json({ answer: { code: "return {value: 'all evidence'};" }, limitations: [] }); result.analysis.attempts[0].text = result.analysis.answer; }
      options.mutate?.(result, { calls, generation, args });
      time += options.extraElapsed?.({ calls, generation }) ?? 0;
      await args.save("native-events.sse", "synthetic native observer fixture; no provider called");
      await args.save("session.json", json({ synthetic: true })); await args.save("sdk-spans.json", json(result.analysis.attempts));
      return result;
    },
    replay: async (args: Data) => { replays++; time += 40; const result = supervised(); options.replayMutate?.(result, { replays, args }); refreshDelivery(result); options.transportMutate?.(result); return result; },
  });
  return { ...setup, rows, saved, starts, timeouts, calls, replays, report: studySummary(setup.manifest, rows) };
}

test("Code Mode study fixes four original cases, 24 workflows and 32 fresh requests with reversed second-trial order", async () => {
  const p = await plan(); assert.equal(p.workflows.length, 24); assert.equal(p.phases.length, 32); assert.equal(p.cases.length, 4);
  assert.deepEqual(p.cases.map((entry: Data) => entry.id), CASE_IDS); assert(p.workflows.every((row: Data) => row.reused === false));
  for (const id of CASE_IDS) {
    const one = p.workflows.filter((row: Data) => row.case === id && row.trial === 1).map((row: Data) => row.condition);
    const two = p.workflows.filter((row: Data) => row.case === id && row.trial === 2).map((row: Data) => row.condition);
    assert.deepEqual(two, [...one].reverse()); assert.deepEqual([...one].sort(), ["codemode", "lean", "native"]);
  }
  assert.equal(p.phases.filter((row: Data) => row.kind === "generation").length, 8); assert.equal(p.phases.filter((row: Data) => row.kind === "final").length, 24);
  for (const phase of p.phases) {
    const text = p.prompts.get(phase.prompt.file).toString(), entry = p.corpus.find((item: Data) => item.id === phase.case);
    assert(text.includes(entry.question)); assert(text.includes(JSON.stringify(entry.call))); assert.equal(entry.call.name, "copy_message");
    assert(!text.includes("kafka_copy_message"));
    if (phase.kind === "generation") { assert(text.includes(json(descriptor))); assert(!text.includes(entry.original)); assert(!text.includes(entry.expected.criticalInterpretation)); }
    if (phase.dynamic) { assert(text.includes("{{GENERATION_JSON}}")); assert(text.includes("{{EXECUTION_JSON}}")); }
  }
  assert.equal(p.manifest.system, SYSTEM); assert.equal(p.manifest.cap.minimumSubmissionIntervalMilliseconds, 10000);
  const final = finalPrompt(p.corpus[0], { valid: true, code: "return '{{EXECUTION_JSON}}';" }, { output: "exact" });
  assert(final.includes("return '{{EXECUTION_JSON}}';"), "Placeholders in generated code are ordinary data");
  const changed = new Map(p.sources); changed.set("case-4-no-gain.txt", Buffer.from("{}")); assert.throws(() => buildCorpus(p.oracle, p.rubric, changed));
  const request = JSON.parse(changed.get("case-1-versions.request.json")!.toString()); request.name = "kafka_copy_message";
  changed.set("case-1-versions.request.json", Buffer.from(json(request))); assert.throws(() => buildCorpus(p.oracle, p.rubric, changed));
});

test("generation parsing preserves code exactly, rejects repaired JSON, and never executes length-capped output", () => {
  const valid = observed(1, json({ answer: { code: "  ```js\nreturn 1;\n```  " }, limitations: [] })).analysis;
  assert.deepEqual(parseGeneration(valid), { valid: true, code: "  ```js\nreturn 1;\n```  " }, "Official vendor normalization owns code strings; this driver changes none");
  for (const text of ["```json\n{}\n```", "{}", '{"answer":{"code":""},"limitations":[]}', '{"answer":{"code":123},"limitations":[]}',
    '{"answer":{"code":"return 1;","hint":true},"limitations":[]}', '{"answer":{"code":"return 1;"},"limitations":["hint"]}']) {
    const result = parseGeneration(observed(1, text).analysis); assert.equal(result.valid, false); assert.equal(result.rawAnswer, text);
  }
  valid.attempts[0].finishReason = "length"; assert.equal(parseGeneration(valid).error.code, "generation_length_limit"); assert.equal(finalAnswerValid(valid), false);
  valid.attempts[0].finishReason = "stop"; valid.attempts[0].failed = true;
  assert.equal(parseGeneration(valid).error.code, "generation_native_failure"); assert.equal(finalAnswerValid(valid), false);
});

test("malformed model JSON is distinct from accounting, prompt, identity and cleanup failures", () => {
  const result = observed(1, "not JSON"), a = result.analysis;
  a.structuralSuccess = false; a.problems = ["final model answer incomplete or differs from session export"];
  assert.equal(observationStatus(result).complete, true); assert.equal(parseGeneration(a).valid, false);
  const mutations = [
    (r: Data) => { r.analysis.problems.push("tools exposed to model"); }, (r: Data) => { r.analysis.problems.push("frozen user text changed or history present"); },
    (r: Data) => { r.analysis.problems.push("more than one assistant in the frozen no-history replay"); }, (r: Data) => { r.analysis.attempts[0].text = "another answer"; },
    (r: Data) => { r.analysis.accountingProblems.push("missing span"); }, (r: Data) => { r.analysis.policyViolation = true; },
    (r: Data) => { r.analysis.usage.primaryTokens++; }, (r: Data) => { r.analysis.usage.primaryTokens = null; },
    (r: Data) => { r.analysis.observedModelCalls++; }, (r: Data) => { r.nativeSessionID = "ses_foreign"; },
    (r: Data) => { r.backendReceipt.forced = true; }, (r: Data) => { r.nativeEventsStatus.termination.expected = false; },
    (r: Data) => { delete r.backendReceipt.forced; }, (r: Data) => { delete r.execution.timedOut; },
  ];
  for (const mutate of mutations) { const copy = structuredClone(result); mutate(copy); assert.equal(observationStatus(copy).complete, false); }
  a.attempts[0].finishReason = "length"; a.attempts[0].failed = true; assert.equal(observationStatus(result).complete, true);
});

test("official program boundary rejections remain costed failures, while missing runtime identity or cleanup stops", () => {
  const receipt = supervised(); receipt.execution.policyViolation = true;
  receipt.execution.reader.acceptedReads = 0; receipt.execution.reader.violations = [{ ordinal: 1, reason: "arguments differ" }];
  receipt.execution.error = { name: "Error", message: "captured reader refused the supplied arguments" };
  receipt.execution.officialExecution = { result: undefined, error: "refused", logs: ["all logs retained"] };
  const status = runtimeStatus(receipt, pins, descriptor); assert.equal(status.complete, true); assert.equal(status.executionValid, false);
  const payload = publicExecution(receipt, status, encode).value;
  assert.deepEqual(payload.officialExecution, receipt.execution.officialExecution); assert.deepEqual(payload.output, receipt.execution.output);
  assert.deepEqual(payload.boundaryFailure.violations, receipt.execution.reader.violations);
  const delivery = supervised(); delivery.execution.programDeliveryError = { name: "ProgramDeliveryError", reason: "unsupported_value", limitBytes: 262144, outcomeRetained: false, logsRetained: true, message: "Unsupported value; no shortened output was delivered" };
  const delivered = runtimeStatus(delivery, pins, descriptor); assert.equal(delivered.complete, true); assert.equal(delivered.executionValid, false);
  assert.deepEqual(publicExecution(delivery, delivered, encode).value.programDeliveryError, delivery.execution.programDeliveryError);
  for (const mutate of [
    (r: Data) => { r.process.forcedKill = true; }, (r: Data) => { r.process.cleanupComplete = false; }, (r: Data) => { r.transportError = "cycle"; },
    (r: Data) => { r.process.descendants.subreaper = false; }, (r: Data) => { r.process.descendants.remainingChildren = [123]; },
    (r: Data) => { r.process.descendants.killedPids = [123]; }, (r: Data) => { r.process.elapsedMilliseconds = 45001; },
    (r: Data) => { r.execution.runtime = { ...r.execution.runtime, bundleSha256: "bad" }; }, (r: Data) => { r.execution.lifecycle.wallTimedOut = true; },
    (r: Data) => { r.execution.reader.closed = false; },
  ]) { const copy = structuredClone(receipt); mutate(copy); assert.equal(runtimeStatus(copy, pins, descriptor).complete, false); }
});

test("fake full study includes both Code Mode request costs, exact final evidence and ten-second start spacing", async () => {
  const result = await fakeRun(); assert.equal(result.calls, 32); assert.equal(result.replays, 8); assert.equal(result.rows.length, 24);
  assert.equal(result.report.attemptedRequests, 32); assert.equal(result.report.completedWorkflows, 24);
  assert.deepEqual(result.report.primaryTotals, { native: 800, lean: 800, codemode: 1600 }); assert.equal(result.report.primaryTokens, 3200);
  assert.equal(result.report.providerRequestCount, null); assert.equal(result.report.allCriticalAnswersCorrect, null);
  assert(result.starts.slice(1).every((time: number, index: number) => time - result.starts[index]! >= 10000));
  const generationIndex = result.phases.findIndex((phase: Data) => phase.kind === "generation"); assert.equal(result.timeouts[generationIndex], 113500);
  for (const flow of result.workflows.filter((item: Data) => item.condition === "codemode")) {
    const prompt = result.saved.get(`${flow.phases[1]}/prompt.txt`)!;
    assert(prompt.includes("return {value: 'all evidence'};")); assert(prompt.includes("exact log\\n"));
    assert(!prompt.includes("synthetic-test-browser"), "Runtime versions are audit data, not model evidence");
    assert(result.saved.has(`${flow.id}/program.js`));
    for (const phase of flow.phases) for (const file of ["prompt.txt", "system.txt", "native-events.sse", "session.json", "sdk-spans.json", "result.json"]) assert(result.saved.has(`${phase}/${file}`));
  }
});

test("invalid generation and ordinary runtime errors still reach final answers, retain costs and never trigger repairs", async () => {
  let first = true;
  const result = await fakeRun({ mutate: (r: Data, { generation }: Data) => { if (generation && first) { first = false; r.analysis.answer = r.analysis.attempts[0].text = "```broken JSON```"; r.analysis.structuralSuccess = false; r.analysis.problems = ["final model answer incomplete or differs from session export"]; } },
    replayMutate: (r: Data, { replays }: Data) => { if (replays === 1) { r.execution.error = { name: "SyntaxError", message: "bad generated program" }; r.execution.policyViolation = true; r.execution.reader.acceptedReads = 0; r.execution.toolCalls = []; } } });
  assert.equal(result.calls, 32); assert.equal(result.replays, 7); assert.equal(result.report.primaryTokens, 3200); assert.equal(result.report.completedWorkflows, 24);
  assert.equal(result.report.structurallySuccessfulWorkflows, 22);
  const failed = result.rows.find((row: Data) => row.phases[0].generationValid === false)!;
  assert.equal(failed.phases[1].attempted, true); assert(result.saved.get(`${failed.phases[1].id}/prompt.txt`)!.includes("```broken JSON```"));
  assert(!result.saved.has(`${failed.id}/program.js`));
});

test("unknown cost or forced cleanup halts the matrix, keeps later phases unattempted and totals unknown", async () => {
  const result = await fakeRun({ mutate: (r: Data, { calls }: Data) => { if (calls === 3) { r.analysis.usage.primaryTokens = null; r.analysis.attempts[0].usage.primaryTokens = null; r.analysis.accountingProblems = ["missing provider usage"]; } } });
  assert.equal(result.calls, 3); assert.equal(result.replays, 0); assert.equal(result.report.knownPhysicalSubtotal, 200); assert.equal(result.report.primaryTokens, null);
  const phases = result.rows.flatMap((row: Data) => row.phases); assert.equal(phases.filter((row: Data) => row.attempted === false).length, 29);
  assert(Object.values(result.report.primaryTotals).every(value => value === null));
  const forced = await fakeRun({ replayMutate: (r: Data) => { r.process.forcedKill = true; } });
  assert.equal(forced.calls, 3); assert.equal(forced.rows.find((row: Data) => row.executionError)!.phases[1].attempted, false);
  assert.equal(forced.report.primaryTokens, null); assert.equal(forced.report.knownPhysicalSubtotal, 300);
  const badWire = await fakeRun({ transportMutate: (r: Data) => { r.execution.browserDeliveryWire = JSON.stringify(encode({ output: "changed after official delivery" })); } });
  assert.equal(badWire.calls, 3); assert.equal(badWire.report.primaryTokens, null); assert.equal(badWire.report.knownPhysicalSubtotal, 300);
});

test("a failed native SDK attempt never becomes valid code or a successful final answer despite valid stop JSON", async () => {
  let changed = false;
  const result = await fakeRun({ mutate: (r: Data, { generation }: Data) => {
    if (generation && !changed) { changed = true; r.analysis.attempts[0].failed = true; r.analysis.structuralSuccess = false; r.analysis.problems = ["final model answer incomplete or differs from session export"]; }
  } });
  assert.equal(result.calls, 32); assert.equal(result.replays, 7); assert.equal(result.report.primaryTokens, 3200);
  assert.equal(result.report.structurallySuccessfulWorkflows, 23);
  const row = result.rows.find((item: Data) => item.phases[0].generationValid === false)!;
  assert(result.saved.get(`${row.phases[1].id}/prompt.txt`)!.includes("generation_native_failure"));
});

test("known SDK attempts remain in diagnostic subtotal when a later native retry has unknown usage", async () => {
  const result = await fakeRun({ mutate: (r: Data, { calls }: Data) => {
    if (calls !== 3) return;
    const first = { ...r.analysis.attempts[0], traceId: "known-retry-trace", spanId: "known-retry-span", failed: true, finishReason: "error", usage: { primaryTokens: 20 } };
    r.analysis.attempts[0].usage.primaryTokens = null; r.analysis.attempts.unshift(first); r.analysis.observedModelCalls = 2; r.analysis.nativeRetries = 1;
    r.analysis.usage.primaryTokens = null; r.analysis.accountingProblems = ["later native retry usage unknown"];
  } });
  assert.equal(result.calls, 3); assert.equal(result.report.knownPhysicalSubtotal, 220); assert.equal(result.report.primaryTokens, null);
  const duplicate = structuredClone(result.rows); duplicate[2].phases[0].attempts.push({ ...duplicate[2].phases[0].attempts[0] });
  assert.equal(studySummary(result.manifest, duplicate).knownPhysicalSubtotal, 220, "A known SDK span is counted once diagnostically");
});

test("native generation and whole-workflow caps include cleanup, with no qualification after an overrun", async () => {
  const generation = await fakeRun({ extraElapsed: ({ calls }: Data) => calls === 3 ? 120000 : 0 });
  assert.equal(generation.calls, 3); assert.equal(generation.replays, 0); assert.equal(generation.report.primaryTokens, null);
  const failed = generation.rows.flatMap((row: Data) => row.phases).find((row: Data) => row.observationProblems?.some((problem: string) => problem.includes("cap exceeded")));
  assert(failed); assert.equal(failed.usage.primaryTokens, 100, "Known capped attempt cost remains diagnostic");
  const workflow = await fakeRun({ extraElapsed: ({ calls }: Data) => calls === 1 ? 300000 : 0 });
  assert.equal(workflow.calls, 1); assert.equal(workflow.report.completedWorkflows, 0); assert.equal(workflow.report.knownPhysicalSubtotal, 100);
});

test("summary counts all known native attempts and rejects duplicate or unplanned workflow rows", async () => {
  const r = await fakeRun({ mutate: (result: Data, { calls }: Data) => { if (calls === 1) { result.analysis.attempts.unshift({ text: "", finishReason: "error", failed: true, usage: { primaryTokens: 20 } }); result.analysis.observedModelCalls = 2; result.analysis.nativeRetries = 1; result.analysis.usage.primaryTokens = 120; } } });
  assert.equal(r.report.primaryTokens, 3220); assert.equal(r.report.observedModelCalls, 33); assert.equal(r.report.nativeRetries, 1);
  assert.throws(() => studySummary(r.manifest, [...r.rows, r.rows[0]]), /Duplicate/);
  assert.throws(() => studySummary(r.manifest, [{ id: "unplanned", phases: [] }]), /Unplanned/);
  const partial = structuredClone(r.rows); partial[0].phases[0].attempted = null; partial[0].phases[0].observedModelCalls = null; partial[0].observationComplete = false;
  assert.equal(studySummary(r.manifest, partial).attemptedRequests, null); assert.equal(studySummary(r.manifest, partial).observedModelCalls, null);
  assert.equal(studySummary(r.manifest, partial).primaryTotals.native, null);
});

test("qualification binds exact head/source tree, passed CI, complete build inventory and independently retained receipt", () => {
  const candidateSHA = "c".repeat(40), builtFiles = [{ file: "core/automatic.js", sha256: "a".repeat(64) }, { file: "profiles/auto-kafka-copy.js", sha256: "b".repeat(64) }];
  const ci = { head_sha: candidateSHA, workflow_sha: candidateSHA, status: "completed", conclusion: "success", event: "push", run_attempt: 1 };
  const report = { phase: "official-codemode-completed-receipt-qualification-v1", status: "qualified", head: candidateSHA,
    sourceTree: SOURCE_TREE, platform: "linux", modelRequests: 0, kafkaProducerCalls: 0, manualProgramsOnly: true,
    inputManifestSHA256: INPUT_MANIFEST_SHA256, descriptorSHA256: "f".repeat(64), builtFiles, treeSHA256: hash(json(builtFiles)), runtime,
    browser: { packageLockSHA256: "1".repeat(64), browserExecutableSHA256: "2".repeat(64) }, fourCompleteRoundTrips: 4, negativeControlsPassed: 9,
    deliveryControlsPassed: 5, externalPreemptionPassed: 1,
    outcomes: [...CASE_IDS.map((id: string) => ({ id, expected: "identity", passed: true, failure: null })),
      ...["changed-argument", "extra-field", "changed-tool-name", "no-read", "caught-second-read", "unknown-tool", "runtime-error", "async-timeout", "extra-proto-argument",
        "delivery-roundtrip", "delivery-undefined", "delivery-map", "delivery-sparse", "delivery-limit", "supervisor-preemption"].map(id => ({ id, expected: "synthetic-negative", passed: true, failure: null }))] };
  const receipt = { protocol: 9, status: "qualified", candidateSHA, sourceTree: SOURCE_TREE, builtFiles, treeSHA256: hash(json(builtFiles)), ci,
    ciRun: { ...ci }, replayReport: report, artifactSHA256: "d".repeat(64) };
  const p = { candidateSHA, sourceTree: SOURCE_TREE, qualificationSHA256: hash(json(receipt)), runtimeDescriptorSHA256: report.descriptorSHA256, runtime: { ...runtime, ...report.browser } };
  assert.equal(validateQualification(p, Buffer.from(json(receipt))).candidateSHA, candidateSHA);
  for (const mutate of [
    (r: Data) => { r.candidateSHA = "e".repeat(40); }, (r: Data) => { r.sourceTree = "f".repeat(40); }, (r: Data) => { r.ci.conclusion = "failure"; },
    (r: Data) => { r.ciRun.head_sha = "e".repeat(40); }, (r: Data) => { r.builtFiles.pop(); }, (r: Data) => { r.ci.workflow_sha = "f".repeat(40); },
    (r: Data) => { r.replayReport.outcomes.pop(); }, (r: Data) => { r.replayReport.outcomes[0].passed = false; }, (r: Data) => { r.replayReport.modelRequests = 1; },
    (r: Data) => { r.replayReport.negativeControlsPassed = 8; }, (r: Data) => { r.replayReport.deliveryControlsPassed = 4; }, (r: Data) => { r.replayReport.externalPreemptionPassed = 0; },
  ]) { const changed = structuredClone(receipt); mutate(changed); const bytes = Buffer.from(json(changed)); assert.throws(() => validateQualification(p, bytes), /Changed reviewed qualification/); assert.throws(() => validateQualification({ ...p, qualificationSHA256: hash(bytes) }, bytes)); }
  for (const id of ["extra-proto-argument", "delivery-roundtrip", "delivery-undefined", "delivery-map", "delivery-sparse", "delivery-limit", "supervisor-preemption"]) {
    const changed = structuredClone(receipt); changed.replayReport.outcomes = changed.replayReport.outcomes.filter((item: Data) => item.id !== id);
    const bytes = Buffer.from(json(changed)); assert.throws(() => validateQualification({ ...p, qualificationSHA256: hash(bytes) }, bytes), /Missing qualification control/);
  }
  assert.throws(() => checkedPins(Buffer.from("{}"), undefined), /Reviewed pins/);
});
