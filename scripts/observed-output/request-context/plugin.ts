/** Local proof plugin only; not exported, packaged, registered or enabled by HuGR-Lean. */
import { appendFile } from "node:fs/promises";
import { isAbsolute } from "node:path";
import { createBoundaryFetch, ownedOrigin, type BoundaryRecord } from "./boundary.js";

const record = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value);

export default async function plugin(_context: unknown, options: unknown) {
  if (!record(options) || Object.keys(options).some(key => !["providerID", "origin", "mode", "logFile"].includes(key)) ||
      typeof options.providerID !== "string" || !/^hugr-boundary-[a-z]+$/.test(options.providerID) ||
      typeof options.origin !== "string" || (options.mode !== "identity" && options.mode !== "probe") ||
      typeof options.logFile !== "string" || !isAbsolute(options.logFile)) return {};
  let origin: string;
  try { origin = ownedOrigin(options.origin); } catch { return {}; }
  const { providerID, mode, logFile } = options;
  const transport = globalThis.fetch.bind(globalThis);
  let installed = false;
  return {
    config: async (configuration: unknown) => {
      if (installed || !record(configuration) || !record(configuration.provider)) return;
      const provider = configuration.provider[providerID];
      if (!record(provider) || provider.npm !== "@ai-sdk/openai-compatible" || !record(provider.options) ||
          provider.options.baseURL !== origin + "/v1" || "fetch" in provider.options) return;
      const observer = async (entry: BoundaryRecord) => { await appendFile(logFile, JSON.stringify(entry) + "\n"); };
      provider.options.fetch = createBoundaryFetch({ fetch: transport, origin, mode, record: observer });
      installed = true;
    },
  };
}
