// Native OpenCode /event observations. These records are not CLI events.
import assert from "node:assert/strict";

const LIMIT = 16 * 1024 * 1024;
const object = value => value !== null && typeof value === "object" && !Array.isArray(value);
const id = value => typeof value === "string" && value.length > 0;
const integer = value => Number.isSafeInteger(value) && value >= 0;
const equal = (a, b) => { try { assert.deepEqual(a, b); return true; } catch { return false; } };
const left = deadline => { const n = deadline - performance.now(); assert(n > 0, "Native event deadline exhausted"); return Math.ceil(n); };
// OpenCode 02546dfc2e4515a4f90aaf9ceb3890df2ac2b479: packages/core/src/plugin/{internal,provider}.ts
// and their imported definitions; event schemas: packages/schema/src/{plugin,catalog,reference,integration}.ts.
// These are registry/invalidation metadata, not model or session events. Keep the original records.
const BUILTIN_PLUGINS = new Set([
  "core/config-reference", "agent", "command", "skill", "models-dev", "config-agent", "config-command", "config-skill",
  "alibaba", "amazon-bedrock", "anthropic", "azure-cognitive-services", "azure", "cerebras", "cloudflare-ai-gateway",
  "cloudflare-workers-ai", "cohere", "deepinfra", "gateway", "github-copilot", "gitlab", "google", "google-vertex-anthropic",
  "google-vertex", "groq", "kilo", "llmgateway", "mistral", "nvidia", "opencode", "snowflake-cortex", "openai-compatible",
  "openai", "openrouter", "perplexity", "sap-ai-core", "togetherai", "vercel", "venice", "xai", "zenmux", "dynamic-provider",
  "config-plugin", "config-provider", "variant",
]);

export function sseDecoder(accept, limit = LIMIT) {
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let pending = "", size = 0, data = [], event;
  const line = value => {
    if (!value) {
      if (data.length) { assert(!event || event === "message", "Unexpected SSE event kind"); accept(JSON.parse(data.join("\n"))); }
      data = []; event = undefined; return;
    }
    if (value.startsWith(":")) return;
    const colon = value.indexOf(":"), key = colon < 0 ? value : value.slice(0, colon);
    let text = colon < 0 ? "" : value.slice(colon + 1); if (text.startsWith(" ")) text = text.slice(1);
    if (key === "data") data.push(text);
    else if (key === "event") { assert(event === undefined, "Duplicate SSE event field"); event = text; }
    else throw new Error("Unsupported SSE field; reconnect/cursors are not used");
  };
  return {
    push(bytes) {
      size += bytes.length; assert(size <= limit, "Native SSE byte limit exceeded"); pending += decoder.decode(bytes, { stream: true });
      while (true) {
        const at = pending.search(/[\r\n]/); if (at < 0 || pending[at] === "\r" && at === pending.length - 1) break;
        const value = pending.slice(0, at), length = pending[at] === "\r" && pending[at + 1] === "\n" ? 2 : 1;
        pending = pending.slice(at + length); line(value);
      }
    },
    finish() { pending += decoder.decode(); assert(!pending && !data.length && event === undefined, "Incomplete native SSE frame"); },
  };
}

function url(base, pathname, cwd) {
  const root = new URL(base);
  assert(root.protocol === "http:" && root.hostname === "127.0.0.1" && Number(root.port) > 0 && root.pathname === "/" &&
    !root.username && !root.password && !root.search && !root.hash, "Native API must use the owned loopback server");
  const target = new URL(pathname, root); target.searchParams.set("directory", cwd); return target;
}
export async function nativeJSON(base, pathname, { cwd, deadline, signal, headers = {}, body }) {
  const response = await fetch(url(base, pathname, cwd), { method: body === undefined ? "GET" : "POST", redirect: "error",
    signal: AbortSignal.any([signal, AbortSignal.timeout(left(deadline))].filter(Boolean)),
    headers: { ...headers, ...(body === undefined ? {} : { "Content-Type": "application/json" }) }, body: body === undefined ? undefined : JSON.stringify(body) });
  assert(response.ok && /^application\/json(?:;|$)/i.test(response.headers.get("content-type") ?? ""), "Native JSON API request failed");
  let size = 0; const chunks = [];
  for await (const bytes of response.body) { size += bytes.length; assert(size <= LIMIT, "Native JSON body exceeds limit"); chunks.push(bytes); }
  return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks)));
}

export async function subscribeNativeEvents(base, { cwd, deadline, signal, headers = {}, onFailure = () => {}, onEvent = () => {} }) {
  const stop = new AbortController(), records = [], chunks = [], errors = [], listeners = new Set(), seen = new Set();
  let ready = false, intentional = false, ended = false, bytes = 0, intentionalCloseAt, termination, pendingOwnerTermination = false;
  const changed = () => { for (const fn of listeners) fn(); };
  const failure = error => { errors.push(error.message); onFailure(error); changed(); };
  const decoder = sseDecoder(event => {
    assert(object(event) && id(event.id) && id(event.type) && object(event.properties), "Malformed native event payload");
    assert(!seen.has(event.id), "Duplicate native event identity"); seen.add(event.id);
    assert(ready || event.type === "server.connected", "Native stream lacks its ready event");
    if (event.type === "server.connected") { assert(!ready, "Native stream reconnected unexpectedly"); ready = true; }
    records.push({ sequence: records.length, receivedAt: Date.now(), event }); onEvent(event); changed();
  });
  const completed = (async () => {
    let interrupted, error;
    try {
      interrupted = AbortSignal.any([stop.signal, signal, AbortSignal.timeout(left(deadline))].filter(Boolean));
      const response = await fetch(url(base, "/event", cwd), { headers, redirect: "error",
        signal: interrupted });
      assert(response.ok && /^text\/event-stream(?:;|$)/i.test(response.headers.get("content-type") ?? ""), "Native event subscription failed");
      assert(!response.headers.get("content-encoding"), "Unexpected native SSE content encoding");
      for await (const chunk of response.body) { bytes += chunk.length; chunks.push(chunk); decoder.push(chunk); }
    } catch (e) { error = e; }
    termination = { kind: error ? "error" : "eof", receivedAt: Date.now(), afterIntentionalClose: intentional,
      name: error?.name, message: error?.message, causeCode: error?.cause?.code, causeMessage: error?.cause?.message,
      frameComplete: false, expected: false };
    try { decoder.finish(); termination.frameComplete = true; } catch (e) { failure(e); }
    const externalAbort = signal?.aborted || interrupted?.aborted && interrupted.reason !== stop.signal.reason;
    if (intentional && !externalAbort && error?.name === "AbortError" && stop.signal.aborted && interrupted.reason === stop.signal.reason)
      termination.expected = termination.frameComplete && errors.length === 0;
    else if (intentional && !externalAbort && (!error || error.name === "TypeError" && error.message === "terminated" && error.cause?.code === "UND_ERR_SOCKET"))
      pendingOwnerTermination = true; // Only a matching normal backend receipt can classify this disconnect.
    else failure(error ?? new Error("Native SSE ended before intentional cleanup"));
    ended = true; changed();
  })();
  const waitFor = predicate => new Promise((resolve, reject) => {
    let timer;
    const done = (error, value) => { clearTimeout(timer); listeners.delete(update); signal?.removeEventListener("abort", update); error ? reject(error) : resolve(value); };
    const update = () => {
      try { assert(!errors.length && !signal?.aborted && !ended, errors[0] ?? "Native event stream interrupted"); const value = predicate();
        if (value) done(null, value); else { clearTimeout(timer); timer = setTimeout(update, left(deadline)); }
      } catch (e) { done(e); }
    };
    listeners.add(update); signal?.addEventListener("abort", update, { once: true }); update();
  });
  const beginClose = () => { intentional = true; intentionalCloseAt ??= Date.now(); };
  const stream = { records, errors, waitFor, beginClose,
    status: () => ({ ready, intentionalClose: intentional, intentionalCloseAt, ended, bytes, records: records.length,
      errors: [...errors], reconnects: 0, termination: termination && { ...termination } }),
    raw: () => Buffer.concat(chunks), close: async owner => {
      beginClose(); stop.abort(); await completed;
      if (!pendingOwnerTermination) return;
      pendingOwnerTermination = false;
      const normalOwner = owner?.cleanupRequested === true && owner.spawned === true && integer(owner.pid) && owner.pid > 0 &&
        owner.url === new URL(base).origin && Date.parse(owner.closedAt) >= intentionalCloseAt &&
        owner.timedOut === false && owner.truncated === false && owner.forced === false && owner.failure == null &&
        (owner.signal === "SIGTERM" && owner.exitCode === null || owner.signal === null && owner.exitCode === 0);
      if (ready && termination.frameComplete && !errors.length && normalOwner) termination.expected = true;
      else failure(new Error("Native SSE disconnect lacks complete frame and normal owned backend cleanup receipt"));
    } };
  try { await waitFor(() => ready); return stream; } catch (e) { await stream.close(); e.nativeEvents = stream; throw e; }
}

// Validate native event history directly; never manufacture frontend CLI events.
export function nativeTranscript({ records, sessionID, exported, requireComplete = true }) {
  const problems = [], accountingProblems = [], messages = new Map(), parts = new Map(), seen = new Set(), retries = [];
  const check = (ok, why, accounting = true) => { if (!ok) { problems.push(why); if (accounting) accountingProblems.push(why); } };
  let connected = false, created = false, busy = false, idle = false, completed = false, initialSession;
  for (const [sequence, record] of records.entries()) {
    const event = record.event ?? {}, p = event.properties ?? {};
    check(record.sequence === sequence && integer(record.receivedAt), "Native observation sequence/receipt missing");
    check(id(event.id) && !seen.has(event.id), "Native event identity missing/duplicate"); seen.add(event.id);
    check(connected || event.type === "server.connected", "Native stream did not start ready");
    if (event.type === "server.connected") { check(!connected, "Native stream reconnected"); connected = true; continue; }
    if (event.type === "server.heartbeat") continue;
    if (event.type === "server.instance.disposed") { check(idle, "Native instance disposed before completion"); continue; }
    if (["plugin.added", "catalog.updated", "reference.updated", "integration.updated"].includes(event.type)) {
      check(connected && object(event.properties) && (event.type === "plugin.added" ?
        equal(Object.keys(event.properties), ["id"]) && BUILTIN_PLUGINS.has(p.id) : Object.keys(event.properties).length === 0),
      "Unsupported native registry metadata: " + event.type);
      continue;
    }
    const sid = p.sessionID ?? p.info?.sessionID ?? p.part?.sessionID ?? (event.type.startsWith("session.") ? p.info?.id : undefined);
    if (sid !== undefined) check(sid === sessionID, "Native stream contains a foreign session");
    if (sid !== sessionID) { check(false, "Unidentified or unsupported native event: " + event.type); continue; }
    if (event.type === "session.created") { check(!created && !busy && p.info?.id === sessionID, "Native session creation is missing/ambiguous"); created = true; initialSession = p.info; continue; }
    if (event.type === "session.updated") {
      check(created, "Native session updated before creation");
      for (const key of ["id", "directory", "title", "parentID"])
        check(equal(p.info?.[key], initialSession?.[key]), "Native session scope changed");
      if (p.info?.summary) check(p.info.summary.additions === 0 && p.info.summary.deletions === 0 && p.info.summary.files === 0,
        "Native summary reports filesystem changes");
      continue;
    }
    if (event.type === "session.diff") { check(Array.isArray(p.diff) && p.diff.length === 0, "Native session diff is not empty"); continue; }
    if (event.type === "session.idle") { check(idle, "Legacy idle preceded native terminal status"); continue; }
    if (event.type === "session.status") {
      if (p.status?.type === "busy") { check(created && !idle, "Native execution resumed after completion or before creation"); busy = true; }
      else if (p.status?.type === "retry") { check(busy && !idle && integer(p.status.attempt) && p.status.attempt > 0, "Invalid native retry counter"); retries.push({ status: p.status, sequence, receivedAt: record.receivedAt }); }
      else if (p.status?.type === "idle") { check(busy && !idle, "Native idle lacks execution or repeats"); idle = true; }
      else check(false, "Unknown native session status");
      continue;
    }
    if (event.type === "session.error") { check(false, "Native session error"); continue; }
    if (event.type === "message.updated") {
      const info = p.info ?? {}, old = messages.get(info.id);
      check((!idle || old && info.time?.completed !== undefined) && created && id(info.id) && info.sessionID === sessionID, "Invalid native message identity/lifecycle");
      check(["user", "assistant"].includes(info.role), "Unknown native message role");
      if (old) {
        for (const key of ["id", "sessionID", "role", "parentID", "modelID", "providerID", "agent"])
          check(equal(info[key], old[key]), "Native message identity changed");
        check(equal(info.time?.created, old.time?.created), "Native message creation time changed");
        if (old.time?.completed !== undefined) check(equal(info, old), "Completed native message changed");
      } else { check(info.role === "user" ? messages.size === 0 : busy, "Native message order or execution differs"); }
      messages.set(info.id, info);
      if (info.role === "assistant" && info.time?.completed !== undefined) {
        check(integer(info.time.created) && integer(info.time.completed) && info.time.created <= info.time.completed, "Invalid completed assistant lifetime");
        check(!info.error, "Native assistant failed"); completed = true;
      }
      continue;
    }
    if (event.type === "message.part.updated") {
      const part = p.part ?? {}, owner = messages.get(part.messageID), old = parts.get(part.id);
      check(owner?.time?.completed === undefined, "Native part changed after its message completed");
      const content = ["text", "reasoning"].includes(part.type), final = owner?.role === "user" || !content || part.time?.end !== undefined;
      check((!idle || old && !old.final && final) && !!owner && id(part.id) && part.sessionID === sessionID, "Invalid native part owner/lifecycle");
      check(owner?.role === "user" ? part.type === "text" : content || ["step-start", "step-finish"].includes(part.type), "Unsupported native part type");
      if (old) {
        check(old.part.messageID === part.messageID && old.part.type === part.type, "Native part identity changed");
        if (old.final) check(equal(old.part, part), "Final native part changed");
        else {
          check(content && final, "Unexpected repeated partial native part");
          check(part.time?.start === old.part.time?.start, "Native part start time changed");
          check(old.text === part.text, "Native deltas and final text differ", false);
        }
      } else if (owner?.role === "assistant" && content) {
        check(!final && part.text === "" && integer(part.time?.start), "Native content lacks its initial open part");
      }
      if (content) check(typeof part.text === "string", "Native content is not text");
      parts.set(part.id, { part, final, text: part.text }); continue;
    }
    if (event.type === "message.part.delta") {
      const old = parts.get(p.partID);
      check(!idle && old && !old.final && p.field === "text" && typeof p.delta === "string" && old.part.messageID === p.messageID,
        "Native delta lacks its open content part");
      if (old && !old.final && typeof p.delta === "string") old.text += p.delta;
      continue;
    }
    check(false, "Unsupported native session event: " + event.type);
  }
  if (requireComplete) {
    check(connected && created && busy && completed && idle, "Native stream lacks complete session lifecycle");
    check([...parts.values()].every(p => p.final), "Native stream has unfinished parts");
  }
  if (exported) {
    check(exported.info?.id === sessionID, "Native session export identity differs");
    check(equal([...messages.keys()], exported.messages?.map(m => m.info.id)), "Native and exported message inventory/order differ");
    for (const message of exported.messages ?? []) check(equal(messages.get(message.info.id), message.info), "Native and exported message metadata differ");
    check(equal([...parts.keys()], exported.messages?.flatMap(m => m.parts.map(p => p.id))), "Native and exported part inventory/order differ");
    for (const part of exported.messages?.flatMap(m => m.parts) ?? []) {
      const observed = parts.get(part.id)?.part;
      if (!observed) continue;
      const { text: actualText, ...actualIdentity } = observed, { text: expectedText, ...expectedIdentity } = part;
      check(equal(actualIdentity, expectedIdentity), "Native and exported part metadata differ");
      check(actualText === expectedText, "Native and exported content differ", false);
    }
  }
  return { problems, accountingProblems, ready: connected && created && busy && completed && idle,
    parts: [...parts.values()].filter(p => messages.get(p.part.messageID)?.role === "assistant").map(p => p.part), retries };
}
