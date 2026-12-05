// Read-only accounting/retention audit. Never starts OpenCode, a server, or a provider request.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, writeFile, mkdir, readdir, lstat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

const BASE = "/workspace/scratch/4a5060ca59f0";
const AUDIT = path.dirname(fileURLToPath(import.meta.url));
const BUNDLE = path.join(BASE, "kafka-revision-client-bundle-v7");
const MANIFEST = "9303c025ee4ea82ae450d28ee90e01bfcee0b4eb11d973015406e90d182a841d";
const FINAL_REPORT = "7c89380f9add1174882bf4e22ed6724e3a4fd05e1cfca0b1da55734eb254a675";
const HELPERS = {
  "utility-kafka-revision.mjs": "c31e05847994a95a87e7449afd0e20c33e7e9f4a911d76aa4d0246f225e48644",
  "utility-client.mjs": "1f037f1ea7920c02fc327dcedb9395d56685269a4323121070f87da55e3f177b",
  "utility-client-evidence.mjs": "bebe72862faf62e181289bc2d3b8bf465fa6ee0a22b043f2c3b5ed8d452f79cf",
  "utility-client-native-events.mjs": "be4798bcd6150967bb4346f1008cfef759cecf6cf805ba542ece270b64f94ed1",
};
const TOP = ["manifest.json", "run.json", "client-model.json", "configuration-validation.json", "grading-template.json", "report.json"];
const CAPTURES = ["started.json", "backend-ready.json", "stdout.jsonl", "stderr.txt", "process.json", "native-session.json",
  "native-events.sse", "native-events.ndjson", "native-events-status.json", "session.json", "export.stderr", "backend.stdout",
  "backend.stderr", "backend-process.json", "sdk-spans.json", "telemetry-status.json", "result.json"];
const CSV = ["session", "family", "case", "condition", "trial", "input_tokens", "output_tokens", "primary_tokens",
  "sdk_attempts", "native_retries", "structural_success", "reported_monetary_cost"];
const sha = bytes => createHash("sha256").update(bytes).digest("hex");
const json = value => JSON.stringify(value, null, 2) + "\n";
const known = value => Number.isSafeInteger(value) && value >= 0;
const sum = values => values.every(known) ? values.reduce((n, value) => n + value, 0) : null;
const costSum = values => values.every(v => typeof v === "number" && Number.isFinite(v) && v >= 0) ? values.reduce((n, v) => n + v, 0) : null;
const equal = (a, b) => { try { assert.deepEqual(a, b); return true; } catch { return false; } };
const csv = (keys, rows) => [keys, ...rows.map(row => keys.map(key => row[key]))].map(row => row.map(value => {
  if (value === null || value === undefined) return "";
  const text = String(value); return /[",\r\n]/.test(text) ? '"' + text.replaceAll('"', '""') + '"' : text;
}).join(",")).join("\n") + "\n";
const normalBackend = r => r?.cleanupRequested === true && r.spawned === true && known(r.pid) && r.pid > 0 &&
  r.timedOut === false && r.truncated === false && r.forced === false && r.failure == null &&
  (r.signal === "SIGTERM" && r.exitCode === null || r.signal === null && r.exitCode === 0);
const compactAttempt = ({ text, usage, ...rest }) => ({ ...rest,
  textSHA256: typeof text === "string" ? sha(text) : null, textBytes: typeof text === "string" ? Buffer.byteLength(text) : null, usage });

async function audit(campaign, out) {
  campaign = path.resolve(campaign); out = path.resolve(out);
  assert(out.startsWith(AUDIT + path.sep), "Audit output must remain in its assigned scratch directory");
  const originals = [], issues = [], rows = [], sessionAudits = [], attemptRows = [];
  const check = (condition, message) => { if (!condition) issues.push(message); };
  const read = async relative => {
    const file = path.join(campaign, relative), stat = await lstat(file);
    assert(stat.isFile() && !stat.isSymbolicLink(), "Retained capture must be a regular file: " + relative);
    const bytes = await readFile(file); originals.push({ file: relative, bytes: bytes.length, sha256: sha(bytes) }); return bytes;
  };
  for (const [name, expected] of Object.entries(HELPERS)) assert.equal(sha(await readFile(path.join(BUNDLE, "harness", name))), expected);
  const { validateBundle, kafkaSummary, shouldStop } = await import(pathToFileURL(path.join(BUNDLE, "harness/utility-kafka-revision.mjs")));
  const { analyze, uniqueSpans, measureSpanUsage, parseEvents } = await import(pathToFileURL(path.join(BUNDLE, "harness/utility-client-evidence.mjs")));
  const { sseDecoder, nativeTranscript } = await import(pathToFileURL(path.join(BUNDLE, "harness/utility-client-native-events.mjs")));
  const frozen = await validateBundle(BUNDLE, MANIFEST), manifest = frozen.manifest;
  const top = {};
  for (const file of TOP) top[file] = await read(file);
  assert.equal(sha(top["report.json"]), FINAL_REPORT, "Completed campaign report differs from the observed final report");
  assert(top["manifest.json"].equals(frozen.raw), "Run manifest differs from frozen bundle");
  const report = JSON.parse(top["report.json"]), run = JSON.parse(top["run.json"]);
  assert.equal(run.manifestSHA256, MANIFEST); assert.deepEqual(run.client, manifest.client);
  assert.equal(run.observation, manifest.observation);
  assert(top["client-model.json"].equals(frozen.modelBytes));
  assert.deepEqual(JSON.parse(top["configuration-validation.json"]), {
    valid: true, expected: frozen.config, agentName: "utility-replay", model: manifest.model.native, allToolsDisabled: true,
  });
  assert.equal(manifest.sessions.length, 18); assert.equal(manifest.cells.length, 24);
  const sessionIDs = new Set(); let stoppingSeen = false;
  for (const planned of manifest.sessions) {
    const beforeIssues = issues.length, directory = path.join(campaign, planned.id), files = {};
    const names = (await readdir(directory)).sort();
    const missing = CAPTURES.filter(name => !names.includes(name)), extra = names.filter(name => !CAPTURES.includes(name));
    check(missing.length === 0, planned.id + ": missing capture files " + missing.join(","));
    check(extra.length === 0, planned.id + ": unexpected session capture names " + extra.join(","));
    for (const name of CAPTURES) if (names.includes(name)) files[name] = await read(planned.id + "/" + name);
    const parsed = name => files[name] ? JSON.parse(files[name]) : null;
    const result = parsed("result.json"); assert(result, "Final session result required: " + planned.id); rows.push(result);
    check(result.id === planned.id, planned.id + ": result identity differs");
    check(!stoppingSeen || !result.attempted, planned.id + ": attempted after the conservative stop condition");
    stoppingSeen ||= shouldStop(result);
    const process = parsed("process.json"), backend = parsed("backend-process.json"), ready = parsed("backend-ready.json"),
      native = parsed("native-session.json"), status = parsed("native-events-status.json"), telemetry = parsed("telemetry-status.json"),
      exported = parsed("session.json"), rawSpans = parsed("sdk-spans.json") ?? [];
    const observed = files["native-events.ndjson"]?.toString("utf8").split(/\r?\n/).filter(Boolean).map(line => JSON.parse(line)) ?? [];
    const wireEvents = [], decoder = sseDecoder(event => wireEvents.push(event));
    let wireComplete = false;
    try {
      const wire = files["native-events.sse"] ?? Buffer.alloc(0);
      for (let at = 0; at < wire.length; at += 4093) decoder.push(wire.subarray(at, at + 4093));
      decoder.finish(); wireComplete = true;
    } catch (error) { issues.push(planned.id + ": raw SSE decode: " + error.message); }
    check(equal(wireEvents, observed.map(r => r.event)), planned.id + ": SSE wire and NDJSON differ");
    check(observed.every((r, i) => r.sequence === i && known(r.receivedAt)), planned.id + ": invalid receipt order/sequence");
    check(status?.bytes === files["native-events.sse"]?.length && status?.records === observed.length, planned.id + ": stream receipt sizes differ");
    check(status?.reconnects === 0 && observed[0]?.event?.type === "server.connected", planned.id + ": unexpected stream reconnect/readiness");
    check(native?.sessionID === exported?.info?.id && native?.sessionID === result.sessionID, planned.id + ": native/export/result session identities differ");
    check(!sessionIDs.has(native?.sessionID), planned.id + ": native session reused"); sessionIDs.add(native?.sessionID);
    check(native?.subscriptionReady === true && equal(native?.initialMessages, []), planned.id + ": missing empty subscribed session receipt");
    check(native?.created?.directory === run.cwd && native?.created?.title === "Utility replay" && !native?.created?.parentID, planned.id + ": created session scope differs");
    check(native?.submitted === process?.spawned && result.attempted === process?.spawned, planned.id + ": submit/process receipt differs");
    const argv = manifest.argv.map(a => ({ "{neutral-cwd}": run.cwd, "{native-server}": backend?.url, "{native-session}": native?.sessionID }[a] ?? a));
    check(equal(argv, native?.argv), planned.id + ": official attached CLI argv differs");
    check(equal(backend?.argv, manifest.lifecycle.serverArgv) && equal(ready?.argv, backend?.argv) && ready?.url === backend?.url && ready?.readyAt === backend?.readyAt,
      planned.id + ": backend readiness/argv receipts disagree");
    const cli = parseEvents(files["stdout.jsonl"]?.toString("utf8") ?? "");
    for (const event of cli) {
      check(event.sessionID === native?.sessionID, planned.id + ": CLI event session identity differs");
      if (event.part) check(exported?.messages?.some(message => message.parts.some(part => equal(part, event.part))), planned.id + ": CLI part not preserved in native export");
    }
    const ledger = nativeTranscript({ records: observed, sessionID: native?.sessionID, exported });
    check(ledger.ready && ledger.problems.length === 0, planned.id + ": native/export ledger differs");
    const spans = uniqueSpans(rawSpans), leaves = spans.filter(s => s.name === "ai.streamText.doStream"), roots = spans.filter(s => s.name === "ai.streamText");
    const leafUsage = leaves.map(s => measureSpanUsage(s.attributes, { openRouter: true }));
    for (const [index, leaf] of leaves.entries()) {
      const a = leaf.attributes, input = a["gen_ai.usage.input_tokens"], output = a["gen_ai.usage.output_tokens"], usage = leafUsage[index];
      const metadata = JSON.parse(a["ai.response.providerMetadata"] ?? "null")?.openrouter;
      check(known(input) && input > 0 && known(output) && output > 0 && metadata?.usage?.promptTokens === input && metadata?.usage?.completionTokens === output,
        planned.id + ": independent inclusive SDK/provider metadata crosscheck failed");
      check(metadata?.usage?.totalTokens === undefined || metadata.usage.totalTokens === input + output, planned.id + ": redundant provider total differs");
      check(usage.primaryTokens === input + output, planned.id + ": measured usage differs from inclusive input+output");
      check(spans.filter(r => r.name === "ai.streamText" && r.traceId === leaf.traceId && r.spanId === leaf.parentSpanId).length === 1,
        planned.id + ": leaf does not have exactly one observed outer span");
      attemptRows.push({ session: planned.id, trace_id: leaf.traceId, span_id: leaf.spanId, parent_span_id: leaf.parentSpanId,
        input_tokens: usage.inputTokens, output_tokens: usage.outputTokens, primary_tokens_observed: usage.primaryTokens,
        reported_monetary_cost: metadata?.usage?.cost ?? null, response_model: a["ai.response.model"] ?? null,
        response_provider: metadata?.provider ?? null, finish_reason: a["ai.response.finishReason"] ?? null,
        failed: leaf.status?.code === 2 || a["ai.response.finishReason"] !== "stop" });
    }
    const cleanupFault = !backend?.cleanupRequested || backend?.timedOut || backend?.truncated || backend?.forced || backend?.failure;
    const interruptionFromStreamFailure = status?.errors?.length > 0;
    const collectorErrors = [...(telemetry?.errors ?? []), ...(status?.errors ?? []), result.error,
      interruptionFromStreamFailure && "native session interrupted",
      !telemetry?.evidenceReadyAt && "native evidence barrier incomplete",
      cleanupFault && "native backend cleanup failed or exceeded its bound"].filter(Boolean);
    const user = await readFile(path.join(BUNDLE, planned.prompt.file), "utf8");
    const reanalysis = analyze({ spans: rawSpans, nativeEvents: { records: observed, sessionID: native?.sessionID }, exported,
      user, system: manifest.system, cwd: run.cwd, expectedModel: manifest.model,
      expectedResponseModel: manifest.expectedResponseModel, expectedResponseProvider: manifest.expectedResponseProvider,
      allowedResponseModels: manifest.model.allowedResponseModels, exitCode: process?.exitCode, signal: process?.signal, collectorErrors });
    const comparableKeys = ["sessionID", "structuralSuccess", "policyViolation", "problems", "accountingProblems", "attempts",
      "transcriptMatches", "observedModelCalls", "nativeRetries", "providerRequestCount", "usage", "answer"];
    for (const key of comparableKeys) check(equal(JSON.parse(JSON.stringify(reanalysis[key] ?? null)), result[key] ?? null), planned.id + ": offline reanalysis differs: " + key);
    check(result.observedModelCalls === leaves.length, planned.id + ": leaf model count differs");
    check(result.nativeRetries === ledger.retries.length, planned.id + ": native retry evidence differs");
    const primary = result.usage?.primaryTokens ?? null, observedPrimary = sum(leafUsage.map(u => u.primaryTokens));
    if (primary !== null) check(primary === observedPrimary, planned.id + ": accepted primary differs from all observed attempts");
    const normalCLI = process?.exitCode === 0 && process.signal === null && process.spawned === true &&
      process.timedOut === false && process.truncated === false && process.forced === false && process.failure == null;
    check(normalCLI, planned.id + ": native CLI did not finish normally");
    check(telemetry?.evidenceReadyAt === backend?.evidenceReadyAt, planned.id + ": evidence barrier receipts disagree");
    check(!telemetry?.accessBlocks?.length, planned.id + ": access block observed");
    const lifecycleComplete = normalCLI && normalBackend(backend) && status?.termination?.expected === true && status?.termination?.frameComplete === true &&
      status?.intentionalClose === true && status?.ended === true && status?.errors?.length === 0 && !!telemetry?.evidenceReadyAt;
    check(lifecycleComplete || primary === null && result.structuralSuccess === false, planned.id + ": incomplete lifecycle was accepted as a known successful trial");
    const eventTypes = Object.fromEntries([...new Set(observed.map(r => r.event.type))].sort().map(type => [type, observed.filter(r => r.event.type === type).length]));
    sessionAudits.push({ session: planned.id, family: planned.family, case: planned.case, condition: planned.condition, trial: planned.trial,
      attempted: result.attempted, nativeSessionID: native?.sessionID ?? null, retentionFiles: Object.keys(files).length, missingFiles: missing, extraFiles: extra,
      rawSSEBytes: files["native-events.sse"]?.length ?? null, nativeEvents: observed.length, eventTypes, wireComplete, wireMatchesLedger: equal(wireEvents, observed.map(r => r.event)),
      cliBytes: files["stdout.jsonl"]?.length ?? null, cliEvents: cli.map(e => ({ type: e.type, sessionID: e.sessionID, partID: e.part?.id ?? null })),
      finalCLITranscriptComplete: cli.some(e => e.type === "step_finish"),
      nativeExportLedgerReady: ledger.ready, nativeExportLedgerProblems: ledger.problems,
      telemetrySpansRaw: rawSpans.length, telemetrySpansUnique: spans.length, sdkOuterSpans: roots.length, sdkAttempts: leaves.length,
      nativeRetries: ledger.retries.length, providerRequestCount: null, inputTokensObserved: sum(leafUsage.map(u => u.inputTokens)),
      outputTokensObserved: sum(leafUsage.map(u => u.outputTokens)), primaryTokensObserved: observedPrimary, primaryTokensAccepted: primary,
      reportedMonetaryCostObserved: costSum(reanalysis.attempts.map(a => a.reportedCost)),
      structuralSuccess: result.structuralSuccess, policyViolation: result.policyViolation,
      problems: result.problems, accountingProblems: result.accountingProblems,
      attempts: reanalysis.attempts.map(compactAttempt), transcriptMatches: reanalysis.transcriptMatches,
      process, backend, streamStatus: status, telemetryStatus: telemetry, normalCLI, lifecycleComplete,
      cleanupMilliseconds: status?.intentionalCloseAt ? Date.parse(backend?.closedAt) - status.intentionalCloseAt : null,
      auditIssues: issues.slice(beforeIssues) });
  }
  const recomputedReport = kafkaSummary(manifest, rows); check(equal(recomputedReport, report), "Final aggregate report differs from all retained session rows");
  const physicalRows = sessionAudits.map(s => ({ session: s.session, family: s.family, case: s.case, condition: s.condition, trial: s.trial,
    input_tokens: s.inputTokensObserved, output_tokens: s.outputTokensObserved, primary_tokens: s.primaryTokensAccepted,
    sdk_attempts: s.sdkAttempts, native_retries: s.nativeRetries, structural_success: s.structuralSuccess, reported_monetary_cost: s.reportedMonetaryCostObserved }));
  const logicalRows = manifest.cells.map(cell => { const physical = physicalRows.find(r => r.session === cell.session); assert(physical);
    return { ...physical, family: cell.family, case: cell.case, condition: cell.condition, trial: cell.trial }; });
  const logicalTotals = {};
  for (const condition of ["native", "candidate", "task"]) {
    const selected = logicalRows.filter(r => r.condition === condition);
    logicalTotals[condition] = { cells: selected.length, primaryTokens: sum(selected.map(r => r.primary_tokens)),
      knownPrimaryTokensSubtotal: selected.filter(r => r.primary_tokens !== null).reduce((n, r) => n + r.primary_tokens, 0),
      unknownCells: selected.filter(r => r.primary_tokens === null).map(r => r.session) };
    check(logicalTotals[condition].primaryTokens === report.families.kafka.primaryTotals[condition], condition + ": independent logical total differs from original report");
  }
  const starts = rows.filter(r => r.startedAt).map(r => Date.parse(r.startedAt));
  const intervals = starts.slice(1).map((time, index) => time - starts[index]);
  check(intervals.every(n => n >= 4000), "Session start interval below frozen four-second minimum");
  for (const item of originals) assert.equal(sha(await readFile(path.join(campaign, item.file))), item.sha256, "Capture changed during audit: " + item.file);
  const result = {
    scope: "Read-only accounting, native observation and retained-file reconciliation; no semantic grading, execution, correction or rerun.",
    campaign, frozenBundle: BUNDLE, manifestSHA256: MANIFEST, originalReportSHA256: FINAL_REPORT, harnessSHA256: HELPERS,
    auditScriptSHA256: sha(await readFile(fileURLToPath(import.meta.url))),
    outcome: issues.length ? "audit discrepancies; preserve original results" : "retained accounting reconciles exactly; one native cleanup failure remains unknown",
    issues, originalReportUnchanged: true, originalReport: report, reportRecomputedExactly: equal(recomputedReport, report),
    physical: { planned: manifest.sessions.length, attempted: rows.filter(r => r.attempted).length, structuralSuccesses: rows.filter(r => r.structuralSuccess).length,
      distinctNativeSessions: sessionIDs.size, sdkAttempts: sum(sessionAudits.map(s => s.sdkAttempts)), outerSpans: sum(sessionAudits.map(s => s.sdkOuterSpans)),
      nativeRetries: sum(sessionAudits.map(s => s.nativeRetries)), providerRequestCount: null,
      inputTokensObserved: sum(sessionAudits.map(s => s.inputTokensObserved)), outputTokensObserved: sum(sessionAudits.map(s => s.outputTokensObserved)),
      primaryTokensObservedAcrossAllLeaves: sum(sessionAudits.map(s => s.primaryTokensObserved)),
      primaryTokensAcceptedForCompleteCampaign: sum(sessionAudits.map(s => s.primaryTokensAccepted)),
      knownPrimaryTokensSubtotal: sessionAudits.filter(s => s.primaryTokensAccepted !== null).reduce((n, s) => n + s.primaryTokensAccepted, 0),
      observedTokensInUnknownTrials: sessionAudits.filter(s => s.primaryTokensAccepted === null).map(s => ({ session: s.session, primaryTokensObserved: s.primaryTokensObserved })),
      reportedMonetaryCostObserved: costSum(sessionAudits.map(s => s.reportedMonetaryCostObserved)),
      minimumStartIntervalMilliseconds: Math.min(...intervals) },
    logical: { cells: manifest.cells.length, physicalSessions: new Set(manifest.cells.map(c => c.session)).size,
      reusedCells: manifest.cells.filter(c => c.reused).length, reuse: manifest.cells.filter(c => c.reused), totals: logicalTotals },
    retention: { files: originals.length, bytes: originals.reduce((n, f) => n + f.bytes, 0), runtimeDirectoryNotRead: true,
      note: "Only the six final campaign files and the 17 emitted files per planned session are read. No credential/runtime stores are traversed." },
    csvSemantics: { primary_tokens: "Accepted session total; blank means unknown and is never zero-filled.",
      input_tokens: "Observed inclusive input summed once per SDK leaf, including failed/uncosted trials.",
      output_tokens: "Observed inclusive output summed once per SDK leaf; reasoning/cache details are not added again.",
      reported_monetary_cost: "Literal SDK-delivered provider metadata sum, including unqualified trials; this is not a billing receipt.",
      logical: "Six task cells reuse their own round's native result. Logical rows are comparison cells, not additional physical spend." },
    limits: ["SDK-boundary observations, not raw provider HTTP/SSE; provider HTTP request count remains unknown.",
      "Partial CLI events remain separate from the complete native SSE/export transcript.",
      "No semantic or promotion decision is made by this audit; unknown accounting remains unknown."],
    sessions: sessionAudits,
  };
  await mkdir(out);
  await writeFile(path.join(out, "audit.json"), json(result));
  await writeFile(path.join(out, "retention-manifest.json"), json({ campaign, files: originals.sort((a, b) => a.file.localeCompare(b.file)) }));
  await writeFile(path.join(out, "physical.csv"), csv(CSV, physicalRows));
  await writeFile(path.join(out, "logical.csv"), csv(CSV, logicalRows));
  await writeFile(path.join(out, "attempts.csv"), csv(["session", "trace_id", "span_id", "parent_span_id", "input_tokens", "output_tokens", "primary_tokens_observed",
    "reported_monetary_cost", "response_model", "response_provider", "finish_reason", "failed"], attemptRows));
  const products = [];
  for (const name of ["audit.json", "retention-manifest.json", "physical.csv", "logical.csv", "attempts.csv"]) {
    const bytes = await readFile(path.join(out, name)); products.push({ file: name, bytes: bytes.length, sha256: sha(bytes) });
  }
  await writeFile(path.join(out, "SHA256.json"), json(products));
  console.log(json({ out, issues, physical: result.physical, logical: result.logical, artifacts: products }));
}

const { values } = parseArgs({ options: { campaign: { type: "string" }, out: { type: "string" }, help: { type: "boolean" } } });
if (values.help) console.log("Read-only audit: node audit-campaign.mjs --campaign COMPLETE_V7_RUN --out NEW_DIRECTORY_UNDER_THIS_AUDIT_DIRECTORY");
else { assert(values.campaign && values.out, "--campaign and fresh --out required"); await audit(values.campaign, values.out); }
