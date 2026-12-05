// Evidence at the SDK boundary, never a substitute for missing provider usage.
import assert from "node:assert/strict";

const object = x => x !== null && typeof x === "object" && !Array.isArray(x);
const integer = x => Number.isSafeInteger(x) && x >= 0;
const json = x => JSON.stringify(x);
export function accessBlock(text) {
  if (/FreeUsageLimitError|Free usage limit reached/i.test(text)) return "free_usage_limit";
  if (/\b(?:HTTP[ /:]|statusCode[\\"'\s:=]+)(?:401|403)\b|AuthenticationError|UnauthorizedError/i.test(text)) return "access_denied";
  if (/\b(?:HTTP[ /:]|statusCode[\\"'\s:=]+)429\b|RateLimitError/i.test(text)) return "rate_limit";
  return null;
}
function value(v) {
  assert(object(v) && Object.keys(v).length === 1, "Malformed OTLP value");
  if ("stringValue" in v) { assert.equal(typeof v.stringValue, "string"); return v.stringValue; }
  if ("intValue" in v) { const n = Number(v.intValue); assert(Number.isSafeInteger(n), "Unsafe OTLP integer"); return n; }
  if ("doubleValue" in v) { assert(Number.isFinite(v.doubleValue)); return v.doubleValue; }
  if ("boolValue" in v) { assert.equal(typeof v.boolValue, "boolean"); return v.boolValue; }
  if ("arrayValue" in v) return (v.arrayValue.values ?? []).map(value);
  throw new Error("Unsupported OTLP value");
}
const allowed = key => key === "session.id" || key.startsWith("gen_ai.") ||
  /^ai\.(model\.|settings\.|prompt(?:\.|$)|response\.|usage\.)/.test(key);
export function selectSpans(envelope) {
  assert(object(envelope) && Array.isArray(envelope.resourceSpans), "Expected OTLP JSON traces");
  const selected = [];
  for (const resource of envelope.resourceSpans) for (const scope of resource.scopeSpans ?? []) {
    for (const span of scope.spans ?? []) {
      assert.equal(typeof span.name, "string");
      if (!span.name.startsWith("ai.")) continue;
      const attributes = {}, omitted = [];
      for (const item of span.attributes ?? []) {
        assert.equal(typeof item.key, "string");
        if (!allowed(item.key)) { omitted.push(item.key); continue; }
        assert(!Object.hasOwn(attributes, item.key), "Duplicate OTLP attribute");
        attributes[item.key] = value(item.value);
      }
      selected.push({ name: span.name, traceId: span.traceId, spanId: span.spanId,
        parentSpanId: span.parentSpanId, startTimeUnixNano: span.startTimeUnixNano,
        endTimeUnixNano: span.endTimeUnixNano, status: span.status ?? {}, attributes,
        droppedAttributesCount: span.droppedAttributesCount ?? 0,
        droppedEventsCount: span.droppedEventsCount ?? 0, droppedLinksCount: span.droppedLinksCount ?? 0,
        events: (span.events ?? []).map(e => ({ name: e.name, timeUnixNano: e.timeUnixNano,
          accessBlock: accessBlock(json(e.attributes ?? [])),
          droppedAttributesCount: e.droppedAttributesCount ?? 0 })), omittedAttributes: omitted.sort() });
    }
  }
  return selected;
}
export function uniqueSpans(spans) {
  const seen = new Map();
  for (const span of spans) {
    assert(typeof span.traceId === "string" && span.traceId && typeof span.spanId === "string" && span.spanId, "Missing span identity");
    const key = span.traceId + "/" + span.spanId;
    if (seen.has(key)) assert.deepEqual(span, seen.get(key), "Conflicting duplicate span");
    else seen.set(key, span);
  }
  return [...seen.values()];
}
export function measureSpanUsage(attributes) {
  const input = attributes["ai.usage.inputTokens"], output = attributes["ai.usage.outputTokens"];
  const reported = Object.fromEntries(Object.entries(attributes).filter(([k]) => k.startsWith("ai.usage.") || k.startsWith("gen_ai.usage.")));
  const unknown = reason => ({ primaryTokens: null, reason, reported });
  // The pinned compatible adapter maps missing provider counters to zero.
  // A nonempty prompt and answer cannot establish genuine zero-token usage.
  if (!integer(input) || input === 0 || !integer(output) || output === 0) return unknown("missing, zero or invalid SDK primary counter; adapter may mask absence");
  const total = input + output;
  if (!Number.isSafeInteger(total)) return unknown("unsafe total");
  for (const [key, expected] of [["ai.usage.totalTokens", total], ["gen_ai.usage.input_tokens", input], ["gen_ai.usage.output_tokens", output]]) {
    if (attributes[key] !== undefined && attributes[key] !== expected) return unknown("contradictory SDK counters");
  }
  for (const [key, n] of Object.entries(reported)) {
    if (!/^(?:ai\.usage\.(?:inputTokens|outputTokens|totalTokens|reasoningTokens|cachedInputTokens|inputTokenDetails\.(?:noCacheTokens|cacheReadTokens|cacheWriteTokens)|outputTokenDetails\.(?:textTokens|reasoningTokens))|gen_ai\.usage\.(?:input_tokens|output_tokens))$/.test(key)) return unknown("unrecognized SDK usage field");
    if (!integer(n)) return unknown("noninteger SDK usage detail");
    const limit = /inputTokenDetails|cachedInputTokens/.test(key) ? input : /outputTokenDetails|reasoningTokens/.test(key) ? output : total;
    if (n > limit) return unknown("SDK usage detail exceeds its inclusive total");
  }
  return { primaryTokens: total, inputTokens: input, outputTokens: output, reported,
    convention: "positive SDK input/output inclusive totals after compatible adapter; details not added twice" };
}
export function parseEvents(stdout) {
  return stdout.split(/\r?\n/).filter(x => x.trim()).map(line => {
    const event = JSON.parse(line); assert(object(event) && typeof event.type === "string", "Malformed CLI event"); return event;
  });
}
function content(message) {
  if (typeof message.content === "string") return message.content;
  assert(Array.isArray(message.content) && message.content.every(p => p.type === "text" && typeof p.text === "string"), "Nontext SDK message");
  return message.content.map(p => p.text).join("");
}
function answer(text) {
  try { const x = JSON.parse(text); return object(x) && Object.hasOwn(x, "answer") && x.answer !== null && x.answer !== "" && Object.hasOwn(x, "limitations"); }
  catch { return false; }
}
export function analyze({ spans, events, exported, user, system, cwd, exitCode, signal, collectorErrors = [] }) {
  const problems = [...collectorErrors], accountingProblems = [...collectorErrors];
  const check = (ok, why, accounting = false) => { if (!ok) { problems.push(why); if (accounting) accountingProblems.push(why); } };
  let all = [];
  try { all = uniqueSpans(spans); } catch (e) { problems.push(e.message); accountingProblems.push(e.message); }
  const roots = all.filter(s => s.name === "ai.streamText"), calls = all.filter(s => s.name === "ai.streamText.doStream");
  const sessionID = exported?.info?.id ?? null;
  check(typeof sessionID === "string" && sessionID.length > 0, "missing native session export identity", true);
  check(exported?.info?.directory === cwd, "native session directory differs from neutral cwd");
  check(exitCode === 0 && !signal, "native client did not finish normally", true);
  check(roots.length > 0 && calls.length > 0, "no complete SDK model span inventory", true);
  check(roots.length <= 6 && calls.length <= 6, "native attempt budget exceeded");
  check(all.every(s => ["ai.streamText", "ai.streamText.doStream"].includes(s.name)), "unexpected model/tool operation", true);
  for (const s of all) {
    check(s.attributes["session.id"] === sessionID, "span belongs to another or unidentified session", true);
    check(s.startTimeUnixNano && s.endTimeUnixNano && BigInt(s.endTimeUnixNano) >= BigInt(s.startTimeUnixNano), "missing or invalid span lifetime", true);
    check(!s.droppedAttributesCount && !s.droppedEventsCount && !s.droppedLinksCount && s.events.every(e => !e.droppedAttributesCount), "SDK exporter dropped evidence", true);
  }
  for (const root of roots) check(calls.some(s => s.traceId === root.traceId && s.parentSpanId === root.spanId), "model attempt missing its child span", true);
  const attempts = calls.map(s => {
    const a = s.attributes, usage = measureSpanUsage(a);
    check(roots.some(r => r.traceId === s.traceId && r.spanId === s.parentSpanId), "orphan model call span", true);
    check(a["ai.model.id"] === "big-pickle" && /^opencode(?:\.|$)/.test(a["ai.model.provider"] ?? ""), "requested model/provider differs");
    check(a["gen_ai.request.max_tokens"] === 4096 && a["gen_ai.request.temperature"] === 0, "effective model parameters differ");
    try {
      const messages = JSON.parse(a["ai.prompt.messages"]);
      assert(Array.isArray(messages), "SDK prompt is not an array");
      const users = messages.filter(m => m.role === "user"), systems = messages.filter(m => m.role === "system").map(content);
      check(users.length === 1 && content(users[0]) === user, "frozen user text changed or history present");
      check(messages.every(m => ["system", "user"].includes(m.role)), "history/tool message present");
      check(systems.some(s => s.includes(system)) && !systems.some(s => s.includes("Instructions from:")), "common prompt absent or external instructions present");
      check(a["ai.prompt.tools"] === undefined || (Array.isArray(a["ai.prompt.tools"]) && a["ai.prompt.tools"].length === 0), "tools exposed to model");
    } catch (e) { problems.push("SDK prompt cannot be verified: " + e.message); }
    check(a["ai.response.toolCalls"] === undefined || a["ai.response.toolCalls"] === "[]", "model requested a tool");
    return { traceId: s.traceId, spanId: s.spanId, parentSpanId: s.parentSpanId,
      responseModel: a["ai.response.model"] ?? null, responseID: a["ai.response.id"] ?? null,
      finishReason: a["ai.response.finishReason"] ?? null, text: a["ai.response.text"] ?? null,
      usage, failed: s.status?.code === 2 || a["ai.response.finishReason"] !== "stop" };
  });
  const messages = exported?.messages ?? [], users = messages.filter(m => m.info?.role === "user"), assistants = messages.filter(m => m.info?.role === "assistant");
  check(users.length === 1 && users[0].parts?.length === 1 && users[0].parts[0]?.type === "text" && users[0].parts[0]?.text === user, "exported user message differs");
  check(assistants.length > 0 && assistants.every(m => m.info.providerID === "opencode" && m.info.modelID === "big-pickle" && m.info.agent === "utility-replay"), "exported agent/model differs");
  check(messages.every(m => ["user", "assistant"].includes(m.info?.role)) && messages.every(m => m.parts?.every(p => p.type !== "tool")), "unexpected exported role/tool execution");
  check(events.length > 0 && events.every(e => !e.sessionID || e.sessionID === sessionID), "CLI session mismatch", true);
  const finishes = events.filter(e => e.type === "step_finish"), successful = attempts.filter(a => !a.failed);
  check(finishes.length === attempts.filter(a => typeof a.finishReason === "string").length, "finished model calls and CLI steps disagree", true);
  check(!events.some(e => e.type === "tool_use" || e.type === "error"), "CLI tool use/error");
  const final = assistants.at(-1), text = (final?.parts ?? []).filter(p => p.type === "text").map(p => p.text).join("");
  check(successful.length === 1 && successful[0].text === text && answer(text), "final model answer incomplete or differs from session export");
  const known = attempts.length > 0 && attempts.every(a => integer(a.usage.primaryTokens));
  return { sessionID, structuralSuccess: problems.length === 0, problems, accountingProblems,
    attempts, observedModelCalls: calls.length, nativeRetries: Math.max(0, roots.length - 1), providerRequestCount: null,
    usage: { primaryTokens: known && accountingProblems.length === 0 ? attempts.reduce((n, a) => n + a.usage.primaryTokens, 0) : null,
      reason: known && accountingProblems.length === 0 ? undefined : "unknown/incomplete SDK accounting; see attempts and problems" }, answer: text };
}
export function summarize(manifest, rows) {
  const families = {};
  for (const family of ["kafka", "multihop"]) {
    const totals = {};
    for (const condition of family === "kafka" ? ["native", "candidate", "task"] : ["native", "candidate"]) {
      const selected = manifest.cells.filter(c => c.family === family && c.condition === condition).map(c => rows.find(r => r.id === c.session));
      totals[condition] = selected.every(r => integer(r?.usage?.primaryTokens)) ? selected.reduce((n, r) => n + r.usage.primaryTokens, 0) : null;
    }
    families[family] = { primaryTotals: totals, reductionVsNative: totals.native > 0 && totals.candidate !== null ? 1 - totals.candidate / totals.native : null,
      reductionVsTaskWorkflow: totals.task > 0 && totals.candidate !== null ? 1 - totals.candidate / totals.task : null };
  }
  return { status: "unpromoted; agent semantic grading and independent evidence review required", plannedSessions: manifest.sessions.length,
    attemptedSessions: rows.filter(r => r.attempted).length, observedModelCalls: rows.reduce((n, r) => n + (r.observedModelCalls ?? 0), 0), providerRequestCount: null, families,
    allCriticalAnswersCorrect: null, limitation: "SDK observations after compatible adapter, not raw HTTP/SSE; zero/missing primary counters unknown" };
}
