import { normalize } from "../core/normalize.js";
import type { Line } from "../core/types.js";

const telemetryLines = [
  /^Attention:$/u,
  /^Turborepo now collects /u,
  /^This information is used /u,
  /^You can learn more,/u,
  /^https:\/\/turborepo\.dev\/docs\/telemetry$/u,
];
const lockWarning = /^ WARNING +An issue occurred while attempting to parse [^\r\n]+\/pnpm-lock\.yaml\./u;
const workspaceError = /^   x Could not resolve workspaces\.$/u;
const continuation = /^ {2}(?:\|-> |\| {3}|\x60-> )\S|^ {6}\S/u;

export function knownTurboPreambleLine(text: string): boolean {
  return telemetryLines.some(pattern => pattern.test(text)) || lockWarning.test(text) ||
    workspaceError.test(text) || continuation.test(text);
}

/** Read the native startup notices without consuming the report's own opening blank. */
export function readTurboPreamble(rows: readonly Line[], from: number): number | undefined {
  const text = (i: number): string | undefined => {
    const row = rows[i];
    if (row) return normalize(row.text, "terminal-rendered");
  };
  let i = from;
  if (text(i) === "" && text(i + 1) === "Attention:") {
    for (const pattern of telemetryLines) {
      if (!pattern.test(text(++i) ?? "")) return;
    }
    if (text(++i) !== "") return;
    i++;
  }
  if (lockWarning.test(text(i) ?? "")) {
    if (!workspaceError.test(text(++i) ?? "")) return;
    let details = 0;
    while (continuation.test(text(++i) ?? "")) {
      if (++details > 64) return;
    }
    if (!details || text(i++) !== "") return;
  }
  return i;
}
