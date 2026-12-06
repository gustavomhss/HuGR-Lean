#!/usr/bin/env node
// Native-only P11 orchestration. Preparation is offline; only --run can submit.
import assert from "node:assert/strict";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { setTimeout as delay } from "node:timers/promises";
import { CONTROLS, hash, json, validateCurrentNode, validateMatrix } from "./plan.mjs";
import { observationStatus, finalAnswerValid, studySummary } from "./accounting.mjs";
export { CONTROLS, observationStatus, finalAnswerValid, studySummary };
export async function executeStudy({ manifest, loadPrompt, observe, beforeSubmission, save, signal,
  now = () => performance.now(), sleep = (ms, signal) => delay(ms, undefined, { signal }) }) {
  validateMatrix(manifest); assert.equal(typeof beforeSubmission, "function", "A pre-submission configuration/dependency/freeze guard is mandatory");
  const rows = [], sessions = new Set(), attempts = new Set(); let blocked = false, lastStart, lastFinished, submissions = 0;
  try {
    for (const slot of manifest.workflows) {
      const started = now(), deadline = started + CONTROLS.cap.workflowMilliseconds;
      let row = { id: slot.id, attempted: false, observationComplete: false, finalAnswerValid: false, usage: { primaryTokens: null } };
      rows.push(row); let result, entered = false;
      if (blocked || signal?.aborted) row.error = "not attempted after observation, accounting, route, cleanup, freeze or interruption stop";
      else try {
        await validateCurrentNode(manifest.nodeRuntime);
        if (lastStart !== undefined) {
          // A cooldown after complete observation also guarantees ten seconds
          // between actual attached-CLI submissions despite variable backend startup.
          const wait = CONTROLS.cap.minimumSubmissionIntervalMilliseconds - (now() - (lastFinished ?? lastStart));
          if (wait > 0) { assert(wait < deadline - now(), "Workflow cap exhausted before scheduled submission"); await sleep(Math.ceil(wait), signal); }
        }
        assert(!signal?.aborted, "Study interrupted"); assert(submissions < CONTROLS.cap.plannedSubmissions, "Physical submission budget exhausted");
        const user = await loadPrompt(slot), system = manifest.systems[slot.contract];
        assert.equal(hash(user), slot.prompt.sha256, "Changed frozen user prompt"); assert.equal(hash(system), slot.systemSHA256, "Changed frozen system prompt");
        await save(`${slot.id}/prompt.txt`, user); await save(`${slot.id}/system.txt`, system);
        const context = await beforeSubmission({ slot, user, system, config: manifest.configs[slot.contract], deadline });
        assert(!signal?.aborted, "Study interrupted before native submission");
        const limit = deadline - now(), timeout = Math.floor(limit - CONTROLS.cap.observerCleanupReserveMilliseconds);
        assert(timeout > 0, "Workflow cap lacks full native cleanup reserve");
        const phaseStop = new AbortController(), timer = setTimeout(() => phaseStop.abort(), timeout);
        const phaseSignal = AbortSignal.any([phaseStop.signal, signal].filter(Boolean));
        lastStart = now(); entered = true; submissions++; row.startedAt = new Date().toISOString();
        try {
          result = await observe({ slot, context, user, system, timeout, signal: phaseSignal,
            onAccessBlock: () => { blocked = true; }, save: (name, bytes) => save(`${slot.id}/${name}`, bytes) });
        } finally { clearTimeout(timer); lastFinished = now(); }
        const status = observationStatus(result);
        if (now() > deadline) status.problems.push("Workflow cap exceeded including native cleanup");
        if (sessions.has(result.nativeSessionID)) status.problems.push("Native session reused"); sessions.add(result.nativeSessionID);
        for (const attempt of result.analysis?.attempts ?? []) {
          const key = `${attempt.traceId}/${attempt.spanId}`;
          if (attempts.has(key)) status.problems.push("SDK attempt identity reused across submissions"); attempts.add(key);
        }
        status.complete = status.problems.length === 0 && !blocked;
        row = { ...row, ...result.analysis, attempted: result.attempted, nativeSessionID: result.nativeSessionID,
          observationComplete: status.complete, observationProblems: status.problems, error: result.error,
          finalAnswerValid: finalAnswerValid(result.analysis ?? {}), elapsedMilliseconds: now() - started };
        rows[rows.length - 1] = row;
        if (!status.complete) blocked = true;
      } catch (error) {
        row.error = error.message; if (entered && !result) row.attempted = null;
        row.observationComplete = false; blocked = true;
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
export function stoppedRows(manifest, partialRows = []) {
  return manifest.workflows.map(slot => partialRows.find(row => row.id === slot.id) ?? {
    id: slot.id, attempted: false, observationComplete: false, finalAnswerValid: false, usage: { primaryTokens: null },
    error: "not attempted after setup or evidence persistence block" });
}
export async function main(argv = process.argv.slice(2)) {
  const keys = ["candidate-root", "corpus", "qualification", "pins", "pins-sha", "native-dependencies-root", "native-dependencies-install-report",
    "out", "bundle", "manifest-sha", "opencode", "admission", "admission-sha"];
  const { values: options } = parseArgs({ args: argv, options: { ...Object.fromEntries(keys.map(key => [key, { type: "string" }])), run: { type: "boolean" }, help: { type: "boolean" } } });
  if (options.help) { console.log("Offline prepare: --candidate-root DIR --corpus DIR --qualification FILE --pins FILE --pins-sha SHA --native-dependencies-root DIR --native-dependencies-install-report FILE --out NEW_DIR\nAuthorized run: --run --bundle DIR --manifest-sha SHA --pins-sha SHA --admission FILE --admission-sha SHA --native-dependencies-root DIR --opencode FILE --out NEW_DIR"); return; }
  for (const key of ["out", "pins-sha", "native-dependencies-root"]) assert(options[key], `Missing --${key}`);
  const common = { out: options.out, pinsSHA256: options["pins-sha"], nativeDependenciesRoot: options["native-dependencies-root"] };
  if (options.run) {
    for (const key of ["candidate-root", "corpus", "qualification", "pins", "native-dependencies-install-report"]) assert(!options[key], "Preparation inputs cannot modify replay");
    for (const key of ["bundle", "manifest-sha", "opencode", "admission", "admission-sha"]) assert(options[key], `Missing --${key}`);
    const { run } = await import("./native-run.mjs");
    await run({ ...common, bundle: options.bundle, manifestSHA256: options["manifest-sha"], opencode: options.opencode,
      admissionFile: options.admission, admissionSHA256: options["admission-sha"] });
  } else {
    for (const key of ["bundle", "manifest-sha", "opencode", "admission", "admission-sha"]) assert(!options[key], "Native execution requires --run");
    for (const key of ["candidate-root", "corpus", "qualification", "pins", "native-dependencies-install-report"]) assert(options[key], `Missing --${key}`);
    const { prepare } = await import("./bundle.mjs");
    await prepare({ ...common, candidateRoot: options["candidate-root"], corpusDirectory: options.corpus, qualificationFile: options.qualification,
      pinsFile: options.pins, nativeDependencyInstallationFile: options["native-dependencies-install-report"] });
    console.log("Prepared 32 fresh native single-final submissions and 32 final slots; no model calls.");
  }
}
if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) main().catch(error => { console.error(error.message); process.exitCode = 1; });
