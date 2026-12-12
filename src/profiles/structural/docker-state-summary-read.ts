// Reader-owned verification: never import the encoder's state normalization.
import { MAX_BYTES, requireShape as check } from "./work.js";

const qualifiers = ["Paused", "healthy", "unhealthy", "health: starting"];
const elapsed = /^(?:Less than a second|About a minute|About an hour|1 second|[1-9][0-9]* (?:seconds|minutes|hours|days|weeks|months|years))$/;

export function takeDockerStateSummary(lines: string[]): string | undefined {
  return lines[0]?.startsWith("State counts: ") ? lines.shift() : undefined;
}

type DockerCountHeader = { rows: number; counts: string };

function countHeader(rows: string, counts: string): DockerCountHeader {
  const n = Number(rows);
  check(/^[1-9][0-9]{0,2}$/.test(rows) && n <= 256);
  check(counts.length <= MAX_BYTES && /^[\x20-\x7e]+$/.test(counts));
  return { rows: n, counts };
}

// Restore only the header; the established body reader still proves the rows.
export function takeDockerCountHeader(lines: string[]): DockerCountHeader | undefined {
  const first = lines[0] ?? "";
  check(first.length <= MAX_BYTES);
  let match = /^(Docker9[RG]) \(([1-9][0-9]{0,2}) rows; (.+)\)$/.exec(first);
  if (match) {
    const header = countHeader(match[2]!, match[3]!);
    check(lines[1] !== undefined);
    lines.shift();
    lines[0] = match[1] + " " + lines[0];
    return header;
  }
  match = /^(CRLF )?Docker scoped \(([1-9][0-9]{0,2}) rows, ID order; (.+)\)$/.exec(first);
  if (match) {
    const header = countHeader(match[2]!, match[3]!);
    lines[0] = (match[1] ?? "") + "Docker scoped (ID order)";
    return header;
  }
  match = /^Docker running \(([1-9][0-9]{0,2}) rows; (.+)\)$/.exec(first);
  if (match) {
    const header = countHeader(match[1]!, match[2]!);
    check(lines[1] === "Image|Cmd|Age|Name/ID;Ports=" ||
      lines[1] === "CRLF Image|Cmd|Age|Name/ID;Ports=");
    lines.shift();
    return header;
  }
  match = /^(docker ps(?: -a| --all)?) partial (operations|roster) \(([1-9][0-9]{0,2}) rows, raw line=row\+1; (.+)\)$/.exec(first);
  if (match) {
    const header = countHeader(match[3]!, match[4]!);
    lines[0] = match[1] + " partial " + match[2] + " (" + match[3] + " rows; raw line=row+1)";
    return header;
  }
  return undefined;
}

function state(status: string): string {
  check(typeof status === "string" && status.length <= 2048);
  if (["Created", "Dead", "Removal In Progress"].includes(status)) return status;
  if (status === "Up") return status;
  if (status.startsWith("Up ")) {
    let duration = status.slice(3), suffix = "";
    for (const qualifier of qualifiers) {
      const ending = "(" + qualifier + ")";
      if (duration === ending) return "Up " + ending;
      if (duration.endsWith(" " + ending)) {
        suffix = " " + ending;
        duration = duration.slice(0, -suffix.length);
        break;
      }
    }
    check(elapsed.test(duration));
    return "Up" + suffix;
  }
  const close = status.indexOf(")");
  const category = status.slice(0, close + 1), tail = status.slice(close + 1);
  check(/^(?:Exited|Restarting) \(-?[0-9]+\)$/.test(category));
  check(tail === "" || (tail.startsWith(" ") && tail.endsWith(" ago") && elapsed.test(tail.slice(1, -4))));
  return category;
}

export function verifyDockerStateSummary(summary: string | undefined, statuses: readonly string[]): void {
  if (summary === undefined) return;
  check(statuses.length > 0 && statuses.length <= 256);
  const counts = new Map<string, number>();
  for (const status of statuses) {
    const category = state(status);
    counts.set(category, (counts.get(category) ?? 0) + 1);
  }
  const expected = "State counts: " + [...counts].map(([category, count]) => category + "=" + count).join(", ") +
    ". Total=" + statuses.length + ".";
  check(summary === expected, "state counts disagree with decoded rows");
}

export function verifyDockerCountHeader(header: DockerCountHeader | undefined, statuses: readonly string[]): void {
  if (header === undefined) return;
  check(statuses.length > 0 && statuses.length <= 256 && header.rows === statuses.length);
  const families = new Map<string, { total: number; codes: Map<string, number> }>();
  for (const status of statuses) {
    const category = state(status);
    const ended = /^(Exited|Restarting) \((-?[0-9]+)\)$/.exec(category);
    const family = ended?.[1] ?? category;
    let entry = families.get(family);
    if (!entry) {
      entry = { total: 0, codes: new Map() };
      families.set(family, entry);
    }
    entry.total++;
    if (ended) {
      const code = ended[2]!;
      entry.codes.set(code, (entry.codes.get(code) ?? 0) + 1);
    }
  }
  const expected = [...families].map(([family, { total, codes }]) => {
    const breakdown = [...codes.keys()].sort().map(code => code + "=" + codes.get(code)).join(", ");
    return family + "=" + total + (codes.size ? " (codes " + breakdown + ")" : "");
  }).join("; ");
  check(header.counts === expected, "header counts disagree with decoded rows");
}
