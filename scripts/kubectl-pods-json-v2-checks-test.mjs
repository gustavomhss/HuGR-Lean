import assert from "node:assert/strict";
import { test } from "node:test";
import { verifyV2Truth } from "./kubectl-pods-json-v2-checks.mjs";

function example(kind = "ReplicaSet") {
  const document = { items: ["a", "b"].map(name => ({ metadata: { name, namespace: "example", labels: { app: "test" },
    ownerReferences: [{ kind, apiVersion: "apps/v1", name: "controller", uid: "owner-uid", controller: true }] },
    spec: { containers: [{ name: "app" }, { name: "sidecar" }] },
    status: { phase: "Running", conditions: [{ type: "Ready", status: "False" }], containerStatuses: [
      { name: "sidecar", ready: true, state: { running: {} } },
      { name: "app", ready: false, state: { waiting: { reason: "ErrImagePull" } } },
    ] } })) };
  const candidate = { pods: ["a", "b"].map(name => ({ name, namespace: "example", ready: "False", phase: "Running",
    events: "unavailable", controller: kind === "ReplicaSet" ? "controller" : null,
    controllerUid: kind === "ReplicaSet" ? "owner-uid" : null,
    containers: [{ name: "app", kind: "containers", ready: "False", state: "waiting" },
      { name: "sidecar", kind: "containers", ready: "True", state: "running" }] })), shared: [],
    groups: kind === "ReplicaSet" ? [{ id: "G1", namespace: "example", controller: "controller", controllerUid: "owner-uid", pods: ["a", "b"] }]
      : ["a", "b"].map((name, index) => ({ id: "G" + index, namespace: "example", controller: null, controllerUid: null, pods: [name] })) };
  return { document, candidate };
}

test("independent oracle requires every container once and associates status by name", () => {
  const { document, candidate } = example();
  verifyV2Truth(document, candidate);
  const omitted = structuredClone(candidate); omitted.pods[0].containers.pop();
  assert.throws(() => verifyV2Truth(document, omitted), /Every original container/u);
  const duplicate = structuredClone(candidate); duplicate.pods[0].containers[1] = duplicate.pods[0].containers[0];
  assert.throws(() => verifyV2Truth(document, duplicate), /Every original container/u);
});

test("group membership is a complete disjoint partition", () => {
  const { document, candidate } = example();
  candidate.groups.push({ ...candidate.groups[0], id: "G2", pods: ["a"] });
  assert.throws(() => verifyV2Truth(document, candidate), /partition/u);
  candidate.groups.pop(); candidate.groups[0].pods.pop();
  assert.throws(() => verifyV2Truth(document, candidate), /partition/u);
});

test("unrecognized controller keeps null identity and singleton groups", () => {
  const { document, candidate } = example("StatefulSet");
  verifyV2Truth(document, candidate);
  candidate.groups[0].pods.push("b"); candidate.groups.pop();
  assert.throws(() => verifyV2Truth(document, candidate), /singleton/u);
});
