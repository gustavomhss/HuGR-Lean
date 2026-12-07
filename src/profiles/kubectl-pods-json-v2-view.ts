import { scalar, type JsonNode } from "../core/structured-json.js";
import { jsonEvidence, literal, member, parseKubectlPodsJson, pointerPart, type KubectlJsonContainer,
  type KubectlJsonParsed, type KubectlJsonPod, type KubectlPodJsonEvidence } from "./kubectl-pods-json-model.js";
import type { KubectlPodJsonShared, KubectlPodsJsonPrototype } from "./kubectl-pods-json-view.js";

export type KubectlPodsJsonV2Index = Pick<KubectlPodsJsonPrototype, "text" | "evidence" | "shared" | "pods" | "groups"> & {
  readonly requiredLiterals: ReadonlySet<string>;
};
export const kubectlPodsJsonV2RecoveryInstruction = "# Recover: hugr-lean recover kubectl-pods-json-v2 < view.txt\n";
interface Owner { readonly pod: KubectlJsonPod; readonly container: KubectlJsonContainer | null;
  readonly node: JsonNode; readonly pointer: string; readonly line: number }
interface Scope { readonly id: string; readonly label: string; readonly config: boolean;
  readonly owners: ReadonlyMap<KubectlJsonPod, Owner>; readonly fields: readonly string[] }
interface Field { readonly owner: Owner; readonly node: JsonNode; readonly evidence: KubectlPodJsonEvidence }
const display = (value: string): string => JSON.stringify(value).replace(/[\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069\ufffd\ufeff]/gu,
  char => "\\u" + char.charCodeAt(0).toString(16).padStart(4, "0"));

/** A source address always retains its actual owner, not a same-valued sibling. */
function owner(parsed: KubectlJsonParsed, pod: KubectlJsonPod, node: JsonNode | undefined,
  pointer: string, container: KubectlJsonContainer | null = null): Owner | undefined {
  return node ? { pod, node, pointer, container, line: jsonEvidence(parsed, pod, node, pointer, container).line } : undefined;
}
function observedScopes(parsed: KubectlJsonParsed, pods: readonly KubectlJsonPod[]): Scope[] {
  const scopes: Scope[] = [];
  function add(id: string, label: string, config: boolean, fields: readonly string[], locate: (pod: KubectlJsonPod) => Owner | undefined): void {
    const owners = new Map<KubectlJsonPod, Owner>();
    for (const pod of pods) { const found = locate(pod); if (found) owners.set(pod, found); }
    scopes.push({ id, label, config, fields, owners });
  }
  add("T", "pod status", false, ["phase", "reason", "message"], pod => owner(parsed, pod, pod.status, `${pod.pointer}/status`));
  add("R", "pod Ready condition", false, ["status", "reason", "message"], pod => {
    const conditions = member(pod.status, "conditions");
    const index = conditions?.kind === "array" ? conditions.items.findIndex(item => scalar(member(item, "type")) === "Ready") : -1;
    return index >= 0 && conditions?.kind === "array" ? owner(parsed, pod, conditions.items[index], `${pod.pointer}/status/conditions/${index}`) : undefined;
  });
  const identities = new Map<string, { kind: KubectlJsonContainer["kind"]; name: string }>();
  for (const pod of pods) for (const container of pod.containers)
    identities.set(JSON.stringify([container.kind, container.name]), { kind: container.kind, name: container.name });
  for (const [index, identity] of [...identities.values()].entries()) {
    const locate = (pod: KubectlJsonPod): KubectlJsonContainer | undefined =>
      pod.containers.find(container => container.kind === identity.kind && container.name === identity.name);
    add(`C${index}T`, `${identity.kind}/${identity.name} status`, false,
      ["name", "ready", "restartCount", "state", "lastState", "image", "imageID", "started"], pod => {
        const container = locate(pod);
        return container?.status && container.statusPointer ? owner(parsed, pod, container.status, container.statusPointer, container) : undefined;
      });
    add(`C${index}S`, `${identity.kind}/${identity.name} spec`, true,
      [...new Set(pods.flatMap(pod => { const spec = locate(pod)?.spec; return spec?.kind === "object" ? spec.entries.map(entry => entry.name) : []; }))], pod => {
        const container = locate(pod);
        return container ? owner(parsed, pod, container.spec, container.specPointer, container) : undefined;
      });
  }
  add("M", "pod metadata", true, ["labels"], pod => owner(parsed, pod, member(pod.node, "metadata"), `${pod.pointer}/metadata`));
  add("S", "pod spec", true, [...new Set(pods.flatMap(pod => pod.spec.kind === "object" ? pod.spec.entries.map(entry => entry.name) : []))]
    .filter(key => !["containers", "initContainers", "ephemeralContainers"].includes(key)), pod => owner(parsed, pod, pod.spec, `${pod.pointer}/spec`));
  // Diagnosis first, then the configuration that was actually observed equal or different.
  return [...scopes.filter(scope => !scope.config), ...scopes.filter(scope => scope.config)];
}

function ids(pods: readonly KubectlJsonPod[], labels: ReadonlyMap<KubectlJsonPod, number>): string {
  const values = pods.map(pod => labels.get(pod)!).sort((a, b) => a - b), pieces: string[] = [];
  for (let index = 0; index < values.length; index++) {
    const first = values[index]!; let last = first;
    while (index + 1 < values.length && values[index + 1] === last + 1) { index++; last++; }
    pieces.push(first === last ? `P${first}` : last === first + 1 ? `P${first},P${last}` : `P${first}-P${last}`);
  }
  return pieces.join(",");
}
function locationGroups<T>(values: readonly T[], signature: (value: T) => string): readonly T[][] {
  const groups = new Map<string, T[]>();
  for (const value of values) { const key = signature(value); const found = groups.get(key) ?? []; found.push(value); groups.set(key, found); }
  return [...groups.values()];
}
function sourceMap(scope: Scope, pods: readonly KubectlJsonPod[], labels: ReadonlyMap<KubectlJsonPod, number>, bases: ReadonlyMap<KubectlJsonPod, number>): string[] {
  return locationGroups([...scope.owners.values()], value => JSON.stringify([value.pointer.slice(value.pod.pointer.length), value.line - bases.get(value.pod)!]))
    .map(values => {
      const first = values[0]!, offset = first.line - bases.get(first.pod)!;
      return `source ${values.length === pods.length ? "all" : ids(values.map(value => value.pod), labels)} ${display(first.pointer.slice(first.pod.pointer.length))} L=B+${offset}\n`;
    });
}
function references(values: readonly Field[], pods: readonly KubectlJsonPod[], labels: ReadonlyMap<KubectlJsonPod, number>): string {
  return locationGroups(values, value => String(value.evidence.line - value.owner.line)).map(group => {
    if (group.length === 1) return `P${labels.get(group[0]!.owner.pod)}:L${group[0]!.evidence.line}`;
    const members = group.map(value => value.owner.pod), selection = group.length === pods.length ? "" : ids(members, labels) + ":";
    return `${selection}+${group[0]!.evidence.line - group[0]!.owner.line}`;
  }).join(" ");
}
function subfields(values: readonly Field[], path: readonly string[], parsed: KubectlJsonParsed): Map<string, { path: readonly string[]; values: Field[] }> {
  const output = new Map<string, { path: readonly string[]; values: Field[] }>();
  for (const value of values) {
    const entries = value.node.kind === "object" ? value.node.entries.map(entry => ({ key: entry.name, node: entry.value }))
      : value.node.kind === "array" ? value.node.items.map((node, index) => ({ key: String(index), node })) : [];
    for (const entry of entries) {
      const next = [...path, entry.key], key = JSON.stringify(next), found = output.get(key) ?? { path: next, values: [] };
      const pointer = value.owner.pointer + "/" + next.map(pointerPart).join("/");
      found.values.push({ owner: value.owner, node: entry.node, evidence: jsonEvidence(parsed, value.owner.pod, entry.node, pointer, value.owner.container) });
      output.set(key, found);
    }
  }
  return output;
}
function atPath(node: JsonNode | undefined, path: readonly string[]): JsonNode | undefined {
  for (const part of path) {
    if (node?.kind !== "array") { node = member(node, part); continue; }
    const index = Number(part);
    node = /^(0|[1-9][0-9]*)$/u.test(part) && Number.isSafeInteger(index) ? node.items[index] : undefined;
  }
  return node;
}

/** Compact index only. Its caller must append and validate self-contained recovery data. */
export function buildKubectlPodsJsonV2Index(source: string, literalReferences?: ReadonlyMap<string, string>): KubectlPodsJsonV2Index | undefined {
  if (literalReferences && [...literalReferences.values()].some(reference => !/^@[0-9]+$/u.test(reference))) return;
  const candidate = parseKubectlPodsJson(source);
  if (!candidate) return;
  const parsed: KubectlJsonParsed = candidate;
  const labels = new Map(parsed.pods.map((pod, index) => [pod, index]));
  const bases = new Map(parsed.pods.map(pod => [pod, jsonEvidence(parsed, pod, pod.node, pod.pointer).line]));
  const evidence: KubectlPodJsonEvidence[] = [], shared: KubectlPodJsonShared[] = [], requiredLiterals = new Set<string>();
  const vectors: { readonly members: string; readonly values: readonly string[]; count: number }[] = [];
  const vectorKeys = new Map<string, number>();
  function valueText(value: Field): string {
    const text = literal(value.node, source);
    if (text.length >= 24) requiredLiterals.add(text);
    return literalReferences?.get(text) ?? text;
  }
  function vectorText(values: readonly Field[]): string {
    const ordered = [...values].sort((a, b) => labels.get(a.owner.pod)! - labels.get(b.owner.pod)!);
    const members = ids(ordered.map(value => value.owner.pod), labels), texts = ordered.map(valueText);
    const key = JSON.stringify([members, texts]), known = vectorKeys.get(key);
    const index = known ?? vectors.length;
    if (known === undefined) { vectors.push({ members, values: texts, count: 0 }); vectorKeys.set(key, index); }
    vectors[index]!.count++;
    // Actual NUL is rejected by the input grammar, so only these internal markers can match.
    return `\0V${index}\0`;
  }
  const chunks = ["HuGR-Lean pods JSON v2 | observed replicas only; events unavailable.\n",
    "Pn=/items/n; B=original pod start line. Within each scope, source gives its path and line L. Append field paths to it; +n alone cites all group members at source L+n. Pn:Lx is an absolute original line.\n",
    "all means every listed member of that group; ranges are inclusive. @N is a literal in recovery data below; Vn aligns values to its declared P order. Missing means unavailable, never healthy.\n",
    kubectlPodsJsonV2RecoveryInstruction];
  for (const group of parsed.groups) {
    const pods = group.members;
    chunks.push(`# ${group.id} namespace=${display(group.namespace)} ReplicaSet=${group.controller === null ? "unavailable" : display(group.controller)} uid=${group.controllerUid === null ? "unavailable" : display(group.controllerUid)} members=${ids(pods, labels)}\n`);
    for (const pod of pods) {
      const metadata = member(pod.node, "metadata")!, name = member(metadata, "name")!, namespace = member(metadata, "namespace")!;
      const named = jsonEvidence(parsed, pod, name, `${pod.pointer}/metadata/name`);
      evidence.push(named, jsonEvidence(parsed, pod, namespace, `${pod.pointer}/metadata/namespace`));
      chunks.push(`P${labels.get(pod)} ${named.text} B${bases.get(pod)} name:L${named.line}\n`);
    }
    for (const scope of observedScopes(parsed, pods)) {
      chunks.push(`## ${scope.id} ${display(scope.label)}\n`, ...sourceMap(scope, pods, labels, bases));
      if (!scope.owners.size) { chunks.push("unavailable all\n"); continue; }
      function emit(path: readonly string[], values: readonly Field[], depth = 0): void {
        const missing = pods.filter(pod => atPath(scope.owners.get(pod)?.node, path) === undefined);
        const equal = values.length === pods.length && values.every(value => value.evidence.text === values[0]!.evidence.text);
        const objectLeaves = !scope.config && values.some(value => value.node.kind === "object" && value.node.entries.length);
        const structures = scope.config && !equal && values.length > 1 && values.every(value => value.node.kind === values[0]!.node.kind &&
          (value.node.kind === "array" ? value.node.items.length > 0 : value.node.kind === "object" && value.node.entries.length > 0)) &&
          values.some(value => literal(value.node, source).length > 64);
        // Split varied structures into their actual member paths; empty/mixed structures remain literal values.
        if (depth < 20 && (objectLeaves || structures)) {
          const children = subfields(values, path, parsed);
          for (const child of children.values()) emit(child.path, child.values, depth + 1);
          if (objectLeaves) {
            const terminals = values.filter(value => value.node.kind !== "object" || !value.node.entries.length);
            if (terminals.length) emit(path, terminals, 20);
          }
          return;
        }
        const pointer = "/" + path.map(pointerPart).join("/");
        if (!values.length) { chunks.push(`${display(pointer)} unavailable all\n`); return; }
        evidence.push(...values.map(value => value.evidence));
        const variants = locationGroups(values, value => value.evidence.text);
        const declaredShared = scope.config && equal && pods.length > 1;
        if (declaredShared) {
          const first = values[0]!;
          shared.push({ group: group.id, field: `${scope.label}.${path.join(".")}`, container: first.owner.container?.name ?? null,
            containerKind: first.owner.container?.kind ?? null, text: first.evidence.text, sources: values.map(value => value.evidence) });
        }
        const prefix = declaredShared ? "shared " : "";
        if (values.length >= 3 && variants.length >= Math.max(3, Math.ceil(values.length * 0.65))) {
          chunks.push(`${display(pointer)} ${vectorText(values)} ${references(values, pods, labels)}\n`);
          if (missing.length) chunks.push(`  unavailable ${ids(missing, labels)}\n`);
        } else if (variants.length === 1 && !missing.length) {
          chunks.push(`${prefix}${display(pointer)}=${valueText(values[0]!)} ${references(values, pods, labels)}\n`);
        } else {
          chunks.push(`${display(pointer)}\n`);
          for (const variant of variants) chunks.push(`  ${references(variant, pods, labels)} = ${valueText(variant[0]!)}\n`);
          if (missing.length) chunks.push(`  unavailable ${ids(missing, labels)}\n`);
        }
      }
      for (const field of scope.fields) {
        const values: Field[] = [];
        for (const value of scope.owners.values()) {
          const node = member(value.node, field);
          if (node) values.push({ owner: value, node, evidence: jsonEvidence(parsed, value.pod, node, `${value.pointer}/${pointerPart(field)}`, value.container) });
        }
        emit([field], values);
      }
    }
  }
  const selected = new Map<number, string>();
  for (const [index, vector] of vectors.entries()) if (vector.count > 1) selected.set(index, `V${selected.size}`);
  const text = chunks.join("").replace(/\0V([0-9]+)\0/gu, (_, value: string) => {
    const index = Number(value), vector = vectors[index]!;
    return selected.get(index) ?? `${vector.members}:[${vector.values.join(",")}]`;
  }) + [...selected].map(([index, label]) => {
    const vector = vectors[index]!;
    return `${label}=${vector.members}:[${vector.values.join(",")}]\n`;
  }).join("");
  return { text, evidence, shared, requiredLiterals,
    pods: parsed.pods.map(pod => ({ name: pod.name, namespace: pod.namespace, ready: pod.ready, phase: pod.phase,
      events: pod.events, controller: pod.controller, controllerUid: pod.controllerUid,
      containers: pod.containers.map(container => ({ name: container.name, kind: container.kind, ready: container.ready, state: container.state })) })),
    groups: parsed.groups.map(group => ({ id: group.id, namespace: group.namespace, controller: group.controller,
      controllerUid: group.controllerUid, pods: group.pods })) };
}
