import assert from "node:assert/strict";
// @ts-expect-error Research helpers do not ship declarations.
import { CASE_IDS, CONTROLS, readContracts, studyPlan } from "../scripts/observed-output/contract-v11/plan.mjs";
// @ts-expect-error Research helpers do not ship declarations.
import { executeStudy, studySummary } from "../scripts/observed-output/contract-v11/runner.mjs";
export type Data = Record<string, any>;
export async function plan() {
  const { systems } = await readContracts();
  const corpus = CASE_IDS.map((id: string, index: number) => ({ id, question: `Which returned occurrence is present in synthetic case ${index}?`,
    call: { name: "copy_message", arguments: { confirm: false, items: [{ source_topic: `synthetic-${index}`, source_partition: 1, source_offset: "0", destination_topic: "synthetic-target" }] } },
    original: `{"synthetic":true,"case":${index},"occurrences":[0,1]}`, critical: ["GOLD RUBRIC MUST NEVER REACH MODEL"],
    expected: { secretGold: "GOLD FACTS MUST NEVER REACH MODEL" }, expectedReduction: index !== 3 }));
  const views = new Map(corpus.map((entry: Data, index: number) => [entry.id, Buffer.from(index === 3 ? entry.original : `synthetic compact case ${index}`)]));
  const fixed = studyPlan(corpus, views, systems); return { corpus, views, fixed, manifest: { ...CONTROLS, ...fixed } };
}
export function processReceipt(pid = 101): Data {
  return { spawned: true, exitCode: 0, signal: null, timedOut: false, truncated: false, forced: false, requestedSignal: null,
    mechanism: "linux-prctl-child-subreaper", subreaper: true, cleanupComplete: true, remainingProcessGroupObserved: false,
    remainingChildren: [], killedPids: [], pid, supervisorPID: pid - 1, worker: { pid, ppid: pid - 1, pgid: pid, starttime: "123456" },
    supervisor: { pid: pid - 1, exitCode: 0, signal: null, inheritedPipesForced: false }, shutdownGraceMilliseconds: 1500 };
}
export function observed(id: number, answer = '{"answer":{"synthetic":true},"limitations":[]}', cost = 49): Data {
  return { attempted: true, evidenceReadyAt: "2026-12-06T21:40:00.000Z", nativeSessionID: `ses_v11test${id}`,
    execution: processReceipt(101 + id * 30), exportReceipt: processReceipt(111 + id * 30),
    backendReceipt: { ...processReceipt(121 + id * 30), cleanupRequested: true, requestedSignal: 15, shutdownGraceMilliseconds: 5000,
      url: "http://127.0.0.1:12345", exitCode: null, signal: "SIGTERM", readyAt: "2026-12-06T21:40:00.000Z",
      terminationRequestedAt: "2026-12-06T21:40:00.000Z", closedAt: "2026-12-06T21:40:00.000Z" },
    nativeEventsStatus: { ready: true, ended: true, intentionalClose: true, termination: { expected: true, frameComplete: true }, errors: [] },
    lifecycle: { version: CONTROLS.lifecycle.version, errors: [], ...Object.fromEntries(["eventsCloseRequestedAt", "eventsClosedAt", "backendCloseRequestedAt",
      "backendClosedAt", "receiverCloseRequestedAt", "receiverClosedAt"].map(key => [key, "2026-12-06T21:40:00.000Z"])) },
    analysis: { sessionID: `ses_v11test${id}`, structuralSuccess: true, policyViolation: false, problems: [], accountingProblems: [],
      attempts: [{ traceId: `v11-trace-${id}`, spanId: `v11-span-${id}`, text: answer, finishReason: "stop", failed: false,
        responseModel: "offline-fixture-response", responseProvider: "Offline fixture provider", reportedCost: 0,
        usage: { inputTokens: cost - 7, outputTokens: 7, primaryTokens: cost } }],
      observedModelCalls: 1, nativeRetries: 0, usage: { primaryTokens: cost }, answer } };
}
export function force(result: Data) {
  result.backendReceipt.forced = true; result.backendReceipt.signal = "SIGKILL";
  result.analysis.usage.primaryTokens = null; result.analysis.structuralSuccess = false;
  result.analysis.problems = result.analysis.accountingProblems = ["native backend cleanup failed or exceeded its bound"];
}
export async function fakeRun(mutate?: (result: Data, slot: Data, calls: number) => void, guard?: (args: Data) => Promise<void>) {
  const setup = await plan(), saved = new Map<string, string>(), delivered: Data[] = []; let time = 0, calls = 0, guards = 0;
  const rows = await executeStudy({ manifest: setup.manifest, now: () => time, sleep: async (ms: number) => { time += ms; },
    save: async (name: string, bytes: string | Buffer) => { assert(!saved.has(name), "No overwrites or repair"); saved.set(name, bytes.toString()); },
    loadPrompt: async (slot: Data) => setup.fixed.prompts.get(slot.prompt.file).toString(),
    beforeSubmission: async (args: Data) => { guards++; await guard?.(args); return { config: args.config }; },
    observe: async (args: Data) => {
      calls++; delivered.push({ slot: args.slot, user: args.user, system: args.system, context: args.context, start: time, timeout: args.timeout }); time += 25;
      const result = observed(calls); mutate?.(result, args.slot, calls); await args.save("synthetic-raw.json", JSON.stringify(result)); return result;
    } });
  return { ...setup, rows, saved, delivered, calls, guards, report: studySummary(setup.manifest, rows) };
}
