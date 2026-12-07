#!/usr/bin/env node
// Donor: HuGR-Lean, scripts/observed-output/contract-v11/runner.mjs at
// 3ca6ca31fd295cd8d313da84e31062392cf8b7be (MIT; repository LICENSE).
// Changes: explicit P13 modes, fixed two-control qualification, mandatory finalization and prospective failure gates.
// Historical ordering, limits, STOP and unknown accounting are preserved. No external access on import.
import assert from "node:assert/strict";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { setTimeout as delay } from "node:timers/promises";
import { CONTROLS, hash, json, selectedSlots, CAMPAIGN_ID, P13_POLICY, validateMatrix } from "./plan.mjs";
import { validateCurrentNode } from "../contract-v11/plan.mjs";
import { observationStatus, finalAnswerValid, studySummary } from "../contract-v11/accounting.mjs";
import { stoppedRows } from "../contract-v11/runner.mjs";
export { stoppedRows };
export async function executeStudy({ manifest, mode = "real", loadPrompt, observe, beforeSubmission, finalizeSlot, save, signal,
  now = () => performance.now(), sleep = (ms, signal) => delay(ms, undefined, { signal }) }) {
  const slots = selectedSlots(manifest, mode);
  for (const fn of [beforeSubmission, finalizeSlot, observe]) assert.equal(typeof fn, "function", "Configuration, observation and finalization guards are mandatory");
  const rows = [], sessions = new Set(), attempts = new Set(); let blocked = false, lastFinished, submissions = 0;
  try {
    for (const slot of slots) {
      const started = now(), deadline = started + CONTROLS.cap.workflowMilliseconds;
      let row = { id: slot.id, attempted: false, observationComplete: false, finalAnswerValid: false, usage: { primaryTokens: null } };
      rows.push(row); let result, context, entered = false, preparationEntered = false, failure;
      const finalizationProblems = [];
      if (blocked || signal?.aborted) row.error = "not attempted after observation, accounting, route, cleanup, freeze, resource or interruption stop";
      else {
        try {
          await validateCurrentNode(manifest.nodeRuntime);
          if (lastFinished !== undefined) {
            const wait = CONTROLS.cap.minimumSubmissionIntervalMilliseconds - (now() - lastFinished);
            if (wait > 0) { assert(wait < deadline - now(), "Workflow cap exhausted before scheduled submission"); await sleep(Math.ceil(wait), signal); }
          }
          assert(!signal?.aborted, "Study interrupted"); assert(submissions < P13_POLICY.plannedSlots, "Native submission budget exhausted");
          const user = await loadPrompt(slot), system = manifest.systems[slot.contract];
          assert.equal(hash(user), slot.prompt.sha256, "Changed frozen user prompt"); assert.equal(hash(system), slot.systemSHA256, "Changed frozen system prompt");
          await save(`${slot.id}/prompt.txt`, user); await save(`${slot.id}/system.txt`, system);
          preparationEntered = true;
          context = await beforeSubmission({ slot, user, system, config: manifest.configs[slot.contract], deadline });
          assert(!signal?.aborted, "Study interrupted before native submission");
          const timeout = Math.floor(deadline - now() - CONTROLS.cap.observerCleanupReserveMilliseconds);
          assert(timeout > 0, "Workflow cap lacks full native cleanup reserve");
          const phaseStop = new AbortController(), timer = setTimeout(() => phaseStop.abort(), timeout);
          entered = true; submissions++; row.startedAt = new Date().toISOString();
          try {
            result = await observe({ slot, context, user, system, timeout, signal: AbortSignal.any([phaseStop.signal, signal].filter(Boolean)),
              onAccessBlock: () => { blocked = true; }, save: (name, bytes) => save(`${slot.id}/${name}`, bytes) });
          } finally { clearTimeout(timer); }
        } catch (error) { failure = error; }
        finally {
          if (preparationEntered) {
            try {
              const proof = await finalizeSlot({ slot, context, result, failure });
              assert(proof && Array.isArray(proof.problems), "Missing prospective finalization receipt");
              finalizationProblems.push(...proof.problems);
            } catch (error) { finalizationProblems.push(`Prospective evidence finalization failed: ${error.message}`); }
          }
          if (entered) lastFinished = now();
        }
        if (result) {
          const status = observationStatus(result);
          status.problems.push(...finalizationProblems, ...(result.prospectiveProblems ?? []));
          if (now() > deadline) status.problems.push("Workflow cap exceeded including native cleanup and resource finalization");
          if (sessions.has(result.nativeSessionID)) status.problems.push("Native session reused"); sessions.add(result.nativeSessionID);
          for (const attempt of result.analysis?.attempts ?? []) {
            const key = `${attempt.traceId}/${attempt.spanId}`;
            if (attempts.has(key)) status.problems.push("SDK attempt identity reused across submissions"); attempts.add(key);
          }
          status.complete = status.problems.length === 0 && !blocked && !failure;
          row = { ...row, ...result.analysis, attempted: result.attempted, nativeSessionID: result.nativeSessionID,
            observationComplete: status.complete, observationProblems: status.problems, error: failure?.message ?? result.error,
            finalAnswerValid: finalAnswerValid(result.analysis ?? {}), prospective: result.prospective ?? null };
          rows[rows.length - 1] = row;
          if (!status.complete) blocked = true;
        } else {
          if (entered) row.attempted = null;
          row.error = failure?.message ?? "Native observation did not return a result";
          row.observationProblems = finalizationProblems; blocked = true;
        }
      }
      row.elapsedMilliseconds = now() - started;
      if (now() > deadline) { row.observationComplete = false; row.error ??= "Workflow cap exceeded before result persistence"; blocked = true; }
      await save(`${slot.id}/result.json`, json(row));
      if (now() > deadline) {
        row.observationComplete = false; blocked = true;
        await save(`${slot.id}/workflow-cap.json`, json({ exceeded: true, elapsedMilliseconds: now() - started, includesEvidencePersistence: true }));
      }
    }
  } catch (error) { error.partialRows = rows; throw error; }
  return rows;
}
export function campaignSummary(manifest, rows, gateway) {
  const historical = studySummary(manifest, rows), complete = rows.length === 32 && rows.every(row => row.observationComplete);
  const qualificationComplete = complete && gateway?.mode === "live" && gateway?.stopped === false && gateway?.closed === true &&
    gateway?.storageFailed === false && gateway?.totals?.dispatchAttempts === 32 && gateway?.totals?.forwardedRequests === 32 && gateway?.totals?.rejectedRequests === 0 && gateway?.violations?.length === 0;
  return { ...historical, protocol: 11, campaignProtocol: 13, orchestrationProtocol: 13, campaignID: CAMPAIGN_ID, status: qualificationComplete ? "completed; independent semantic grading required" : "STOP; remaining slots blocked",
    policy: P13_POLICY, historicalEngineProtocol: 11, gateway: gateway ?? null,
    maximumAuthorizedExternalDispatches: 32, gatewayDispatchAttempts: gateway?.totals?.dispatchAttempts ?? null,
    gatewayForwardedRequests: gateway?.totals?.forwardedRequests ?? null, providerRequestCount: null,
    qualificationComplete,
    limitation: "Gateway dispatch is a transport observation, not proof of remote acceptance or provider billing. Unknown/incomplete usage remains unknown; original SDK/process receipts are retained." };
}
export function terminalEvidence(manifest, rows, gateway, { failure = null, failures = [], signals = [] } = {}) {
  validateMatrix(manifest); assert.equal(rows.length, 32); assert.deepEqual(rows.map(row => row.id), manifest.workflows.map(slot => slot.id));
  assert(Array.isArray(failures) && Array.isArray(signals));
  for (const row of rows) {
    assert([true, false, null].includes(row.attempted)); assert.equal(typeof row.observationComplete, "boolean");
    if (row.observationComplete) assert.equal(row.attempted, true);
  }
  const firstIncomplete = rows.findIndex(row => !row.observationComplete);
  if (firstIncomplete >= 0) for (const row of rows.slice(firstIncomplete + 1)) {
    assert.equal(row.attempted, false, "A later native position was attempted after STOP"); assert.equal(row.observationComplete, false);
    assert.equal(row.usage?.primaryTokens, null, "Unattempted positions must retain unknown usage");
    assert(!row.attempts || row.attempts.length === 0, "Later position contains SDK attempts after STOP");
  }
  if (gateway === null) assert(rows.every(row => row.attempted === false), "Missing gateway ledger after a possible native submission");
  else {
    assert.equal(gateway.mode, "live"); assert.equal(gateway.slots.length, 32);
    assert.deepEqual(gateway.slots.map(slot => slot.slotID), manifest.workflows.map(slot => slot.id));
    let dispatched = 0, forwarded = 0, rejected = 0;
    for (const [index, slot] of gateway.slots.entries()) {
      assert.equal(slot.ordinal, index + 1); assert([0, 1].includes(slot.dispatchAttempts) && [0, 1].includes(slot.forwardedRequests));
      assert(slot.forwardedRequests <= slot.dispatchAttempts); assert(Number.isSafeInteger(slot.rejectedRequests) && slot.rejectedRequests >= 0);
      if (firstIncomplete >= 0 && index > firstIncomplete) assert.equal(slot.dispatchAttempts, 0, "A later gateway dispatch occurred after STOP");
      dispatched += slot.dispatchAttempts; forwarded += slot.forwardedRequests; rejected += slot.rejectedRequests;
    }
    assert.equal(gateway.totals.dispatchAttempts, dispatched); assert.equal(gateway.totals.forwardedRequests, forwarded);
    assert(Number.isSafeInteger(gateway.totals.rejectedRequests) && gateway.totals.rejectedRequests >= rejected);
    assert(dispatched <= 32 && forwarded <= 32);
  }
  const expected = campaignSummary(manifest, rows, gateway);
  if (failure || failures.length || signals.length) { expected.qualificationComplete = false; expected.status = "STOP; remaining slots blocked"; }
  return { expected, firstIncompleteSlot: firstIncomplete < 0 ? null : rows[firstIncomplete].id };
}
export async function main(argv = process.argv.slice(2)) {
  const strings = ["mode", "expected-head", "bundle", "out", "opencode", "native-dependencies-root", "native-installation-receipt", "admission", "admission-sha",
    "credential-fd", "isolation-receipt", "endpoint-metadata", "endpoint-receipt"];
  const { values: options } = parseArgs({ args: argv, options: { ...Object.fromEntries(strings.map(key => [key, { type: "string" }])), help: { type: "boolean" } } });
  if (options.help) { console.log("P13 --mode check|fixture|real --expected-head SHA --bundle DIR --out NEW_DIR --opencode FILE --native-dependencies-root DIR --native-installation-receipt FILE --endpoint-metadata FILE --endpoint-receipt FILE; real/check require --admission FILE --admission-sha SHA; real alone requires --credential-fd N; fixture requires --isolation-receipt FILE"); return; }
  for (const name of ["mode", "expected-head", "bundle", "out"]) assert(options[name], `Missing --${name}`);
  assert(["check", "fixture", "real", "verify-fixture", "verify-result"].includes(options.mode));
  if (["verify-fixture", "verify-result"].includes(options.mode)) {
    for (const name of ["credential-fd", "isolation-receipt", "opencode", "native-dependencies-root", "native-installation-receipt", "endpoint-metadata", "endpoint-receipt"]) assert(!options[name], `Verification forbids --${name}`);
    const { checkQualification, checkRealResult } = await import("./admission.mjs");
    const args = { out: options.out, bundle: options.bundle, expectedHead: options["expected-head"], admissionFile: options.admission, admissionSHA256: options["admission-sha"] };
    if (options.mode === "verify-fixture") assert(!options.admission && !options["admission-sha"]);
    else assert(options.admission && options["admission-sha"]);
    console.log(json(await (options.mode === "verify-fixture" ? checkQualification(args) : checkRealResult(args))).trim()); return;
  }
  for (const name of ["opencode", "native-dependencies-root", "native-installation-receipt", "endpoint-metadata", "endpoint-receipt"]) assert(options[name], `Missing --${name}`);
  if (options.mode === "fixture") { assert(!options.admission && !options["admission-sha"] && !options["credential-fd"]); assert(options["isolation-receipt"]); }
  else { assert(options.admission && options["admission-sha"]); assert(!options["isolation-receipt"]); }
  if (options.mode === "real") assert(Number.isSafeInteger(Number(options["credential-fd"])) && Number(options["credential-fd"]) >= 3 && Number(options["credential-fd"]) <= 1024, "Real mode requires a dedicated credential FD >=3");
  else assert(!options["credential-fd"], "A credential descriptor is forbidden outside real mode");
  const { run } = await import("./native-run.mjs");
  const result = await run({ mode: options.mode, expectedHead: options["expected-head"], bundle: options.bundle, out: options.out, opencode: options.opencode,
    nativeDependenciesRoot: options["native-dependencies-root"], nativeInstallationReceiptFile: options["native-installation-receipt"], admissionFile: options.admission, admissionSHA256: options["admission-sha"],
    credentialFD: options["credential-fd"] ? Number(options["credential-fd"]) : undefined, isolationReceiptFile: options["isolation-receipt"],
    endpointMetadataFile: options["endpoint-metadata"], endpointReceiptFile: options["endpoint-receipt"] });
  console.log(json({ mode: options.mode, campaignID: CAMPAIGN_ID, status: result.status, output: options.mode === "check" ? null : path.resolve(options.out) }).trim());
  if (result.passed === false || result.qualificationComplete === false) process.exitCode = 1;
}
if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) main().catch(error => { console.error(error.message); process.exitCode = 1; });
