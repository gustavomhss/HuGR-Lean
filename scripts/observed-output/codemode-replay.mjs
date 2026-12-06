// Research-only historical receipt boundary. No producer, filesystem or network capability.
import assert from "node:assert/strict";
import { decodeReplayValue } from "./codemode-delivery.mjs";

const clone = value => structuredClone(value);
const freeze = value => {
  if (value && typeof value === "object") { for (const item of Object.values(value)) freeze(item); Object.freeze(value); }
  return value;
};
export const HISTORICAL_READER = freeze({
  name: "read_captured_copy_result",
  description: "Read the complete original text of one previously captured copy_message result. This retrieves historical evidence only and never executes a Kafka call. Supply the exact original producer call object, including its name and arguments.",
  inputSchema: { type: "object", properties: { name: { type: "string", const: "copy_message" }, arguments: { type: "object", additionalProperties: true } },
    required: ["name", "arguments"], additionalProperties: false },
  outputSchema: { type: "string", description: "The complete original captured result text." },
});

function jsonValue(value, seen = new Set()) {
  if (value === null || typeof value === "string" || typeof value === "boolean") return;
  if (typeof value === "number") { assert(Number.isFinite(value), "JSON numbers must be finite"); return; }
  assert(value && typeof value === "object" && !seen.has(value), "Expected an acyclic JSON value");
  assert(Array.isArray(value) || Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null, "Expected plain JSON data");
  seen.add(value);
  const descriptors = Object.getOwnPropertyDescriptors(value);
  assert.equal(Object.getOwnPropertySymbols(value).length, 0, "Symbol members are not JSON");
  if (Array.isArray(value)) assert.deepEqual(Object.keys(value), Array.from({ length: value.length }, (_, index) => String(index)), "Sparse/extended arrays are not JSON");
  for (const [name, descriptor] of Object.entries(descriptors)) {
    if (Array.isArray(value) && name === "length") continue;
    assert(Object.hasOwn(descriptor, "value") && descriptor.enumerable, "Accessors/hidden members are not JSON");
    jsonValue(descriptor.value, seen);
  }
  seen.delete(value);
}
const capture = value => {
  try { jsonValue(value); return { value: clone(value) }; }
  catch { return { unrecordable: true, reason: "non_json_argument" }; }
};

/** A fresh reader must be bound to exactly one already completed original call. */
export function createCapturedCopyReader({ call, text }) {
  jsonValue(call);
  assert(call && !Array.isArray(call) && typeof call === "object");
  assert.deepEqual(Object.keys(call).sort(), ["arguments", "name"]);
  assert.equal(call.name, "copy_message");
  assert(call.arguments && typeof call.arguments === "object" && !Array.isArray(call.arguments));
  assert.equal(typeof text, "string");
  const bound = freeze(clone(call)), attempts = [], violations = [];
  let acceptedReads = 0, closed = false, closeReason;
  const record = args => {
    const attempt = { ordinal: attempts.length + 1, positionalArguments: args.length, arguments: capture(args), accepted: false };
    attempts.push(attempt); return attempt;
  };
  const reject = (attempt, reason) => {
    attempt.violation = reason;
    violations.push({ ordinal: attempt.ordinal, reason });
    throw new Error("Historical receipt read rejected: " + reason);
  };
  return Object.freeze({
    read(...args) {
      const attempt = record(args);
      if (closed) return reject(attempt, "reader_closed");
      if (violations.length) return reject(attempt, "reader_blocked_after_violation");
      if (acceptedReads) return reject(attempt, "repeated_read");
      if (args.length !== 1) return reject(attempt, "wrong_arity");
      try { jsonValue(args[0]); assert.deepEqual(args[0], bound); }
      catch { return reject(attempt, "original_call_mismatch"); }
      attempt.accepted = true; acceptedReads++;
      return text;
    },
    reject(reason, args = []) { return reject(record(args), reason); },
    rejectUnrecordable(reason, positionalArguments) {
      const attempt = { ordinal: attempts.length + 1, positionalArguments,
        arguments: { unrecordable: true, reason: "non_json_argument" }, accepted: false };
      attempts.push(attempt); return reject(attempt, reason);
    },
    close(reason = "execution_finished") { if (!closed) { closed = true; closeReason = reason; } },
    snapshot() {
      return clone({ acceptedReads, attempts, violations, policyViolation: violations.length > 0, closed, closeReason });
    },
  });
}

/** Decode before exact matching; unsupported values must not become empty objects in Playwright. */
export function readCapturedCopyWire(reader, wire) {
  let request;
  try { assert.equal(typeof wire, "string"); request = decodeReplayValue(JSON.parse(wire)); }
  catch { return reader.reject("argument_delivery_invalid"); }
  if (request && typeof request === "object" && !Array.isArray(request)) {
    if (Object.keys(request).length === 1 && Object.hasOwn(request, "args") && Array.isArray(request.args)) return reader.read(...request.args);
    if (Object.keys(request).length === 2 && Object.hasOwn(request, "argumentDeliveryError") && Object.hasOwn(request, "positionalArguments") &&
      Number.isSafeInteger(request.positionalArguments) && request.positionalArguments >= 0)
      return reader.rejectUnrecordable("argument_delivery_unsupported", request.positionalArguments);
  }
  return reader.reject("argument_delivery_invalid");
}
