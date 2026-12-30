import { createRecall, tool } from "./mcp-recall.js";

const modern = "2026-07-28";
const legacy = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
const prefix = "io.modelcontextprotocol/";
const capabilities = { tools: {} };
// Local catalog responses must not be shared or assumed fresh across requests.
const cache = { ttlMs: 0, cacheScope: "private" };
type ObjectMap = Record<string, unknown>;
type ID = string | number | null;
function object(value: unknown): value is ObjectMap {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function error(id: ID, code: number, message: string, data?: object) {
  return { jsonrpc: "2.0", id, error: { code, message, data } };
}

// Each stdio process belongs to one client. Legacy sessions negotiate once.
// Modern requests carry their version on every call, including discovery.
function session(version: string) {
  const serverInfo = { name: "hugr-lean", version };
  const recall = createRecall();
  let phase: "new" | "initializing" | "ready" = "new";

  return async (request: unknown) => {
    if (!object(request) || request.jsonrpc !== "2.0" || typeof request.method !== "string") {
      return error(null, -32600, "Invalid request");
    }
    const { id, method, params = {} } = request;
    if (id === undefined) {
      if (method === "notifications/initialized" && phase === "initializing" && object(params)) phase = "ready";
      return;
    }
    if (typeof id !== "string" && !(typeof id === "number" && Number.isSafeInteger(id))) {
      return error(null, -32600, "Invalid request ID");
    }
    const invalid = () => error(id, -32602, "Invalid params");
    if (!object(params) || (params._meta !== undefined && !object(params._meta))) return invalid();
    const meta = params._meta;
    const revision = meta?.[prefix + "protocolVersion"];
    const clientCapabilities = meta?.[prefix + "clientCapabilities"];
    const clientInfo = meta?.[prefix + "clientInfo"];
    if (revision === undefined && (clientCapabilities !== undefined || clientInfo !== undefined)) return invalid();
    const current = revision === modern;
    if (revision !== undefined && !current) {
      if (typeof revision !== "string") return invalid();
      return error(id, -32022, "Unsupported protocol version", { supported: [modern], requested: revision });
    }
    if (current && (!object(clientCapabilities) || (clientInfo !== undefined &&
      (!object(clientInfo) || typeof clientInfo.name !== "string" || typeof clientInfo.version !== "string")))) return invalid();
    const result = (value: object) => ({ jsonrpc: "2.0", id, result: current
      ? { ...value, resultType: "complete", _meta: { [prefix + "serverInfo"]: serverInfo } } : value });
    if (method === "ping") return current ? error(id, -32601, "Method not found") : result({});
    if (method === "server/discover") {
      if (!current) return invalid();
      return result({ supportedVersions: [modern], capabilities, ...cache });
    }
    if (method === "initialize") {
      if (current || phase !== "new" || typeof params.protocolVersion !== "string" ||
        !object(params.capabilities) || !object(params.clientInfo) ||
        typeof params.clientInfo.name !== "string" || typeof params.clientInfo.version !== "string") return invalid();
      phase = "initializing";
      const protocolVersion = legacy.includes(params.protocolVersion) ? params.protocolVersion : legacy[0];
      return result({ protocolVersion, capabilities, serverInfo });
    }
    if (method !== "tools/list" && method !== "tools/call") return error(id, -32601, "Method not found");
    if (!current && phase !== "ready") return error(id, -32002, "Initialize first");
    if (method === "tools/list") {
      if (current && params.cursor !== undefined) return invalid();
      return result(current ? { tools: [tool], ...cache } : { tools: [tool] });
    }
    const args = current && params.arguments === undefined ? {} : params.arguments;
    if (params.name !== tool.name || !object(args) ||
      Object.keys(params).some(k => !["name", "arguments", "_meta"].includes(k))) return invalid();
    return result(await recall(args));
  };
}

// Frame before decoding. A long or invalid frame cannot swallow the next request
// or be silently rewritten into a different UTF-8 search.
export async function serve(version: string, write: (text: string) => Promise<void>) {
  const dispatch = session(version);
  const frame = Buffer.alloc(64 * 1024);
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0;
  async function flush() {
    let message: unknown;
    try {
      if (size > frame.length) throw new RangeError();
      message = JSON.parse(decoder.decode(frame.subarray(0, size)));
    } catch {
      await write(JSON.stringify(error(null, -32700, "Invalid or oversized JSON frame")) + "\n");
      return;
    }
    const response = await dispatch(message);
    if (response) await write(JSON.stringify(response) + "\n");
  }
  for await (const chunk of process.stdin) {
    let start = 0;
    while (start < chunk.length) {
      const lf = chunk.indexOf(10, start);
      const end = lf < 0 ? chunk.length : lf;
      if (size + end - start <= frame.length) chunk.copy(frame, size, start, end);
      size += end - start;
      if (lf < 0) break;
      await flush();
      size = 0;
      start = lf + 1;
    }
  }
  if (size) await flush();
}
