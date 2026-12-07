import { lines } from "../core/lines.js";
import type { Line } from "../core/types.js";
import type { ContainerKind, ParsedPod, PodEvidence, PodTruth } from "./kubectl-pods-model.js";

const dnsName = /^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/u;
const label = /^(?:[a-zA-Z0-9](?:[a-zA-Z0-9._/-]*[a-zA-Z0-9])?)=(?:[a-zA-Z0-9](?:[a-zA-Z0-9._-]*[a-zA-Z0-9])?)?$/u;
const topOrder = ["Name", "Namespace", "Priority", "Priority Class Name", "Runtime Class Name",
  "Service Account", "Node", "Start Time", "Labels", "Annotations", "Status", "Reason", "Message",
  "SeccompProfile", "LocalhostProfile", "IP", "IPs", "Controlled By", "Init Containers", "Containers",
  "Ephemeral Containers", "Readiness Gates", "Conditions", "Volumes", "QoS Class", "Node-Selectors",
  "Tolerations", "Topology Spread Constraints", "Scheduling Gates", "Resource Claims", "Events"];
const scalarTop = new Set(["Name", "Namespace", "Priority", "Priority Class Name", "Runtime Class Name",
  "Service Account", "Node", "Start Time", "Status", "Reason", "Message", "SeccompProfile", "LocalhostProfile",
  "IP", "Controlled By", "QoS Class"]);
const containerOrder = ["Container ID", "Image", "Image ID", "Port", "Ports", "Host Port", "Host Ports",
  "SeccompProfile", "LocalhostProfile", "Command", "Args", "State", "Last State", "Ready", "Restart Count",
  "Limits", "Requests", "Liveness", "Readiness", "Startup", "Environment Variables from", "Environment", "Mounts", "Devices"];
const scalarContainer = new Set(["Container ID", "Image", "Image ID", "Port", "Ports", "Host Port", "Host Ports",
  "SeccompProfile", "LocalhostProfile", "Ready", "Restart Count", "Liveness", "Readiness", "Startup"]);
const nestedState = /^      (?:Started|Finished|Reason|Message|Exit Code|Signal):(?: +.*)?$/u;
const truth = (value: string | undefined): PodTruth => value === "True" || value === "False" ? value : "Unknown";
const topHeader = /^([A-Za-z][A-Za-z -]*):(?: +(.*))?$/u;
const valueOf = (line: Line): string => line.text.slice(line.text.indexOf(":") + 1).trim();

interface Block { key: string; start: number; end: number }

function blocks(rows: readonly Line[], pattern: RegExp, allowed: readonly string[], start: number, end: number): Block[] | undefined {
  const result: Block[] = [];
  let rank = -1;
  for (let i = start; i < end; i++) {
    const row = rows[i]!;
    const match = pattern.exec(row.text);
    if (!match) continue;
    const key = match[1]!, nextRank = allowed.indexOf(key);
    if (nextRank < 0 || nextRank <= rank) return;
    if (result.length) result[result.length - 1]!.end = i;
    result.push({ key, start: i, end });
    rank = nextRank;
  }
  return result;
}

function eventMessage(row: string, header: string): string | undefined {
  // The flushed native table fixes column offsets for every row. Splitting on
  // spaces would misread a field path embedded in a reporter containing spaces.
  const starts = ["Type", "Reason", "Age", "From", "Message"].map(name => header.indexOf(name));
  if (starts[0] !== 2 || row.slice(0, 2) !== "  " || row.length <= starts[4]!) return;
  const cells: string[] = [];
  for (let column = 0; column < 4; column++) {
    const padded = row.slice(starts[column]!, starts[column + 1]!), value = padded.trimEnd();
    if (padded.length - value.length < 2 || value.startsWith(" ")) return;
    cells.push(value);
  }
  if (!/^(?:Normal|Warning)$/u.test(cells[0]!) || !/^\S*$/u.test(cells[1]!) || !cells[2]) return;
  const message = row.slice(starts[4]!);
  return message.startsWith(" ") ? undefined : message;
}

function eventContainer(message: string, pod: ParsedPod): string | null {
  // v0.37.0 DescribeEvents renders a nonempty FieldPath as a message prefix.
  const match = /^spec\.(containers|initContainers)\{([a-z0-9.-]+)\}: /u.exec(message);
  if (!match) return null;
  const kind = match[1] === "containers" ? "Containers" : "Init Containers";
  return pod.containers.some(item => item.name === match[2] && item.kind === kind) ? match[2]! : null;
}

function parsePod(source: string, rows: readonly Line[], start: number, end: number): ParsedPod | undefined {
  while (end > start && rows[end - 1]!.text === "") end--;
  const sections = blocks(rows, topHeader, topOrder, start, end);
  if (!sections || sections[0]?.key !== "Name" || sections[1]?.key !== "Namespace") return;
  const byKey = new Map(sections.map(section => [section.key, section]));
  if (!["Labels", "Status", "Containers", "QoS Class", "Tolerations"].every(key => byKey.has(key))) return;
  const name = valueOf(rows[start]!), namespace = valueOf(rows[sections[1].start]!);
  if (!dnsName.test(name) || !dnsName.test(namespace)) return;
  const pod: ParsedPod = { name, namespace, controller: null, ready: "Unknown", events: "unavailable",
    containers: [], labels: "", fields: [], span: [rows[start]!.span[0], rows[end - 1]!.span[1]] };
  function evidence(field: string, a: number, b: number, container: string | null = null): PodEvidence {
    const span = [rows[a]!.span[0], rows[b - 1]!.span[1]] as const;
    const entry = { pod: name, namespace, container, field, span, line: a + 1, text: source.slice(...span) };
    pod.fields.push(entry);
    return entry;
  }
  for (const section of sections) {
    const { key, start: a, end: b } = section;
    const first = rows[a]!, value = valueOf(first);
    if (rows.slice(a + 1, b).some(row => !row.text.startsWith(" ") || row.text === "")) return;
    if (scalarTop.has(key) && b !== a + 1) return;
    if (key === "Ephemeral Containers" || key === "Readiness Gates" || key === "Resource Claims" || key === "Scheduling Gates") return;
    if (key === "Controlled By") {
      if (!/^[A-Za-z][A-Za-z0-9]*\/[a-z0-9][a-z0-9.-]*$/u.test(value)) return;
      pod.controller = value;
    }
    if (key === "Labels") {
      const values = [value, ...rows.slice(a + 1, b).map(row => row.text.trim())];
      if (values.length === 1 && values[0] === "<none>") pod.labels = "<none>";
      else {
        if (!values.every(item => label.test(item)) || new Set(values.map(item => item.split("=")[0])).size !== values.length) return;
        pod.labels = values.slice().sort().join("\n");
      }
    }
    if (key === "Annotations") {
      if (value !== "<none>" && !/^[A-Za-z0-9][A-Za-z0-9._/-]*: /.test(value)) return;
      if (rows.slice(a + 1, b).some(row => !/^ +[A-Za-z0-9][A-Za-z0-9._/-]*: /.test(row.text))) return;
    }
    if (key === "Init Containers" || key === "Containers") {
      if (value) return;
      const kind: ContainerKind = key;
      const containerStarts: number[] = [];
      for (let i = a + 1; i < b; i++) {
        if (/^  [a-z0-9][a-z0-9.-]*:$/u.test(rows[i]!.text)) containerStarts.push(i);
        else if (!rows[i]!.text.startsWith("    ")) return;
      }
      if (!containerStarts.length || containerStarts[0] !== a + 1) return;
      for (const [index, c] of containerStarts.entries()) {
        const stop = containerStarts[index + 1] ?? b, container = rows[c]!.text.trim().slice(0, -1);
        if (pod.containers.some(item => item.name === container)) return;
        const fields = blocks(rows, /^    ([A-Za-z][A-Za-z ]*):(?: +(.*))?$/u, containerOrder, c + 1, stop);
        if (!fields?.length || fields[0]!.start !== c + 1 || !fields.some(field => field.key === "Image")) return;
        const summary = { name: container, kind, ready: "Unknown" as PodTruth };
        pod.containers.push(summary);
        evidence(`${kind}/identity`, c, c + 1, container);
        for (const field of fields) {
          if (rows.slice(field.start + 1, field.end).some(row => !row.text.startsWith("      "))) return;
          if (scalarContainer.has(field.key) && field.end !== field.start + 1) return;
          const fieldValue = valueOf(rows[field.start]!);
          if (field.key === "Ready") {
            if (!/^(?:True|False)$/u.test(fieldValue)) return;
            summary.ready = truth(fieldValue);
          }
          if (field.key === "Restart Count" && !/^(?:0|[1-9][0-9]*)$/u.test(fieldValue)) return;
          if (field.key === "State" || field.key === "Last State") {
            if (!/^(?:Running|Waiting|Terminated)$/u.test(fieldValue) ||
                rows.slice(field.start + 1, field.end).some(row => !nestedState.test(row.text))) return;
          }
          evidence(`${kind}/${field.key}`, field.start, field.end, container);
        }
      }
      continue;
    }
    if (key === "Conditions") {
      if (value || !/^  Type +Status\s*$/u.test(rows[a + 1]?.text ?? "")) return;
      const types = new Set<string>();
      for (let i = a + 2; i < b; i++) {
        const condition = /^  ([A-Za-z][A-Za-z0-9.-]*) +((?:True|False|Unknown)) *$/u.exec(rows[i]!.text);
        if (!condition || types.has(condition[1]!)) return;
        types.add(condition[1]!);
        if (condition[1] === "Ready") pod.ready = truth(condition[2]);
      }
    }
    if (key === "Events") {
      if (value === "<none>" && b === a + 1) pod.events = "none";
      else {
        if (value || !/^  Type +Reason +Age +From +Message *$/u.test(rows[a + 1]?.text ?? "") ||
            !/^  -+ +-+ +-+ +-+ +-+ *$/u.test(rows[a + 2]?.text ?? "") || b <= a + 3) return;
        pod.events = "present";
        evidence("Events/header", a, a + 3);
        for (let i = a + 3; i < b; i++) {
          const message = eventMessage(rows[i]!.text, rows[a + 1]!.text);
          if (!message) return;
          evidence("Events/row", i, i + 1, eventContainer(message, pod));
        }
        continue;
      }
    }
    evidence(key, a, b);
  }
  return pod;
}

/** A deliberately narrow grammar; unsupported or ambiguous input stays native. */
export function parseKubectlPods(source: string): ParsedPod[] | undefined {
  if (!source.endsWith("\n") || Buffer.byteLength(source, "utf8") > 1024 * 1024 ||
      /[\x00-\x09\x0b\x0c\x0e-\x1f\x7f-\x9f\u200b-\u200f\u2028-\u202e\u2066-\u2069\ufffd\ufeff]|\r(?!\n)/u.test(source)) return;
  for (const char of source) if (char.length === 1 && /[\ud800-\udfff]/u.test(char)) return;
  const rows = lines(source), starts: number[] = [];
  for (let i = 0; i < rows.length; i++) {
    if (rows[i]!.text.startsWith("Name:")) {
      if (i && (rows[i - 1]!.text !== "" || rows[i - 2]?.text !== "")) return;
      starts.push(i);
    } else if (rows[i]!.text && !rows[i]!.text.startsWith(" ") && !topHeader.test(rows[i]!.text)) return;
  }
  if (starts.length < 2 || starts[0] !== 0) return;
  const result: ParsedPod[] = [], names = new Set<string>();
  for (const [index, start] of starts.entries()) {
    const pod = parsePod(source, rows, start, starts[index + 1] ?? rows.length);
    if (!pod || names.has(`${pod.namespace}/${pod.name}`)) return;
    names.add(`${pod.namespace}/${pod.name}`);
    result.push(pod);
  }
  return result;
}
