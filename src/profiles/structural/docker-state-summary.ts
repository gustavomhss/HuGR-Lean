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

function stateCounts(tsv: string): { rows: number; counts: Map<string, number> } | undefined {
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
  return { rows: lines.length, counts };
}

/** A single LF-terminated line in first-occurrence state order. */
export function dockerStateSummary(tsv: string): string | undefined {
  const found = stateCounts(tsv);
  if (!found) return;
  return "State counts: " + [...found.counts].map(([state, count]) => state + "=" + count).join(", ") +
    ". Total=" + found.rows + ".\n";
}

function familyCounts(counts: Map<string, number>): string {
  const families = new Map<string, { total: number; codes?: Map<string, number> }>();
  for (const [state, count] of counts) {
    const coded = /^(Exited|Restarting) \((-?[0-9]+)\)$/.exec(state);
    const name = coded?.[1] ?? state;
    let family = families.get(name);
    if (!family) {
      family = { total: 0, ...(coded ? { codes: new Map<string, number>() } : {}) };
      families.set(name, family);
    }
    family.total += count;
    if (coded) family.codes!.set(coded[2]!, count);
  }
  // Code spelling is identity; string sorting preserves -0, 0, 01 and 1.
  return [...families].map(([name, family]) => name + "=" + family.total + (family.codes ?
    " (codes " + [...family.codes.keys()].sort().map(code => code + "=" + family.codes!.get(code)).join(", ") + ")" : ""))
    .join("; ");
}

/** Add counts to a recognized legacy header, leaving its body and EOL tag intact. */
export function withDockerStateHeader(view: string, tsv: string): string | undefined {
  if (typeof view !== "string" || !view.endsWith("\n") || view.includes("\r") ||
      byteSize(view) > MAX_BYTES || /(?:^|\n)State counts:/.test(view)) return;
  const found = stateCounts(tsv);
  if (!found) return;
  const counts = familyCounts(found.counts), rows = String(found.rows);
  let result: string | undefined;
  const ordered = /^Docker9R ((?:CRLF )?Names\(r, ID order\)=[^\n]+)\n/.exec(view);
  const grouped = /^Docker9G ((?:CRLF )?(?:(?:Image|Cmd|Age\(s\)|Created|Status|Ports)\|)*Names\(ID order\))\n/.exec(view);
  if (ordered || grouped) {
    const match = (ordered ?? grouped)!;
    result = (ordered ? "Docker9R" : "Docker9G") + " (" + rows + " rows; " + counts + ")\n" +
      match[1] + "\n" + view.slice(match[0].length);
  } else {
    const scoped = /^(CRLF )?Docker scoped \(ID order\)\n/.exec(view);
    const partial = /^(docker ps(?: -a| --all)?) partial (operations|roster) \(([1-9][0-9]*) rows; raw line=row\+1\)\n/.exec(view);
    if (scoped) {
      result = (scoped[1] ?? "") + "Docker scoped (" + rows + " rows, ID order; " + counts + ")\n" +
        view.slice(scoped[0].length);
    } else if (/^(?:CRLF )?Image\|Cmd\|Age\|Name\/ID;Ports=\n/.test(view)) {
      result = "Docker running (" + rows + " rows; " + counts + ")\n" + view;
    } else if (partial && partial[3] === rows) {
      result = partial[1] + " partial " + partial[2] + " (" + rows + " rows, raw line=row+1; " + counts + ")\n" +
        view.slice(partial[0].length);
    }
  }
  if (result !== undefined && byteSize(result) <= MAX_BYTES) return result;
}
