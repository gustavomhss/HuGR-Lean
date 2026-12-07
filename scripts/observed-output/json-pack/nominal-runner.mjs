#!/usr/bin/env node
// Nominal response-contract research replay; importing never reads a credential or dispatches.
// Direct MIT donor: HuGR-Lean 425e7d850ff18c7b027a8e9dd0a750a651561649,
// scripts/observed-output/json-pack/readable-runner.mjs. Changes: new campaign,
// symmetric nominal system revision, full-body pins and fresh Native binding.
// MIT donors, e67de6d67e331b7f9381620e001c31297f9483ca:
// contract-p13/gateway.mjs (unchanged transport guard), utility-client.mjs
// (unchanged route policy), tests/contract-p13-gateway.test.ts (single local POST).
// New: committed full-body preflight, independent SSE accounting, 32-position
// ledger, fresh paired denominators and stop without retries or replacement slots.
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { appendFile, lstat, mkdir, readFile, realpath, rename, writeFile } from "node:fs/promises";
import { request } from "node:http";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { setTimeout as delay } from "node:timers/promises";
import { startGateway, REAL_UPSTREAM } from "../contract-p13/gateway.mjs";
import { MODEL, OPENROUTER_BODY } from "../utility-client.mjs";
import { analyzeReplaySse } from "./replay-sse.mjs";
import { assertNominalSelection, NOMINAL_CAMPAIGN, NOMINAL_BASE } from "./nominal-selection.mjs";

const ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const HERE = "scripts/observed-output/json-pack", LIMIT = 16 * 1024 * 1024;
const CASES = ["case-1-versions", "case-2-partial-fanout", "case-3-unrelated-equal", "case-4-no-gain"];
const CONDITIONS = ["native-current", "pack-current", "native-explicit", "pack-explicit"];
const RESULT = "\n\nCompleted native result:\n", CALL = "\n\nNative call:\n";
const hash = value => createHash("sha256").update(value).digest("hex");
const json = value => JSON.stringify(value, null, 2) + "\n";
const need = (value, code) => { if (!value) throw new Error(code); };
const equal = (left, right) => JSON.stringify(left) === JSON.stringify(right);
const emptyUsage = () => ({ inputTokens: null, outputTokens: null, totalTokens: null, reportedCost: null, reasoningTokens: null });
const git = (...args) => execFileSync("git", args, { cwd: ROOT, maxBuffer: 32 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"] });

function inside(root, name) {
  need(typeof name === "string" && name.length && !path.isAbsolute(name) && !name.includes("\\") &&
    !name.split("/").some(part => part === ".." || part === "." || !part), "unsafe_artifact_path");
  return path.join(root, name);
}
async function pinned(root, pin, limit = LIMIT) {
  need(pin && Number.isSafeInteger(pin.bytes) && pin.bytes >= 0 && pin.bytes <= limit && /^[a-f0-9]{64}$/.test(pin.sha256), "invalid_pin");
  const file = inside(root, pin.file), stat = await lstat(file);
  need(stat.isFile() && stat.size === pin.bytes, "pinned_file_size_or_kind");
  const relative = path.relative(await realpath(root), await realpath(file));
  need(!relative.startsWith(".." + path.sep) && !path.isAbsolute(relative), "artifact_escaped_root");
  const raw = await readFile(file); need(hash(raw) === pin.sha256, "pinned_file_digest"); return raw;
}
function content(message) {
  if (typeof message?.content === "string") return message.content;
  need(Array.isArray(message?.content) && message.content.length === 1 &&
    equal(Object.keys(message.content[0]).sort(), ["text", "type"]) && message.content[0].type === "text" &&
    typeof message.content[0].text === "string", "unsupported_message_content");
  return message.content[0].text;
}
function withUser(body, text) {
  const copy = structuredClone(body);
  if (typeof copy.messages[1].content === "string") copy.messages[1].content = text;
  else copy.messages[1].content[0].text = text;
  return copy;
}
function checkBody(raw, slot) {
  const body = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(raw));
  need(raw.equals(Buffer.from(JSON.stringify(body))), "request_not_canonical");
  need(equal(Object.keys(body).sort(), ["max_tokens", "messages", "model", "provider", "reasoning", "stream", "temperature", "usage"]), "request_keys");
  need(body.model === MODEL.modelID && body.max_tokens === 4096 && body.temperature === 0 && body.stream === true &&
    equal(body.provider, OPENROUTER_BODY.provider) && equal(body.reasoning, OPENROUTER_BODY.reasoning) &&
    equal(body.usage, { include: true }), "request_policy");
  need(Array.isArray(body.messages) && equal(body.messages.map(message => message.role), ["system", "user"]), "request_history");
  const system = content(body.messages[0]), prompt = content(body.messages[1]);
  need(hash(system) === slot.systemSHA256 && hash(prompt) === slot.promptSHA256 &&
    system === slot.systemVariants?.[slot.contract] && typeof slot.systemVariants.current === "string" &&
    typeof slot.systemVariants.explicit === "string" && slot.systemVariants.current !== slot.systemVariants.explicit,
  "request_message_identity");
  need(prompt.split(RESULT).length === 2 && prompt.split(CALL).length === 2, "request_framing");
  const end = prompt.indexOf(RESULT) + RESULT.length;
  need(prompt.indexOf(CALL) < prompt.indexOf(RESULT) && hash(prompt.slice(end)) === slot.resultSHA256, "result_identity");
  return { raw, body, system, prompt, prefix: prompt.slice(0, end) };
}

async function preflight({ planDirectory, planSHA256, expectedHead, outDir, mode, fixtureUpstream, apiKey }) {
  need(["fixture", "live"].includes(mode) && /^[a-f0-9]{64}$/.test(planSHA256) && /^[a-f0-9]{40}$/.test(expectedHead), "replay_configuration");
  need(mode === "fixture" ? apiKey === undefined && typeof fixtureUpstream === "string" : fixtureUpstream === undefined, "replay_route_configuration");
  need(typeof planDirectory === "string" && typeof outDir === "string" && outDir.length > 0, "replay_directories");
  const directory = path.resolve(planDirectory), file = path.join(directory, "plan.json");
  const output = path.resolve(outDir);
  need(output !== directory && !output.startsWith(directory + path.sep), "output_reuses_plan");
  try { await lstat(output); throw new Error("output_already_exists"); }
  catch (error) { need(error.code === "ENOENT", "output_already_exists"); }
  need((await lstat(path.dirname(output))).isDirectory(), "output_parent_directory");
  need((await lstat(file)).size <= LIMIT, "plan_size");
  const raw = await readFile(file); need(hash(raw) === planSHA256, "plan_digest");
  const plan = JSON.parse(raw), policy = plan.policy;
  need(plan.schema === "json-pack-api-replay-plan-1" && plan.campaignID === NOMINAL_CAMPAIGN, "plan_schema");
  need(plan.sourceCommit === expectedHead && git("rev-parse", "HEAD").toString().trim() === expectedHead &&
    git("rev-parse", "HEAD^{tree}").toString().trim() === plan.sourceTree, "source_head_identity");
  const requiredPolicy = { plannedSlots: 32, maximumDispatchAttempts: 32, maximumDispatchAttemptsPerSlot: 1,
    operatorRetries: 0, replacementSlots: 0, modelRepairs: 0, availabilityModelProbes: 0,
    timeoutMilliseconds: 300000, minimumIntervalMilliseconds: 10000, maxOutputTokens: 4096, temperature: 0,
    reasoning: OPENROUTER_BODY.reasoning, model: MODEL.modelID, provider: OPENROUTER_BODY.provider,
    endpoint: REAL_UPSTREAM, selection: "defaultFull", scope: "symmetric-contract-plus-result",
    minimumCompleteReductionPercent: 40, targetCompleteReductionPercent: [70, 90] };
  for (const [key, value] of Object.entries(requiredPolicy)) need(equal(policy?.[key], value), "plan_policy");
  need(plan.selectionFrozenBeforeInference === true && plan.newInferenceCallsDuringPlanning === 0 &&
    plan.nativeBodiesByteExact === 0 && plan.nativeBodiesChangeOnlySystem === 16 &&
    plan.candidateChangesOnlyResult === 16 && plan.symmetricContractRevision === "nominal-v2" &&
    plan.questionsByteExact === 32 && plan.nativeCallsByteExact === 32 && plan.nativeResultsByteExact === 16 && plan.nativeHostExecution === false &&
    plan.producerExecution === false && plan.installedIntegrationProof === false && plan.productionActivation === false, "plan_scope");
  need(Array.isArray(plan.sourceFiles) && plan.sourceFiles.length > 0, "missing_source_pins");
  const sources = new Map();
  for (const pin of plan.sourceFiles) {
    need(!sources.has(pin.file), "duplicate_source_pin"); const bytes = await pinned(ROOT, pin);
    need(hash(git("show", `${expectedHead}:${pin.file}`)) === pin.sha256, "uncommitted_source"); sources.set(pin.file, bytes);
  }
  const pending = [`${HERE}/nominal-runner.mjs`, `${HERE}/replay-sse.mjs`], seen = new Set();
  need(sources.has(`${HERE}/nominal-plan.py`) && sources.has(`${HERE}/nominal-protocol.json`), "missing_planner_or_protocol_pin");
  while (pending.length) {
    const name = pending.pop(); if (seen.has(name)) continue; seen.add(name);
    need(sources.has(name), "missing_transitive_module_pin");
    for (const match of sources.get(name).toString().matchAll(/(?:from\s*|import\s*\(?\s*)["'](\.{1,2}\/[^"']+\.mjs)["']/g))
      pending.push(path.posix.normalize(path.posix.join(path.posix.dirname(name), match[1])));
  }
  for (const pin of Object.values(plan.historicalInputs)) await pinned(ROOT, pin);
  git("merge-base", "--is-ancestor", NOMINAL_BASE, expectedHead);
  const benchmark = JSON.parse(await pinned(directory, plan.benchmark));
  assertNominalSelection(plan, benchmark);
  need(Array.isArray(plan.slots) && plan.slots.length === 32, "slot_count");
  const requests = new Map(), ids = new Set();
  for (const [index, slot] of plan.slots.entries()) {
    need(slot.ordinal === index + 1 && !ids.has(slot.id) && /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(slot.id) &&
      CASES.includes(slot.caseID) && [1, 2].includes(slot.trial) && CONDITIONS.includes(slot.condition) &&
      slot.condition === `${slot.representation}-${slot.contract}` && Number.isSafeInteger(slot.expectedInputTokens) &&
      slot.expectedInputTokens > 0, "slot_identity");
    ids.add(slot.id); requests.set(slot.id, checkBody(await pinned(directory, slot.request, 1024 * 1024), slot));
  }
  for (const condition of CONDITIONS) {
    const slots = plan.slots.filter(slot => slot.condition === condition);
    need(slots.length === 8 && new Set(slots.map(slot => `${slot.caseID}/${slot.trial}`)).size === 8, "unbalanced_slots");
  }
  for (const slot of plan.slots) {
    const native = plan.slots.find(other => other.representation === "native" && other.contract === slot.contract &&
      other.caseID === slot.caseID && other.trial === slot.trial);
    const original = requests.get(native.id), candidate = requests.get(slot.id);
    need(slot.pairedNativeRequestSHA256 === native.request.sha256 && candidate.prefix === original.prefix &&
      equal(withUser(candidate.body, original.prompt), original.body), "paired_request_drift");
  }
  return { plan, raw, requests, directory };
}

function postOnce(lease, bytes, signal, timeoutMilliseconds) {
  return new Promise(resolve => {
    const chunks = []; let size = 0, finished = false, statusCode = null, contentType = null, complete = false;
    const finish = () => { if (!finished) { finished = true; clearTimeout(timer); resolve({ raw: Buffer.concat(chunks), statusCode, contentType, complete }); } };
    const req = request(lease.baseURL + "/chat/completions", { method: "POST", agent: false, signal,
      headers: { authorization: "Bearer " + lease.apiKey, "content-type": "application/json", accept: "text/event-stream",
        "accept-encoding": "identity", "content-length": bytes.length } }, response => {
      statusCode = response.statusCode; contentType = response.headers["content-type"] ?? null;
      response.on("data", chunk => { size += chunk.length; if (size > LIMIT) req.destroy(); else chunks.push(chunk); });
      response.once("end", () => { complete = response.complete && !response.aborted && size <= LIMIT; finish(); });
      response.once("error", finish); response.once("close", finish);
    });
    const timer = setTimeout(() => { req.destroy(); finish(); }, timeoutMilliseconds);
    req.once("error", finish); req.end(bytes);
  });
}

function summarize(rows, gateway, stopped, stopReason) {
  const known = new Map(), conflicts = new Set();
  for (const row of rows) if (row.usageKnown && row.usageBoundToGateway && row.responseID) {
    const previous = known.get(row.responseID);
    if (previous && !equal(previous, row.usage)) conflicts.add(row.responseID);
    else if (!previous) known.set(row.responseID, row.usage);
  }
  for (const id of conflicts) known.delete(id);
  const subtotal = Object.fromEntries(["inputTokens", "outputTokens", "totalTokens", "reportedCost"].map(key =>
    [key, [...known.values()].reduce((sum, usage) => sum + usage[key], 0)]));
  const complete = !stopped && gateway.closed && !gateway.stopped && rows.every(row => row.qualified);
  const contracts = Object.fromEntries(["current", "explicit"].map(contract => {
    const arms = Object.fromEntries(["native", "pack"].map(representation => {
      const arm = rows.filter(row => row.contract === contract && row.representation === representation);
      return [representation, { slots: arm.length, complete, inputTokens: complete ? arm.reduce((sum, row) => sum + row.usage.inputTokens, 0) : null,
        outputTokens: complete ? arm.reduce((sum, row) => sum + row.usage.outputTokens, 0) : null,
        totalTokens: complete ? arm.reduce((sum, row) => sum + row.usage.totalTokens, 0) : null }];
    }));
    return [contract, { ...arms, observedCompleteReductionPercent: complete ? 100 * (arms.native.totalTokens - arms.pack.totalTokens) / arms.native.totalTokens : null,
      semanticAcceptance: null, completeMinimumAchieved: null, completeTargetAchieved: null }];
  }));
  return { totals: { ...gateway.totals, qualifiedSlots: rows.filter(row => row.qualified).length,
    knownUniqueProviderUsage: subtotal, knownUniqueProviderReceipts: known.size, conflictingResponseIDs: [...conflicts],
    knownUsageWithoutStableResponseID: rows.filter(row => row.usageKnown && !row.responseID).length,
    knownUsageWithoutGatewayBinding: rows.filter(row => row.usageKnown && !row.usageBoundToGateway).length,
    completeProviderTokens: complete ? subtotal.totalTokens : null,
    remoteRequestCount: null, independentBilling: null }, summary: { complete, stopped: !complete, stopReason, contracts } };
}

async function executePrepared(options, prepared) {
  const { mode, planSHA256, expectedHead, apiKey, fixtureUpstream } = options, { plan, raw, requests } = prepared;
  const outDir = path.resolve(options.outDir), controller = new AbortController(), onSignal = () => controller.abort();
  need(outDir !== prepared.directory && !outDir.startsWith(prepared.directory + path.sep), "output_reuses_plan");
  await mkdir(outDir, { mode: 0o700 });
  const put = async (name, value) => writeFile(inside(outDir, name), value, { flag: "wx", mode: 0o600, flush: true });
  const rows = plan.slots.map(slot => ({ ordinal: slot.ordinal, id: slot.id, caseID: slot.caseID, condition: slot.condition,
    contract: slot.contract, representation: slot.representation, trial: slot.trial, expectedInputTokens: slot.expectedInputTokens,
    attempted: false, qualified: false, status: "unattempted", problems: [], usageKnown: false, usageBoundToGateway: false, usage: emptyUsage(),
    responseID: null, responseModel: null, responseProvider: null, finalAnswerStructurallyValid: null,
    requestSHA256: slot.request.sha256, responseSHA256: null, gateway: null }));
  const saveLedger = async () => { await writeFile(path.join(outDir, "slot-ledger.tmp"), json({ campaignID: plan.campaignID, plannedSlots: 32, rows }), { mode: 0o600, flush: true });
    await rename(path.join(outDir, "slot-ledger.tmp"), path.join(outDir, "slot-ledger.json")); };
  await put("plan.json", raw); await mkdir(path.join(outDir, "responses")); await saveLedger();
  let gateway, gatewayReceipt = { closed: false, stopped: true, totals: { dispatchAttempts: 0, forwardedRequests: 0, rejectedRequests: 0 } };
  let stopped = false, stopReason = null; const responseIDs = new Set(), startedAt = new Date().toISOString();
  const stop = reason => { stopped = true; stopReason ??= reason; };
  const event = async (kind, row) => appendFile(path.join(outDir, "runner-events.ndjson"), JSON.stringify({ at: new Date().toISOString(), kind, slotID: row?.id ?? null }) + "\n", { mode: 0o600, flush: true });
  process.once("SIGINT", onSignal); process.once("SIGTERM", onSignal);
  try {
    gateway = await startGateway({ mode, apiKey, fixtureUpstream, slots: plan.slots, outDir: path.join(outDir, "gateway"),
      signal: controller.signal, timeoutMilliseconds: plan.policy.timeoutMilliseconds });
    for (const [index, slot] of plan.slots.entries()) {
      if (controller.signal.aborted || gateway.snapshot().stopped) { stop("campaign_interrupted_or_gateway_stopped"); break; }
      const row = rows[index], frozen = requests.get(slot.id); let lease, reply;
      try {
        need(git("rev-parse", "HEAD").toString().trim() === expectedHead && hash(frozen.raw) === slot.request.sha256, "pre_dispatch_identity");
        row.attempted = true; row.status = "in-progress"; row.startedAt = new Date().toISOString(); await saveLedger(); await event("slot_intent", row);
        lease = gateway.reserveSlot(slot.id, { expectedSystem: frozen.system, expectedPrompt: frozen.prompt, variants: slot.systemVariants });
        try { reply = await postOnce(lease, frozen.raw, controller.signal, plan.policy.timeoutMilliseconds); }
        finally { row.gateway = await gateway.closeSlot(); }
        const receipt = row.gateway; let observedRaw = reply.raw, captureVerified = false;
        try {
          observedRaw = await pinned(outDir, { file: `gateway/${String(slot.ordinal).padStart(2, "0")}-${slot.id}/response-body.bin`,
            bytes: receipt.response?.bytes, sha256: receipt.response?.sha256 });
          captureVerified = true;
        } catch { row.problems.push("upstream_capture_unverified"); }
        const analysis = analyzeReplaySse(observedRaw), { text, ...fields } = analysis, outerProblems = row.problems;
        Object.assign(row, fields, { problems: [...fields.problems, ...outerProblems], usageBoundToGateway: captureVerified,
          analysisSource: captureVerified ? "verified-gateway-capture" : "unverified-local-mirror" });
        row.responseSHA256 = hash(observedRaw); row.localMirrorSHA256 = hash(reply.raw);
        if (!reply.complete || reply.statusCode !== 200 || !/^text\/event-stream(?:;|$)/i.test(reply.contentType ?? "") ||
            receipt.dispatchAttempts !== 1 || receipt.forwardedRequests !== 1 || receipt.rejectedRequests !== 0 ||
            !receipt.closed || !receipt.requestBodyComplete || !receipt.upstreamComplete || !receipt.upstreamTransportClosed ||
            receipt.violations.length || !receipt.response?.complete || !receipt.response.rawByteExact || receipt.response.credentialRedacted)
          row.problems.push("transport_not_qualified");
        if (receipt.request?.sha256 !== row.requestSHA256 || receipt.request?.bytes !== frozen.raw.length) row.problems.push("request_identity_mismatch");
        if (receipt.response?.sha256 !== row.localMirrorSHA256 || receipt.response?.bytes !== reply.raw.length) row.problems.push("response_identity_mismatch");
        if (row.responseID && responseIDs.has(row.responseID)) row.problems.push("duplicate_response_id");
        if (row.responseID) responseIDs.add(row.responseID);
        if (row.usageKnown && row.usage.inputTokens !== slot.expectedInputTokens) row.problems.push("input_count_drift");
        if (row.usageKnown && row.usage.outputTokens > plan.policy.maxOutputTokens) row.problems.push("output_cap_exceeded");
        row.qualified = analysis.qualified && row.problems.length === 0;
        const prefix = `responses/${String(row.ordinal).padStart(2, "0")}-${row.id}`;
        row.artifacts = { sse: `${prefix}.sse`, analysis: `${prefix}.json`, text: `${prefix}.txt` };
        await put(row.artifacts.sse, observedRaw); await put(row.artifacts.analysis, json(analysis)); await put(row.artifacts.text, text);
        if (row.localMirrorSHA256 !== row.responseSHA256) { row.artifacts.mirror = `${prefix}.mirror.sse`; await put(row.artifacts.mirror, reply.raw); }
        row.status = row.qualified ? "qualified" : "stopped";
        if (!row.qualified) stop(row.problems[0] ?? "unqualified_response");
      } catch { row.qualified = false; row.status = "stopped"; row.problems.push("runner_or_evidence_failure"); stop("runner_or_evidence_failure"); }
      row.finishedAt = new Date().toISOString(); await saveLedger(); await event("slot_closed", row);
      if (stopped) break;
      if (mode === "live" && index < 31) await delay(plan.policy.minimumIntervalMilliseconds, undefined, { signal: controller.signal });
    }
  } catch { stop(controller.signal.aborted ? "campaign_interrupted" : "runner_or_evidence_failure"); }
  finally {
    if (gateway) { try { gatewayReceipt = await gateway.close(); } catch { stop("gateway_cleanup_failure"); } }
    process.removeListener("SIGINT", onSignal); process.removeListener("SIGTERM", onSignal);
  }
  if (!gatewayReceipt.closed || gatewayReceipt.stopped) stop("gateway_not_qualified");
  let sourceIdentityPreserved = true;
  try {
    need(git("rev-parse", "HEAD").toString().trim() === expectedHead &&
      git("rev-parse", "HEAD^{tree}").toString().trim() === plan.sourceTree, "final_source_head_identity");
    for (const pin of plan.sourceFiles) await pinned(ROOT, pin);
  } catch { sourceIdentityPreserved = false; stop("final_source_identity_changed"); }
  const report = { schema: "json-pack-api-replay-result-1", campaignID: plan.campaignID, mode, planSHA256, sourceCommit: expectedHead,
    plannedSlots: 32, rows, ...summarize(rows, gatewayReceipt, stopped, stopReason), gateway: gatewayReceipt, sourceIdentityPreserved,
    accounting: mode === "fixture" ? "Synthetic loopback SSE counters; no provider or inference" :
      "Provider-reported SSE usage; not SDK usage or independent billing", installedIntegrationProof: false,
    nativeHostExecution: false, producerExecution: false, productionActivation: false,
    newInferenceCalls: mode === "fixture" ? 0 : null };
  await saveLedger(); await put("result.json", json(report));
  await put("terminal.json", json({ campaignID: plan.campaignID, mode, startedAt, finishedAt: new Date().toISOString(),
    ...report.summary, totals: report.totals, gatewayClosed: gatewayReceipt.closed }));
  return report;
}

export async function executeReplay(options) { return executePrepared(options, await preflight(options)); }

/** Qualification-only preflight; checks the same frozen inputs without dispatch. */
export async function verifyNominalPlan(options) {
  const { plan } = await preflight(options);
  return { campaignID: plan.campaignID, slots: plan.slots.length, sourceCommit: plan.sourceCommit, dispatches: 0 };
}

async function main() {
  const { values } = parseArgs({ options: { plan: { type: "string" }, "plan-sha": { type: "string" }, "expected-head": { type: "string" },
    out: { type: "string" }, mode: { type: "string" }, "fixture-upstream": { type: "string" } } });
  const options = { planDirectory: values.plan, planSHA256: values["plan-sha"], expectedHead: values["expected-head"],
    outDir: values.out, mode: values.mode, fixtureUpstream: values["fixture-upstream"] };
  const prepared = await preflight(options); // All immutable identities are checked before the sole credential lookup.
  if (options.mode === "live") options.apiKey = process.env.LEAN_OPENROUTER_NATIVE_TEST_KEY;
  const result = await executePrepared(options, prepared);
  console.log(json({ campaignID: result.campaignID, summary: result.summary, totals: result.totals }));
  if (!result.summary.complete) process.exitCode = 1;
}
if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url)
  main().catch(() => { console.error("Replay failed closed; inspect retained evidence if the output directory was created."); process.exitCode = 1; });
