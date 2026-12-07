// Independent native-owner and current-state checks for the frozen r2 design.
// MIT, HuGR-Lean. Does not import the Python capture validator or execute tools.
import assert from "node:assert/strict";

const ready = pod => {
  const values = pod.status.conditions.filter(row => row.type === "Ready");
  assert.equal(values.length, 1); assert.ok(["True", "False"].includes(values[0].status));
  return values[0].status === "True";
};
const controller = (object, kind) => {
  const owners = object.metadata.ownerReferences?.filter(value => value.controller === true) ?? [];
  assert.equal(owners.length, 1, "Require one native controller"); assert.equal(owners[0].kind, kind);
  return owners[0];
};
const revision = replica => {
  const value = replica.metadata.annotations["deployment.kubernetes.io/revision"];
  assert.equal(typeof value, "string"); assert.match(value, /^[1-9]\d*$/u);
  assert.ok(Number.isSafeInteger(Number(value))); return Number(value);
};
const images = object => {
  const containers = object.spec.template.spec.containers;
  const result = Object.fromEntries(containers.map(value => [value.name, value.image]));
  assert.equal(Object.keys(result).length, containers.length); return result;
};
const ownerIndex = (document, rule, baseline) => {
  const counts = { Deployment: rule.expectedDeployments,
    ReplicaSet: baseline ? rule.expectedBaselineReplicaSets : rule.expectedReplicaSets }, result = {};
  assert.equal(document.items.length, counts.Deployment + counts.ReplicaSet);
  for (const [kind, count] of Object.entries(counts)) {
    const rows = document.items.filter(value => value.kind === kind);
    result[kind] = new Map(rows.map(value => [value.metadata.name, value]));
    assert.equal(rows.length, count); assert.equal(result[kind].size, count);
    assert.equal(new Set(rows.map(value => value.metadata.uid)).size, count);
    for (const row of rows) assert.equal(row.metadata.namespace, rule.id);
  }
  assert.deepEqual([...result.Deployment.keys()].sort(), [...rule.creationOrder].sort()); return result;
};
const podOwner = (pod, records, group) => {
  const owner = controller(pod, "ReplicaSet"), replica = records.ReplicaSet.get(owner.name);
  assert.ok(replica); assert.equal(replica.metadata.uid, owner.uid);
  const parent = controller(replica, "Deployment"), deployment = records.Deployment.get(group.deployment);
  assert.ok(deployment); assert.equal(parent.name, group.deployment); assert.equal(parent.uid, deployment.metadata.uid);
  const templateHash = replica.spec.template.metadata.labels["pod-template-hash"];
  assert.equal(typeof templateHash, "string"); assert.ok(templateHash);
  assert.equal(pod.metadata.labels["pod-template-hash"], templateHash);
  assert.deepEqual(Object.fromEntries(pod.spec.containers.map(value => [value.name, value.image])), images(replica));
  return replica;
};

export function validateRollout(document, baseline, ownersBefore, ownersAfter, expected, rule) {
  const before = ownerIndex(ownersBefore, rule, true), after = ownerIndex(ownersAfter, rule, false);
  const old = new Map(baseline.items.map(pod => [pod.metadata.name, pod]));
  const current = new Map(document.items.map(pod => [pod.metadata.name, pod]));
  assert.equal(old.size, rule.expectedBaselinePods); assert.equal(baseline.items.length, old.size);
  assert.equal(current.size, rule.expectedObservedPods); assert.equal(document.items.length, current.size);
  for (const [name, pod] of old) {
    assert.ok(ready(pod)); assert.ok(current.has(name)); assert.equal(current.get(name).metadata.uid, pod.metadata.uid);
  }
  for (const pod of [...old.values(), ...current.values()]) {
    assert.equal(pod.metadata.namespace, rule.id); assert.equal(pod.metadata.labels.app, rule.id);
  }
  const newNames = [...current.keys()].filter(name => !old.has(name)).sort();
  assert.equal(newNames.length, rule.expectedNewRolloutPods); assert.equal(newNames.length, 1);
  const baselineGroups = Object.fromEntries(rule.groups.map(group => [group.id, baseline.items.filter(pod =>
    pod.metadata.labels[rule.groupLabelKey] === group.id).map(pod => pod.metadata.name).sort()]));
  assert.deepEqual(expected.baselineGroups, baselineGroups);
  assert.equal(expected.imagePullPod, newNames[0]); assert.equal(expected.imagePullContainer, rule.imagePullFault.container);
  assert.equal(expected.readinessPod, baselineGroups[rule.readinessFault.group][1]);
  assert.equal(expected.readinessContainer, rule.readinessFault.container);
  assert.equal(expected.nowReadyWithOldWarning, baselineGroups[rule.retainedWarning.group].at(-1));
  assert.deepEqual(expected.expectedUnreadyPods, [expected.imagePullPod, expected.readinessPod].sort());
  assert.deepEqual(document.items.filter(pod => !ready(pod)).map(pod => pod.metadata.name).sort(), expected.expectedUnreadyPods);
  assert.ok(ready(current.get(expected.nowReadyWithOldWarning)));
  let rollout, unreadyCount = 0;
  for (const group of rule.groups) {
    assert.equal(baselineGroups[group.id].length, group.replicas);
    const oldOwners = new Set(baselineGroups[group.id].map(name => podOwner(old.get(name), before, group).metadata.uid));
    assert.equal(oldOwners.size, 1); const oldUid = [...oldOwners][0];
    const oldReplica = [...before.ReplicaSet.values()].find(row => row.metadata.uid === oldUid);
    const retained = after.ReplicaSet.get(oldReplica.metadata.name);
    assert.ok(retained); assert.equal(retained.metadata.uid, oldUid);
    assert.deepEqual(retained.spec.template, oldReplica.spec.template); assert.equal(revision(retained), revision(oldReplica));
    const oldDeployment = before.Deployment.get(group.deployment), newDeployment = after.Deployment.get(group.deployment);
    assert.equal(oldDeployment.metadata.uid, newDeployment.metadata.uid);
    assert.deepEqual(images(oldReplica), images(oldDeployment));
    for (const deployment of [oldDeployment, newDeployment]) {
      assert.equal(deployment.spec.replicas, group.replicas); assert.equal(deployment.spec.strategy.type, "RollingUpdate");
      assert.deepEqual(deployment.spec.strategy.rollingUpdate, { maxSurge: 1, maxUnavailable: 0 });
    }
    const members = document.items.filter(pod => pod.metadata.labels[rule.groupLabelKey] === group.id);
    const isRollout = group.id === rule.rolloutGroup;
    assert.equal(members.length, group.replicas + Number(isRollout));
    const observedOwners = new Set(members.map(pod => podOwner(pod, after, group).metadata.uid));
    if (isRollout) {
      assert.equal(group.deployment, rule.rolloutDeployment); assert.equal(observedOwners.size, 2); assert.ok(observedOwners.has(oldUid));
      const newUid = [...observedOwners].find(value => value !== oldUid);
      const newReplica = [...after.ReplicaSet.values()].find(row => row.metadata.uid === newUid);
      assert.equal(controller(newReplica, "Deployment").uid, newDeployment.metadata.uid);
      assert.equal(controller(retained, "Deployment").uid, newDeployment.metadata.uid);
      assert.ok(revision(newReplica) > revision(retained));
      assert.notDeepEqual(newReplica.spec.template, retained.spec.template);
      assert.notEqual(newReplica.spec.template.metadata.labels["pod-template-hash"], retained.spec.template.metadata.labels["pod-template-hash"]);
      const fault = rule.imagePullFault;
      assert.notEqual(images(retained)[fault.container], fault.image);
      assert.deepEqual(images(newReplica), { ...images(retained), [fault.container]: fault.image });
      assert.deepEqual(images(newReplica), images(newDeployment));
      for (const [key, value] of Object.entries(rule.rolloutAnnotation)) {
        assert.equal(newReplica.spec.template.metadata.annotations[key], value);
        assert.equal(newDeployment.spec.template.metadata.annotations[key], value);
      }
      assert.equal(podOwner(current.get(newNames[0]), after, group).metadata.uid, newUid);
      for (const name of baselineGroups[group.id]) assert.equal(podOwner(current.get(name), after, group).metadata.uid, oldUid);
      rollout = { deploymentUid: newDeployment.metadata.uid, oldReplicaSetUid: oldUid, newReplicaSetUid: newUid,
        oldRevision: revision(retained), newRevision: revision(newReplica), observedOldPods: group.replicas, observedNewPods: 1 };
    } else {
      assert.deepEqual([...observedOwners], [oldUid]); assert.deepEqual(oldDeployment.spec.template, newDeployment.spec.template);
    }
    for (const pod of members) {
      assert.deepEqual(pod.spec.containers.map(value => value.name), group.containerOrder);
      const statuses = pod.status.containerStatuses;
      assert.equal(statuses.length, group.containerOrder.length);
      assert.deepEqual(statuses.map(value => value.name).sort(), [...group.containerOrder].sort());
      for (const status of statuses) {
        const pull = pod.metadata.name === expected.imagePullPod && status.name === expected.imagePullContainer;
        const probe = pod.metadata.name === expected.readinessPod && status.name === expected.readinessContainer;
        assert.equal(status.ready, !(pull || probe)); assert.equal(Object.keys(status.state).length, 1);
        if (pull) assert.ok(["ErrImagePull", "ImagePullBackOff"].includes(status.state.waiting?.reason));
        if (probe) assert.ok(status.state.running);
        if (!status.ready) unreadyCount++;
      }
      assert.deepEqual(pod.spec.initContainers.map(value => value.name), [group.initContainer]);
      assert.equal(pod.status.initContainerStatuses.length, 1); const init = pod.status.initContainerStatuses[0];
      assert.equal(init.name, group.initContainer); assert.equal(init.state.terminated?.exitCode, 0); assert.equal(typeof init.ready, "boolean");
      if (!ready(pod)) assert.equal(init.ready, true, "Frozen judge cannot score completed init ready=false safely");
    }
  }
  assert.ok(rollout); assert.equal(unreadyCount, rule.expectedUnreadyRegularContainers);
  return rollout;
}
