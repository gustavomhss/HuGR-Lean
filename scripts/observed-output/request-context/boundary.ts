/**
 * Research-only final-request boundary probe, never a compressor or default plugin.
 * MIT donor: HuGR-Lean 5b09c0340704356616da38c48964f86119db10bc,
 * src/core/structured-json.ts (imported unchanged for lexical spans/admission).
 * New behavior: exact insertion into tool-result string tokens, owned-loopback
 * fetch interception and conservative passthrough. The probe EXPANDS each slot.
 */
import { parseJson, type JsonNode } from "../../../src/core/structured-json.js";

export const PROBE_PREFIX = "~hugr-boundary/1~";
export const MAX_BODY_BYTES = 4 * 1024 * 1024;
export interface Slot { messageIndex: number; toolCallID: string; start: number; end: number }
export interface BodyDecision { forwarded: string; changed: boolean; reason: string; slots: readonly Slot[] }
export interface BoundaryRecord extends BodyDecision { ordinal: number; original: string }
export type FetchFunction = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;
export interface BoundaryOptions {
  fetch: FetchFunction;
  origin: string;
  mode: "identity" | "probe";
  record: (record: BoundaryRecord) => void | Promise<void>;
}

type ObjectNode = Extract<JsonNode, { kind: "object" }>;
const member = (node: ObjectNode, name: string): JsonNode | undefined => node.entries.find(entry => entry.name === name)?.value;
const string = (node: JsonNode | undefined): string | undefined => node?.kind === "scalar" && typeof node.value === "string" ? node.value : undefined;
const unchanged = (text: string, reason: string): BodyDecision => ({ forwarded: text, changed: false, reason, slots: [] });

/** Complete snapshot admission; never infer completeness from an isolated result. */
export function toolResultSlots(text: string): readonly Slot[] | undefined {
  if (!text.length || text.length > MAX_BODY_BYTES || Buffer.byteLength(text, "utf8") > MAX_BODY_BYTES ||
      Buffer.from(text, "utf8").toString("utf8") !== text) return;
  const root = parseJson(text);
  if (root?.kind !== "object" || !string(member(root, "model"))) return;
  const messages = member(root, "messages");
  if (messages?.kind !== "array" || !messages.items.length || messages.items.length > 512) return;
  const issued = new Set<string>(), completed = new Set<string>(), slots: Slot[] = [];
  for (const [messageIndex, message] of messages.items.entries()) {
    if (message.kind !== "object") return;
    const role = string(member(message, "role"));
    if (!role || !["system", "developer", "user", "assistant", "tool"].includes(role)) return;
    const calls = member(message, "tool_calls");
    if (calls !== undefined) {
      if (role !== "assistant" || calls.kind !== "array" || !calls.items.length) return;
      for (const call of calls.items) {
        if (call.kind !== "object" || string(member(call, "type")) !== "function") return;
        const id = string(member(call, "id")), fn = member(call, "function");
        if (!id || issued.has(id) || issued.size >= 64 || fn?.kind !== "object" ||
            !string(member(fn, "name")) || string(member(fn, "arguments")) === undefined) return;
        issued.add(id);
      }
    }
    if (role !== "tool") continue;
    const id = string(member(message, "tool_call_id")), content = member(message, "content");
    if (!id || !issued.has(id) || completed.has(id) || content?.kind !== "scalar" || typeof content.value !== "string") return;
    completed.add(id);
    slots.push({ messageIndex, toolCallID: id, start: content.span[0], end: content.span[1] });
  }
  if (issued.size !== completed.size) return;
  return slots;
}

/** Fixture marker only: insert ASCII after each original quote, without decoding its interior. */
export function probeBody(text: string, mode: "identity" | "probe"): BodyDecision {
  const slots = toolResultSlots(text);
  if (slots === undefined) return unchanged(text, "unsupported-body");
  if (mode === "identity") return { forwarded: text, changed: false, reason: "identity-control", slots };
  if (mode !== "probe") return unchanged(text, "unsupported-mode");
  if (!slots.length) return { forwarded: text, changed: false, reason: "no-tool-results", slots };
  if (Buffer.byteLength(text, "utf8") + slots.length * PROBE_PREFIX.length > MAX_BODY_BYTES)
    return unchanged(text, "probe-output-limit");
  const parts: string[] = [];
  let cursor = 0;
  for (const slot of slots) {
    const at = slot.start + 1;
    parts.push(text.slice(cursor, at), PROBE_PREFIX);
    cursor = at;
  }
  parts.push(text.slice(cursor));
  return { forwarded: parts.join(""), changed: true, reason: "expansive-boundary-probe", slots };
}

export function ownedOrigin(value: string): string {
  const origin = new URL(value);
  if (origin.protocol !== "http:" || origin.hostname !== "127.0.0.1" || !origin.port || origin.username || origin.password ||
      value !== origin.origin) throw new Error("Boundary proof requires one exact owned loopback origin");
  return origin.origin;
}

function dataProperties(value: object): Record<string, PropertyDescriptor> | undefined {
  const descriptors = Object.getOwnPropertyDescriptors(value);
  if (Reflect.ownKeys(value).length !== Object.keys(descriptors).length ||
      Object.values(descriptors).some(descriptor => !descriptor.enumerable || !("value" in descriptor))) return;
  return descriptors;
}

/** Copy ordinary header data without invoking user-defined getters or iterators. */
function snapshotHeaders(value: HeadersInit | undefined): Headers | undefined {
  if (value === undefined) return new Headers();
  if (value instanceof Headers) return new Headers(Array.from(Headers.prototype.entries.call(value)));
  if (!value || Array.isArray(value) || ![Object.prototype, null].includes(Object.getPrototypeOf(value))) return;
  const descriptors = dataProperties(value);
  if (!descriptors || Object.values(descriptors).some(item => typeof item.value !== "string")) return;
  return new Headers(Object.fromEntries(Object.entries(descriptors).map(([key, item]) => [key, item.value])));
}

/** Do not intercept arbitrary fetches, streams, Request objects, signed or encoded bodies. */
export function captureInit(input: string | URL | Request, init: RequestInit | undefined, origin: string):
    { target: string; init: RequestInit & { body: string } } | undefined {
  try {
    if ((typeof input !== "string" && !(input instanceof URL)) || !init ||
        ![Object.prototype, null].includes(Object.getPrototypeOf(init))) return;
    const target = typeof input === "string" ? input : Object.getOwnPropertyDescriptor(URL.prototype, "href")!.get!.call(input) as string;
    const descriptors = dataProperties(init);
    if (!descriptors) return;
    const snapshot = Object.fromEntries(Object.entries(descriptors).map(([key, item]) => [key, item.value])) as RequestInit;
    const url = new URL(target);
    if (url.origin !== origin || url.pathname !== "/v1/chat/completions" || url.search || url.hash || url.username || url.password ||
        snapshot.method !== "POST" || typeof snapshot.body !== "string") return;
    if (snapshot.body.length > MAX_BODY_BYTES || Buffer.byteLength(snapshot.body, "utf8") > MAX_BODY_BYTES ||
        Buffer.from(snapshot.body, "utf8").toString("utf8") !== snapshot.body) return;
    const headers = snapshotHeaders(snapshot.headers);
    if (!headers || !/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(headers.get("content-type") ?? "") ||
        ["content-length", "content-encoding", "content-md5", "digest", "content-digest", "signature", "signature-input", "x-amz-content-sha256"]
          .some(name => headers.has(name)) || /^(?:AWS4-HMAC|Signature)\b/i.test(headers.get("authorization") ?? "")) return;
    // Snapshot caller-owned fields before the asynchronous recorder. Never mutate its init/Headers.
    return { target, init: { ...snapshot, headers, body: snapshot.body } };
  } catch { return; }
}

/** Records fixture bodies only. Original transport responses/errors pass through once, without retry. */
export function createBoundaryFetch(options: BoundaryOptions): FetchFunction {
  const origin = ownedOrigin(options.origin), transport = options.fetch, record = options.record, mode = options.mode;
  if (typeof transport !== "function" || typeof record !== "function" || !["identity", "probe"].includes(mode))
    throw new Error("Invalid boundary proof configuration");
  let ordinal = 0;
  return async (input, init) => {
    const captured = captureInit(input, init, origin);
    if (!captured) return transport(input, init);
    const { target } = captured, snapshot = captured.init;
    const original = snapshot.body;
    let decision: BodyDecision;
    try { decision = probeBody(original, mode); }
    catch { decision = unchanged(original, "probe-failed"); }
    const receipt: BoundaryRecord = { ordinal: ++ordinal, original, ...decision };
    try { await record(receipt); }
    catch { return transport(target, { ...snapshot, body: original }); }
    // Never read mutable receipt fields back after invoking the observer.
    return transport(target, { ...snapshot, body: decision.forwarded });
  };
}
