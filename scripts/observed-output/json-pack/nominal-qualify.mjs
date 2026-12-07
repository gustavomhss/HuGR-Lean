// Exact planned request bodies, owned loopback only; no credentials or inference.
// Donor: gustavomhss/HuGR-Lean (MIT), 425e7d850ff18c7b027a8e9dd0a750a651561649,
// scripts/observed-output/json-pack/readable-qualify.mjs.
// Changes: new nominal runner and campaign-bound receipt; all four controls unchanged.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { once } from "node:events";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { MODEL } from "../utility-client.mjs";
import { executeReplay } from "./nominal-runner.mjs";

const hash = value => createHash("sha256").update(value).digest("hex");
const json = value => JSON.stringify(value, null, 2) + "\n";
const MODES = ["normal", "unknown-usage", "duplicate-identity", "invalid-final-json"];

async function fixture(mode, slots) {
  const requests = [], failures = [];
  const server = createServer(async (request, response) => {
    try {
      assert.equal(request.method, "POST"); assert.equal(request.url, "/api/v1/chat/completions");
      assert.equal(request.headers.authorization, "Bearer p13-fixture-upstream-only");
      const chunks = []; let size = 0;
      for await (const chunk of request) { size += chunk.length; assert(size <= 1024 * 1024); chunks.push(chunk); }
      const raw = Buffer.concat(chunks), slot = slots[requests.length];
      assert(slot, "Unexpected extra dispatch"); assert.equal(hash(raw), slot.request.sha256, "Body differs from the frozen plan");
      requests.push({ ordinal: slot.ordinal, slotID: slot.id, requestSHA256: hash(raw) });
      const idOrdinal = mode === "duplicate-identity" && slot.ordinal === 2 ? 1 : slot.ordinal;
      const common = { id: `gen-fixture-${mode}-${idOrdinal}`, object: "chat.completion.chunk", created: 1,
        model: MODEL.modelID, provider: MODEL.responseProvider };
      const answer = mode === "invalid-final-json" && slot.ordinal === 2 ? "Not a JSON answer."
        : '{"answer":{"synthetic":true},"limitations":[]}';
      const usage = { prompt_tokens: slot.expectedInputTokens, completion_tokens: 7,
        total_tokens: slot.expectedInputTokens + 7, cost: 0,
        completion_tokens_details: { reasoning_tokens: 0 } };
      const data = { ...common, choices: [{ index: 0, delta: { role: "assistant", content: answer }, finish_reason: null }] };
      const terminal = { ...common, choices: [{ index: 0, delta: { content: "" }, finish_reason: "stop" }],
        ...(mode === "unknown-usage" && slot.ordinal === 2 ? {} : { usage }) };
      response.writeHead(200, { "content-type": "text/event-stream", connection: "close" });
      response.end(`: owned offline fixture\n\ndata: ${JSON.stringify(data)}\n\ndata: ${JSON.stringify(terminal)}\n\ndata: [DONE]\n\n`);
    } catch (error) {
      failures.push(error.message); response.writeHead(500, { "content-type": "application/json", connection: "close" });
      response.end('{"error":"fixture_validation_failed"}');
    }
  });
  server.listen(0, "127.0.0.1"); await once(server, "listening");
  return { url: `http://127.0.0.1:${server.address().port}/api/v1/chat/completions`, requests, failures,
    async close() { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); } };
}

export async function qualifyReplay({ planDirectory, outDir }) {
  const raw = await readFile(path.join(planDirectory, "plan.json")), plan = JSON.parse(raw);
  const planSHA256 = hash(raw); await mkdir(outDir);
  const report = { schema: "json-pack-direct-api-qualification-1", campaignID: plan.campaignID, planSHA256, sourceCommit: plan.sourceCommit,
    externalModelCalls: 0, credentialsRead: false, nativeHostExecution: false, producerExecution: false,
    installedIntegrationProof: false, productionActivation: false, controls: [], pass: false };
  try {
    for (const mode of MODES) {
      const upstream = await fixture(mode, plan.slots);
      try {
        const result = await executeReplay({ planDirectory, planSHA256, expectedHead: plan.sourceCommit,
          outDir: path.join(outDir, mode), mode: "fixture", fixtureUpstream: upstream.url });
        assert.equal(result.mode, "fixture"); assert.equal(result.rows.length, 32);
        assert.deepEqual(upstream.failures, [], "Fixture rejected a supposedly exact planned body");
        const stop = mode === "unknown-usage" || mode === "duplicate-identity";
        assert.equal(upstream.requests.length, stop ? 2 : 32, "Unexpected dispatch or a missing planned position");
        assert.equal(result.totals.dispatchAttempts, upstream.requests.length);
        assert.equal(result.totals.forwardedRequests, upstream.requests.length);
        assert.equal(result.summary.complete, !stop); assert.equal(result.summary.stopped, stop);
        if (stop) {
          assert(result.rows.slice(2).every(row => row.attempted === false && row.usageKnown === false), "Dispatch/usage after STOP");
          assert.equal(result.totals.completeProviderTokens, null, "Incomplete campaign cannot have a complete total");
          if (mode === "unknown-usage") assert.equal(result.rows[1].usageKnown, false);
          else assert.equal(result.rows[1].responseID, result.rows[0].responseID);
        } else {
          assert(result.rows.every(row => row.qualified && row.usageKnown));
          assert.equal(result.rows[1].finalAnswerStructurallyValid, mode !== "invalid-final-json");
          assert.equal(result.totals.completeProviderTokens, plan.slots.reduce((sum, slot) => sum + slot.expectedInputTokens + 7, 0));
        }
        report.controls.push({ mode, requests: upstream.requests.length, complete: result.summary.complete,
          stopped: result.summary.stopped, knownRows: result.rows.filter(row => row.usageKnown).length,
          structureInvalidRows: result.rows.filter(row => row.attempted && !row.finalAnswerStructurallyValid).length,
          resultSHA256: hash(await readFile(path.join(outDir, mode, "result.json"))), pass: true });
        await writeFile(path.join(outDir, `${mode}-fixture-receipt.json`), json({ requests: upstream.requests, failures: upstream.failures }), { flag: "wx" });
      } finally { await upstream.close(); }
    }
    report.pass = true;
  } finally { await writeFile(path.join(outDir, "qualification.json"), json(report), { flag: "wx" }); }
  return report;
}

async function main() {
  const { values } = parseArgs({ options: { plan: { type: "string" }, out: { type: "string" } } });
  assert(values.plan && values.out, "--plan and a new --out directory are required");
  console.log(json(await qualifyReplay({ planDirectory: path.resolve(values.plan), outDir: path.resolve(values.out) })));
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) await main();
