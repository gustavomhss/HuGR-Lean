// Optional display field derived from already validated native cells. No I/O.
// Readers recompute this field independently; they never import this encoder.
import { byteSize, MAX_BYTES } from "./work.js";

const HEAD = "CONTAINER ID\tIMAGE\tCOMMAND\tCREATED\tSTATUS\tPORTS\tNAMES";
function category(status: string): string | undefined {
  if (["Created", "Dead", "Removal In Progress"].includes(status)) return status;
  const ended = /^(Exited|Restarting) \((-?[0-9]+)\) .+ ago$/.exec(status);
  if (ended) return ended[1] + " (" + ended[2] + ")";
  const up = /^Up .+?( \((?:Paused|healthy|unhealthy|health: starting)\))?$/.exec(status);
  if (up) return "Up" + (up[1] ?? "");
}

/** A single LF-terminated line in first-occurrence state order. */
export function dockerStateSummary(tsv: string): string | undefined {
  if (typeof tsv !== "string" || byteSize(tsv) > MAX_BYTES || !tsv.endsWith("\n")) return;
  const eol = tsv.endsWith("\r\n") ? "\r\n" : "\n";
  const lines = tsv.slice(0, -eol.length).split(eol);
  if (lines.shift() !== HEAD || lines.length === 0 || lines.length > 256) return;
  const counts = new Map<string, number>();
  for (const line of lines) {
    const cells = line.split("\t");
    if (cells.length !== 7) return;
    const state = category(cells[4]!);
    if (state === undefined) return;
    counts.set(state, (counts.get(state) ?? 0) + 1);
  }
  return "State counts: " + [...counts].map(([state, count]) => state + "=" + count).join(", ") +
    ". Total=" + lines.length + ".\n";
}
