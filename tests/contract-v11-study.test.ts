import assert from "node:assert/strict";
import test from "node:test";
// @ts-expect-error Research helpers do not ship declarations.
import { CONDITIONS, SYSTEM_HASHES, CONTRACT_SHA256, CONTROLS, matrixSlots, hash, readContracts, checkedContracts, validateMatrix, buildCorpus, artifact, checkedPublicEndpoints } from "../scripts/observed-output/contract-v11/plan.mjs";
// @ts-expect-error Research helpers do not ship declarations.
import { executeStudy, observationStatus, studySummary, stoppedRows } from "../scripts/observed-output/contract-v11/runner.mjs";
// @ts-expect-error Research helpers do not ship declarations.
import { deliveredMessages } from "../scripts/observed-output/contract-v11/qualification-checks.mjs";
import { fakeRun, observed, force, plan, type Data } from "./contract-v11-fixtures.js";
import { readFile } from "node:fs/promises";

test("P11 exact prospective strings, four-way Latin order and one final call per fresh slot", async () => {
  const { manifest, fixed } = await plan(), { contractBytes, systems } = await readContracts();
  checkedContracts(contractBytes, systems); assert.equal(hash(contractBytes), CONTRACT_SHA256);
  assert.equal(manifest.workflows.length, 32); assert.equal(new Set(manifest.workflows.map((slot: Data) => slot.id)).size, 32);
  const orders = [[0, 1, 2, 3], [1, 2, 3, 0], [2, 3, 0, 1], [3, 0, 1, 2], [3, 2, 1, 0], [0, 3, 2, 1], [1, 0, 3, 2], [2, 1, 0, 3]];
  for (let group = 0; group < 8; group++) assert.deepEqual(matrixSlots().slice(group * 4, group * 4 + 4).map((slot: Data) => slot.condition), orders[group]!.map(index => CONDITIONS[index]));
  for (const condition of CONDITIONS) assert.equal(manifest.workflows.filter((slot: Data) => slot.condition === condition).length, 8);
  for (const slot of manifest.workflows) {
    const text = fixed.prompts.get(slot.prompt.file).toString(); assert(!text.includes("GOLD")); assert.equal(slot.kind, "final");
    assert.equal(slot.systemSHA256, SYSTEM_HASHES[slot.contract]);
    assert.equal(manifest.configs[slot.contract].agent["utility-replay"].prompt, systems[slot.contract]);
  }
  assert.throws(() => checkedContracts(contractBytes, { ...systems, explicit: systems.current }));
  const swapped = structuredClone(manifest); swapped.workflows.reverse(); assert.throws(() => validateMatrix(swapped));
  const config = structuredClone(manifest); config.configs.current.agent["utility-replay"].prompt = systems.explicit;
  assert.throws(() => validateMatrix(config), /Actual native config/);
});
test("P11 complete matrix delivers actual per-condition configuration and inclusive full cost", async () => {
  const run = await fakeRun(); assert.equal(run.calls, 32); assert.equal(run.guards, 32);
  assert.equal(run.report.primaryTokens, 1568); assert.equal(run.report.knownPhysicalSubtotal, 1568);
  assert.equal(run.report.knownInputTokenSubtotal, 1344); assert.equal(run.report.knownOutputTokenSubtotal, 224);
  assert.equal(run.report.observedModelCalls, 32); assert.equal(run.report.providerRequestCount, null);
  assert.deepEqual(run.report.primaryTotals, Object.fromEntries(CONDITIONS.map((condition: string) => [condition, 392])));
  for (const [index, entry] of run.delivered.entries()) {
    assert.equal(entry.system, run.manifest.systems[entry.slot.contract]); assert.equal(entry.context.config.agent["utility-replay"].prompt, entry.system);
    assert(!entry.user.includes("GOLD")); assert(entry.timeout <= 290000);
    if (index) assert(entry.start - run.delivered[index - 1]!.start >= 10000);
  }
  for (const pair of run.manifest.workflows.filter((slot: Data) => slot.condition === "native-current")) {
    const other = run.manifest.workflows.find((slot: Data) => slot.case === pair.case && slot.trial === pair.trial && slot.condition === "native-explicit");
    assert.equal(run.fixed.prompts.get(pair.prompt.file).toString(), run.fixed.prompts.get(other.prompt.file).toString());
  }
});
test("malformed semantic final remains charged and does not stop qualified observation", async () => {
  const run = await fakeRun((result, _slot, calls) => {
    if (calls !== 2) return; result.analysis.answer = result.analysis.attempts[0].text = '{"answer":';
    result.analysis.problems = ["final model answer incomplete or differs from session export"]; result.analysis.structuralSuccess = false;
  });
  assert.equal(run.calls, 32); assert.equal(run.rows[1].observationComplete, true); assert.equal(run.rows[1].finalAnswerValid, false);
  assert.equal(run.report.primaryTokens, 1568); assert.equal(run.report.structurallySuccessfulWorkflows, 31);
});
test("forced cleanup retains known cost and blocks every remaining native slot", async () => {
  const run = await fakeRun((result, _slot, calls) => { if (calls === 1) force(result); });
  assert.equal(run.calls, 1); assert.equal(run.guards, 1); assert.equal(run.rows.length, 32);
  assert.equal(run.rows[0].attempted, true); assert.equal(run.rows[0].observationComplete, false); assert.equal(run.rows[0].attempts[0].usage.primaryTokens, 49);
  assert(run.rows.slice(1).every((row: Data) => row.attempted === false));
  assert.equal(run.report.primaryTokens, null); assert.equal(run.report.knownPhysicalSubtotal, 49);
  assert.deepEqual(run.report.primaryTotals, Object.fromEntries(CONDITIONS.map((condition: string) => [condition, null])));
});
test("unknown accounting, wrong route, reused identity and incomplete cleanup stop later submissions", async () => {
  const mutations = [
    (r: Data) => { r.analysis.usage.primaryTokens = null; }, (r: Data) => { r.analysis.policyViolation = true; },
    (r: Data) => { r.analysis.attempts[0].usage.inputTokens++; }, (r: Data) => { r.analysis.attempts[0].spanId = null; },
    (r: Data) => { r.exportReceipt.cleanupComplete = false; }, (r: Data) => { r.backendReceipt.remainingChildren = [123]; },
    (r: Data) => { r.execution.supervisor.inheritedPipesForced = true; }, (r: Data) => { r.lifecycle.errors = ["forced receiver"]; },
  ];
  for (const mutate of mutations) {
    const run = await fakeRun((result, _slot, calls) => { if (calls === 1) mutate(result); }); assert.equal(run.calls, 1); assert.equal(run.report.primaryTokens, null);
  }
  const repeated = await fakeRun((result, _slot, calls) => { if (calls === 2) { result.nativeSessionID = result.analysis.sessionID = "ses_v11test1"; } });
  assert.equal(repeated.calls, 2); assert.equal(repeated.rows[1].observationComplete, false);
});
test("configuration, dependency or frozen-file preflight failure prevents the first submission", async () => {
  const run = await fakeRun(undefined, async () => { throw new Error("Changed native system or dependency tree"); });
  assert.equal(run.calls, 0); assert.equal(run.guards, 1); assert.equal(run.report.knownPhysicalSubtotal, 0); assert.equal(run.rows.length, 32);
  assert(run.rows.every((row: Data) => row.attempted === false));
  const { manifest } = await plan(); await assert.rejects(() => executeStudy({ manifest }), /guard is mandatory/);
  const missing = stoppedRows(manifest); assert.equal(missing.length, 32); assert(missing.every((row: Data) => row.attempted === false));
});
test("whole workflow cap includes cleanup and persistence while retaining independently known cost", async () => {
  const { manifest, fixed } = await plan();
  for (const overrun of ["observer", "persistence"]) {
    let time = 0, calls = 0;
    const rows = await executeStudy({ manifest, now: () => time, sleep: async (ms: number) => { time += ms; }, beforeSubmission: async () => ({}),
      loadPrompt: async (slot: Data) => fixed.prompts.get(slot.prompt.file).toString(),
      save: async (name: string) => { if (overrun === "persistence" && name.endsWith("/result.json") && calls === 1) time += 300001; },
      observe: async () => { calls++; if (overrun === "observer") time += 300001; return observed(calls); } });
    assert.equal(calls, 1); assert.equal(rows[0].observationComplete, false); assert(rows.slice(1).every((row: Data) => row.attempted === false));
    const report = studySummary(manifest, rows); assert.equal(report.primaryTokens, null); assert.equal(report.knownPhysicalSubtotal, 49);
  }
});
test("access interruption and unknown native entry preserve all planned unattempted slots without retry", async () => {
  const { manifest, fixed } = await plan();
  for (const action of ["access", "throw", "interrupted"]) {
    const stop = new AbortController(); if (action === "interrupted") stop.abort(); let calls = 0;
    const rows = await executeStudy({ manifest, signal: stop.signal, beforeSubmission: async () => ({}),
      loadPrompt: async (slot: Data) => fixed.prompts.get(slot.prompt.file).toString(), save: async () => {},
      observe: async (args: Data) => { calls++; if (action === "throw") throw new Error("Transport lost after entry"); args.onAccessBlock(); return observed(calls); } });
    assert.equal(calls, action === "interrupted" ? 0 : 1); assert.equal(rows.length, 32);
    assert(rows.slice(1).every((row: Data) => row.attempted === false));
    if (action === "throw") assert.equal(studySummary(manifest, rows).attemptedRequests, null);
  }
});
test("actual native request must contain selected system and cannot leak explicit contract into current", async () => {
  const { systems } = await readContracts(), user = "Synthetic question only";
  for (const system of Object.values(systems) as string[]) assert.equal(deliveredMessages([{ role: "system", content: system }, { role: "user", content: user }], user, system, systems).systemSHA256, hash(system));
  assert.throws(() => deliveredMessages([{ role: "system", content: systems.current }, { role: "user", content: user }], user, systems.explicit, systems));
  assert.throws(() => deliveredMessages([{ role: "system", content: systems.explicit }, { role: "user", content: user }], user, systems.current, systems));
  assert.throws(() => deliveredMessages([{ role: "system", content: systems.current }, { role: "user", content: user }, { role: "assistant", content: "history" }], user, systems.current, systems));
});
test("known attempts deduplicate by actual span identity; inconsistent observations remain unknown", async () => {
  const run = await fakeRun(); const rows = structuredClone(run.rows);
  rows[1].attempts = structuredClone(rows[0].attempts); rows[1].observationComplete = false;
  assert.equal(studySummary(run.manifest, rows).knownPhysicalSubtotal, 31 * 49);
  rows[1].attempts[0].usage.primaryTokens = 50; const report = studySummary(run.manifest, rows);
  assert.equal(report.knownPhysicalSubtotal, 30 * 49); assert.equal(report.conflictingAttemptIdentities.length, 1); assert.equal(report.primaryTokens, null);
  const r = observed(1); assert.equal(observationStatus(r).complete, true);
});
test("native corpus verifies bytes, request/RPC boundaries and preserved present-null structure", async () => {
  const { corpus } = await plan(), sources = new Map<string, Buffer>(), cases = corpus.map((entry: Data) => {
    const original = '{"synthetic":true,"current":null}';
    const captured: [string, string][] = [["request.json", JSON.stringify(entry.call)], ["rpc.json", JSON.stringify({ result: { content: [{ type: "text", text: original }], structuredContent: JSON.parse(original) } })], ["txt", original]];
    for (const [suffix, value] of captured) sources.set(`${entry.id}.${suffix}`, Buffer.from(value));
    return { id: entry.id, question: entry.question, criticalRubric: entry.critical, oracleExpectedFacts: entry.expected,
      requestFile: `${entry.id}.request.json`, rpcFile: `${entry.id}.rpc.json`, textFile: `${entry.id}.txt` };
  });
  const manifest = { schema: "contract-v11-native-corpus-1", contractSHA256: CONTRACT_SHA256, metadata: { syntheticOnly: true }, cases,
    files: [...sources].map(([file, bytes]) => artifact(file, bytes)) };
  assert.equal(buildCorpus(manifest, sources).length, 4);
  const wrong = new Map(sources); wrong.set(cases[0].textFile, Buffer.from('{"synthetic":true}')); assert.throws(() => buildCorpus(manifest, wrong));
});
test("fresh public endpoint snapshot is read-only metadata and validates free Nvidia route", async () => {
  const base = new URL("../fixtures/observed-output/contract-v11/planning/", import.meta.url);
  const bytes = await readFile(new URL("model-endpoints.json", base)), receipt = await readFile(new URL("model-endpoints-source.json", base));
  assert.doesNotThrow(() => checkedPublicEndpoints(bytes, receipt));
  const changed = JSON.parse(bytes.toString()); changed.data.endpoints[0].pricing.prompt = "1";
  const replacement = Buffer.from(JSON.stringify(changed)), revised = { ...JSON.parse(receipt.toString()), bytes: replacement.length, sha256: hash(replacement) };
  assert.throws(() => checkedPublicEndpoints(replacement, Buffer.from(JSON.stringify(revised))), /not free/);
});
