// Shared browser/Node research transport. No imports, evaluation, I/O or vendor modifications.
export const REPLAY_DELIVERY_LIMIT_BYTES = 262144;
const ENCODING = "json-with-special-values-v1";
const pointerPart = key => key.replaceAll("~", "~0").replaceAll("/", "~1");
const own = (object, key) => Object.hasOwn(object, key);
const define = (object, key, value) => Object.defineProperty(object, key, { value, enumerable: true, configurable: true, writable: true });

function originalType(value) {
  if (value === null) return "null";
  if (Array.isArray(value)) return "Array";
  if (typeof value !== "object") return typeof value;
  const prototype = Object.getPrototypeOf(value);
  if (prototype === null || prototype === Object.prototype) return "Object";
  const constructor = Object.getOwnPropertyDescriptor(prototype, "constructor")?.value;
  const name = typeof constructor === "function" ? Object.getOwnPropertyDescriptor(constructor, "name")?.value : null;
  return typeof name === "string" ? name.slice(0, 128) : "NonPlainObject";
}

export class ReplayValueError extends TypeError {
  constructor(reason, path, type) {
    const boundedPath = path.slice(0, 1024);
    super(`Cannot deliver ${type} at ${boundedPath || "<root>"}: ${reason}`);
    this.name = "ReplayValueError"; this.reason = reason; this.path = boundedPath;
    this.pathTruncated = path.length > boundedPath.length; this.originalType = type;
  }
}

/** Finite JSON plus explicit exceptional primitives; aliases carry JSON value semantics, cycles fail. */
export function encodeReplayValue(input) {
  const specialValues = [], seen = new Set();
  const visit = (value, path) => {
    if (value === undefined) { specialValues.push({ path, type: "undefined" }); return null; }
    if (typeof value === "bigint") { specialValues.push({ path, type: "bigint", value: String(value) }); return String(value); }
    if (typeof value === "number") {
      if (!Number.isFinite(value) || Object.is(value, -0)) {
        specialValues.push({ path, type: "number", value: Object.is(value, -0) ? "-0" : String(value) }); return null;
      }
      return value;
    }
    if (value === null || typeof value === "string" || typeof value === "boolean") return value;
    const fail = (reason, at = path, type = originalType(value)) => { throw new ReplayValueError(reason, at, type); };
    if (typeof value !== "object") fail("unsupported_type");
    if (seen.has(value)) fail("cyclic_value");
    const array = Array.isArray(value), prototype = Object.getPrototypeOf(value);
    if (!array && prototype !== Object.prototype && prototype !== null) fail("unsupported_object_type");
    if (Object.getOwnPropertySymbols(value).length) fail("symbol_member");
    const descriptors = Object.getOwnPropertyDescriptors(value);
    if (array) {
      for (let index = 0; index < value.length; index++) if (!own(descriptors, String(index))) fail("sparse_array");
      if (Object.keys(descriptors).length !== value.length + 1) fail("extended_array");
    }
    seen.add(value);
    const result = array ? [] : {};
    for (const [key, descriptor] of Object.entries(descriptors)) {
      if (array && key === "length") continue;
      const child = path + "/" + pointerPart(key);
      if (!own(descriptor, "value")) fail("accessor_member", child, "Accessor");
      if (!descriptor.enumerable) fail("hidden_member", child);
      define(result, key, visit(descriptor.value, child));
    }
    seen.delete(value); return result;
  };
  return { encoding: ENCODING, value: visit(input, ""), specialValues };
}

/** Validates the envelope and restores exceptional primitives without prototype setters. */
export function decodeReplayValue(envelope) {
  const invalid = message => { throw new TypeError("Invalid replay wire: " + message); };
  // This also rejects getters, hidden/symbol fields and non-JSON values before any envelope reads.
  const checked = encodeReplayValue(envelope);
  if (checked.specialValues.length) invalid("wire itself must contain only finite JSON");
  const wire = checked.value;
  const keysAre = (value, keys) => value && typeof value === "object" && !Array.isArray(value) &&
    Object.keys(value).length === keys.length && keys.every(key => own(value, key));
  if (!keysAre(wire, ["encoding", "value", "specialValues"]) || wire.encoding !== ENCODING || !Array.isArray(wire.specialValues)) invalid("envelope shape/encoding");
  const paths = new Set(), entries = [];
  for (const entry of wire.specialValues) {
    const keys = entry?.type === "undefined" ? ["path", "type"] : ["path", "type", "value"];
    if (!keysAre(entry, keys) || typeof entry.path !== "string" || (entry.path !== "" && !entry.path.startsWith("/")) || /~(?:[^01]|$)/.test(entry.path)) invalid("side-table entry/pointer");
    if (paths.has(entry.path)) invalid("duplicate pointer");
    paths.add(entry.path);
    let replacement, placeholder = null;
    if (entry.type === "undefined") replacement = undefined;
    else if (entry.type === "number" && ["-0", "NaN", "Infinity", "-Infinity"].includes(entry.value)) replacement = Number(entry.value);
    else if (entry.type === "bigint" && typeof entry.value === "string" && /^(?:0|-[1-9][0-9]*|[1-9][0-9]*)$/.test(entry.value)) {
      replacement = BigInt(entry.value); placeholder = entry.value;
    } else invalid("unsupported exceptional primitive");
    const parts = entry.path === "" ? [] : entry.path.slice(1).split("/").map(part => part.replaceAll("~1", "/").replaceAll("~0", "~"));
    entries.push({ path: entry.path, parts, replacement, placeholder });
  }
  for (const entry of entries) {
    let parent = "";
    for (let index = 0; index < entry.parts.length; index++) {
      if (paths.has(parent)) invalid("overlapping pointers");
      parent += "/" + pointerPart(entry.parts[index]);
    }
  }
  let result = wire.value;
  for (const entry of entries) {
    if (!entry.parts.length) {
      if (result !== entry.placeholder) invalid("root placeholder mismatch");
      result = entry.replacement; continue;
    }
    let target = result;
    for (let index = 0; index < entry.parts.length; index++) {
      const key = entry.parts[index];
      if (!target || typeof target !== "object" || !own(target, key)) invalid("pointer outside value");
      if (Array.isArray(target) && (!/^(?:0|[1-9][0-9]*)$/.test(key) || Number(key) >= target.length)) invalid("array pointer bounds");
      if (index === entry.parts.length - 1) {
        if (target[key] !== entry.placeholder) invalid("placeholder mismatch");
        define(target, key, entry.replacement);
      } else target = target[key];
    }
  }
  return result;
}

/** The official provider's positional argument list also crosses Playwright only as encoded text. */
export function encodeReplayArguments(args) {
  try { return JSON.stringify(encodeReplayValue({ args })); }
  catch (error) {
    if (!(error instanceof ReplayValueError)) throw error;
    return JSON.stringify(encodeReplayValue({ argumentDeliveryError: {
      originalType: error.originalType, reason: error.reason, path: error.path, pathTruncated: error.pathTruncated,
    }, positionalArguments: args.length }));
  }
}

const serialize = value => {
  const wire = JSON.stringify(encodeReplayValue(value));
  return { wire, bytes: new TextEncoder().encode(wire).byteLength };
};
const metadata = value => {
  if (value === null || value === undefined) return null;
  const result = {};
  for (const key of ["error", "logs"]) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (descriptor) Object.defineProperty(result, key, descriptor);
  }
  return result;
};
const rejected = (problem, retained = null) => ({ officialExecution: null, output: null, error: null,
  toolCalls: null, resultPresence: null, programDeliveryError: problem, retainedOfficialMetadata: retained });

/** Returns the only string allowed across page.evaluate: the entire encoded browser observation. */
export function encodeReplayOutcome(observation) {
  let problem, retained;
  const full = { ...observation, programDeliveryError: null, retainedOfficialMetadata: null };
  try {
    const delivery = serialize(full);
    if (delivery.bytes <= REPLAY_DELIVERY_LIMIT_BYTES) return delivery.wire;
    problem = { name: "ProgramDeliveryError", reason: "payload_too_large", message: "The complete encoded browser outcome exceeds the delivery limit.",
      originalType: "Object", path: "", pathTruncated: false, observedBytes: delivery.bytes, measurement: "original_wire",
      limitBytes: REPLAY_DELIVERY_LIMIT_BYTES, outcomeRetained: false, logsRetained: false };
  } catch (error) {
    if (!(error instanceof ReplayValueError)) throw error;
    problem = { name: "ProgramDeliveryError", reason: "unsupported_value", message: error.message,
      originalType: error.originalType, path: error.path, pathTruncated: error.pathTruncated, valueReason: error.reason,
      observedBytes: null, measurement: null, limitBytes: REPLAY_DELIVERY_LIMIT_BYTES, outcomeRetained: false, logsRetained: true };
    retained = { officialExecution: metadata(observation.officialExecution), output: metadata(observation.output) };
    try {
      const fallback = serialize({ ...rejected(problem, retained), error: observation.error,
        toolCalls: observation.toolCalls, resultPresence: observation.resultPresence });
      if (fallback.bytes <= REPLAY_DELIVERY_LIMIT_BYTES) return fallback.wire;
      problem.observedBytes = fallback.bytes; problem.measurement = "fallback_wire";
      problem.message += "; complete retained metadata also exceeds the delivery limit";
    } catch (error) {
      if (!(error instanceof ReplayValueError)) throw error;
      problem.message += "; retained metadata also contains an unsupported value";
    }
    problem.logsRetained = false;
  }
  const failure = serialize(rejected(problem));
  if (failure.bytes > REPLAY_DELIVERY_LIMIT_BYTES) throw new Error("Bounded delivery failure metadata exceeded its fixed limit");
  return failure.wire;
}
