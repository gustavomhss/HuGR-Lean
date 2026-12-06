// Synthetic receipts must prove delivery, accounting and cleanup, not only counters.
import assert from "node:assert/strict";
import { validateNativeDependencyReceipt } from "../utility-client-dependencies.mjs";
import { CLIENT, LIFECYCLE, SYSTEM_HASHES, hash, validateSetupReceipt } from "./plan.mjs";
import { observationStatus, finalAnswerValid, studySummary } from "./accounting.mjs";
export const CONTROL_CASES = [
  { id: "normal-current", mode: "normal", contract: "current" },
  { id: "normal-explicit", mode: "normal", contract: "explicit" },
  { id: "malformed-explicit", mode: "malformed", contract: "explicit" },
  { id: "forced-current", mode: "forced", contract: "current" },
];
const content = message => typeof message.content === "string" ? message.content :
  Array.isArray(message.content) && message.content.every(part => part.type === "text" && typeof part.text === "string") ? message.content.map(part => part.text).join("") : null;
export function deliveredMessages(messages, user, system, variants) {
  assert(Array.isArray(messages)); assert(messages.every(message => ["user", "system"].includes(message.role)), "Unexpected model history/tool role");
  const users = messages.filter(message => message.role === "user"), systems = messages.filter(message => message.role === "system").map(content);
  assert.equal(users.length, 1); assert.equal(content(users[0]), user, "Native request differs from frozen user text");
  assert(systems.length && systems.every(text => typeof text === "string"));
  assert(systems.some(text => text.includes(system)), "Actual native system lacks the selected contract");
  assert(!systems.some(text => text.includes("Instructions from:")), "External instructions entered native prompt");
  if (system === variants.current) assert(!systems.some(text => text.includes(variants.explicit)), "Explicit contract leaked into current arm");
  return { userSHA256: hash(user), systemSHA256: hash(system), deliveredSystemStrings: systems.map(text => ({ bytes: Buffer.byteLength(text), sha256: hash(text) })) };
}
export function checkOwnership(receipt) {
  assert.equal(receipt.mechanism, "linux-prctl-child-subreaper"); assert.equal(receipt.subreaper, true);
  assert.equal(receipt.workerReturnCode, 0); assert.equal(receipt.timedOut, false); assert.equal(receipt.requestedSignal, null);
  assert.equal(receipt.capMilliseconds, 75000); assert(receipt.elapsedMilliseconds >= 0 && receipt.elapsedMilliseconds <= 75000);
  assert.equal(receipt.cleanupComplete, true); assert.deepEqual(receipt.remainingChildren, []); assert.deepEqual(receipt.killedPids, []);
}
export function checkControl(item, report, ownership) {
  checkOwnership(ownership); assert.equal(report.schema, "contract-v11-native-control-1");
  assert.equal(report.mode, item.mode); assert.equal(report.contract, item.contract); assert.equal(report.binarySHA256, CLIENT.binarySHA256);
  assert.deepEqual(report.lifecycle, LIFECYCLE); assert.equal(report.requests, 1); assert.deepEqual(report.failures, []); assert.equal(report.error, undefined);
  assert.equal(report.systemSHA256, SYSTEM_HASHES[item.contract]); assert.equal(hash(report.system), SYSTEM_HASHES[item.contract]);
  assert.equal(report.promptSHA256, hash(report.user));
  assert.equal(hash(report.variants.current), SYSTEM_HASHES.current); assert.equal(hash(report.variants.explicit), SYSTEM_HASHES.explicit);
  assert.deepEqual(report.delivery, deliveredMessages(report.requestMessages, report.user, report.system, report.variants));
  assert.equal(report.deliveredPromptMatches, true); assert.equal(report.deliveredSystemMatches, true);
  const prepared = validateNativeDependencyReceipt(report.nativeDependencies?.preparation, { stage: "prepared" });
  const checked = validateNativeDependencyReceipt(report.nativeDependencies?.beforeBackend, { stage: "before-backend" });
  assert.equal(prepared.directory, checked.directory); assert.equal(prepared.sourceDirectory, checked.sourceDirectory);
  assert.deepEqual(prepared.isolation, checked.isolation); assert(Date.parse(prepared.validatedAt) <= Date.parse(checked.validatedAt));
  assert(Date.parse(checked.validatedAt) <= Date.parse(report.observed.backendReceipt.readyAt));
  assert.equal(report.knownPhysicalSubtotal, 49); assert.equal(report.observed.analysis.observedModelCalls, 1);
  assert.equal(report.observed.analysis.attempts.length, 1); const attempt = report.observed.analysis.attempts[0];
  assert.equal(attempt.usage.inputTokens, 42); assert.equal(attempt.usage.outputTokens, 7); assert.equal(attempt.usage.primaryTokens, 49);
  assert.equal(attempt.reportedCost, 0); assert.equal(attempt.responseModel, "offline-fixture-response"); assert.equal(attempt.responseProvider, "Offline fixture provider");
  assert.equal(report.remainingProcessGroupObserved, false); assert.deepEqual(report.remainingOwnedIdentities, []);
  validateSetupReceipt(report.observed.execution); validateSetupReceipt(report.observed.exportReceipt);
  assert.deepEqual(report.observation, observationStatus(report.observed)); assert.equal(report.finalAnswerValid, finalAnswerValid(report.observed.analysis));
  if (item.mode === "forced") {
    assert.equal(report.observation.complete, false); assert.equal(report.nextSubmissionBlocked, true);
    assert.equal(report.observed.backendReceipt.forced, true); assert.equal(report.observed.backendReceipt.signal, "SIGKILL");
    assert.equal(report.observed.backendReceipt.cleanupComplete, true); assert.equal(report.observed.backendReceipt.shutdownGraceMilliseconds, 5000);
    assert.equal(report.forcedControl.ownershipRechecked, true); assert.equal(report.forcedControl.productionObserverFaultHook, false);
    const matrix = report.matrixControl;
    assert.equal(matrix.invocations, 1); assert.equal(matrix.nativeDependencyGuards, 1); assert.equal(matrix.rows.length, 32);
    assert.equal(matrix.rows[0].attempted, true); assert.equal(matrix.rows[0].observationComplete, false);
    assert.deepEqual(matrix.rows[0].attempts, report.observed.analysis.attempts); assert.equal(matrix.rows[0].usage.primaryTokens, null);
    assert(matrix.rows.slice(1).every(row => row.attempted === false && row.observationComplete === false && row.usage.primaryTokens === null));
    assert.deepEqual(matrix.summary, studySummary(matrix.manifest, matrix.rows)); assert.equal(matrix.summary.knownPhysicalSubtotal, 49);
    assert.equal(matrix.summary.primaryTokens, null); assert.equal(matrix.summary.providerRequestCount, null);
  } else {
    assert.equal(report.observation.complete, true); assert.equal(report.finalAnswerValid, item.mode === "normal");
    assert.equal(report.observed.backendReceipt.forced, false); assert.equal(report.observed.analysis.usage.primaryTokens, 49);
  }
}
