import assert from "node:assert/strict";

const key = pod => JSON.stringify([pod.namespace, pod.name]);
const identities = pod => ["containers", "initContainers"].flatMap(kind =>
  (pod.spec[kind] ?? []).map(container => JSON.stringify([kind, container.name]))).sort();
function replicaSet(pod) {
  const owner = pod.metadata.ownerReferences?.find(value => value.controller === true);
  const name = /^[a-z0-9](?:[a-z0-9.-]{0,251}[a-z0-9])?$/u;
  const uid = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,253}$/u;
  return owner?.kind === "ReplicaSet" && owner.apiVersion === "apps/v1" &&
    typeof owner.name === "string" && name.test(owner.name) && typeof owner.uid === "string" && uid.test(owner.uid) ? owner : undefined;
}

/** Independent whole-observation oracle; no omitted containers or duplicate group memberships. */
export function verifyV2Truth(document, candidate) {
  const originals = new Map(document.items.map(pod => [key(pod.metadata), pod]));
  assert.equal(originals.size, document.items.length);
  assert.deepEqual(candidate.pods.map(key).sort(), [...originals.keys()].sort(), "Complete unique pod inventory required");
  for (const pod of candidate.pods) {
    const original = originals.get(key(pod)), owner = replicaSet(original);
    assert.equal(pod.ready, original.status?.conditions?.find(c => c.type === "Ready")?.status ?? "Unknown");
    assert.equal(pod.phase, original.status?.phase ?? null);
    assert.equal(pod.events, "unavailable");
    assert.equal(pod.controller, owner?.name ?? null);
    assert.equal(pod.controllerUid, owner?.uid ?? null);
    assert.deepEqual(pod.containers.map(c => JSON.stringify([c.kind, c.name])).sort(), identities(original),
      "Every original container must appear exactly once");
    for (const container of pod.containers) {
      const statuses = original.status?.[container.kind === "containers" ? "containerStatuses" : "initContainerStatuses"];
      const status = statuses?.find(value => value.name === container.name);
      assert.equal(container.ready, status?.ready === true ? "True" : status?.ready === false ? "False" : "Unknown");
      assert.equal(container.state, Object.keys(status?.state ?? {})[0] ?? "unknown");
    }
  }
  assert.equal(new Set(candidate.groups.map(group => group.id)).size, candidate.groups.length, "Group ids must be unique");
  assert.deepEqual(candidate.groups.flatMap(group => group.pods.map(name => JSON.stringify([group.namespace, name]))).sort(),
    [...originals.keys()].sort(), "Groups must partition all observed pods exactly once");
  for (const group of candidate.groups) {
    assert.ok(group.pods.length > 0);
    const members = group.pods.map(name => originals.get(JSON.stringify([group.namespace, name])));
    assert.ok(members.every(Boolean));
    const first = members[0], owner = replicaSet(first);
    assert.equal(group.controller, owner?.name ?? null);
    assert.equal(group.controllerUid, owner?.uid ?? null);
    if (!owner) assert.equal(members.length, 1, "Unrecognized ownership must remain a singleton");
    for (const member of members) {
      assert.equal(member.metadata.namespace, group.namespace);
      assert.deepEqual(replicaSet(member) && [replicaSet(member).name, replicaSet(member).uid], owner && [owner.name, owner.uid]);
      assert.deepEqual(member.metadata.labels ?? null, first.metadata.labels ?? null);
      assert.deepEqual(identities(member), identities(first));
    }
  }
  for (const shared of candidate.shared) {
    const group = candidate.groups.find(value => value.id === shared.group);
    assert.ok(group && group.pods.length >= 2);
    assert.deepEqual(shared.sources.map(source => source.pod).sort(), [...group.pods].sort());
    for (const evidence of shared.sources) {
      assert.equal(evidence.namespace, group.namespace);
      assert.equal(evidence.container, shared.container);
      assert.equal(evidence.containerKind, shared.containerKind);
      assert.equal(evidence.text, shared.text);
    }
  }
}
