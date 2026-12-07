import assert from "node:assert/strict";
import { test } from "node:test";
import { parseJson, type JsonNode } from "../src/core/structured-json.js";
import { buildKubectlPodsJsonV2Index, type KubectlPodsJsonV2Index } from "../src/profiles/kubectl-pods-json-v2-view.js";

function fixture() {
  return { apiVersion: "v1", kind: "List", items: Array.from({ length: 6 }, (_, index) => ({
    apiVersion: "v1", kind: "Pod", metadata: { name: `service-rollout-${index}`, namespace: "shop", uid: `pod-${index}`,
      labels: { app: "service", revision: "one" }, ownerReferences: [{ apiVersion: "apps/v1", kind: "ReplicaSet", controller: true, name: "service-rollout", uid: "rs-1" }] },
    spec: { nodeName: index === 2 ? "node-b" : "node-a", restartPolicy: "Always", serviceAccountName: "default",
      containers: ["api", "sidecar"].map(name => ({ name, image: index === 0 && name === "api" ? "registry.invalid/missing:v2" : "registry.invalid/service:v1",
        imagePullPolicy: "IfNotPresent", env: [{ name: "WORKFLOW", value: "pick\npack" }],
        resources: { limits: { memory: "32Mi" }, requests: { memory: "16Mi" } },
        readinessProbe: { exec: { command: ["test", "-f", "/tmp/ready"] }, timeoutSeconds: 1 },
        volumeMounts: [{ name: `projected-${index}`, mountPath: "/var/run/secrets/service", readOnly: true }] })),
      initContainers: [{ name: "prepare", image: "registry.invalid/init:v1", command: ["sh", "-c", "mkdir /tmp/ready"] }],
      volumes: [{ name: `projected-${index}`, projected: { sources: [{ configMap: { name: "common-settings" } }] } }] },
    status: { phase: "Running", conditions: [{ type: "Ready", status: index < 2 ? "False" : "True", reason: index < 2 ? "ContainersNotReady" : "Ready" }],
      containerStatuses: ["api", "sidecar"].map(name => ({ name, ready: name === "sidecar" || index >= 2,
        restartCount: index === 1 && name === "api" ? 2 : 0, image: "registry.invalid/service:v1",
        imageID: `registry.invalid/service@sha256:${"a".repeat(64)}`, started: !(index === 0 && name === "api"),
        state: index === 0 && name === "api" ? { waiting: { reason: "ImagePullBackOff", message: "failed to pull the image" } }
          : { running: { startedAt: "2026-12-06T12:00:00Z" } },
        lastState: index === 1 && name === "api" ? { terminated: { exitCode: 137, reason: "Error", startedAt: "2026-12-06T11:58:00Z", finishedAt: "2026-12-06T11:59:00Z" } } : {} })),
      initContainerStatuses: [{ name: "prepare", ready: true, restartCount: 0, image: "registry.invalid/init:v1", imageID: "sha256:one",
        started: false, state: { terminated: { reason: "Completed", exitCode: 0, containerID: `containerd://init-${index}`, finishedAt: "2026-12-06T11:57:00Z" } }, lastState: {} }] }
  })) };
}
const sourceOf = (value: unknown): string => JSON.stringify(value, null, 4) + "\n";
const escaped = (part: string): string => part.replace(/~/gu, "~0").replace(/\//gu, "~1");
function nodes(source: string): Map<string, JsonNode> {
  const root = parseJson(source); assert.ok(root);
  const output = new Map<string, JsonNode>();
  function visit(node: JsonNode, pointer: string): void {
    output.set(pointer, node);
    if (node.kind === "object") for (const entry of node.entries) visit(entry.value, `${pointer}/${escaped(entry.name)}`);
    else if (node.kind === "array") node.items.forEach((child, index) => visit(child, `${pointer}/${index}`));
  }
  visit(root, ""); return output;
}
function compact(node: JsonNode, source: string): string {
  if (node.kind === "scalar") return source.slice(...node.span);
  if (node.kind === "array") return "[" + node.items.map(item => compact(item, source)).join(",") + "]";
  return "{" + node.entries.map(entry => source.slice(...entry.key.span) + ":" + compact(entry.value, source)).join(",") + "}";
}
function selection(text: string, all: readonly number[]): number[] {
  if (text === "all") return [...all];
  return text.split(",").flatMap(item => {
    const match = /^P([0-9]+)(?:-P([0-9]+))?$/u.exec(item); assert.ok(match, item);
    const first = Number(match[1]), last = Number(match[2] ?? match[1]); assert.ok(last >= first);
    return Array.from({ length: last - first + 1 }, (_, offset) => first + offset);
  });
}
function token(input: string): { value: string; rest: string } {
  let depth = 0, quoted = false, escapedCharacter = false;
  for (let i = 0; i < input.length; i++) {
    const char = input[i]!;
    if (quoted) {
      if (escapedCharacter) escapedCharacter = false; else if (char === "\\") escapedCharacter = true; else if (char === '"') {
        quoted = false; if (!depth) return { value: input.slice(0, i + 1), rest: input.slice(i + 1) };
      }
    } else if (char === '"') quoted = true;
    else if (char === "[" || char === "{") depth++;
    else if (char === "]" || char === "}") { depth--; if (!depth) return { value: input.slice(0, i + 1), rest: input.slice(i + 1) }; }
    else if (!depth && /[ ,]/u.test(char)) return { value: input.slice(0, i), rest: input.slice(i) };
  }
  return { value: input, rest: "" };
}
function vector(text: string): { members: number[]; values: string[]; rest: string } {
  const match = /^(P[0-9]+(?:-P[0-9]+)?(?:,P[0-9]+(?:-P[0-9]+)?)*):/u.exec(text); assert.ok(match);
  const array = token(text.slice(match[0].length)); assert.equal(array.value[0], "[");
  const values: string[] = []; let remaining = array.value.slice(1, -1);
  while (remaining) { const next = token(remaining); values.push(next.value); remaining = next.rest.replace(/^,/u, ""); }
  const members = selection(match[1]!, []); assert.equal(members.length, values.length);
  return { members, values, rest: array.rest };
}

/** Independently resolve every printed path/line/value, including shared offsets and value vectors. */
function auditVisible(source: string, result: KubectlPodsJsonV2Index): Map<string, string> {
  const ast = nodes(source), line = (node: JsonNode): number => source.slice(0, node.span[0]).split("\n").length;
  const recorded = new Map<string, string>(), bases = new Map<number, number>(), vectors = new Map<string, ReturnType<typeof vector>>();
  for (const text of result.text.split("\n")) { const match = /^(V[0-9]+)=(.+)$/u.exec(text); if (match) vectors.set(match[1]!, vector(match[2]!)); }
  let group: number[] = [], scope = new Map<number, { pointer: string; line: number }>(), field = "";
  function check(refs: string, values: string | Map<number, string>): void {
    const referenced = new Set<number>();
    for (const reference of refs.trim().split(" ")) {
      const absolute = /^P([0-9]+):L([0-9]+)$/u.exec(reference), relative = /^(?:(.+):)?\+([0-9]+)$/u.exec(reference);
      assert.ok(absolute || relative, reference);
      const selected = absolute ? [Number(absolute[1])] : selection(relative![1] ?? "all", group);
      for (const index of selected) {
        assert.ok(group.includes(index)); assert.ok(!referenced.has(index)); referenced.add(index);
        const address = scope.get(index); assert.ok(address);
        const pointer = `/items/${index}${address.pointer}${field}`, node = ast.get(pointer); assert.ok(node, pointer);
        assert.equal(line(node), absolute ? Number(absolute[2]) : address.line + Number(relative![2]), pointer);
        const value = typeof values === "string" ? values : values.get(index); assert.notEqual(value, undefined);
        assert.equal(compact(node, source), value, pointer); recorded.set(pointer, value!);
      }
    }
    if (typeof values !== "string") assert.deepEqual([...referenced].sort((a, b) => a - b), [...values.keys()].sort((a, b) => a - b));
  }
  function absent(text: string): void {
    for (const index of selection(text, group)) {
      const address = scope.get(index); assert.ok(!address || !ast.has(`/items/${index}${address.pointer}${field}`));
    }
  }
  for (const raw of result.text.split("\n")) {
    if (raw.startsWith("# G")) { group = selection(raw.split("members=")[1]!, []); continue; }
    const pod = /^P([0-9]+) ("(?:[^"\\]|\\.)*") B([0-9]+) name:L([0-9]+)$/u.exec(raw);
    if (pod) {
      const index = Number(pod[1]), node = ast.get(`/items/${index}`)!, name = ast.get(`/items/${index}/metadata/name`)!;
      assert.equal(line(node), Number(pod[3])); assert.equal(line(name), Number(pod[4]));
      assert.equal(source.slice(...name.span), pod[2]); bases.set(index, Number(pod[3])); continue;
    }
    if (raw.startsWith("## ")) { scope = new Map(); field = ""; continue; }
    const address = /^source ([^ ]+) ("(?:[^"\\]|\\.)*") L=B\+([0-9]+)$/u.exec(raw);
    if (address) {
      const pointer = JSON.parse(address[2]!) as string;
      for (const index of selection(address[1]!, group)) {
        const node = ast.get(`/items/${index}${pointer}`); assert.ok(node);
        const originalLine: number = bases.get(index)! + Number(address[3]); assert.equal(line(node), originalLine);
        scope.set(index, { pointer, line: originalLine });
      }
      continue;
    }
    if (raw === "unavailable all") { assert.equal(scope.size, 0); continue; }
    if (raw.startsWith("  unavailable ")) { absent(raw.slice(14)); continue; }
    if (raw.startsWith("  ")) { const separator = raw.indexOf(" = "); assert.ok(separator > 0); check(raw.slice(2, separator), raw.slice(separator + 3)); continue; }
    const text = raw.replace(/^shared /u, "");
    if (!text.startsWith('"')) continue;
    const prefix = token(text); field = JSON.parse(prefix.value) as string; const rest = prefix.rest.trim();
    if (!rest) continue;
    if (rest === "unavailable all") { absent("all"); continue; }
    if (rest.startsWith("=")) { const value = token(rest.slice(1)); check(value.rest.trim(), value.value); continue; }
    const reference = /^(V[0-9]+) (.+)$/u.exec(rest), values = reference ? vectors.get(reference[1]!)! : vector(rest);
    assert.ok(values); check(reference ? reference[2]! : values.rest.trim(), new Map(values.members.map((index, at) => [index, values.values[at]!])));
  }
  return recorded;
}
function candidate(value: unknown = fixture()) {
  const source = sourceOf(value), result = buildKubectlPodsJsonV2Index(source); assert.ok(result);
  return { source, result, visible: auditVisible(source, result) };
}

test("all required pod/container status leaves are visible at their exact source, not only in sideband evidence", () => {
  const { source, result, visible } = candidate();
  for (const [pointer, node] of nodes(source)) {
    const terminal = node.kind === "scalar" || node.kind === "object" && !node.entries.length || node.kind === "array" && !node.items.length;
    const required = /^\/items\/\d+\/status\/(?:phase$|conditions\/\d+\/(?:status|reason|message)$|(?:containerStatuses|initContainerStatuses)\/\d+\/(?:name|ready|restartCount|state|lastState|image|imageID|started)(?:\/|$))/u.test(pointer);
    if (terminal && required) assert.ok(visible.has(pointer), `not displayed: ${pointer}`);
  }
  assert.equal(result.pods[0]!.phase, "Running"); assert.equal(result.pods[0]!.ready, "False");
  assert.equal(result.pods[1]!.containers[0]!.state, "running"); assert.equal(result.pods[1]!.containers[0]!.ready, "False");
  assert.ok(result.pods.every(pod => pod.events === "unavailable")); assert.match(result.text, /events unavailable/u);
  assert.match(result.text, /hugr-lean recover kubectl-pods-json-v2 < view.txt/u);
});

test("configuration fields are visible or inside an exact displayed ancestor and shared claims cover every member", () => {
  const { source, result, visible } = candidate();
  for (const [pointer, node] of nodes(source)) if (node.kind === "scalar" && /^\/items\/\d+\/spec\//u.test(pointer)) {
    assert.ok([...visible.keys()].some(parent => pointer === parent || pointer.startsWith(parent + "/")), pointer);
  }
  for (const common of result.shared) {
    const group = result.groups.find(item => item.id === common.group)!;
    assert.deepEqual(common.sources.map(item => item.pod).sort(), [...group.pods].sort());
    assert.ok(common.sources.every(item => item.text === common.text));
  }
  assert.match(result.text, /^V\d+=P0-P5:/mu); // Projected-volume vector is used by both containers and the pod spec.
});

test("container order changes never change named ownership or visible pointers", () => {
  const value = fixture(); value.items[0]!.status.containerStatuses.reverse(); value.items[1]!.spec.containers.reverse();
  const { result, visible } = candidate(value);
  assert.equal(visible.get("/items/0/status/containerStatuses/1/state/waiting/reason"), '"ImagePullBackOff"');
  const witness = result.evidence.find(item => item.pointer === "/items/0/status/containerStatuses/1/state/waiting/reason");
  assert.equal(witness?.container, "api"); assert.equal(witness?.containerKind, "containers");
  assert.equal(result.groups.length, 1);
});

test("missing fields remain unavailable and an empty state does not make other existing states absent", () => {
  const value = fixture() as unknown as { items: { status?: Record<string, unknown>; spec: { containers: Record<string, unknown>[] } }[] };
  delete value.items[0]!.status;
  delete value.items[1]!.spec.containers[0]!.resources;
  const statuses = value.items[2]!.status!.containerStatuses as Record<string, unknown>[]; statuses[0]!.state = {};
  const { result, visible } = candidate(value);
  assert.equal(result.pods[0]!.ready, "Unknown"); assert.equal(result.pods[0]!.containers[0]!.ready, "Unknown");
  assert.equal(visible.get("/items/2/status/containerStatuses/0/state"), "{}");
  assert.ok(!result.shared.some(item => item.field === "containers/api spec.resources"));
});

test("scope groups respect ReplicaSet UID and never pool missing controllers", () => {
  const value = fixture(); value.items[0]!.metadata.ownerReferences[0]!.uid = "rs-old";
  value.items[1]!.metadata.ownerReferences = []; value.items[2]!.metadata.ownerReferences = [];
  const { result } = candidate(value);
  assert.equal(result.groups.length, 4); assert.ok(result.groups.filter(group => group.controller === null).every(group => group.pods.length === 1));
});

test("noncanonical numeric object keys never alias array indices in missing-field claims", () => {
  const value = fixture();
  const first = value.items[0]!.status.containerStatuses[0]!.state.waiting as Record<string, unknown>;
  const keys = ["01", "", "1.0", "-0", "1e0"];
  first.details = Object.fromEntries(keys.map((key, index) => [key, `literal-${index}`]));
  (value.items[1]!.status.containerStatuses[0] as unknown as Record<string, unknown>).state = {
    waiting: { reason: "ImagePullBackOff", details: ["zero", "one"] },
  };
  const { result, visible } = candidate(value);
  for (const [index, key] of keys.entries()) {
    const path = `/state/waiting/details/${escaped(key)}`;
    assert.equal(visible.get(`/items/0/status/containerStatuses/0${path}`), JSON.stringify(`literal-${index}`));
    const after = result.text.split(JSON.stringify(path) + "\n")[1]!;
    assert.ok(after, path);
    const block = after.split(/^(?:"|##)/mu)[0]!;
    assert.match(block, /unavailable P1-P5/u, path);
  }
});

test("literal formatting differences prevent shared claims; dotted and nested keys remain distinct", () => {
  const value = fixture(); const waiting = value.items[0]!.status.containerStatuses[0]!.state.waiting as Record<string, unknown>;
  waiting["details.code"] = "dotted"; waiting.details = { code: "nested" };
  let source = sourceOf(value); source = source.replace('"imagePullPolicy": "IfNotPresent"', '"imagePullPolicy": "IfNotP\\u0072esent"');
  const result = buildKubectlPodsJsonV2Index(source); assert.ok(result); const visible = auditVisible(source, result);
  assert.equal(visible.get("/items/0/status/containerStatuses/0/state/waiting/details.code"), '"dotted"');
  assert.equal(visible.get("/items/0/status/containerStatuses/0/state/waiting/details/code"), '"nested"');
  assert.ok(!result.shared.some(item => item.field === "containers/api spec.imagePullPolicy"));
});

test("readable recovery labels replace only exact literal matches while recording the same complete evidence", () => {
  const { source, result } = candidate(); const references = new Map([...result.requiredLiterals].map((value, index) => [value, `@${index}`]));
  const indexed = buildKubectlPodsJsonV2Index(source, references); assert.ok(indexed);
  assert.deepEqual(indexed.evidence, result.evidence); assert.deepEqual(indexed.shared, result.shared);
  assert.deepEqual([...indexed.requiredLiterals], [...result.requiredLiterals]); assert.match(indexed.text, /@0/u);
  assert.ok(indexed.text.length < result.text.length); assert.ok(!indexed.text.includes("\0"));
  assert.equal(buildKubectlPodsJsonV2Index(source, new Map([["true", "@1\nforged heading"]])), undefined);
});

test("escaped headings and multiline strings are safe; invalid input is rejected", () => {
  const value = fixture() as unknown as { items: { spec: Record<string, unknown> }[] };
  for (const pod of value.items) pod.spec["unknown\nheading/\u202e"] = "original value";
  const source = sourceOf(value).replace(/\u202e/gu, "\\u202e"), result = buildKubectlPodsJsonV2Index(source); assert.ok(result);
  auditVisible(source, result); assert.ok(!result.text.includes("unknown\nheading")); assert.ok(!result.text.includes("\u202e"));
  assert.equal(buildKubectlPodsJsonV2Index(source.replace('"kind": "List"', '"kind": "List", "k\\u0069nd": "List"')), undefined);
  assert.equal(buildKubectlPodsJsonV2Index(source.slice(0, -3)), undefined);
});
