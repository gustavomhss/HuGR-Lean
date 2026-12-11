// Reader-owned verification: never import the encoder's state normalization.
import { requireShape as check } from "./work.js";

const qualifiers = ["Paused", "healthy", "unhealthy", "health: starting"];
const elapsed = /^(?:Less than a second|About a minute|About an hour|1 second|[1-9][0-9]* (?:seconds|minutes|hours|days|weeks|months|years))$/;

export function takeDockerStateSummary(lines: string[]): string | undefined {
  return lines[0]?.startsWith("State counts: ") ? lines.shift() : undefined;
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
