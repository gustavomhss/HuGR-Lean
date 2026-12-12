import { jsonReferences } from "../profiles/json-references.js";
import type { TerminalDocumentReport } from "./foreground-terminal.js";
import { withGraphqlTerminalReport } from "./graphql.js";

/** A single HTTPS transfer with config disabled, quiet progress and native HTTP errors. */
export function curlJsonTerminalReport(args: readonly string[]): TerminalDocumentReport | undefined {
  return withGraphqlTerminalReport(args, genericJsonTerminalReport(args));
}

function genericJsonTerminalReport(args: readonly string[]): TerminalDocumentReport | undefined {
  const [config, flags, address] = args;
  if (args.length !== 3 || config !== "-q" || flags !== "-fsS" || !address?.startsWith("https://") ||
      /[{}\[\]\\]/u.test(address)) return;
  try {
    const url = new URL(address);
    if (url.username || url.password) return;
  } catch { return; }
  return { reduce: jsonReferences };
}
