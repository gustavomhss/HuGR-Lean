import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { once } from "node:events";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import http, { createServer, type ServerResponse } from "node:http";
import { syncBuiltinESMExports } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test, type TestContext } from "node:test";
// @ts-expect-error Research-only JavaScript has no declaration file.
import { executeReplay } from "../scripts/observed-output/json-pack/replay-runner.mjs";
// @ts-expect-error Frozen route constants; importing never executes the producer.
import { MODEL, OPENROUTER_BODY } from "../scripts/observed-output/utility-client.mjs";

type Any = Record<string, any>;
const ROOT = fileURLToPath(new URL("../", import.meta.url)), HERE = "scripts/observed-output/json-pack";
const CASES = ["case-1-versions", "case-2-partial-fanout", "case-3-unrelated-equal", "case-4-no-gain"];
const systems = { current: "Frozen current fixture contract.", explicit: "Frozen explicit fixture answer and limitations contract." };
const sha = (value: Buffer | string): string => createHash("sha256").update(value).digest("hex");
const pin = (file: string, raw: Buffer | string): Any => ({ file, bytes: Buffer.byteLength(raw), sha256: sha(raw) });
const git = (...args: string[]): string => execFileSync("git", args, { cwd: ROOT }).toString().trim();
const empty = Buffer.from("{}\n");

async function sourcePins(): Promise<Any[]> {
  const pending = [`${HERE}/replay-runner.mjs`, `${HERE}/replay-sse.mjs`, `${HERE}/replay-plan.py`], files = new Map<string, Buffer>();
  while (pending.length) {
    const name = pending.pop()!; if (files.has(name)) continue;
    const raw = await readFile(path.join(ROOT, name)); files.set(name, raw);
    if (!name.endsWith(".mjs")) continue;
    for (const match of raw.toString().matchAll(/(?:from\s*|import\s*\(?\s*)["'](\.{1,2}\/[^"']+\.mjs)["']/g))
      pending.push(path.posix.normalize(path.posix.join(path.posix.dirname(name), match[1]!)));
  }
  return [...files].sort(([left], [right]) => left.localeCompare(right)).map(([name, raw]) => pin(name, raw));
}

type FixtureMode = "normal" | "unknown" | "duplicate" | "invalid-answer" | "transport" | "input-drift";
function response(slot: Any, ordinal: number, mode: FixtureMode): Buffer {
  const id = `fixture-${mode === "duplicate" && ordinal === 2 ? 1 : ordinal}`;
  const identity = { id, object: "chat.completion.chunk", created: 1, model: MODEL.modelID, provider: "Nvidia" };
  const text = mode === "invalid-answer" && ordinal === 2 ? "{" : '{"answer":{"ok":true},"limitations":[]}';
  const input = slot.expectedInputTokens + (mode === "input-drift" && ordinal === 2 ? 1 : 0);
  const finish: Any = { ...identity, choices: [{ index: 0, delta: {}, finish_reason: "stop" }] };
  if (!(mode === "unknown" && ordinal === 2)) finish.usage = { prompt_tokens: input, completion_tokens: 7,
    total_tokens: input + 7, cost: 0, completion_tokens_details: { reasoning_tokens: 0 } };
  return Buffer.from([JSON.stringify({ ...identity, choices: [{ index: 0, delta: { role: "assistant", content: text }, finish_reason: null }] }),
    JSON.stringify(finish), "[DONE]"].map(value => "data: " + value + "\n\n").join(""));
}

async function fixture(t: TestContext, mode: FixtureMode = "normal") {
  const directory = await mkdtemp(path.join(tmpdir(), "json-pack-replay-test-")), planDirectory = path.join(directory, "plan");
  await mkdir(planDirectory); await mkdir(path.join(planDirectory, "requests"));
  const slots: Any[] = [], bodies = new Map<string, Buffer>();
  for (const caseID of CASES) for (const trial of [1, 2]) for (const contract of ["current", "explicit"] as const)
    for (const representation of ["native", "pack"]) {
      const result = JSON.stringify({ fixture: true, representation, caseID });
      const prompt = "Use only this fixture.\n\nNative call:\n{\"name\":\"copy_message\",\"arguments\":{}}\n\nCompleted native result:\n" + result;
      const body = { model: MODEL.modelID, messages: [{ role: "system", content: [{ type: "text", text: systems[contract] }] },
        { role: "user", content: [{ type: "text", text: prompt }] }], max_tokens: 4096, temperature: 0, stream: true,
      ...structuredClone(OPENROUTER_BODY), usage: { include: true } };
      const id = `jp1-${caseID}-${representation}-${contract}-${trial}`, ordinal = slots.length + 1, raw = Buffer.from(JSON.stringify(body));
      const file = `requests/${String(ordinal).padStart(2, "0")}-${id}.json`; bodies.set(id, raw);
      slots.push({ ordinal, id, caseID, trial, contract, representation, condition: `${representation}-${contract}`,
        request: pin(file, raw), promptSHA256: sha(prompt), systemSHA256: sha(systems[contract]), systemVariants: systems,
        resultSHA256: sha(result), historicalNativeWorkflowID: `${caseID}-native-${contract}-${trial}`,
        expectedInputTokens: representation === "native" ? 42 : 20 });
      await writeFile(path.join(planDirectory, file), raw);
    }
  for (const slot of slots) slot.historicalNativeRequestSHA256 = sha(bodies.get(`jp1-${slot.caseID}-native-${slot.contract}-${slot.trial}`)!);
  const plan: Any = { schema: "json-pack-api-replay-plan-1", campaignID: "JSON-PACK-20261207-api-replay-1",
    sourceCommit: git("rev-parse", "HEAD"), sourceTree: git("rev-parse", "HEAD^{tree}"), sourceFiles: await sourcePins(),
    historicalInputs: {}, benchmark: pin("benchmark-report.json", empty), slots,
    policy: { plannedSlots: 32, maximumDispatchAttempts: 32, maximumDispatchAttemptsPerSlot: 1, operatorRetries: 0,
      replacementSlots: 0, modelRepairs: 0, availabilityModelProbes: 0, timeoutMilliseconds: 300000, minimumIntervalMilliseconds: 10000,
      maxOutputTokens: 4096, temperature: 0, reasoning: OPENROUTER_BODY.reasoning, model: MODEL.modelID,
      provider: OPENROUTER_BODY.provider, endpoint: "https://openrouter.ai/api/v1/chat/completions", selection: "smallestBytes", scope: "result-only",
      minimumCompleteReductionPercent: 40, targetCompleteReductionPercent: [70, 90] },
    selectionFrozenBeforeInference: true, newInferenceCallsDuringPlanning: 0, nativeBodiesByteExact: 16, candidateChangesOnlyResult: 16,
    nativeHostExecution: false, producerExecution: false, installedIntegrationProof: false };
  await writeFile(path.join(planDirectory, "benchmark-report.json"), empty);
  const save = async (): Promise<string> => {
    const raw = Buffer.from(JSON.stringify(plan, null, 2) + "\n"); await writeFile(path.join(planDirectory, "plan.json"), raw); return sha(raw);
  };
  const requests: Buffer[] = [];
  const server = createServer(async (req, res: ServerResponse) => {
    const chunks: Buffer[] = []; for await (const chunk of req) chunks.push(chunk); requests.push(Buffer.concat(chunks));
    assert.equal(req.method, "POST"); assert.equal(req.url, "/api/v1/chat/completions");
    if (mode === "transport" && requests.length === 2) { res.writeHead(503, { "content-type": "application/json" }); res.end('{"error":"fixture unavailable"}'); return; }
    res.writeHead(200, { "content-type": "text/event-stream" }); res.end(response(slots[requests.length - 1]!, requests.length, mode));
  });
  server.listen(0, "127.0.0.1"); await once(server, "listening");
  const address = server.address(); assert(address && typeof address !== "string");
  t.after(async () => { server.closeAllConnections(); await new Promise<void>(done => server.close(() => done())); await rm(directory, { recursive: true, force: true }); });
  const options: Any = { planDirectory, planSHA256: await save(), expectedHead: plan.sourceCommit, outDir: path.join(directory, "result"),
    mode: "fixture", fixtureUpstream: `http://127.0.0.1:${address.port}/api/v1/chat/completions` };
  return { plan, bodies, requests, options, save, directory, planDirectory };
}

test("replay retains all 32 exact bodies, provider usage and fresh matched denominators", async t => {
  const f = await fixture(t), result = await executeReplay(f.options);
  assert.equal(f.requests.length, 32); assert.equal(result.rows.length, 32); assert.equal(result.summary.complete, true);
  assert.equal(result.totals.dispatchAttempts, 32); assert.equal(result.totals.qualifiedSlots, 32);
  assert.deepEqual(result.totals.knownUniqueProviderUsage, { inputTokens: 992, outputTokens: 224, totalTokens: 1216, reportedCost: 0 });
  assert.equal(result.totals.completeProviderTokens, 1216); assert.equal(result.totals.remoteRequestCount, null);
  assert.equal(result.totals.independentBilling, null); assert.equal(result.newInferenceCalls, 0);
  assert.equal(result.sourceIdentityPreserved, true); assert.match(result.accounting, /Synthetic loopback/);
  for (const [index, slot] of f.plan.slots.entries()) {
    assert.deepEqual(f.requests[index], f.bodies.get(slot.id));
    const row = result.rows[index]; assert.equal(row.qualified, true); assert.equal(row.finalAnswerStructurallyValid, true);
    assert.equal(row.requestSHA256, slot.request.sha256); assert.equal(row.gateway.request.sha256, slot.request.sha256);
    const raw = await readFile(path.join(f.options.outDir, row.artifacts.sse)); assert.equal(sha(raw), row.responseSHA256);
    assert.equal(row.gateway.response.sha256, row.responseSHA256); assert.equal(row.gateway.closed, true);
  }
  for (const contract of ["current", "explicit"]) {
    const summary = result.summary.contracts[contract];
    assert.equal(summary.native.totalTokens, 392); assert.equal(summary.pack.totalTokens, 216);
    assert.equal(summary.observedCompleteReductionPercent, 100 * (392 - 216) / 392);
    assert.equal(summary.semanticAcceptance, null); assert.equal(summary.completeMinimumAchieved, null);
  }
  assert.equal(JSON.parse(await readFile(path.join(f.options.outDir, "slot-ledger.json"), "utf8")).rows.length, 32);
  assert.equal(JSON.parse(await readFile(path.join(f.options.outDir, "terminal.json"), "utf8")).gatewayClosed, true);
});

test("malformed final JSON is a quality failure without erasing cost or stopping qualified accounting", async t => {
  const f = await fixture(t, "invalid-answer"), result = await executeReplay(f.options);
  assert.equal(f.requests.length, 32); assert.equal(result.summary.complete, true); assert.equal(result.totals.completeProviderTokens, 1216);
  assert.equal(result.rows[1].qualified, true); assert.equal(result.rows[1].finalAnswerStructurallyValid, false);
  assert.equal(result.rows[1].usage.totalTokens, 27); assert.equal(await readFile(path.join(f.options.outDir, result.rows[1].artifacts.text), "utf8"), "{");
});

test("a corrupted local mirror cannot replace the independently captured upstream accounting", async t => {
  const f = await fixture(t), originalRequest = http.request;
  http.request = ((...args: any[]) => {
    const options = args[1], callback = args[2];
    if (String(options?.headers?.authorization).startsWith("Bearer p13-local-")) args[2] = (incoming: any) => {
      const emit = incoming.emit, chunks: Buffer[] = [];
      incoming.emit = function (event: string, ...values: any[]) {
        if (event === "data") { chunks.push(Buffer.from(values[0])); return true; }
        if (event === "end") emit.call(this, "data", Buffer.from(Buffer.concat(chunks).toString()
          .replace('"completion_tokens":7', '"completion_tokens":8').replace('"total_tokens":49', '"total_tokens":50')));
        return emit.call(this, event, ...values);
      };
      callback(incoming);
    };
    return Reflect.apply(originalRequest, http, args);
  }) as typeof http.request;
  syncBuiltinESMExports();
  let result: Any;
  try { result = await executeReplay(f.options); }
  finally { http.request = originalRequest; syncBuiltinESMExports(); }
  assert.equal(f.requests.length, 1); assert.equal(result.summary.complete, false);
  const row = result.rows[0]; assert.equal(row.qualified, false); assert(row.problems.includes("response_identity_mismatch"));
  assert.equal(row.usageKnown, true); assert.equal(row.usageBoundToGateway, true); assert.equal(row.usage.totalTokens, 49);
  assert.equal(result.totals.knownUniqueProviderUsage.totalTokens, 49);
  assert.equal(row.responseSHA256, row.gateway.response.sha256); assert.notEqual(row.localMirrorSHA256, row.responseSHA256);
  assert.match(await readFile(path.join(f.options.outDir, row.artifacts.mirror), "utf8"), /"total_tokens":50/);
  const analysis = JSON.parse(await readFile(path.join(f.options.outDir, row.artifacts.analysis), "utf8"));
  assert.equal(analysis.qualified, true); assert.deepEqual(analysis.problems, []); assert.equal(analysis.usage.totalTokens, 49);
});

test("unknown usage, duplicate response IDs, transport failure and token drift stop before slot three", async t => {
  for (const mode of ["unknown", "duplicate", "transport", "input-drift"] as const) await t.test(mode, async child => {
    const f = await fixture(child, mode), result = await executeReplay(f.options);
    assert.equal(f.requests.length, 2); assert.equal(result.totals.dispatchAttempts, 2); assert.equal(result.rows.length, 32);
    assert.equal(result.summary.complete, false); assert.equal(result.summary.stopped, true);
    assert.equal(result.rows[0].qualified, true); assert.equal(result.rows[1].qualified, false);
    assert(result.rows.slice(2).every((row: Any) => row.attempted === false && row.usage.totalTokens === null && row.status === "unattempted"));
    assert.equal(result.totals.completeProviderTokens, null); assert.equal(result.summary.contracts.current.native.totalTokens, null);
    assert.equal(result.totals.knownUniqueProviderUsage.totalTokens, mode === "input-drift" ? 77 : mode === "duplicate" ? 0 : 49);
    assert.equal(result.gateway.closed, true); assert.equal(result.rows[1].gateway.closed, true);
    if (mode === "duplicate" || mode === "input-drift") {
      const parserReceipt = JSON.parse(await readFile(path.join(f.options.outDir, result.rows[1].artifacts.analysis), "utf8"));
      assert.equal(parserReceipt.qualified, true); assert.deepEqual(parserReceipt.problems, []);
      assert(result.rows[1].problems.includes(mode === "duplicate" ? "duplicate_response_id" : "input_count_drift"));
    }
    if (mode === "duplicate") {
      assert(result.rows[1].problems.includes("duplicate_response_id")); assert.equal(result.rows[1].usageKnown, true);
      assert.equal(result.rows[0].usage.totalTokens, 49); assert.equal(result.rows[1].usage.totalTokens, 27);
      assert.deepEqual(result.totals.conflictingResponseIDs, ["fixture-1"]);
    }
    if (mode === "transport") assert.equal(await readFile(path.join(f.options.outDir, result.rows[1].artifacts.sse), "utf8"), '{"error":"fixture unavailable"}');
  });
});

test("all frozen requests are checked before dispatch, including changed routes and native calls", async t => {
  for (const mutation of ["route", "call", "uncanonical"] as const) await t.test(mutation, async child => {
    const f = await fixture(child), slot = f.plan.slots[1], body = JSON.parse(f.bodies.get(slot.id)!.toString());
    if (mutation === "route") body.provider.only = ["other-provider"];
    if (mutation === "call") body.messages[1].content[0].text = body.messages[1].content[0].text.replace("copy_message", "other_call");
    const raw = Buffer.from((mutation === "uncanonical" ? " " : "") + JSON.stringify(body));
    slot.request = pin(slot.request.file, raw); slot.promptSHA256 = sha(body.messages[1].content[0].text);
    await writeFile(path.join(f.planDirectory, slot.request.file), raw); f.options.planSHA256 = await f.save();
    await assert.rejects(executeReplay(f.options)); assert.equal(f.requests.length, 0);
  });
});

test("plan hash, HEAD, committed pins, transitive closure and 32-slot balance fail closed", async t => {
  for (const mutation of ["hash", "head", "source", "closure", "slot-count", "existing-output"] as const) await t.test(mutation, async child => {
    const f = await fixture(child);
    if (mutation === "hash") f.options.planSHA256 = "0".repeat(64);
    if (mutation === "head") f.options.expectedHead = "0".repeat(40);
    if (mutation === "source") f.plan.sourceFiles[0].sha256 = "0".repeat(64);
    if (mutation === "closure") f.plan.sourceFiles = f.plan.sourceFiles.filter((pin: Any) => !pin.file.endsWith("/utility-client-evidence.mjs"));
    if (mutation === "slot-count") f.plan.slots.pop();
    if (mutation === "existing-output") await mkdir(f.options.outDir);
    if (!["hash", "head"].includes(mutation)) f.options.planSHA256 = await f.save();
    await assert.rejects(executeReplay(f.options)); assert.equal(f.requests.length, 0);
  });
});
