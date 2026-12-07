// P13 transport guard; importing this module performs no network or credential read.
// Reuses the unchanged MODEL/OPENROUTER_BODY and deliveredMessages contracts from
// HuGR-Lean 4ca959b3d8a8412f4db32ca960e7ec945eaad31c, paths imported below (MIT).
// This new gateway adds a pre-dispatch budget, per-slot leases and raw transport receipts.
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { once } from "node:events";
import { createServer, request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";
import { appendFileSync, closeSync, mkdirSync, openSync, writeFileSync, writeSync } from "node:fs";
import path from "node:path";
import { MODEL, OPENROUTER_BODY } from "../utility-client.mjs";
import { deliveredMessages } from "../contract-v11/qualification-checks.mjs";

export const REAL_UPSTREAM = "https://openrouter.ai/api/v1/chat/completions";
export const FIXTURE_API_KEY = "p13-fixture-upstream-only";
const ENDPOINT = "/api/v1/chat/completions", MAX_DISPATCHES = 32;
const REQUEST_LIMIT = 1024 * 1024, RESPONSE_LIMIT = 16 * 1024 * 1024, CLEANUP_MS = 1000;
const BODY_KEYS = ["max_tokens", "messages", "model", "provider", "reasoning", "stream", "temperature", "usage"];
const hash = bytes => createHash("sha256").update(bytes).digest("hex");
const json = value => JSON.stringify(value, null, 2) + "\n";
const utc = () => new Date().toISOString();
class GateError extends Error { constructor(code) { super(code); this.code = code; } }
const requireValue = (value, code = "gateway_configuration") => { if (!value) throw new GateError(code); };

function destination(mode, upstreamUrl, fixtureUpstream, apiKey) {
  requireValue(["live", "fixture"].includes(mode));
  if (mode === "live") {
    requireValue(upstreamUrl === undefined || upstreamUrl === REAL_UPSTREAM);
    requireValue(fixtureUpstream === undefined && typeof apiKey === "string" && /^[!-~]{16,512}$/.test(apiKey));
    requireValue(apiKey !== FIXTURE_API_KEY);
    return new URL(REAL_UPSTREAM);
  }
  requireValue(apiKey === undefined && upstreamUrl === undefined && typeof fixtureUpstream === "string");
  let url;
  try { url = new URL(fixtureUpstream); } catch { throw new GateError("gateway_configuration"); }
  requireValue(url.protocol === "http:" && url.hostname === "127.0.0.1" && Number(url.port) > 0 &&
    url.pathname === ENDPOINT && !url.username && !url.password && !url.search && !url.hash);
  return url;
}

function validateBody(bytes, lease) {
  try {
    const body = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    // The pinned native serializer emits exactly these JSON.stringify UTF-8 bytes.
    // Reject duplicate keys/ambiguous encodings; forward the original buffer unchanged.
    assert(bytes.equals(Buffer.from(JSON.stringify(body))));
    assert.deepEqual(Object.keys(body).sort(), BODY_KEYS);
    assert.equal(body.model, MODEL.modelID); assert.equal(body.max_tokens, 4096);
    assert.equal(body.temperature, 0); assert.equal(body.stream, true);
    assert.deepEqual(body.provider, OPENROUTER_BODY.provider);
    assert.deepEqual(body.reasoning, OPENROUTER_BODY.reasoning);
    assert.deepEqual(body.usage, { include: true });
    return deliveredMessages(body.messages, lease.prompt, lease.system, lease.variants);
  } catch { throw new GateError("request_policy_rejected"); }
}

async function bounded(promise) {
  let timer;
  try { return await Promise.race([promise.then(() => true, () => true),
    new Promise(resolve => { timer = setTimeout(() => resolve(false), CLEANUP_MS); })]); }
  finally { clearTimeout(timer); }
}

/** No environment credential lookup. Live has exactly one fixed destination; fixture cannot take a real key. */
export async function startGateway({ apiKey, slots, outDir, mode, upstreamUrl, fixtureUpstream, signal, onViolation = () => {},
  timeoutMilliseconds = 300000 }) {
  const target = destination(mode, upstreamUrl, fixtureUpstream, apiKey);
  requireValue(Array.isArray(slots) && slots.length > 0 && slots.length <= MAX_DISPATCHES);
  requireValue(mode !== "live" || slots.length === MAX_DISPATCHES);
  requireValue(Number.isSafeInteger(timeoutMilliseconds) && timeoutMilliseconds > 0 && timeoutMilliseconds <= 300000);
  requireValue(!signal?.aborted && typeof onViolation === "function");
  const planned = slots.map(slot => ({ id: slot.id, promptSHA256: slot.promptSHA256 ?? slot.prompt?.sha256, systemSHA256: slot.systemSHA256 }));
  requireValue(new Set(planned.map(slot => slot.id)).size === planned.length);
  for (const slot of planned) requireValue(typeof slot.id === "string" && /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(slot.id) &&
    /^[a-f0-9]{64}$/.test(slot.promptSHA256) && /^[a-f0-9]{64}$/.test(slot.systemSHA256));
  const upstreamKey = mode === "live" ? apiKey : FIXTURE_API_KEY, secret = Buffer.from(upstreamKey);
  requireValue(typeof outDir === "string" && path.isAbsolute(outDir) && !outDir.includes(upstreamKey));
  requireValue(planned.every(slot => !slot.id.includes(upstreamKey)));
  mkdirSync(outDir, { mode: 0o700 });
  const journal = path.join(outDir, "gateway-events.ndjson");
  writeFileSync(journal, "", { flag: "wx", mode: 0o600 });
  const records = planned.map((slot, index) => ({ slotID: slot.id, ordinal: index + 1, reservedAt: null, closed: false,
    dispatchAttempts: 0, forwardedRequests: 0, rejectedRequests: 0, requestBodyComplete: false,
    upstreamHeadersReceived: false, upstreamComplete: false, upstreamTransportClosed: false, usageUnknown: true, violations: [], response: null }));
  const state = { stopped: false, closed: false, storageFailed: false, violations: [] };
  let active, next = 0, dispatches = 0, rejected = 0, sequence = 0, closing = false, closePromise;
  const sockets = new Set(), tasks = new Set();
  function event(kind, fields = {}) {
    try { appendFileSync(journal, JSON.stringify({ sequence: sequence++, at: utc(), kind, ...fields }) + "\n", { flush: true }); }
    catch { state.stopped = true; state.storageFailed = true; throw new GateError("evidence_write_failed"); }
  }
  function notify(violation) { try { onViolation(structuredClone(violation)); } catch { state.stopped = true; } }
  function violate(code, lease, announce = true) {
    state.stopped = true;
    const violation = { code, at: utc(), slotID: lease?.record.slotID ?? null };
    if (!state.violations.some(item => item.code === code && item.slotID === violation.slotID)) {
      state.violations.push(violation); lease?.record.violations.push(violation);
      try { event("violation", violation); } catch { /* storageFailed is retained in memory; forwarding remains forbidden. */ }
      if (announce) notify(violation);
    }
    return violation;
  }
  function abortLease(lease) {
    if (!lease || lease.done) return;
    lease.abort.abort(); lease.request?.destroy(); lease.response?.destroy();
    if (!lease.incoming?.complete) lease.incoming?.destroy();
  }
  function reject(req, res, code, lease) {
    rejected++; if (lease) lease.record.rejectedRequests++;
    const violation = violate(code, lease, false);
    res.writeHead(400, { "content-type": "application/json", connection: "close", "cache-control": "no-store" });
    res.end(json({ error: { type: "p13_gateway_local_rejection", code, message: "P13 gateway stopped; no additional upstream dispatch is permitted." } }));
    req.resume(); notify(violation);
  }
  async function serve(req, res, lease) {
    const record = lease.record, responseHash = createHash("sha256");
    let capture, retained = 0, received = 0, pending = Buffer.alloc(0), deferredViolation;
    const timer = setTimeout(() => { violate("transport_timeout", lease); abortLease(lease); }, timeoutMilliseconds);
    const clientClosed = () => { if (!res.writableEnded && !lease.done) { violate("local_client_aborted", lease); abortLease(lease); } };
    res.once("close", clientClosed);
    try {
      const chunks = []; let size = 0;
      for await (const chunk of req) { size += chunk.length; requireValue(size <= REQUEST_LIMIT, "request_too_large"); chunks.push(chunk); }
      const bytes = Buffer.concat(chunks);
      requireValue(!bytes.includes(secret), "credential_reflection");
      const delivery = validateBody(bytes, lease);
      requireValue(active === lease && !lease.closing && !closing && !state.stopped && !state.closed && !signal?.aborted, "lease_no_longer_active");
      requireValue(record.dispatchAttempts === 0 && dispatches < MAX_DISPATCHES, "dispatch_budget_exhausted");
      writeFileSync(path.join(lease.directory, "request-body.bin"), bytes, { flag: "wx", mode: 0o600 });
      record.request = { bytes: bytes.length, sha256: hash(bytes), delivery };
      // This synchronous, flushed intent is the consumption boundary. Errors never refund it.
      record.dispatchAttempts = 1; dispatches++;
      event("dispatch_intent", { slotID: record.slotID, ordinal: record.ordinal, request: record.request });
      const response = await new Promise((resolve, rejectPromise) => {
        const request = (mode === "live" ? httpsRequest : httpRequest)(target, { method: "POST", agent: false,
          headers: { authorization: "Bearer " + upstreamKey, "content-type": "application/json", accept: "text/event-stream",
            "accept-encoding": "identity", "content-length": bytes.length } }, resolve);
        lease.request = request;
        lease.transportClosed = new Promise(resolve => request.once("close", () => {
          record.upstreamTransportClosed = true; resolve(); rejectPromise(new GateError("upstream_closed_before_headers"));
        }));
        request.once("error", rejectPromise);
        request.once("finish", () => {
          record.forwardedRequests = 1; record.requestBodyComplete = true;
          try { event("request_body_complete", { slotID: record.slotID }); } catch { abortLease(lease); }
        });
        request.end(bytes); // Exact validated bytes; no JSON reconstruction, redirect or retry.
      });
      lease.response = response; record.upstreamHeadersReceived = true;
      const contentType = response.headers["content-type"] ?? "";
      requireValue(typeof contentType === "string" && contentType.length <= 200 && !contentType.includes(upstreamKey), "unsafe_response_headers");
      requireValue(!response.headers["content-encoding"] || response.headers["content-encoding"] === "identity", "encoded_response_rejected");
      record.response = { statusCode: response.statusCode, contentType, bytes: 0, receivedBytes: 0, sha256: null,
        complete: false, rawByteExact: false, credentialRedacted: false };
      event("response_headers", { slotID: record.slotID, statusCode: response.statusCode, contentType });
      if (response.statusCode !== 200 || !/^text\/event-stream(?:;|$)/i.test(contentType))
        deferredViolation = violate(response.statusCode >= 300 && response.statusCode < 400 ? "upstream_redirect_rejected" : "upstream_response_rejected", lease, false);
      capture = openSync(path.join(lease.directory, "response-body.bin"), "wx", 0o600);
      // Upstream status and body remain original, including errors. Location/cookies/etc. never cross this boundary.
      res.writeHead(response.statusCode, { ...(contentType ? { "content-type": contentType } : {}), connection: "close", "cache-control": "no-store" });
      const emit = async bytes => {
        if (!bytes.length) return;
        writeSync(capture, bytes); responseHash.update(bytes); retained += bytes.length;
        if (!res.write(bytes)) await once(res, "drain", { signal: lease.abort.signal });
      };
      for await (const chunk of response) {
        received += chunk.length; requireValue(received <= RESPONSE_LIMIT, "response_too_large");
        const combined = Buffer.concat([pending, chunk]);
        if (combined.includes(secret)) { record.response.credentialRedacted = true; throw new GateError("credential_reflection"); }
        const available = Math.max(0, combined.length - secret.length + 1);
        await emit(combined.subarray(0, available)); pending = Buffer.from(combined.subarray(available));
      }
      requireValue(response.complete && !response.aborted && !lease.abort.signal.aborted, "upstream_body_incomplete");
      await emit(pending); pending = Buffer.alloc(0);
      record.upstreamComplete = true; record.response.complete = true; record.response.rawByteExact = true;
      res.end();
    } catch (error) {
      if (record.dispatchAttempts === 0) { rejected++; record.rejectedRequests++; }
      deferredViolation = violate(error instanceof GateError ? error.code : "transport_failed", lease, false);
      abortLease(lease);
      if (!res.destroyed) {
        if (!res.headersSent) { res.writeHead(400, { "content-type": "application/json", connection: "close" }); res.end(json({ error: { type: "p13_gateway_local_rejection", code: "gateway_stopped" } })); }
        else res.destroy();
      }
    } finally {
      clearTimeout(timer); lease.done = true; res.removeListener("close", clientClosed);
      if (capture !== undefined) { try { closeSync(capture); } catch { violate("evidence_write_failed", lease); } }
      if (record.response) { record.response.bytes = retained; record.response.receivedBytes = received; record.response.sha256 = responseHash.digest("hex"); }
      try { event("transport_finished", { slotID: record.slotID, receipt: record }); } catch { /* no subsequent dispatch can occur */ }
      if (deferredViolation) notify(deferredViolation);
    }
  }
  const server = createServer((req, res) => {
    const lease = active; // Capture before any body read or await; a later slot cannot inherit this request.
    if (req.method !== "POST" || req.url !== ENDPOINT || req.socket.remoteAddress !== "127.0.0.1") return reject(req, res, "local_route_rejected", lease);
    if (!lease || lease.closing || closing || state.closed || state.stopped) return reject(req, res, "no_active_lease", lease);
    const count = name => req.rawHeaders.filter((_, index) => index % 2 === 0 && req.rawHeaders[index].toLowerCase() === name).length;
    if (count("authorization") !== 1 || req.headers.authorization !== "Bearer " + lease.token) return reject(req, res, "local_auth_rejected", lease);
    if (count("content-type") !== 1 || !/^application\/json(?:;\s*charset=utf-8)?$/i.test(req.headers["content-type"] ?? "")) return reject(req, res, "local_content_type_rejected", lease);
    if (lease.claimed) return reject(req, res, "slot_request_repeated", lease);
    lease.claimed = true; lease.incoming = req;
    const task = serve(req, res, lease); lease.task = task; tasks.add(task);
    task.finally(() => tasks.delete(task)).catch(() => { violate("handler_failed", lease); abortLease(lease); });
  });
  server.maxConnections = 4; server.headersTimeout = 10000; server.requestTimeout = 300000;
  server.on("connection", socket => { sockets.add(socket); socket.once("close", () => sockets.delete(socket)); });
  server.on("drop", () => violate("local_connection_limit", active));
  server.on("clientError", (_error, socket) => { violate("local_http_parse_rejected", active); socket.destroy(); });
  server.listen(0, "127.0.0.1"); await once(server, "listening");
  const baseURL = `http://127.0.0.1:${server.address().port}/api/v1`;
  const interrupted = () => { if (!state.stopped) violate("campaign_aborted", active); abortLease(active); };
  signal?.addEventListener("abort", interrupted, { once: true });
  if (signal?.aborted) interrupted();
  const snapshot = () => structuredClone({ schema: "contract-p13-gateway-1", mode, ...state,
    totals: { dispatchAttempts: dispatches, forwardedRequests: records.reduce((n, r) => n + r.forwardedRequests, 0), rejectedRequests: rejected },
    usageUnknown: true, forwardingMeaning: "ClientRequest finish is local transport completion, not remote acceptance or usage", slots: records });
  async function closeSlot() {
    const lease = active; if (!lease) throw new GateError("no_active_lease");
    if (lease.closePromise) return lease.closePromise;
    lease.closing = true;
    lease.closePromise = Promise.resolve().then(async () => {
      if (lease.task && !lease.done) { violate("slot_closed_inflight", lease); abortLease(lease); }
      const settled = await bounded(Promise.allSettled([lease.task, lease.transportClosed]));
      if (!settled) violate("slot_cleanup_incomplete", lease);
      if (lease.record.dispatchAttempts !== 1 || !lease.record.upstreamComplete) violate("slot_incomplete", lease);
      lease.record.closed = settled;
      try { event("slot_closed", { slotID: lease.record.slotID, receipt: lease.record }); } catch { /* stopped */ }
      if (settled && active === lease) active = undefined;
      return structuredClone(lease.record);
    });
    return lease.closePromise;
  }
  return {
    reserveSlot(slotID, { expectedSystem, expectedPrompt, variants }) {
      try {
        const slot = planned[next];
        requireValue(!state.stopped && !state.closed && !closing && !active && slot?.id === slotID, "slot_reservation_rejected");
        requireValue(typeof expectedSystem === "string" && typeof expectedPrompt === "string" &&
          hash(expectedSystem) === slot.systemSHA256 && hash(expectedPrompt) === slot.promptSHA256, "slot_payload_identity_rejected");
        requireValue(variants && typeof variants.current === "string" && typeof variants.explicit === "string" &&
          variants.current.length && variants.explicit.length && variants.current !== variants.explicit &&
          [variants.current, variants.explicit].includes(expectedSystem), "system_variants_rejected");
        requireValue(!expectedSystem.includes(upstreamKey) && !expectedPrompt.includes(upstreamKey), "credential_reflection");
        const record = records[next++], directory = path.join(outDir, String(record.ordinal).padStart(2, "0") + "-" + slot.id);
        mkdirSync(directory, { mode: 0o700 }); record.reservedAt = utc();
        active = { record, directory, system: expectedSystem, prompt: expectedPrompt, variants: structuredClone(variants),
          token: "p13-local-" + randomBytes(24).toString("hex"), abort: new AbortController(), claimed: false, done: false };
        event("slot_reserved", { slotID, ordinal: record.ordinal, promptSHA256: slot.promptSHA256, systemSHA256: slot.systemSHA256 });
        return { slotID, baseURL, apiKey: active.token };
      } catch (error) { violate(error instanceof GateError ? error.code : "slot_reservation_rejected", active); throw new GateError("slot_reservation_rejected"); }
    },
    closeSlot, snapshot,
    close() {
      if (closePromise) return closePromise;
      closing = true;
      closePromise = Promise.resolve().then(async () => {
        if (active) await closeSlot();
        signal?.removeEventListener("abort", interrupted);
        const closed = new Promise(resolve => server.close(resolve));
        for (const socket of sockets) socket.destroy(); server.closeAllConnections();
        const settled = await bounded(Promise.allSettled([...tasks]));
        state.closed = await bounded(closed) && settled;
        if (!state.closed) violate("gateway_cleanup_incomplete");
        const result = snapshot();
        try { event("gateway_closed", { receipt: result }); writeFileSync(path.join(outDir, "gateway-summary.json"), json(result), { flag: "wx", mode: 0o600 }); }
        catch { state.stopped = true; state.storageFailed = true; }
        if (state.closed) secret.fill(0); return snapshot();
      });
      return closePromise;
    },
  };
}
