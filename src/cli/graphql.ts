import { createHash } from "node:crypto";
import { isFrozenQuery } from "../profiles/graphql/query.js";
import { RawStore } from "../raw/index.js";
import type { TerminalDocumentReport } from "./foreground-terminal.js";

// Admission and publication retain the qualified GET/numeric and literal POST
// contracts. Source pins and the TypeScript relocation are in GRAPHQL-PROVENANCE.md.
const POST_PREFIX = ["-q", "-fsS", "--request", "POST", "--header", "Content-Type: application/json", "--data-raw"];

/** Bind the response to the exact full introspection query in the actual argv. */
export function exactQueryFromCurlArgs(args: readonly string[]): string | undefined {
  if (!Array.isArray(args) || args.length !== 3 || args[0] !== "-q" || args[1] !== "-fsS") return;
  const address = args[2];
  if (typeof address !== "string" || address.length > 16384 || !address.startsWith("https://") ||
      /[{}\[\]\\#]/u.test(address) || !(/^[\x21-\x7e]+$/u.test(address))) return;
  try {
    const url = new URL(address);
    if (url.href !== address || url.protocol !== "https:" || url.username || url.password || url.hash) return;
    const entries = [...url.searchParams];
    if (entries.length !== 1 || entries[0]![0] !== "query") return;
    const query = entries[0]![1];
    if (url.search !== "?" + new URLSearchParams([["query", query]]).toString() || !isFrozenQuery(query)) return;
    return query;
  } catch { return; }
}

/** Literal JSON in argv only: this selector never reads stdin or a request file. */
export function exactQueryFromPostArgs(args: readonly string[]): string | undefined {
  if (!Array.isArray(args) || args.length !== 9 || POST_PREFIX.some((value, index) => args[index] !== value)) return;
  const body = args[7], address = args[8];
  if (typeof body !== "string" || body.length > 32768 || typeof address !== "string" || address.length > 16384 ||
      !address.startsWith("https://") || /[{}\[\]\\?#]/u.test(address) || !(/^[\x21-\x7e]+$/u.test(address))) return;
  try {
    const url = new URL(address);
    if (url.href !== address || url.protocol !== "https:" || url.username || url.password || url.search || url.hash) return;
    const value: unknown = JSON.parse(body);
    if (value === null || Array.isArray(value) || typeof value !== "object" || Object.keys(value).length !== 1 ||
        !Object.hasOwn(value, "query") || !("query" in value) || typeof value.query !== "string" || !isFrozenQuery(value.query)) return;
    // JSON.parse alone would accept duplicate keys and alternative spellings.
    if (JSON.stringify({ query: value.query }) !== body) return;
    return value.query;
  } catch { return; }
}

function report(query: string): TerminalDocumentReport {
  return {
    verifiedRecovery: true,
    async reduce(source) {
      try {
        // The inverse uses node:util. Loading it before native fallback can alter
        // stderr descriptor flags on Node 22.17.1; defer it until captured success.
        const { verifiedNumericCompactProjection } = await import("../profiles/graphql/numeric-projection.js");
        const body = verifiedNumericCompactProjection(source, query);
        if (body === undefined) return;
        const bytes = Buffer.from(source, "utf8");
        const digest = createHash("sha256").update(bytes).digest("hex");
        const prefix = body + "# original " + bytes.length + " bytes SHA-256 " + digest + "\n[full output: hugr-lean recall ";
        if (Buffer.byteLength(prefix + "0".repeat(32) + "]\n", "utf8") >= bytes.length) return;
        const id = await new RawStore().putVerified(source);
        if (!/^[a-f0-9]{32}$/u.test(id)) return;
        const view = prefix + id + "]\n";
        if (Buffer.byteLength(view, "utf8") < bytes.length) return view;
      } catch {
        // Refusal or failed persistence leaves the independent broker's original.
      }
    },
  };
}

/** Compose only within the existing foreground curl document boundary. */
export function withGraphqlTerminalReport(args: readonly string[], legacy: TerminalDocumentReport | undefined): TerminalDocumentReport | undefined {
  const getQuery = legacy ? exactQueryFromCurlArgs(args) : undefined;
  if (getQuery !== undefined) return { ...legacy, ...report(getQuery) };
  const postQuery = exactQueryFromPostArgs(args);
  return postQuery === undefined ? legacy : report(postQuery);
}
