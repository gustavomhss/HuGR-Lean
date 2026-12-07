import assert from "node:assert/strict";
import { test } from "node:test";
import { prototypeKubectlPodsJson } from "../src/profiles/kubectl-pods-json.js";
import { decodeKubectlPodsJson, kubectlPodsJsonRecoveryLimit } from "../src/profiles/kubectl-pods-json-recovery.js";
import { decodeJsonReferences } from "../src/profiles/kubectl-pods-json-codec.js";

function fixture() {
  return { apiVersion: "v1", kind: "List", metadata: { resourceVersion: "18446744073709551615" }, items: Array.from({ length: 12 }, (_, index) => ({
    apiVersion: "v1", kind: "Pod",
    metadata: { name: `cart-rollout-${index}`, namespace: "cart", uid: `pod-${index}`,
      labels: { app: "cart", "pod-template-hash": "rollout" }, annotations: { note: "native observation", precision: "BIG_INTEGER" },
      ownerReferences: [{ apiVersion: "apps/v1", controller: true, kind: "ReplicaSet", name: "cart-rollout", uid: "owner-1" }] },
    spec: { nodeName: "node-a", serviceAccountName: "default", restartPolicy: "Always", dnsPolicy: "ClusterFirst",
      containers: ["api", "log-agent"].map(name => ({ name, image: name === "api" && index === 0 ? "registry.invalid/missing:v2" : `example.invalid/${name}:v1`,
        imagePullPolicy: "IfNotPresent", command: ["sh", "-c"], args: ["printf 'application started'; while true; do sleep 5; done"],
        env: Array.from({ length: 14 }, (_, setting) => ({ name: `APPLICATION_SETTING_${setting}`, value: `configuration-value-${setting}` })),
        resources: { limits: { cpu: "200m", memory: "128Mi" }, requests: { cpu: "50m", memory: "32Mi" } },
        readinessProbe: { exec: { command: ["test", "-f", "/tmp/ready"] }, periodSeconds: 5, failureThreshold: 1 },
        securityContext: { allowPrivilegeEscalation: false, readOnlyRootFilesystem: true },
        volumeMounts: [{ name: "data", mountPath: "/data" }] })),
      initContainers: [{ name: "prepare", image: "example.invalid/init:v1", command: ["sh", "-c", "mkdir -p /data/index"],
        resources: { limits: { memory: "64Mi" } }, volumeMounts: [{ name: "data", mountPath: "/data" }] }],
      volumes: [{ name: "data", emptyDir: {} }], terminationGracePeriodSeconds: 30 },
    status: { phase: "Running", conditions: [{ type: "Ready", status: index < 2 ? "False" : "True", lastTransitionTime: "2026-12-06T12:00:00Z" }],
      containerStatuses: ["api", "log-agent"].map(name => ({ name, ready: name === "log-agent" || index >= 2, restartCount: index === 1 && name === "api" ? 3 : 0,
        image: `example.invalid/${name}:v1`, imageID: `example.invalid/${name}@sha256:${"a".repeat(64)}`, started: true,
        state: index === 0 && name === "api" ? { waiting: { reason: "ImagePullBackOff", message: "image unavailable" } }
          : { running: { startedAt: "2026-12-06T12:00:00Z" } },
        lastState: index === 1 && name === "api" ? { terminated: { reason: "Error", exitCode: 1, finishedAt: "2026-12-06T11:59:00Z" } } : {} })),
      initContainerStatuses: [{ name: "prepare", ready: true, restartCount: 0, image: "example.invalid/init:v1", imageID: "example.invalid/init@sha256:aaa",
        state: { terminated: { reason: "Completed", exitCode: 0 } }, lastState: {} }] }
  })) };
}
type Fixture = ReturnType<typeof fixture>;
const sourceOf = (value: unknown, indent: string | number = 4): string => JSON.stringify(value, null, indent) + "\n";
function candidate(value: unknown = fixture()) {
  const source = sourceOf(value), result = prototypeKubectlPodsJson(source);
  assert.ok(result, "the repeated controlled rollout should produce a smaller recoverable view");
  return { source, result };
}
function atPointer(value: unknown, pointer: string): unknown {
  let target = value;
  for (const part of pointer.slice(1).split("/")) {
    const key = part.replace(/~1/gu, "/").replace(/~0/gu, "~");
    target = (target as Record<string, unknown>)[key];
  }
  return target;
}

test("native List comparison proves each pod/container scalar against its exact JSON owner", () => {
  const { source, result } = candidate(), parsed = JSON.parse(source) as Fixture;
  assert.equal(result.pods.length, 12); assert.equal(result.groups.length, 1);
  assert.equal(result.pods[0]!.ready, "False"); assert.equal(result.pods[0]!.phase, "Running");
  assert.equal(result.pods[0]!.containers[0]!.state, "waiting");
  assert.equal(result.pods[1]!.containers[0]!.ready, "False"); assert.equal(result.pods[1]!.containers[0]!.state, "running");
  assert.ok(result.pods.every(pod => pod.events === "unavailable"));
  assert.match(result.text, /events unavailable/u);
  for (const evidence of result.evidence) {
    assert.equal(source.slice(...evidence.span), evidence.text);
    assert.equal(source.slice(0, evidence.span[0]).split("\n").length, evidence.line);
    assert.deepEqual(JSON.parse(evidence.text), atPointer(parsed, evidence.pointer));
    const match = /^\/items\/(\d+)\//u.exec(evidence.pointer); assert.ok(match);
    const pod = parsed.items[Number(match[1])]!;
    assert.equal(evidence.pod, pod.metadata.name); assert.equal(evidence.namespace, pod.metadata.namespace);
    if (evidence.container) {
      const path = /\/(containers|initContainers|containerStatuses|initContainerStatuses)\/(\d+)\//u.exec(evidence.pointer); assert.ok(path);
      const location = path[1]!.includes("Statuses") ? pod.status : pod.spec;
      const entries = (location as unknown as Record<string, { name: string }[]>)[path[1]!]!;
      assert.equal(entries[Number(path[2])]!.name, evidence.container);
    }
  }
  const reason = result.evidence.find(item => item.pointer === "/items/0/status/containerStatuses/0/state/waiting/reason");
  assert.equal(reason?.text, '"ImagePullBackOff"');
});

test("every shared configuration has all group members and literal-equal source witnesses", () => {
  const { result } = candidate();
  assert.ok(result.shared.length > 20);
  for (const shared of result.shared) {
    const group = result.groups.find(item => item.id === shared.group)!;
    assert.deepEqual(shared.sources.map(item => item.pod).sort(), [...group.pods].sort());
    assert.ok(shared.sources.every(item => item.text === shared.text));
    assert.ok(shared.sources.every(item => item.container === shared.container && item.containerKind === shared.containerKind));
  }
  assert.ok(!result.shared.some(field => field.field === "containers/api spec.image"));
  assert.ok(result.shared.some(field => field.field === "containers/log-agent spec.image"));
  assert.ok(result.shared.some(field => field.field === "initContainers/prepare spec.resources"));
});

test("ReplicaSet UID, labels, and container identities bound observed groups", () => {
  const value = fixture();
  value.items[0]!.metadata.ownerReferences[0]!.uid = "owner-old";
  value.items[1]!.metadata.labels.app = "different";
  value.items[2]!.metadata.ownerReferences = [];
  value.items[3]!.metadata.ownerReferences = [];
  const { result } = candidate(value);
  assert.equal(result.groups.length, 5);
  assert.ok(result.groups.filter(group => group.controller === null).every(group => group.pods.length === 1));
  assert.notEqual(result.groups[0]!.controllerUid, result.groups.at(-1)!.controllerUid);
});

test("spec/status ordering never supplies container identity", () => {
  const value = fixture();
  value.items[0]!.status.containerStatuses.reverse();
  value.items[1]!.spec.containers.reverse();
  const { result } = candidate(value);
  assert.equal(result.pods[0]!.containers.find(item => item.name === "api")!.ready, "False");
  const reason = result.evidence.find(item => item.pointer === "/items/0/status/containerStatuses/1/state/waiting/reason");
  assert.equal(reason?.container, "api");
  assert.equal(result.groups.length, 1);
});

test("missing status and configuration stay unavailable", () => {
  const value = fixture() as unknown as Record<string, unknown>;
  const pods = value.items as Record<string, unknown>[];
  delete pods[0]!.status;
  delete ((pods[1]!.spec as Record<string, unknown>).containers as Record<string, unknown>[])[0]!.resources;
  const { result } = candidate(value);
  assert.equal(result.pods[0]!.ready, "Unknown"); assert.equal(result.pods[0]!.phase, null);
  assert.ok(result.pods[0]!.containers.every(container => container.ready === "Unknown" && container.state === "unknown"));
  assert.ok(!result.shared.some(field => field.field === "containers/api spec.resources"));
  assert.match(result.text, /unavailable: P1/u);
});

test("decoder recovers only from the view, including CRLF originals and transport CRLF", () => {
  const value = fixture(); value.items[0]!.metadata.annotations.note = "café 東京 😀 line one\nline two";
  for (const indent of [2, 4, "\t"]) for (const crlf of [false, true]) {
    const source = sourceOf(value, indent).replace(/\n/gu, crlf ? "\r\n" : "\n"), result = prototypeKubectlPodsJson(source);
    assert.ok(result);
    assert.deepEqual(Buffer.from(decodeKubectlPodsJson(result.text)!), Buffer.from(source));
    assert.deepEqual(Buffer.from(decodeKubectlPodsJson(result.text.replace(/\n/gu, "\r\n"))!), Buffer.from(source));
    assert.equal(decodeKubectlPodsJson(result.text.replace(/\n/u, "\r\n")), undefined);
  }
});

test("lexical numbers, escapes, unknown fields and escaped controls retain original bytes", () => {
  const value = fixture(); value.items[0]!.metadata.annotations.note = "literal @12 and \u001b and \u202e";
  const source = sourceOf(value).replace(/"BIG_INTEGER"/gu, "900719925474099312345").replace(/\u202e/gu, "\\u202e");
  const result = prototypeKubectlPodsJson(source); assert.ok(result);
  assert.equal(decodeKubectlPodsJson(result.text), source);
  assert.ok(result.text.includes("900719925474099312345"));
  assert.ok(!result.text.includes("\u001b")); assert.ok(!result.text.includes("\u202e"));
});

test("decoded keys are escaped for headings and pointers without losing exact unknown data", () => {
  const value = fixture() as unknown as { items: { spec: Record<string, unknown> }[] };
  for (const pod of value.items) pod.spec["unknown\nheading/\u202e"] = "unchanged";
  const source = sourceOf(value).replace(/\u202e/gu, "\\u202e"), result = prototypeKubectlPodsJson(source); assert.ok(result);
  assert.equal(decodeKubectlPodsJson(result.text), source);
  assert.ok(!result.text.includes("unknown\nheading")); assert.ok(!result.text.includes("\u202e"));
});

test("a dotted field name and a nested field never overwrite each other's observation", () => {
  const value = fixture();
  const waiting = value.items[0]!.status.containerStatuses[0]!.state.waiting as unknown as Record<string, unknown>;
  waiting["details.code"] = "literal-key"; waiting.details = { code: "nested-key" };
  const { source, result } = candidate(value);
  const one = result.evidence.find(item => item.pointer === "/items/0/status/containerStatuses/0/state/waiting/details.code");
  const two = result.evidence.find(item => item.pointer === "/items/0/status/containerStatuses/0/state/waiting/details/code");
  assert.equal(one?.text, '"literal-key"'); assert.equal(two?.text, '"nested-key"');
  assert.match(result.text, /waiting\/details\.code/u); assert.match(result.text, /waiting\/details\/code/u);
  assert.equal(decodeKubectlPodsJson(result.text), source);
});

test("only finite homogeneous Lists with unambiguous identities admit", () => {
  const edits: ((value: Fixture) => void)[] = [
    value => { value.kind = "Status"; }, value => { value.items.length = 1; }, value => { value.items.length = 0; },
    value => { value.items[0]!.kind = "Deployment"; }, value => { value.items[0]!.metadata.namespace = "another"; },
    value => { value.items[0]!.metadata.name = value.items[1]!.metadata.name; }, value => { value.items[0]!.metadata.uid = value.items[1]!.metadata.uid; },
    value => { value.items[0]!.metadata.ownerReferences.push({ ...value.items[0]!.metadata.ownerReferences[0]! }); },
    value => { value.items[0]!.status.containerStatuses[0]!.name = "unknown-container"; },
    value => { value.items[0]!.status.containerStatuses.push({ ...value.items[0]!.status.containerStatuses[0]! }); },
    value => { value.items[0]!.status.conditions.push({ ...value.items[0]!.status.conditions[0]! }); },
    value => { value.items[0]!.status.containerStatuses[0]!.restartCount = 0.5; },
  ];
  for (const edit of edits) { const value = fixture(); edit(value); assert.equal(prototypeKubectlPodsJson(sourceOf(value)), undefined); }
  const value = fixture(); value.kind = "PodList"; assert.ok(prototypeKubectlPodsJson(sourceOf(value)));
});

test("duplicate decoded keys, incomplete JSON, extra text and unsupported whitespace preserve native", () => {
  const source = sourceOf(fixture());
  for (const changed of [source.replace('"kind": "List"', '"kind": "List", "k\\u0069nd": "List"'), source.slice(0, -3),
    source + "warning\n", source.replace(/\n {4}"/u, '\n   "'), " " + source]) assert.equal(prototypeKubectlPodsJson(changed), undefined);
});

test("unsafe actual controls, lone surrogates and oversized source preserve native", () => {
  const source = sourceOf(fixture());
  for (const invalid of ["\u001b", "\u202e", "\ud800", "\ufffd"])
    assert.equal(prototypeKubectlPodsJson(source.replace("native observation", invalid)), undefined);
  assert.equal(prototypeKubectlPodsJson(" ".repeat(kubectlPodsJsonRecoveryLimit + 1)), undefined);
  assert.equal(decodeKubectlPodsJson(" ".repeat(kubectlPodsJsonRecoveryLimit + 1)), undefined);
});

test("recovery rejects altered index, missing data, references and hashes", () => {
  const { result } = candidate();
  for (const changed of [result.text.replace("Ready=False", "Ready=True"), result.text.replace("cart-rollout-0", "cart-rollout-x"),
    result.text.replace("# Body\n", "# Body\n@999999\n"), result.text.replace(/#[ ]Exact JSON v1 [0-9]+/u, "# Exact JSON v1 1"),
    result.text.replace(/#[ ]Exact JSON v1 ([0-9]+) [a-f0-9]{64}/u, "# Exact JSON v1 $1 " + "0".repeat(64)),
    result.text.slice(0, -2), result.text + "extra\n", result.text.replace(/@1 = [^\n]+/u, "@1 = @1")])
    assert.equal(decodeKubectlPodsJson(changed), undefined);
});

test("decoder data digest rejects same-size literal corruption before returning any original", () => {
  const { source, result } = candidate();
  assert.equal(decodeJsonReferences(result.text), source);
  const changed = result.text.replace(/"native observation"/u, '"native observatioX"');
  assert.notEqual(changed, result.text); assert.equal(Buffer.byteLength(changed), Buffer.byteLength(result.text));
  assert.equal(decodeJsonReferences(changed), undefined);
});

test("recovery bounds referenced expansion and refuses non-JSON definitions", () => {
  const { result } = candidate();
  const first = result.text.indexOf("# Exact JSON v1 "), header = result.text.slice(first).split("\n")[0]!;
  const large = JSON.stringify("x".repeat(220000));
  const repeated = [header, "@1 = " + large, ...Array.from({ length: 24 }, (_, index) => `@${index + 2} = @1`), "# Body", "{}", ""].join("\n");
  assert.ok(repeated.length < kubectlPodsJsonRecoveryLimit);
  assert.equal(decodeJsonReferences(repeated), undefined);
  assert.equal(decodeJsonReferences([header, "@1 = undefined", "# Body", "{}", ""].join("\n")), undefined);
});
