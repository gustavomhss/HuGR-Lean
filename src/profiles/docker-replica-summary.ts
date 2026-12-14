import type { Observation } from "../core/types.js";
import { renderReduction } from "../core/structured-render.js";
import { dockerPsProfile } from "./docker-ps.js";

// Reuse #189's complete default table validator and #247's bounded contiguous
// numeric name-run check (MIT, e01727f82776ab1fc4db75929d6e5d7a1535d171,
// src/profiles/structural/docker-operational-encode.ts). No positional vectors,
// dictionaries, separate name prefix, or state/time abbreviation. A group
// describes only genuinely identical routine fields and an exact name run.
const commands = new Set(["docker ps", "docker ps -a", "docker ps --all"]);
const columns = "CONTAINER ID\tIMAGE\tCOMMAND\tCREATED\tSTATUS\tPORTS\tNAMES";
const simpleName = /^[A-Za-z0-9][A-Za-z0-9_.-]*$/u;
const numbered = /^(.*?)(\d{1,9})$/u;
export const isDockerReplicaCommand = (command: string): boolean => commands.has(command);
const routine = (row: readonly string[]): boolean => row[1] !== "<no image>" && row[5] === "" &&
  (row[4] === "Created" || /^Up [^()]+(?: \(healthy\))?$/u.test(row[4]!));
const sameFields = (a: readonly string[], b: readonly string[]): boolean => a.slice(1, 6).every((v, i) => v === b[i + 1]);

function endOfRun(rows: readonly string[][], i: number): number {
  const first = rows[i]!, match = numbered.exec(first[6]!);
  if (!routine(first) || !match) return i + 1;
  const prefix = match[1]!, digits = match[2]!, start = Number(digits);
  const width = digits.length > 1 && digits.startsWith("0") ? digits.length : 0;
  let end = i + 1, step: number | undefined;
  while (end < rows.length) {
    const row = rows[end]!, next = numbered.exec(row[6]!);
    if (!routine(row) || !sameFields(first, row) || !next || next[1] !== prefix) break;
    step ??= Number(next[2]) - start;
    if (Math.abs(step) !== 1 || next[2] !== String(start + step * (end - i)).padStart(width, "0")) break;
    end++;
  }
  return end;
}

/** A partial presentation, never an inverse codec; exact raw publication is a separate CLI gate. */
export function createDockerReplicaSummary(o: Observation): string | undefined {
  const raw = o.output;
  if (!commands.has(o.command) || Buffer.byteLength(raw) > 1024 * 1024 || raw.includes("\r")) return;
  const validated = dockerPsProfile.reduce(raw, o);
  if (!validated) return;
  const lines = raw.slice(0, -1).split("\n");
  const tsv = renderReduction(raw, validated).slice(0, -1).split("\n");
  if (tsv.shift() !== columns || tsv.length !== lines.length - 1 || tsv.length > 256) return;
  const rows = tsv.map(line => line.split("\t"));
  if (!rows.every(r => r.length === 7 && simpleName.test(r[6]!)) || new Set(rows.map(r => r[6])).size !== rows.length) return;
  const view = [`Docker: ${rows.length} containers. Grouped routine rows share the exact displayed fields. Individual IDs of grouped rows are in the original.`, ""];
  let groups = 0, inTable = false;
  for (let i = 0; i < rows.length;) {
    const end = endOfRun(rows, i), first = rows[i]!;
    if (end - i >= 3) {
      if (inTable) view.push("");
      view.push(`${end - i} containers with consecutive names ${first[6]} through ${rows[end - 1]![6]} inclusive`,
        `IMAGE: ${first[1]} | COMMAND: ${first[2]} | CREATED: ${first[3]} | STATUS: ${first[4]} | PORTS: (empty)`, "");
      groups++; inTable = false; i = end;
    } else {
      if (!inTable) view.push(lines[0]!);
      view.push(lines[i + 1]!); // Entire original row, including diagnostics and spacing.
      inTable = true; i++;
    }
  }
  const result = view.join("\n") + "\n";
  if (groups && Buffer.byteLength(result) < Buffer.byteLength(raw)) return result;
}
