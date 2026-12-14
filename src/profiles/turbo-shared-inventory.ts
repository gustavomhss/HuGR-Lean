import type { Observation } from "../core/types.js";
import { turboGroupedTaskCommand, turboProfile } from "./turbo.js";

// The shared literal inventory is the useful part of the structural Turbo
// experiment (#237, MIT, 135093ade072602c264e7ca158bd61971240653d,
// src/profiles/structural/turbo-encode.ts). No vectors, aliases or reconstruction
// instructions are delivered. Only exact repeated, contiguous artifact-list
// records in a fully validated grouped report are candidates. This small
// grammar comes from the retained controlled #246 task producer, not a claim
// that Turbo itself defines all possible build artifact output.
const artifact = /^artifact ((?:dist|build)\/[A-Za-z0-9_.@+~-]+(?:\/[A-Za-z0-9_.@+~-]+)*) bytes=(0|[1-9][0-9]{0,14})$/u;
const marker = /^::group::(.+)$/u;
interface Task { name: string; rows: string[]; inventory?: { start: number; end: number; literal: string }; }
function inventory(rows: readonly string[]): Task["inventory"] {
  let start = -1, end = -1;
  const paths = new Set<string>();
  for (let i = 0; i < rows.length; i++) {
    const line = rows[i]!;
    if (!line.startsWith("artifact ")) continue;
    const match = artifact.exec(line);
    if (!match || match[1]!.split("/").some(p => p === "." || p === "..") || paths.has(match[1]!) ||
        (end !== -1 && i !== end)) return;
    paths.add(match[1]!);
    if (start === -1) start = i;
    end = i + 1;
  }
  if (start >= 0 && end - start >= 2) return { start, end, literal: rows.slice(start, end).join("\n") };
}

/** A readable view only; the caller must persist and verify the exact original before using it. */
export function createTurboSharedInventory(observation: Observation): string | undefined {
  const { output, command, source, termination, completeness, presentation } = observation;
  if (command !== turboGroupedTaskCommand && command !== "turbo build") return;
  if (source !== "shell" || termination.kind !== "exited" || termination.code !== 0 || completeness !== "complete" ||
      presentation !== "unknown" || Buffer.byteLength(output) > 1024 * 1024 || !output.endsWith("\n") ||
      /[\x00-\x09\x0b-\x1f\x7f-\x9f\p{Cf}]/u.test(output)) return;
  // Reuse the entire current parser's validation, including counts, package
  // identities, cache markers, command admission, terminal and artifact checks.
  if (!turboProfile.reduce(output, observation)) return;
  const lines = output.split("\n");
  const first = lines.findIndex(l => marker.test(l));
  if (first < 0) return;
  const tasks: Task[] = [];
  let i = first;
  while (i < lines.length) {
    const m = marker.exec(lines[i]!);
    if (!m) break;
    i++;
    const name = m[1]!, rows: string[] = [];
    while (i < lines.length && lines[i] !== "::endgroup::") {
      const line = lines[i++]!;
      if (line.startsWith("::group::")) return;
      if (command === turboGroupedTaskCommand) {
        if (!line.startsWith(name + ": ")) return;
        rows.push(line.slice(name.length + 2));
      } else rows.push(line);
    }
    if (lines[i++] !== "::endgroup::") return;
    if (rows.some(row => /^Shared (?:listing|artifact listing)\b/u.test(row))) return;
    const list = inventory(rows);
    tasks.push({ name, rows, ...(list && { inventory: list }) });
  }
  if (tasks.length < 2 || tasks.length > 256 || lines.slice(i).some(l => marker.test(l) || l === "::endgroup::")) return;
  const groups = new Map<string, Task[]>();
  for (const task of tasks) {
    if (!task.inventory) continue;
    const list = groups.get(task.inventory.literal) ?? [];
    list.push(task); groups.set(task.inventory.literal, list);
  }
  const shared = new Map<Task, number>();
  const sections: string[] = [];
  let group = 0;
  let universal = false;
  for (const [literal, members] of groups) {
    if (members.length < 2) continue;
    group++;
    const length = members[0]!.inventory!.end - members[0]!.inventory!.start;
    if (members.length === tasks.length) {
      universal = true;
      sections.push(`Shared artifact listing — identical ${length} lines in every one of the ${members.length} task groups below:`, literal, "");
    } else {
      sections.push(`Shared artifact listing ${group} — identical ${length} lines in ${members.length} tasks:`,
        ...members.map(t => t.name), literal, "");
    }
    for (const task of members) shared.set(task, group);
  }
  if (!shared.size) return;
  const view = [...lines.slice(0, first), ...sections];
  for (const task of tasks) {
    view.push("::group::" + task.name);
    const id = shared.get(task);
    if (id !== undefined && task.inventory) {
      view.push(...task.rows.slice(0, task.inventory.start), universal ? "Shared listing above." : `Shared listing ${id} above.`, ...task.rows.slice(task.inventory.end));
    } else view.push(...task.rows);
    view.push("::endgroup::");
  }
  view.push(...lines.slice(i));
  const result = view.join("\n");
  if (Buffer.byteLength(result) < Buffer.byteLength(output)) return result;
}
