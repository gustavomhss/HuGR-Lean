// Observation qualification and complete-cost accounting do not assign semantic credit.
import assert from "node:assert/strict";
import { observationStatus as legacyStatus, finalAnswerValid } from "../utility-codemode.mjs";
import { lifecycleProblems } from "../utility-client-lifecycle.mjs";
import { validateSetupReceipt } from "../utility-codemode-v10-plan.mjs";
import { CONDITIONS } from "./plan.mjs";
export { finalAnswerValid };
const positive = value => Number.isSafeInteger(value) && value > 0;
export function observationStatus(result) {
  const status = legacyStatus(result);
  for (const key of ["execution", "exportReceipt"]) try { validateSetupReceipt(result?.[key]); }
  catch { status.problems.push(`Unproved owned native ${key} cleanup`); }
  status.problems.push(...lifecycleProblems({ backendReceipt: result?.backendReceipt, backendURL: result?.backendReceipt?.url,
    eventsStatus: result?.nativeEventsStatus, lifecycle: result?.lifecycle }));
  const identities = new Set();
  for (const attempt of result?.analysis?.attempts ?? []) {
    if (typeof attempt.traceId !== "string" || !attempt.traceId || typeof attempt.spanId !== "string" || !attempt.spanId)
      status.problems.push("Unidentified SDK attempt");
    const id = `${attempt.traceId}/${attempt.spanId}`;
    if (identities.has(id)) status.problems.push("Repeated SDK attempt identity"); identities.add(id);
    if (!Number.isSafeInteger(attempt.usage?.inputTokens) || attempt.usage.inputTokens < 0 ||
        !Number.isSafeInteger(attempt.usage?.outputTokens) || attempt.usage.outputTokens < 0 ||
        attempt.usage.inputTokens + attempt.usage.outputTokens !== attempt.usage.primaryTokens)
      status.problems.push("Unreconciled input/output SDK usage");
  }
  status.complete = status.problems.length === 0; return status;
}
export function studySummary(manifest, rows) {
  const ids = new Set(manifest.workflows.map(slot => slot.id));
  assert.equal(new Set(rows.map(row => row.id)).size, rows.length); assert(rows.every(row => ids.has(row.id)));
  const totals = {}, inputTotals = {}, outputTotals = {}, knownAttempts = new Map(), conflicts = new Set();
  const complete = row => row?.observationComplete === true && positive(row.usage?.primaryTokens);
  for (const row of rows) for (const attempt of row.attempts ?? []) {
    if (typeof attempt.traceId !== "string" || !attempt.traceId || typeof attempt.spanId !== "string" || !attempt.spanId || !positive(attempt.usage?.primaryTokens)) continue;
    const id = `${attempt.traceId}/${attempt.spanId}`, value = { input: attempt.usage.inputTokens, output: attempt.usage.outputTokens, total: attempt.usage.primaryTokens };
    if (knownAttempts.has(id) && JSON.stringify(knownAttempts.get(id)) !== JSON.stringify(value)) conflicts.add(id);
    else knownAttempts.set(id, value);
  }
  for (const id of conflicts) knownAttempts.delete(id);
  for (const condition of CONDITIONS) {
    const selected = manifest.workflows.filter(item => item.condition === condition).map(item => rows.find(row => row.id === item.id));
    const valid = selected.length === 8 && selected.every(complete) && conflicts.size === 0;
    totals[condition] = valid ? selected.reduce((sum, row) => sum + row.usage.primaryTokens, 0) : null;
    for (const [name, output] of [["inputTokens", inputTotals], ["outputTokens", outputTotals]])
      output[condition] = valid ? selected.reduce((sum, row) => sum + row.attempts.reduce((n, attempt) => n + attempt.usage[name], 0), 0) : null;
  }
  const count = key => rows.some(row => row.attempted == null || row.attempted && !Number.isSafeInteger(row[key])) ? null :
    rows.reduce((sum, row) => sum + (row.attempted ? row[key] : 0), 0);
  const ratio = (numerator, denominator) => positive(totals[denominator]) && totals[numerator] !== null ? 1 - totals[numerator] / totals[denominator] : null;
  const difference = (left, right) => totals[left] !== null && totals[right] !== null ? totals[left] - totals[right] : null;
  const nativeContractDifference = difference("native-explicit", "native-current"), leanContractDifference = difference("lean-explicit", "lean-current");
  return { protocol: 11, status: rows.length === 32 && rows.every(complete) ? "completed; independent semantic grading required" : "incomplete; remaining submissions blocked",
    plannedWorkflows: 32, plannedFreshRequests: 32, plannedFinalAnswers: 32,
    attemptedRequests: rows.length !== 32 || rows.some(row => row.attempted == null) ? null : rows.filter(row => row.attempted).length,
    knownAttemptedRequests: rows.filter(row => row.attempted === true).length, observedModelCalls: count("observedModelCalls"), nativeRetries: count("nativeRetries"),
    providerRequestCount: null, primaryTotals: totals, inputTotals, outputTotals,
    primaryTokens: Object.values(totals).every(positive) ? Object.values(totals).reduce((a, b) => a + b, 0) : null,
    knownPhysicalSubtotal: [...knownAttempts.values()].reduce((sum, item) => sum + item.total, 0),
    knownInputTokenSubtotal: [...knownAttempts.values()].reduce((sum, item) => sum + (Number.isSafeInteger(item.input) && item.input >= 0 ? item.input : 0), 0),
    knownOutputTokenSubtotal: [...knownAttempts.values()].reduce((sum, item) => sum + (Number.isSafeInteger(item.output) && item.output >= 0 ? item.output : 0), 0),
    conflictingAttemptIdentities: [...conflicts], completedWorkflows: rows.filter(complete).length,
    structurallySuccessfulWorkflows: rows.filter(row => complete(row) && row.finalAnswerValid).length,
    reductionLeanVsNative: { current: ratio("lean-current", "native-current"), explicit: ratio("lean-explicit", "native-explicit") },
    contractTokenDifference: { native: nativeContractDifference, lean: leanContractDifference,
      interaction: nativeContractDifference !== null && leanContractDifference !== null ? leanContractDifference - nativeContractDifference : null },
    allCriticalAnswersCorrect: null, taskCredit: null, promotion: "HOLD pending independent semantic grading",
    limitation: "Full SDK input/output costs include the system contract, final answer and every observed native attempt. Unqualified totals stay unknown; known unique attempt costs remain. Native submission counts do not establish provider HTTP counts or independent billing." };
}
