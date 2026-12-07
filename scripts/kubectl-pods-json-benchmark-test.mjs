// Offline controls for source ownership checks; no process, cluster or inference.
import assert from "node:assert/strict";
import test from "node:test";
import { indexSpans, verifyEvidence, verifyTruth } from "./kubectl-pods-json-benchmark.mjs";

const makePod = name => ({ apiVersion: "v1", kind: "Pod", metadata: { name, namespace: "sample", labels: { app: "sample" },
  ownerReferences: [{ apiVersion: "apps/v1", kind: "ReplicaSet", name: "replicas", uid: "owner-1", controller: true }] },
  spec: { containers: [{ name: "app" }] }, status: { phase: "Running", conditions: [{ type: "Ready", status: "False" }],
    containerStatuses: [{ name: "app", ready: false, state: { running: { startedAt: "same" } } }] } });
const document = { apiVersion: "v1", kind: "List", items: [makePod("one"), makePod("two")] };
const source = JSON.stringify(document, null, 2) + "\n", spans = indexSpans(source);
const path = "/items/0/status/containerStatuses/0/ready", span = spans.get(path);
const evidence = { pod: "one", namespace: "sample", container: "app", containerKind: "containers", pointer: path,
  span, text: source.slice(...span), line: source.slice(0, span[0]).split("\n").length };

test("witness points to its actual original value range", () => {
  assert.doesNotThrow(() => verifyEvidence(source, document, evidence, spans));
});

test("equal false value in another pod cannot stand in for the claimed source span", () => {
  const other = spans.get("/items/1/status/containerStatuses/0/ready");
  assert.equal(source.slice(...other), evidence.text);
  assert.throws(() => verifyEvidence(source, document, { ...evidence, span: other,
    line: source.slice(0, other[0]).split("\n").length }, spans), /belongs to another/u);
});

test("group with same displayed ReplicaSet name but different UID is rejected", () => {
  const changed = structuredClone(document);
  changed.items[1].metadata.ownerReferences[0].uid = "owner-2";
  const candidate = { pods: changed.items.map(pod => ({ name: pod.metadata.name, namespace: "sample", ready: "False",
    phase: "Running", events: "unavailable", controller: "replicas", controllerUid: pod.metadata.ownerReferences[0].uid,
    containers: [{ name: "app", kind: "containers", ready: "False", state: "running" }] })),
    groups: [{ id: "G1", namespace: "sample", controller: "replicas", controllerUid: "owner-1", pods: ["one", "two"] }], shared: [] };
  assert.throws(() => verifyTruth(changed, candidate), /owner-2/u);
});
