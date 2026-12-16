import { filter } from "../core/engine.js";
import { filterStructured } from "../core/structured.js";
import { filterAutomatic } from "../core/automatic.js";
import { filterMcpResult } from "./automatic-mcp.js";
import type { FilterResult, Observation } from "../core/types.js";
import { RawStore } from "../raw/index.js";
import { recallQuery } from "../raw/recall-query.js";
import { recoveryLine, summarize } from "../core/summarize.js";
import { parseOptions, type PluginOptions } from "./config.js";

const isRecord = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value);
export type AfterHook = (input: unknown, output: unknown) => Promise<void>;
type Dependencies = { filter?: typeof filter; structuredFilter?: typeof filterStructured; automaticFilter?: typeof filterAutomatic; raw?: Pick<RawStore, "putVerified"> };

/** Adapter changes only model-visible text; native command, title and metadata stay host-owned. */
export function createAfterHook(options: PluginOptions = {}, dependencies: Dependencies = {}): AfterHook {
  const process = dependencies.filter ?? filter;
  const processStructured = dependencies.structuredFilter ?? filterStructured;
  const processAutomatic = dependencies.automaticFilter ?? filterAutomatic;
  const summarizing = options.mode === "summarize";
  const store = options.raw === false ? undefined : dependencies.raw ?? new RawStore(options.raw);
  return async (input, output) => {
    try {
      if (!store || options.enabled === false || !isRecord(input) || !isRecord(output)) return;
      // Read caller-owned fields once; every decision and the core see the same frozen values.
      const original = output.output;
      if (typeof original !== "string") {
        if (options.automatic !== false) await filterMcpResult(input, output, processAutomatic, options.maxInputBytes, text => store.putVerified(text));
        return;
      }
      // Bound every native path before parsing or storage; summaries cannot bypass core limits.
      const before = Buffer.byteLength(original, "utf8"), limit = options.maxInputBytes ?? 4 * 1024 * 1024;
      if (!Number.isSafeInteger(limit) || limit < 1024 * 1024 || limit > 16 * 1024 * 1024 || before > limit) return;
      const { tool, args: actualArgs } = input, actualMetadata = output.metadata;
      const args = isRecord(actualArgs) ? Object.freeze({ ...actualArgs }) : undefined;
      const metadata: Readonly<Record<string, unknown>> = isRecord(actualMetadata) ? Object.freeze({ ...actualMetadata }) : {};
      const exit = metadata.exit;
      const limits = options.maxInputBytes === undefined ? {} : { maxInputBytes: options.maxInputBytes };
      const lossless = (): FilterResult | undefined => {
        if (tool === "bash") {
          const command = args!.command as string;
          const observation: Observation = {
            source: "shell", command, output: original, presentation: "unknown",
            completeness: metadata.truncated === false ? "complete" : metadata.truncated === true ? "truncated" : "unknown",
            termination: typeof exit === "number" && Number.isSafeInteger(exit) && exit >= 0 ? { kind: "exited", code: exit } : { kind: "unknown" },
          };
          let result = process(observation, limits);
          if (options.automatic !== false && result.status === "passthrough" && ["no_profile", "unsupported_command"].includes(result.reason) && exit === 0 && metadata.truncated === false) {
            const legacy = result;
            result = processAutomatic({ source: "native", tool: "bash", output: original, args: args!, metadata,
              status: "success", completeness: "complete" }, { ...limits, legacyFilter: () => legacy });
          }
          return result;
        }
        const binding = options.structuredTools?.find((entry) => entry.tool === tool);
        if (binding) {
          if (exit !== 0 || metadata.truncated !== false) return;
          const scopeRef = binding.format === "accessibility-scope" && args ? args.scopeRef : undefined;
          if (binding.format === "accessibility-scope" && (typeof scopeRef !== "string" || !scopeRef.length)) return;
          return processStructured({ format: binding.format, output: original,
            termination: { kind: "exited", code: 0 }, completeness: "complete",
            ...(typeof scopeRef === "string" ? { scopeRef } : {}) }, limits);
        }
        if (options.automatic === false || typeof tool !== "string" || !["glob", "grep", "read"].includes(tool) ||
            metadata.truncated !== false || !args) return;
        return processAutomatic({ source: "native", tool, output: original, args, metadata,
          status: "success", completeness: "complete" }, limits);
      };
      if (tool === "bash") {
        if (!args || typeof args.command !== "string") return;
        const literal = args.command.trimStart();
        if (options.excludeCommands?.some((prefix) => literal === prefix || (literal.startsWith(prefix) && /^[ \t]/.test(literal.slice(prefix.length))))) return;
      }
      let text = original, needsReceipt = false, acceptedReduction = false;
      const result = lossless();
      if (isRecord(result) && (result.status === "reduced" || result.status === "normalized") && typeof result.replacement === "string") {
        const after = Buffer.byteLength(result.replacement, "utf8");
        if (before === result.inputBytes && after === result.outputBytes && after < before && result.replacement.length && (result.status !== "reduced" || (typeof result.profile === "string" && result.profile.length))) {
          text = result.replacement;
          acceptedReduction = result.status === "reduced";
        }
      }
      if (summarizing && typeof tool === "string" && SUMMARIZED.includes(tool) && !options.structuredTools?.some((entry) => entry.tool === tool)) {
        const summary = summarize({ tool, output: text, ...(args ? { args } : {}), metadata, automatic: false }, options.summarize);
        // Keep an accepted profile's whole presentation; analysis still owns the existing recall trigger.
        if (summary.status === "rewritten" && !acceptedReduction) text = summary.replacement;
        else if (summary.status === "summarized") {
          if (!acceptedReduction) text = summary.replacement;
          needsReceipt = true;
        }
      }
      if (text === original || Buffer.byteLength(text, "utf8") >= before || output.output !== original) return;
      // Store the original once, before normalization or either reduction becomes visible.
      const id = await store.putVerified(original);
      if (needsReceipt) text += recoveryLine(id);
      if (Buffer.byteLength(text, "utf8") < before && output.output === original) output.output = text;
    } catch {
      // Caller retains original; adapter failure never becomes host tool failure.
    }
  };
}

const SUMMARIZED = ["bash", "read", "webfetch"];

/** OpenCode plugin tool; legacy JSON-schema args keep this package free of a zod dependency. */
export function createRecallTool(store: Pick<RawStore, "get">) {
  return {
    description: "Use lean_recall with the ID from hugr-lean recall <id>. Pick one selector to inspect the original first. Search JSON includes line numbers and truncation status, up to 10 ranges and 8192 bytes. Omit selectors only for the complete original.",
    args: {
      id: { type: "string", description: "32 hex characters from the recovery line" },
      lines: { type: "string", description: "Optional line range such as 120-240, 120- or 120; empty for the whole output" },
      find: { type: "string", description: "Case-sensitive literal text (1-256 UTF-8 bytes)" },
      test: { type: "string", description: "Literal substring of a TAP, Node spec, Go or Rust test name" },
      errors: { type: "boolean", description: "Set true for diagnostic markers. No matches do not prove success." },
      slowest: { type: "integer", description: "Top 1-10 timed Node TAP, Node spec or Go tests in milliseconds" },
      around: { type: "integer", description: "Show the window around this 1-based source line" },
      context: { type: "integer", description: "0-100 surrounding lines for find, test, errors or around (default 2)" },
    },
    async execute(args: unknown): Promise<string> {
      if (!isRecord(args) || typeof args.id !== "string") throw new TypeError("id is required");
      const { id, ...options } = args;
      const select = recallQuery(options);
      const text = await store.get(id.trim());
      if (text === undefined) return "unavailable: the original expired or was evicted from the local store";
      return select(text);
    },
  };
}

export type Hooks = { "tool.execute.after"?: AfterHook; tool?: { lean_recall: ReturnType<typeof createRecallTool> } };

export default async function plugin(_context: unknown, value?: unknown): Promise<Hooks> {
  try {
    const options = parseOptions(value);
    if (!options) return {};
    const store = options.mode === "summarize" && options.enabled !== false && options.raw !== false ? new RawStore(options.raw) : undefined;
    const hook = createAfterHook(options, store ? { raw: store } : {});
    return store ? { "tool.execute.after": hook, tool: { lean_recall: createRecallTool(store) } } : { "tool.execute.after": hook };
  } catch { return {}; }
}
