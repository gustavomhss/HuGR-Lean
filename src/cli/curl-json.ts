import { jsonReferences } from "../profiles/json-references.js";
import type { TerminalReport } from "./foreground-terminal.js";

/** A single HTTPS transfer with config disabled, quiet progress and native HTTP errors. */
export function curlJsonTerminalReport(args: readonly string[]): TerminalReport | undefined {
  const [config, flags, address] = args;
  if (args.length !== 3 || config !== "-q" || flags !== "-fsS" || !address?.startsWith("https://") ||
      /[{}\[\]\\]/u.test(address)) return;
  try {
    const url = new URL(address);
    if (url.username || url.password) return;
  } catch { return; }
  return {
    maxPartialLine: 512 * 1024,
    knownLine: line => !line.includes("\u001b"),
    reduce: jsonReferences,
  };
}
