import { parseKubectlPods } from "./kubectl-pods-parser.js";
import type { KubectlPodsPrototype, ParsedPod, PodEvidence, PodGroup, SharedPodField } from "./kubectl-pods-model.js";

export type * from "./kubectl-pods-model.js";
export { parseKubectlPods } from "./kubectl-pods-parser.js";

const identityFields = new Set(["Name", "Namespace", "Controlled By"]);
const fieldKey = (field: PodEvidence): string => `${field.container ?? ""}\0${field.field}`;
const currentFields = new Set(["Conditions", "State", "Last State", "Ready", "Restart Count"]);
const currentState = (block: ViewBlock): boolean => currentFields.has(block.scope.slice(block.scope.lastIndexOf("/") + 1));

interface Witness { pod: string; container: string | null; line: number; last: number; start: number; end: number }
interface ViewBlock { subject: string; scope: string; fragment: boolean; text: string; witnesses: Witness[]; shared: boolean }

function subject(field: PodEvidence): string {
  if (field.field.startsWith("Events")) return `Events; container ${field.container ?? "unknown"}`;
  return field.container ? `${field.field.startsWith("Init Containers/") ? "Init container" : "Container"} ${field.container}` : "Pod";
}

function priority(field: PodEvidence): number {
  const name = field.field.slice(field.field.lastIndexOf("/") + 1);
  if (name === "Conditions") return 0;
  if (["State", "Last State", "Ready", "Restart Count"].includes(name)) return 1;
  if (["Image", "Image ID", "Node"].includes(name)) return 2;
  if (field.field === "Events/header") return 3;
  if (field.field === "Events/row") return field.text.trimStart().startsWith("Warning ") ? 4 : 5;
  return 6;
}

function cohortBlocks(fields: PodEvidence[], shared: boolean, fragments = false): ViewBlock[] {
  const cohorts = new Map<string, PodEvidence[]>();
  for (const field of fields) {
    // Equality is literal and confined to this group, field and container.
    // Repeated events retain every individual pod/line occurrence as a witness.
    const key = JSON.stringify([fieldKey(field), field.text]);
    const cohort = cohorts.get(key) ?? [];
    cohort.push(field);
    cohorts.set(key, cohort);
  }
  const result: ViewBlock[] = [];
  for (const cohort of cohorts.values()) {
    const field = cohort[0]!;
    result.push({ subject: subject(field) + (fragments ? ` / ${field.field.slice(field.field.lastIndexOf("/") + 1)}` : ""),
      scope: field.field, fragment: fragments, text: field.text, shared,
      witnesses: cohort.map(source => ({ pod: source.pod, container: source.container, line: source.line,
        last: source.line + (source.text.match(/\n/gu)?.length ?? 1) - 1, start: source.span[0], end: source.span[1] })) });
  }
  return result;
}

function fieldLines(fields: PodEvidence[]): PodEvidence[] {
  return fields.flatMap(field => {
    let offset = field.span[0], line = field.line;
    return (field.text.match(/[^\n]*\n/gu) ?? []).map(text => {
      const part: PodEvidence = { ...field, span: [offset, offset + text.length], text, line };
      offset += text.length; line++;
      return part;
    });
  });
}

function displayCost(blocks: ViewBlock[]): number {
  return mergeAdjacent(blocks).reduce((total, block) => total + Buffer.byteLength(block.subject) + Buffer.byteLength(block.text) +
    block.witnesses.reduce((size, source) => size + 8 + String(source.line).length + String(source.last).length, 0), 0);
}

function blocks(members: ParsedPod[], sharedKeys: Set<string>): ViewBlock[] {
  const paths = new Map<string, PodEvidence[]>();
  for (const field of members.flatMap(pod => pod.fields).filter(field => !identityFields.has(field.field))) {
    const path = fieldKey(field) + (field.field === "Events/row" ? `\0${priority(field)}` : ""), fields = paths.get(path) ?? [];
    fields.push(field);
    paths.set(path, fields);
  }
  const fieldGroups = [...paths.values()];
  const ordered = [
    ...fieldGroups.filter(fields => !sharedKeys.has(fieldKey(fields[0]!))).sort((a, b) => priority(a[0]!) - priority(b[0]!)),
    ...fieldGroups.filter(fields => sharedKeys.has(fieldKey(fields[0]!))),
  ];
  return ordered.flatMap(fields => {
    const field = fields[0]!, common = sharedKeys.has(fieldKey(field));
    const whole = cohortBlocks(fields, common);
    // Scope line factoring to this declared field and container. Events remain
    // indivisible literal rows, and every line occurrence keeps its original
    // range. A fragment cohort is never called shared configuration.
    if (common || field.field.startsWith("Events") || !fields.some(item => item.text.split("\n").length > 2)) return whole;
    const fragments = cohortBlocks(fieldLines(fields), false, true);
    return displayCost(fragments) < displayCost(whole) ? fragments : whole;
  });
}

function mergeAdjacent(blocks: ViewBlock[]): ViewBlock[] {
  const result: ViewBlock[] = [];
  for (const block of blocks) {
    const previous = result.at(-1);
    // One reference can cover consecutive fields only when EVERY witness is
    // consecutive in its original. Never invent a range across omitted bytes.
    if (previous && previous.subject === block.subject && previous.shared === block.shared &&
        previous.witnesses.length === block.witnesses.length && previous.witnesses.every((witness, index) => {
          const next = block.witnesses[index]!;
          return witness.pod === next.pod && witness.container === next.container && witness.end === next.start;
        })) {
      previous.text += block.text;
      previous.witnesses = previous.witnesses.map((witness, index) => ({ ...witness,
        last: block.witnesses[index]!.last, end: block.witnesses[index]!.end }));
    } else result.push({ ...block, witnesses: [...block.witnesses] });
  }
  return result;
}

function renderBlocks(chunks: string[], list: ViewBlock[], names: Map<string, string>): void {
  let currentSubject: string | undefined;
  for (const block of mergeAdjacent(list)) {
    if (block.subject !== currentSubject) {
      chunks.push(`# ${block.subject}\n`);
      currentSubject = block.subject;
    }
    const reference = (witness: Witness) => `${names.get(witness.pod)}:${witness.line}${witness.last === witness.line ? "" : `-${witness.last}`}`;
    if (block.subject === "Containers" || block.subject.startsWith("Containers / ")) {
      const containers = new Map<string, Witness[]>();
      for (const witness of block.witnesses) {
        const entries = containers.get(witness.container!) ?? [];
        entries.push(witness); containers.set(witness.container!, entries);
      }
      chunks.push(`@ ${[...containers].map(([name, witnesses]) => `${name}[${witnesses.map(reference).join(" ")}]`).join(" ")}\n`, block.text);
    } else chunks.push(`@ ${block.witnesses.map(reference).join(" ")}\n`, block.text);
  }
}

function factorContainers(list: ViewBlock[], names: Map<string, string>): ViewBlock[] {
  // Configurations can coincide across regular containers, but ownership does
  // not. Keep each occurrence's container explicit, and never cross a field,
  // group, init-container boundary or sharedness class. Events stay separate.
  const key = (block: ViewBlock) => JSON.stringify([block.scope, block.fragment, block.shared, block.text]);
  const candidates = new Map<string, Set<string>>();
  for (const block of list) {
    if (!block.scope.startsWith("Containers/") || !block.subject.startsWith("Container ")) continue;
    const containers = candidates.get(key(block)) ?? new Set<string>();
    for (const witness of block.witnesses) containers.add(witness.container!);
    candidates.set(key(block), containers);
  }
  const cost = (blocks: ViewBlock[]) => {
    const chunks: string[] = []; renderBlocks(chunks, blocks, names);
    return Buffer.byteLength(chunks.join(""));
  };
  let result = list, bytes = cost(list);
  for (const [identity, containers] of candidates) {
    if (containers.size < 2) continue;
    const members = result.filter(block => key(block) === identity), first = members[0]!;
    const combined: ViewBlock = { ...first, subject: "Containers" + (first.fragment ? ` / ${first.scope.slice(first.scope.lastIndexOf("/") + 1)}` : ""),
      witnesses: members.flatMap(block => block.witnesses) };
    const selected = new Set(members), proposed: ViewBlock[] = [];
    for (const block of result) {
      if (block === first) proposed.push(combined);
      else if (!selected.has(block)) proposed.push(block);
    }
    const candidateBytes = cost(proposed);
    // Joining containers can split useful adjacent ranges. Keep the original
    // layout when the complete rendered replacement would become larger.
    if (candidateBytes < bytes) { result = proposed; bytes = candidateBytes; }
  }
  return result;
}

function replicaGroups(pods: ParsedPod[]): ParsedPod[][] {
  const buckets = new Map<string, ParsedPod[]>();
  for (const pod of pods) {
    // A name prefix is never a substitute for the observed owner or labels.
    const key = pod.controller?.startsWith("ReplicaSet/") && pod.labels !== "<none>" ?
      JSON.stringify([pod.namespace, pod.controller, pod.labels,
        pod.containers.map(item => [item.kind, item.name]).sort()]) : `isolated:${pod.namespace}/${pod.name}`;
    const members = buckets.get(key) ?? [];
    members.push(pod);
    buckets.set(key, members);
  }
  return [...buckets.values()];
}

function podIndex(members: ParsedPod[], names: Map<string, string>): { expanded: string; grouped: string } {
  const expanded: string[] = [], identities: string[] = [], cohorts = new Map<string, string[]>();
  for (const pod of members) {
    const name = names.get(pod.name)!;
    const status = `Ready=${pod.ready}; ${pod.containers.map(container =>
      `${container.kind === "Init Containers" ? "init " : ""}${container.name}.Ready=${container.ready}`).join(", ")}; events=${pod.events}`;
    const row = `${name} ${pod.name}: ${status}\n`;
    expanded.push(row);
    // Keep each unresolved identity beside its own current readiness. Equal
    // failures are separate affected replicas, even when their source fields
    // can share one literal block below. Unknown readiness is unresolved too.
    if (pod.ready !== "True" || pod.containers.some(container => container.ready !== "True")) {
      identities.push(row);
      continue;
    }
    identities.push(`${name} ${pod.name}\n`);
    const entries = cohorts.get(status) ?? [];
    entries.push(name); cohorts.set(status, entries);
  }
  return { expanded: expanded.join(""), grouped: identities.join("") + (cohorts.size ?
    "Generated status index (not source quotes):\n" +
    [...cohorts].map(([status, pods]) => `${pods.join(" ")}: ${status}\n`).join("") : "") };
}

/**
 * Pure research view. Callers must retain the original and add their actual recall
 * hint before measuring. It is intentionally absent from the shipped dispatcher.
 * Equal fields are factored only within a compatible, observed ReplicaSet group.
 * The caller supplies a known-complete successful capture. This API has no argv,
 * exit status, stderr, client version or stream-completeness metadata and MUST NOT
 * be used as process admission. Those checks remain unimplemented behind K3.
 */
export function prototypeKubectlPods(source: string): KubectlPodsPrototype | undefined {
  const parsed = parseKubectlPods(source);
  if (!parsed) return;
  const buckets = replicaGroups(parsed);
  if (!buckets.some(group => group.length > 1)) return;
  const indexAlternatives: { position: number; grouped: string }[] = [];
  const groups: PodGroup[] = [], shared: SharedPodField[] = [], chunks: string[] = [
    "Observed pod comparison — prototype\n",
    "Controlled capture only; native text does not authenticate pod boundaries.\n",
    "Ready uses rendered conditions; events are historical. Missing evidence is unknown.\n",
    "Index is generated; quote only original blocks below @ references.\n",
    "@ Pn:first-last identifies original lines for every occurrence of the exact block below. Only listed pods supply that block.\n",
    "@ name[...] binds each enclosed source occurrence to that container.\n",
  ];
  for (const [index, members] of buckets.entries()) {
    const first = members[0]!, id = `g${index + 1}`;
    groups.push({ id, namespace: first.namespace, controller: first.controller, pods: members.map(pod => pod.name) });
    chunks.push(`# Group ${id}: namespace ${first.namespace}; ${first.controller ?? "controller unavailable"}; ${members.length} observed pod(s)\n`);
    const names = new Map(members.map((pod, index) => [pod.name, `P${index + 1}`]));
    const indexRows = podIndex(members, names);
    indexAlternatives.push({ position: chunks.length, grouped: indexRows.grouped });
    chunks.push(indexRows.expanded);
    const unavailable = members.filter(pod => pod.events === "unavailable");
    if (unavailable.length) chunks.push(`Events: unavailable for ${unavailable.map(pod => names.get(pod.name)).join(" ")} (section not rendered).\n`);
    const common = new Set<string>();
    if (members.length > 1) {
      for (const field of first.fields) {
        if (identityFields.has(field.field) || field.field.startsWith("Events")) continue;
        const key = fieldKey(field);
        const sources = members.map(pod => pod.fields.find(candidate => fieldKey(candidate) === key));
        if (sources.every(candidate => candidate && candidate.text === field.text)) {
          common.add(key);
          shared.push({ group: id, field: field.field, container: field.container, text: field.text, sources: sources as PodEvidence[] });
        }
      }
    }
    const rendered = blocks(members, common);
    // Equal readiness is still current evidence. Keep adjacent shared source
    // fields together and render them before events, with Conditions first.
    // Splitting shared State/Ready from their neighbors adds repeated ranges.
    const sharedBlocks = rendered.filter(block => block.shared)
      .sort((a, b) => Number(b.scope === "Conditions") - Number(a.scope === "Conditions"));
    for (const [heading, selected] of [
      [`Readiness and state — ${id}`, rendered.filter(block => currentState(block) && !block.shared)],
      [`Exactly equal in every observed pod — ${id}`, sharedBlocks],
      [`Differences and observed events — ${id}`, rendered.filter(block => !currentState(block) && !block.shared)],
    ] as const) {
      if (!selected.length) continue;
      chunks.push(`# ${heading}\n`);
      renderBlocks(chunks, factorContainers(selected, names), names);
    }
  }
  let text = chunks.join("");
  for (const { position, grouped } of indexAlternatives) {
    const expanded = chunks[position]!;
    chunks[position] = grouped;
    const proposed = chunks.join("");
    // The generated index is navigation, never source evidence. Keep all literal
    // blocks and warnings unchanged, and accept grouping only when the complete
    // view becomes smaller. Only fully ready identities can share an index row;
    // unresolved identities retain the existing expanded form in either view.
    if (Buffer.byteLength(proposed) < Buffer.byteLength(text)) text = proposed;
    else chunks[position] = expanded;
  }
  return { text, pods: parsed.map(({ name, namespace, controller, ready, events, containers }) =>
    ({ name, namespace, controller, ready, events, containers })), groups, evidence: parsed.flatMap(pod => pod.fields), shared,
  inputBytes: Buffer.byteLength(source, "utf8"), outputBytes: Buffer.byteLength(text, "utf8") };
}
