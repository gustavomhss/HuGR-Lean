// Research-only direct HTTP replay accounting. Pure: no I/O, credentials or dispatch.
// MIT donors at e67de6d67e331b7f9381620e001c31297f9483ca:
// scripts/observed-output/utility-client.mjs: immutable response identity policy;
// scripts/observed-output/utility-client-native-events.mjs: bounded SSE framing;
// scripts/observed-output/utility-client-evidence.mjs: answer/limitations sanity.
// scripts/observed-output/contract-p13/gateway.mjs: frozen 4096-output-token cap.
// Adaptation: complete provider SSE, terminal/unique usage, independent accounting
// and answer gates. Reported usage is not independent billing; remote retries and
// provider-internal request counts remain unknown, even for a qualified stream.
import { MODEL } from "../utility-client.mjs";

const LIMIT = 16 * 1024 * 1024, MAX_DEPTH = 64, MAX_JSON_NODES = 25000, MAX_OUTPUT_TOKENS = 4096;
const object = value => value !== null && typeof value === "object" && !Array.isArray(value);
const integer = value => Number.isSafeInteger(value) && value >= 0;
const cost = value => typeof value === "number" && Number.isFinite(value) && value >= 0;
const emptyUsage = () => ({ inputTokens: null, outputTokens: null, totalTokens: null, reportedCost: null, reasoningTokens: null });
const CHUNK_KEYS = new Set(["id", "object", "created", "model", "provider", "choices", "usage", "service_tier", "system_fingerprint", "error"]);
const CHOICE_KEYS = new Set(["index", "delta", "finish_reason", "native_finish_reason", "logprobs"]);
const DELTA_KEYS = new Set(["role", "content", "tool_calls", "function_call", "reasoning", "reasoning_details", "refusal"]);
const USAGE_KEYS = new Set(["prompt_tokens", "completion_tokens", "total_tokens", "cost", "is_byok", "prompt_tokens_details", "completion_tokens_details", "cost_details"]);
const DETAIL_KEYS = {
  prompt_tokens_details: new Set(["cached_tokens", "cache_write_tokens", "audio_tokens", "video_tokens", "image_tokens"]),
  completion_tokens_details: new Set(["reasoning_tokens", "audio_tokens", "image_tokens", "accepted_prediction_tokens", "rejected_prediction_tokens"]),
};
const COST_KEYS = new Set(["upstream_inference_cost", "upstream_inference_prompt_cost", "upstream_inference_completions_cost"]);
const unknownKeys = (value, allowed) => Object.keys(value).some(key => !allowed.has(key));

// JSON.parse alone silently overwrites duplicate keys. Scan decoded object keys
// before parsing, without recursion; malformed JSON is still rejected by JSON.parse.
// This also bounds depth before the native parser allocates a deep object graph.
function strictJson(text, uniqueKeys = true) {
  const stack = []; let nodes = 0;
  const count = () => { if (++nodes > MAX_JSON_NODES) throw new Error("JSON node limit exceeded"); };
  for (let index = 0; index < text.length; index++) {
    const character = text[index], top = stack.at(-1);
    if (character === '"') {
      count(); // Keys and string values both count toward the allocation bound.
      const start = index++;
      for (; index < text.length && text[index] !== '"'; index++) if (text[index] === "\\") index++;
      if (index >= text.length) throw new Error("Unclosed JSON string");
      if (top?.keys && top.nextKey) {
        const key = JSON.parse(text.slice(start, index + 1));
        if (uniqueKeys && top.keys.has(key)) throw new Error("Duplicate JSON key");
        top.keys.add(key); top.nextKey = false;
      }
    } else if (character === "{" || character === "[") {
      count();
      if (stack.length >= MAX_DEPTH) throw new Error("JSON depth limit exceeded");
      stack.push(character === "{" ? { keys: new Set(), nextKey: true } : {});
    } else if (character === "}" || character === "]") stack.pop();
    else if (character === "," && top?.keys) top.nextKey = true;
    else if (character === "-" || character >= "0" && character <= "9" || ["t", "f", "n"].includes(character)) {
      count(); // Numeric/boolean/null array elements cannot evade the node bound.
      while (index + 1 < text.length && !/[\s,\]}]/.test(text[index + 1])) index++;
    }
  }
  return JSON.parse(text);
}

function readUsage(value, problem) {
  const usage = emptyUsage(); let known = true;
  const invalid = message => { known = false; problem(message); };
  if (!object(value)) { invalid("Usage is not an object"); return { usage, known }; }
  if (unknownKeys(value, USAGE_KEYS)) invalid("Unsupported usage field");
  for (const [source, destination] of [["prompt_tokens", "inputTokens"], ["completion_tokens", "outputTokens"], ["total_tokens", "totalTokens"]]) {
    if (integer(value[source])) usage[destination] = value[source]; else invalid("Missing or invalid inclusive token counter");
  }
  if (usage.inputTokens === null || usage.outputTokens === null || !Number.isSafeInteger(usage.inputTokens + usage.outputTokens) ||
      usage.totalTokens !== usage.inputTokens + usage.outputTokens) {
    usage.totalTokens = null; invalid("Missing or contradictory inclusive token total");
  }
  if (cost(value.cost)) usage.reportedCost = value.cost; else invalid("Missing or invalid reported cost");
  if (usage.inputTokens === 0) problem("Nonempty replay prompt reported zero input tokens");
  if (usage.outputTokens !== null && usage.outputTokens > MAX_OUTPUT_TOKENS) problem("Reported completion exceeds the frozen output cap");
  if (usage.reportedCost !== null && usage.reportedCost !== 0) problem("Reported cost violates the zero-price route");
  if (Object.hasOwn(value, "is_byok") && value.is_byok !== false) problem("Unexpected provider-key accounting");
  for (const [key, parent] of [["prompt_tokens_details", usage.inputTokens], ["completion_tokens_details", usage.outputTokens]]) {
    if (!Object.hasOwn(value, key)) continue;
    const details = value[key];
    if (!object(details) || unknownKeys(details, DETAIL_KEYS[key])) { invalid("Unsupported token details"); continue; }
    // Detail counters are inclusive subcounts; never add them to primary totals.
    for (const [name, count] of Object.entries(details)) {
      if (!integer(count) || parent === null || count > parent) { invalid("Contradictory token detail counter"); continue; }
      if (name === "reasoning_tokens") { usage.reasoningTokens = count; if (count !== 0) problem("Unauthorized reasoning tokens"); }
      if (["audio_tokens", "video_tokens", "image_tokens"].includes(name) && count !== 0) problem("Unexpected multimodal tokens");
    }
  }
  if (Object.hasOwn(value, "cost_details")) {
    const details = value.cost_details;
    if (!object(details) || unknownKeys(details, COST_KEYS) || Object.values(details).some(number => !cost(number))) invalid("Unsupported cost details");
    else if (Object.values(details).some(number => number !== 0)) problem("Upstream cost violates the zero-price route");
  }
  return { usage, known };
}

function answerValid(text) {
  try {
    // Preserve the P13 structural sanity criterion. Duplicate answer properties
    // remain in raw text for semantic grading; this flag does not certify them.
    const value = strictJson(text, false);
    return object(value) && Object.hasOwn(value, "answer") && value.answer !== null && value.answer !== "" && Object.hasOwn(value, "limitations");
  } catch { return false; }
}

/**
 * Analyze one retained HTTP response body; its HTTP status, headers, dispatch
 * cardinality and body hash are separately qualified by the immutable gateway.
 * `qualified` covers observed transport/accounting/policy, not semantic quality.
 * A malformed answer, wrong model, API error or missing DONE cannot erase an
 * otherwise unique, coherent usage receipt. Conflicting receipts are unknown.
 */
export function analyzeReplaySse(raw) {
  const problems = new Set(), textParts = [], identities = { id: {}, model: {}, provider: {} };
  let usage = emptyUsage(), usageKnown = false, usageCount = 0, finishCount = 0, finishReason = null, usageFinishEcho = false;
  let doneCount = 0, chunks = 0, sawChoice = false;
  const problem = message => problems.add(message);
  const result = () => {
    const text = textParts.join("");
    return { qualified: problems.size === 0, problems: [...problems],
      responseID: identities.id.conflict ? null : identities.id.value ?? null,
      responseModel: identities.model.conflict ? null : identities.model.value ?? null,
      responseProvider: identities.provider.conflict ? null : identities.provider.value ?? null,
      finishReason, text, usageKnown, usage, finalAnswerStructurallyValid: answerValid(text) };
  };
  if (!(raw instanceof Uint8Array) || raw.byteLength > LIMIT) { problem("Expected an SSE byte buffer of at most 16 MiB"); return result(); }
  let decoded;
  try { decoded = new TextDecoder("utf-8", { fatal: true }).decode(raw); }
  catch { problem("Invalid UTF-8 SSE"); return result(); }
  const identify = (chunk, key) => {
    const value = chunk[key], track = identities[key];
    if (typeof value !== "string" || !value) { problem("Missing response identity"); return; }
    if (track.value !== undefined && track.value !== value) { track.conflict = true; problem("Conflicting response identity"); }
    track.value ??= value;
    if (key === "model" && !MODEL.allowedResponseModels.includes(value)) problem("Response model is outside the frozen policy");
    if (key === "provider" && value !== MODEL.responseProvider) problem("Response provider is outside the frozen policy");
  };
  const accept = (payload, afterDone = false) => {
    let chunk;
    try { chunk = strictJson(payload); } catch { problem("Invalid or ambiguous JSON SSE event"); return; }
    if (!object(chunk)) { problem("SSE event is not an object"); return; }
    chunks++;
    // Read accounting first, even when the same event carries an API/policy error.
    if (Object.hasOwn(chunk, "usage") && chunk.usage !== null) {
      usageCount++;
      if (usageCount === 1) { const parsed = readUsage(chunk.usage, problem); usage = parsed.usage; usageKnown = parsed.known; }
      else { usage = emptyUsage(); usageKnown = false; problem("Multiple usage receipts"); }
    }
    if (chunk.error != null) problem("API error in SSE event");
    if (unknownKeys(chunk, CHUNK_KEYS)) problem("Unsupported response field");
    for (const key of ["id", "model", "provider"]) identify(chunk, key);
    if (chunk.object !== "chat.completion.chunk" || !integer(chunk.created)) problem("Invalid completion chunk metadata");
    if (!Array.isArray(chunk.choices) || chunk.choices.length > 1 ||
        chunk.choices.length === 0 && !object(chunk.usage)) { problem("Expected one choice or a usage-only event"); }
    if (!Array.isArray(chunk.choices)) return;
    const seenIndices = new Set();
    for (const choice of chunk.choices) {
      if (!object(choice)) { problem("Invalid completion choice"); continue; }
      if (choice.index !== 0 || seenIndices.has(choice.index)) problem("Expected a unique choice index zero");
      seenIndices.add(choice.index); sawChoice = true;
      const delta = choice.delta;
      // The 32 retained P13 streams repeat an empty stop in the unique final
      // accounting event. It confirms the same finish; it is not another answer.
      const echo = finishCount === 1 && finishReason === "stop" && choice.finish_reason === "stop" &&
        !usageFinishEcho && usageCount === 1 && object(chunk.usage) && chunk.choices.length === 1 && choice.index === 0 &&
        object(delta) && !unknownKeys(delta, new Set(["role", "content"])) &&
        (delta.content === undefined || delta.content === "") && (delta.role === undefined || delta.role === "assistant");
      if (echo) usageFinishEcho = true;
      if (finishCount !== 0 && !echo) problem("Choice event after finish");
      if (unknownKeys(choice, CHOICE_KEYS)) problem("Unsupported choice field");
      if (choice.logprobs != null) problem("Unexpected logprobs");
      if (!object(delta)) problem("Missing completion delta");
      else {
        if (unknownKeys(delta, DELTA_KEYS)) problem("Unsupported delta field");
        if (Object.hasOwn(delta, "role") && delta.role !== "assistant") problem("Unexpected completion role");
        if (delta.content != null && typeof delta.content !== "string") problem("Nontext completion content");
        if (typeof delta.content === "string" && choice.index === 0 && !afterDone) textParts.push(delta.content);
        if (delta.tool_calls != null && (!Array.isArray(delta.tool_calls) || delta.tool_calls.length)) problem("Unauthorized tool calls");
        if (delta.function_call != null) problem("Unauthorized function call");
        if (delta.reasoning != null && delta.reasoning !== "") problem("Unauthorized reasoning content");
        if (delta.reasoning_details != null && (!Array.isArray(delta.reasoning_details) || delta.reasoning_details.length)) problem("Unauthorized reasoning details");
        if (delta.refusal != null && delta.refusal !== "") problem("Completion refusal");
      }
      if (!Object.hasOwn(choice, "finish_reason") || choice.finish_reason !== null && typeof choice.finish_reason !== "string") problem("Invalid finish reason");
      else if (choice.finish_reason !== null && !echo) {
        finishCount++;
        if (finishCount === 1) finishReason = choice.finish_reason;
        else { if (finishReason !== choice.finish_reason) finishReason = null; problem("Multiple finish events"); }
        if (choice.finish_reason !== "stop") problem("Completion did not finish with stop");
      }
      if (choice.native_finish_reason != null && choice.native_finish_reason !== choice.finish_reason) problem("Conflicting native finish reason");
    }
    if (object(chunk.usage) && finishCount !== 1) problem("Usage receipt precedes the completed choice");
  };
  let data = [], event, start = 0;
  const frame = () => {
    if (data.length) {
      const payload = data.join("\n");
      if (event !== undefined && event !== "message" && event !== "") problem("Unsupported SSE event kind");
      if (payload === "[DONE]") { doneCount++; if (doneCount > 1) problem("Multiple DONE events"); }
      else if (doneCount) {
        problem("SSE data after DONE");
        // Still expose duplicate/conflicting receipts and identities. Do not
        // append post-terminal content to the retained completion text.
        accept(payload, true);
      }
      else accept(payload);
    } else if (event !== undefined) problem("SSE event lacks data");
    data = []; event = undefined;
  };
  const endings = /\r\n|\r|\n/g;
  for (let match; (match = endings.exec(decoded)) !== null;) {
    const line = decoded.slice(start, match.index); start = endings.lastIndex;
    if (!line) { frame(); continue; }
    if (doneCount) problem("SSE content after DONE");
    if (line.startsWith(":")) continue;
    const colon = line.indexOf(":"), key = colon < 0 ? line : line.slice(0, colon);
    let value = colon < 0 ? "" : line.slice(colon + 1); if (value.startsWith(" ")) value = value.slice(1);
    if (key === "data") data.push(value);
    else if (key === "event") { if (event !== undefined) problem("Duplicate SSE event field"); event = value; }
    else problem("Unsupported SSE field");
  }
  if (start !== decoded.length || data.length || event !== undefined) problem("Incomplete SSE frame");
  if (doneCount !== 1) problem("Expected exactly one terminal DONE event");
  if (!chunks || !sawChoice) problem("Missing completion chunks");
  if (finishCount !== 1) problem("Expected exactly one finish event");
  if (usageCount !== 1 || !usageKnown) problem("Usage is unknown or incomplete");
  return result();
}
