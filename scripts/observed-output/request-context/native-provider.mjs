/**
 * Owned scripted endpoint for the native request-boundary proof. No model inference.
 * MIT donor: HuGR-Lean 5b09c0340704356616da38c48964f86119db10bc,
 * scripts/automatic-host-proof.mjs:createProvider/assertNextRequest. Changes:
 * two distinct sequential native tools, raw Buffer capture, bounded receipts,
 * poison-on-error, and independent validation of the expansive marker.
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";

export const FIXTURE_PREFIX = "~hugr-boundary/1~";
export const FIXTURE_PROMPT = "Locate src/core/types.ts with glob, then read that file, and finish.";
export const FIXTURE_KEY = "local-boundary-fixture";
const MAX_BODY = 4 * 1024 * 1024;
const hash = value => createHash("sha256").update(value).digest("hex");
const json = value => JSON.stringify(value, null, 2) + "\n";

/** This proof admits canonical SDK JSON only; no encoder/parser implementation is imported. */
export function capturedBody(raw) {
  assert(Buffer.isBuffer(raw) && raw.length > 0 && raw.length <= MAX_BODY, "Invalid body byte bound");
  const text = new TextDecoder("utf-8", { fatal: true }).decode(raw);
  const body = JSON.parse(text);
  assert.equal(JSON.stringify(body), text, "Native SDK body is not canonical JS JSON; retain and reject this proof scope");
  assert(body && typeof body === "object" && !Array.isArray(body));
  assert.equal(body.model, "boundary"); assert.equal(body.stream, true);
  assert(Array.isArray(body.messages) && body.messages.length > 0 && body.messages.length <= 512);
  return { text, body };
}

export function fixtureCalls(cwd) {
  return [
    { id: "boundary_glob", type: "function", function: { name: "glob", arguments: JSON.stringify({ pattern: "src/core/types.ts", path: cwd }) } },
    { id: "boundary_read", type: "function", function: { name: "read", arguments: JSON.stringify({ filePath: path.join(cwd, "src/core/types.ts") }) } },
  ];
}

export function visibleResults(body, mode) {
  return body.messages.flatMap((message, messageIndex) => {
    if (message.role !== "tool") return [];
    assert.equal(typeof message.content, "string", "Native result must be a text string");
    const marked = message.content.startsWith(FIXTURE_PREFIX);
    assert.equal(marked, mode === "probe", "Missing/unexpected probe marker in receiver body");
    return [{ messageIndex, callID: message.tool_call_id,
      text: mode === "probe" ? message.content.slice(FIXTURE_PREFIX.length) : message.content }];
  });
}

export function assertNativeHistory(body, calls, count, mode) {
  const returned = body.messages.flatMap((message, messageIndex) => {
    if (!message.tool_calls) return [];
    assert.equal(message.role, "assistant"); assert(Array.isArray(message.tool_calls));
    return message.tool_calls.map(call => ({ call, messageIndex }));
  });
  const results = visibleResults(body, mode);
  assert.equal(returned.length, count, "Unexpected native call history length");
  assert.equal(results.length, count, "Unexpected native result history length");
  for (let index = 0; index < count; index++) {
    assert.deepEqual(returned[index].call, calls[index], "Host changed the issued call/argument string");
    assert.equal(results[index].callID, calls[index].id, "Result order/identity differs");
    assert(returned[index].messageIndex < results[index].messageIndex, "Result precedes its call");
    if (index) assert(results[index - 1].messageIndex < returned[index].messageIndex, "Calls were not sequential");
  }
  return results;
}

/** Only supplies scripted completions. Native OpenCode alone executes glob/read and builds history. */
export async function createNativeProvider({ directory, cwd, mode, onFailure = () => {} }) {
  assert(["identity", "probe", "disabled"].includes(mode));
  const calls = fixtureCalls(cwd), requests = [], errors = [];
  let arrivals = 0, active = false, pending = 0;
  const drains = [];
  await writeFile(path.join(directory, "scripted-calls.json"), json(calls), { flag: "wx" });
  const server = createServer(async (req, res) => {
    const ordinal = ++arrivals, overlap = active; active = true; pending++;
    const receipt = { ordinal, arrivedAt: new Date().toISOString(), method: req.method, path: req.url,
      remoteAddress: req.socket.remoteAddress, headers: {}, requestBytes: null, requestSHA256: null,
      responseBytes: null, responseSHA256: null, error: null };
    try {
      assert.equal(overlap, false, "Overlapping requests");
      assert.equal(errors.length, 0, "Fixture already stopped"); assert(ordinal <= 3, "Unexpected fourth request");
      assert.equal(req.method, "POST"); assert.equal(req.url, "/v1/chat/completions");
      assert.equal(req.socket.remoteAddress, "127.0.0.1");
      assert.equal(req.headers.authorization, "Bearer " + FIXTURE_KEY, "Only the fixed synthetic key is accepted");
      for (const name of ["content-type", "content-length", "accept", "user-agent"])
        if (req.headers[name] !== undefined) receipt.headers[name] = req.headers[name];
      const chunks = []; let size = 0;
      for await (const chunk of req) {
        size += chunk.length; assert(size <= MAX_BODY, "Request exceeds byte bound"); chunks.push(Buffer.from(chunk));
      }
      const raw = Buffer.concat(chunks, size);
      receipt.requestBytes = raw.length; receipt.requestSHA256 = hash(raw);
      await writeFile(path.join(directory, `request-${ordinal}.bin`), raw, { flag: "wx" });
      const { body } = capturedBody(raw);
      assert.equal(errors.length, 0, "Fixture already stopped while body arrived");
      const results = assertNativeHistory(body, calls, ordinal - 1, mode);
      if (ordinal === 1) {
        assert(["glob", "read"].every(name => body.tools?.some(tool => tool.function?.name === name)), "Native tools unavailable");
        const users = body.messages.filter(message => message.role === "user");
        assert.equal(users.length, 1, "Fresh session must have one user submission");
        assert(JSON.stringify(users[0].content).includes(FIXTURE_PROMPT), "Missing owned task");
      }
      if (ordinal === 2) assert(results[0].text.includes("src/core/types.ts"), "Native glob did not discover the owned source file");
      requests.push({ ordinal, body, results, raw });
      const call = calls[ordinal - 1];
      const delta = call ? { role: "assistant", tool_calls: [{ index: 0, ...call }] }
        : { role: "assistant", content: "BOUNDARY_FIXTURE_DONE" };
      const chunk = (value, finish_reason = null) => ({ id: `boundary-fixture-${mode}-${ordinal}`,
        object: "chat.completion.chunk", created: 1, model: "boundary",
        choices: [{ index: 0, delta: value, finish_reason }] });
      const response = Buffer.from(`data: ${JSON.stringify(chunk(delta))}\n\ndata: ${JSON.stringify(chunk({}, call ? "tool_calls" : "stop"))}\n\ndata: [DONE]\n\n`);
      receipt.responseBytes = response.length; receipt.responseSHA256 = hash(response);
      await writeFile(path.join(directory, `response-${ordinal}.sse`), response, { flag: "wx" });
      res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "close" });
      res.end(response);
    } catch (error) {
      receipt.error = error.message; errors.push(error.message);
      if (!res.headersSent) res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: { message: error.message, type: "owned_fixture_rejection" } }));
    } finally {
      receipt.finishedAt = new Date().toISOString(); active = false;
      try { await writeFile(path.join(directory, `http-${ordinal}.json`), json(receipt), { flag: "wx" }); }
      catch (error) { errors.push(error.message); }
      pending--; if (!pending) for (const resolve of drains.splice(0)) resolve();
      if (errors.length) onFailure(new Error(errors[0]));
    }
  });
  await new Promise((resolve, reject) => { server.once("error", reject); server.listen(0, "127.0.0.1", resolve); });
  const drain = async () => {
    if (!pending) return;
    let timer;
    try { await Promise.race([new Promise(resolve => drains.push(resolve)),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error("Fixture capture drain exceeded 3000 ms")), 3000); })]); }
    finally { clearTimeout(timer); }
  };
  return { origin: `http://127.0.0.1:${server.address().port}`, calls, requests, errors, drain,
    get arrivals() { return arrivals; }, get active() { return active; },
    async close() { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); await drain(); } };
}
