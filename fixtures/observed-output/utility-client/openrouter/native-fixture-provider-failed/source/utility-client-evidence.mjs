// Evidence at the SDK boundary, never a substitute for missing provider usage.
import assert from "node:assert/strict";
import { nativeTranscript } from "./utility-client-native-events.mjs";

const object = x => x !== null && typeof x === "object" && !Array.isArray(x);
const integer = x => Number.isSafeInteger(x) && x >= 0;
const json = x => JSON.stringify(x);
export function accessBlock(text) {
  if (/FreeUsageLimitError|Free usage limit reached/i.test(text)) return "free_usage_limit";
  if (/\b(?:HTTP[ /:]|statusCode[\\"'\s:=]+)(?:401|403)\b|AuthenticationError|UnauthorizedError/i.test(text)) return "access_denied";
  if (/\b(?:HTTP[ /:]|statusCode[\\"'\s:=]+)429\b|RateLimitError|\brate limit exceeded\b|\btemporarily rate-limited upstream\b/i.test(text)) return "rate_limit";
  return null;
}
export function nativeEventAccessBlock(event) {
  if (event?.type === "session.error") return accessBlock(json(event.properties?.error ?? {}));
  if (event?.type === "session.status" && event.properties?.status?.type === "retry") return accessBlock(String(event.properties.status.message ?? ""));
  return null;
}
export function cliAccessBlock(stdout, stderr, failed) {
  let events = [];
  try { events = parseEvents(stdout); } catch { /* Invalid CLI framing is not an access error by itself. */ }
  for (const event of events) if (event.type === "error") { const block = accessBlock(json(event.error ?? {})); if (block) return block; }
  return failed ? accessBlock(stderr) : null;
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
          accessBlock: e.name === "exception" ? accessBlock(json((e.attributes ?? []).filter(a => ["exception.message", "exception.type"].includes(a.key)))) : null,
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
export function measureSpanUsage(attributes, { openRouter = attributes["ai.model.provider"] === "openrouter.chat" } = {}) {
  const input = attributes["ai.usage.inputTokens"], output = attributes["ai.usage.outputTokens"];
  const reported = Object.fromEntries(Object.entries(attributes).filter(([k]) => k.startsWith("ai.usage.") || k.startsWith("gen_ai.usage.")));
  let providerMetadata, metadataError;
  if (openRouter) try {
    assert.equal(typeof attributes["ai.response.providerMetadata"], "string");
    const metadata = JSON.parse(attributes["ai.response.providerMetadata"]);
    assert(object(metadata) && object(metadata.openrouter), "missing OpenRouter metadata");
    providerMetadata = metadata.openrouter;
  } catch { metadataError = "missing or malformed SDK-delivered OpenRouter metadata"; }
  const unknown = reason => ({ primaryTokens: null, reason, reported, providerMetadata });
  // Both pinned adapters map missing provider counters to zero.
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
  if (openRouter) {
    if (metadataError) return unknown(metadataError);
    const usage = providerMetadata.usage;
    if (!object(usage) || usage.promptTokens !== input || usage.completionTokens !== output)
      return unknown("missing or contradictory OpenRouter primary counters");
    if (Object.keys(usage).some(key => !["promptTokens", "completionTokens", "totalTokens", "cost", "promptTokensDetails", "completionTokensDetails", "costDetails"].includes(key)))
      return unknown("unrecognized OpenRouter usage field");
    if (usage.totalTokens !== undefined && usage.totalTokens !== total) return unknown("contradictory OpenRouter total counter");
    for (const [details, field, sdk, limit] of [
      [usage.promptTokensDetails, "cachedTokens", "ai.usage.inputTokenDetails.cacheReadTokens", input],
      [usage.completionTokensDetails, "reasoningTokens", "ai.usage.outputTokenDetails.reasoningTokens", output],
    ]) {
      if (details === undefined || details === null) continue;
      if (!object(details)) return unknown("malformed OpenRouter usage details");
      const n = details[field];
      if (n !== undefined && (!integer(n) || n > limit || attributes[sdk] !== n)) return unknown("contradictory OpenRouter inclusive detail");
    }
  }
  return { primaryTokens: total, inputTokens: input, outputTokens: output, reported, providerMetadata,
    convention: "positive SDK input/output inclusive totals; provider metadata crosschecked when required; details not added twice" };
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
export function reconcileTranscript({ events, nativeEvents, exported, spans }) {
  const problems = [], accountingProblems = [], matches = [];
  const check = (ok, why, accounting = true) => { if (!ok) { problems.push(why); if (accounting) accountingProblems.push(why); } };
  const id = x => typeof x === "string" && x.length > 0;
  const equal = (a, b) => { try { assert.deepEqual(a, b); return true; } catch { return false; } };
  const sid = exported?.info?.id, messages = exported?.messages ?? [], parts = [], groups = [], owners = new Map();
  const messageIDs = new Set(), partIDs = new Set(), observedIDs = new Set();
  const eventTypes = { "step-start": "step_start", "text": "text", "reasoning": "reasoning", "step-finish": "step_finish" };
  check(id(sid), "transcript lacks session identity");
  check(messages.length >= 2 && messages[0]?.info?.role === "user" && messages.slice(1).every(m => m.info?.role === "assistant"), "unexpected exported message inventory/order");
  for (const [i, message] of messages.entries()) {
    const info = message.info ?? {};
    check(id(info.id) && !messageIDs.has(info.id) && info.sessionID === sid, "missing, duplicate or foreign exported message identity"); messageIDs.add(info.id);
    check(Array.isArray(message.parts), "missing exported parts inventory");
    if (i > 0) {
      check(info.parentID === messages[0]?.info?.id, "assistant parent does not identify the frozen user");
      check(integer(info.time?.created) && integer(info.time?.completed) && info.time.created <= info.time.completed, "incomplete assistant lifetime");
      owners.set(info.id, info);
    }
    let group;
    for (const part of message.parts ?? []) {
      check(id(part.id) && !partIDs.has(part.id) && part.messageID === info.id && part.sessionID === sid, "missing, duplicate or foreign exported part identity"); partIDs.add(part.id);
      if (i === 0) { check(part.type === "text", "unexpected frozen user part"); continue; }
      parts.push(part);
      check(Object.hasOwn(eventTypes, part.type), "unrecognized exported assistant part");
      if (part.type === "step-start") {
        check(!group, "unclosed exported step before another step");
        group = { messageID: info.id, start: part, content: [] }; groups.push(group);
      } else if (part.type === "step-finish") {
        check(!!group && typeof part.reason === "string", "exported step finish lacks its start/reason");
        if (group) group.finish = part; group = undefined;
      } else if (["text", "reasoning"].includes(part.type)) {
        check(!!group, "exported content lies outside a step");
        check(typeof part.text === "string" && integer(part.time?.start) && integer(part.time?.end) && part.time.start <= part.time.end, "incomplete exported content part");
        group?.content.push(part);
      }
    }
    check(!group, "unclosed exported step cannot be correlated unambiguously");
    const finishes = (message.parts ?? []).filter(p => p.type === "step-finish");
    if (i > 0 && finishes.length) check(info.finish === finishes.at(-1).reason, "assistant finish disagrees with its final step");
  }
  let observed = [], native;
  const boundary = nativeEvents ? "Native SSE" : "CLI";
  if (nativeEvents) {
    check(events === undefined, "Ambiguous transcript observation sources");
    native = nativeTranscript({ records: nativeEvents.records, sessionID: nativeEvents.sessionID, exported });
    problems.push(...native.problems); accountingProblems.push(...native.accountingProblems); observed = native.parts;
  } else {
    let previousTimestamp = -1;
    for (const event of events ?? []) {
      check(event.sessionID === sid, "CLI event lacks the same session identity");
      check(integer(event.timestamp) && event.timestamp >= previousTimestamp, "CLI event timestamps are missing or out of order"); previousTimestamp = event.timestamp;
      if (event.type === "error") { check(false, "CLI error", false); continue; }
      const part = event.part ?? {};
      check(id(part.id) && !observedIDs.has(part.id) && part.sessionID === sid && owners.has(part.messageID), "missing, duplicate or foreign CLI part identity"); observedIDs.add(part.id);
      check(Object.hasOwn(eventTypes, part.type) && event.type === eventTypes[part.type], "unrecognized or inconsistent CLI part type"); observed.push(part);
    }
  }
  check(equal(observed.map(p => p.id), parts.map(p => p.id)), `${boundary} and exported part inventory/order differ`);
  for (const part of observed) {
    const expected = parts.find(p => p.id === part.id);
    if (!expected) continue;
    const { text: actualText, ...actualIdentity } = part, { text: expectedText, ...expectedIdentity } = expected;
    check(equal(actualIdentity, expectedIdentity), `${boundary} and exported part identity/metadata differ`);
    check(actualText === expectedText, `${boundary} and exported content differ`, false);
  }
  let calls = [];
  try {
    calls = uniqueSpans(spans).filter(s => s.name === "ai.streamText.doStream").map(s => {
      assert(/^\d+$/.test(s.startTimeUnixNano) && /^\d+$/.test(s.endTimeUnixNano), "missing SDK attempt lifetime");
      return { span: s, start: BigInt(s.startTimeUnixNano), end: BigInt(s.endTimeUnixNano) };
    }).sort((a, b) => a.start < b.start ? -1 : a.start > b.start ? 1 : 0);
  } catch (e) { check(false, e.message); }
  for (const [i, call] of calls.entries()) {
    check(call.span.attributes["session.id"] === sid && call.start <= call.end, "foreign or invalid SDK attempt lifetime");
    check(i === 0 || calls[i - 1].end <= call.start && calls[i - 1].start < call.start, "SDK attempts overlap or have ambiguous order");
    // The SDK exposes session.id, not messageID. Only unambiguous ordered lifetimes
    // correlate a call with a native message; response.id is never a message ID.
    const candidates = [...owners.values()].filter(m => integer(m.time?.created) && integer(m.time?.completed) &&
      BigInt(m.time.created) * 1000000n <= call.start && call.end < BigInt(m.time.completed + 1) * 1000000n);
    check(candidates.length === 1, "SDK attempt does not have one unambiguous native assistant lifetime"); call.owner = candidates[0]?.id;
  }
  const retryPairs = new Set(), retryCounts = new Map(); let previousRetryIndex = -1;
  for (const retry of native?.retries ?? []) {
    const next = retry.status.next;
    check(integer(next), "Native retry lacks its scheduled resume time");
    if (!integer(next)) continue;
    const pivot = BigInt(next) * 1000000n;
    const candidates = calls.slice(0, -1).filter((call, i) => call.owner === calls[i + 1].owner &&
      (call.span.status?.code === 2 || call.span.attributes["ai.response.finishReason"] === "error") &&
      call.end <= pivot && calls[i + 1].start >= pivot);
    check(candidates.length === 1 && !retryPairs.has(candidates[0]), "Native retry has no unique ended SDK attempt and resumption");
    if (candidates.length === 1) {
      const pairIndex = calls.indexOf(candidates[0]);
      check(pairIndex > previousRetryIndex, "Native retries and SDK resumptions are out of order"); previousRetryIndex = pairIndex;
      const owner = candidates[0].owner, count = (retryCounts.get(owner) ?? 0) + 1;
      check(retry.status.attempt === count, "Native retry counter is incomplete or out of order for its assistant");
      retryCounts.set(owner, count); retryPairs.add(candidates[0]);
    }
  }
  for (const owner of owners.keys()) check(calls.some(c => c.owner === owner), "exported assistant has no observed SDK attempt");
  const completed = calls.filter(c => typeof c.span.attributes["ai.response.finishReason"] === "string");
  check(groups.length === completed.length && groups.every(g => g.finish), "exported steps and completed SDK attempts disagree");
  for (const [i, group] of groups.entries()) {
    const call = completed[i]; if (!call || !group.finish) continue;
    const paired = call.owner === group.messageID && call.span.attributes["ai.response.finishReason"] === group.finish.reason;
    check(paired, "ordered SDK attempt and native step identities/reasons differ");
    const text = group.content.filter(p => p.type === "text").map(p => p.text).join("");
    check((call.span.attributes["ai.response.text"] ?? "") === text, "SDK and exported step text differ", false);
    if (paired) matches.push({ traceId: call.span.traceId, spanId: call.span.spanId, messageID: group.messageID, startPartID: group.start.id, finishPartID: group.finish.id });
  }
  const text = (messages.at(-1)?.parts ?? []).filter(p => p.type === "text").map(p => p.text).join("");
  return { problems, accountingProblems, answer: text, matches };
}
export function analyze({ spans, events, nativeEvents, exported, user, system, cwd, exitCode, signal, collectorErrors = [],
  expectedModel = { providerID: "opencode", modelID: "big-pickle" }, expectedResponseModel = null, expectedResponseProvider = null,
  allowedResponseModels = null }) {
  const problems = [...collectorErrors], accountingProblems = [...collectorErrors];
  let policyViolation = false;
  const check = (ok, why, accounting = false) => { if (!ok) { problems.push(why); if (accounting) accountingProblems.push(why); } };
  const policy = (ok, why) => { if (!ok) policyViolation = true; check(ok, why); };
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
    check(/^\d+$/.test(s.startTimeUnixNano ?? "") && /^\d+$/.test(s.endTimeUnixNano ?? "") &&
      BigInt(s.endTimeUnixNano) >= BigInt(s.startTimeUnixNano), "missing or invalid span lifetime", true);
    check(!s.droppedAttributesCount && !s.droppedEventsCount && !s.droppedLinksCount && s.events.every(e => !e.droppedAttributesCount), "SDK exporter dropped evidence", true);
  }
  for (const root of roots) check(calls.some(s => s.traceId === root.traceId && s.parentSpanId === root.spanId), "model attempt missing its child span", true);
  const attempts = calls.map(s => {
    const a = s.attributes, usage = measureSpanUsage(a, { openRouter: expectedModel.providerID === "openrouter" });
    check(usage.primaryTokens !== null, usage.reason ?? "unknown SDK primary usage", true);
    check(roots.some(r => r.traceId === s.traceId && r.spanId === s.parentSpanId), "orphan model call span", true);
    const sdkProvider = a["ai.model.provider"], providerMatches = expectedModel.providerID === "openrouter" ? sdkProvider === "openrouter.chat" :
      typeof sdkProvider === "string" && (sdkProvider === expectedModel.providerID || sdkProvider.startsWith(expectedModel.providerID + "."));
    policy(a["ai.model.id"] === expectedModel.modelID && providerMatches, "requested model/provider differs");
    policy(a["gen_ai.request.max_tokens"] === 4096 && a["gen_ai.request.temperature"] === 0, "effective model parameters differ");
    const responseModel = a["ai.response.model"] ?? null, responseProvider = usage.providerMetadata?.provider ?? null;
    const reportedCost = usage.providerMetadata?.usage?.cost ?? null;
    if (allowedResponseModels) policy(allowedResponseModels.includes(responseModel), "response model is outside the preselected identity spellings");
    if (expectedResponseModel !== null) policy(responseModel === expectedResponseModel, "response model differs from the frozen preflight identity");
    if (expectedResponseProvider !== null) policy(responseProvider === expectedResponseProvider, "response provider differs from the selected endpoint");
    if (reportedCost !== null) policy(typeof reportedCost === "number" && Number.isFinite(reportedCost) && reportedCost === 0,
      "reported monetary cost violates the free request contract");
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
      responseModel, responseProvider, reportedCost, responseID: a["ai.response.id"] ?? null,
      finishReason: a["ai.response.finishReason"] ?? null, text: a["ai.response.text"] ?? null,
      usage, failed: s.status?.code === 2 || a["ai.response.finishReason"] !== "stop" };
  });
  const messages = exported?.messages ?? [], users = messages.filter(m => m.info?.role === "user"), assistants = messages.filter(m => m.info?.role === "assistant");
  check(users.length === 1 && users[0].parts?.length === 1 && users[0].parts[0]?.type === "text" && users[0].parts[0]?.text === user, "exported user message differs");
  policy(assistants.length > 0 && assistants.every(m => m.info.providerID === expectedModel.providerID && m.info.modelID === expectedModel.modelID && m.info.agent === "utility-replay"), "exported agent/model differs");
  check(assistants.length === 1, "more than one assistant in the frozen no-history replay");
  check(messages.every(m => ["user", "assistant"].includes(m.info?.role)) && messages.every(m => m.parts?.every(p => p.type !== "tool")), "unexpected exported role/tool execution");
  const transcript = reconcileTranscript({ spans: all, events, nativeEvents, exported });
  problems.push(...transcript.problems); accountingProblems.push(...transcript.accountingProblems);
  const successful = attempts.filter(a => !a.failed), text = transcript.answer;
  check(successful.length === 1 && successful[0].text === text && answer(text), "final model answer incomplete or differs from session export");
  const known = attempts.length > 0 && attempts.every(a => integer(a.usage.primaryTokens));
  return { sessionID, structuralSuccess: problems.length === 0, policyViolation, problems, accountingProblems,
    attempts, transcriptMatches: transcript.matches, observedModelCalls: calls.length, nativeRetries: Math.max(0, roots.length - 1), providerRequestCount: null,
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
    attemptedSessions: rows.filter(r => r.attempted).length,
    observedModelCalls: rows.some(r => r.attempted && !integer(r.observedModelCalls)) ? null : rows.reduce((n, r) => n + (integer(r.observedModelCalls) ? r.observedModelCalls : 0), 0),
    providerRequestCount: null, families,
    allCriticalAnswersCorrect: null, limitation: "SDK observations after the pinned adapter, not raw provider HTTP/SSE; zero/missing primary counters unknown" };
}
