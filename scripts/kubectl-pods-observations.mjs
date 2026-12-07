// Independent decoder of the research view, for controlled-capture benchmarks.
// Checks preservation of parsed observations; does not authenticate native pod boundaries.
import assert from "node:assert/strict";

const identities = new Set(["Name", "Namespace", "Controlled By"]);
const add = (map, key) => map.set(key, (map.get(key) ?? 0) + 1);
const rows = text => text.match(/[^\n]*\n/gu) ?? [];
const fieldScope = field => field.field.startsWith("Events") ? "Events" : field.container ?
  (field.field.startsWith("Init Containers/") ? "Init Containers" : "Containers") : "Pod";
const observation = (field, offset, literal) => JSON.stringify([
  `${field.namespace}/${field.pod}`, fieldScope(field), field.container, field.line + offset, literal]);
const references = "P\\d+:\\d+(?:-\\d+)?(?: P\\d+:\\d+(?:-\\d+)?)*";
const markerPattern = new RegExp(`^@ (${references})\\n$`, "u");
const containersPattern = new RegExp(`^@ ([a-z0-9][a-z0-9.-]*\\[${references}\\](?: [a-z0-9][a-z0-9.-]*\\[${references}\\])*)\\n$`, "u");

function verifyStatus(pod, ready, renderedContainers, events) {
  assert.equal(ready, pod.ready, "The visible index changes pod readiness");
  assert.equal(events, pod.events, "The visible index changes event availability");
  const containers = renderedContainers.split(", ").map(value => {
    const match = /^(init )?([a-z0-9.-]+)\.Ready=(True|False|Unknown)$/u.exec(value);
    assert.ok(match, "Unknown visible container readiness form");
    return [match[1] ? "Init Containers" : "Containers", match[2], match[3]];
  });
  assert.deepEqual(containers.sort(), pod.containers.map(c => [c.kind, c.name, c.ready]).sort(),
    "The visible index changes container identity or readiness");
}

export function verifyVisibleObservations(source, view) {
  const original = rows(source), displayed = rows(view.text);
  const actual = new Map(), expected = new Map(), podNames = new Map();
  const summaries = new Map(view.pods.map(pod => [`${pod.namespace}/${pod.name}`, pod]));
  const groups = new Map(view.groups.map(group => [group.id, group]));
  const seenPods = new Set(), seenGroups = new Set(), statuses = new Set();
  assert.equal(summaries.size, view.pods.length, "Repeated pod summary");
  assert.equal(groups.size, view.groups.length, "Repeated group summary");
  const sharedLines = new Set(view.shared.flatMap(field => field.sources).flatMap(field =>
    rows(field.text).map((literal, offset) => observation(field, offset, literal))));
  let container = null, scope = "Pod", multipleContainers = false, declaredShared = false, namespace, group;
  let hasBareIdentities = false, statusHeader = false, indexClosed = false, unavailableSeen = false;
  let blocks = 0, witnessOccurrences = 0, identityEntries = 0, sharedObservationLines = 0;
  const closeIndex = () => {
    assert.ok(group, "Missing visible group");
    assert.deepEqual([...podNames.values()].sort(), group.pods.map(name => `${namespace}/${name}`).sort(),
      "Visible group membership is incomplete or repeated");
    assert.deepEqual([...statuses].sort(), [...podNames.keys()].sort(), "Visible status index is incomplete or repeated");
    assert.ok(!hasBareIdentities || statusHeader, "Missing generated status index header");
    indexClosed = true;
  };
  const closeGroup = () => {
    if (!group) return;
    closeIndex();
    assert.equal(unavailableSeen, [...podNames.values()].some(name => summaries.get(name).events === "unavailable"),
      "Visible unavailable-events warning is missing or invented");
  };
  const addIdentity = (id, label, historical) => {
    assert.ok(group && !indexClosed, "Visible identity appears outside its index");
    // R3 used namespace/name; R4 and the grouped form use literal bare Name.
    const name = historical && label.includes("/") ? label : `${namespace}/${label}`;
    const pod = summaries.get(name);
    assert.ok(pod, "The visible index invents a pod identity");
    assert.equal(pod.namespace, namespace, "The visible index crosses its group namespace");
    assert.equal(pod.controller, group.controller, "The visible index changes controller ownership");
    assert.ok(group.pods.includes(pod.name), "The visible index changes group membership");
    assert.ok(!podNames.has(id) && !seenPods.has(name), "Repeated index or pod identity");
    podNames.set(id, name); seenPods.add(name); identityEntries++;
    return pod;
  };
  const addStatus = (id, ready, containers, events) => {
    assert.ok(!indexClosed && podNames.has(id), "Visible status references an unknown or closed pod index");
    assert.ok(!statuses.has(id), "Repeated visible pod status");
    verifyStatus(summaries.get(podNames.get(id)), ready, containers, events);
    statuses.add(id);
  };
  for (let index = 0; index < displayed.length; index++) {
    const row = displayed[index];
    if (row.startsWith("# Group ")) {
      closeGroup();
      podNames.clear(); container = null; scope = "Pod"; multipleContainers = false; declaredShared = false;
      statuses.clear(); hasBareIdentities = false; statusHeader = false; indexClosed = false; unavailableSeen = false;
      const header = /^# Group (g\d+): namespace ([^;]+); ([^;]+); (\d+) observed pod\(s\)\n$/u.exec(row);
      assert.ok(header, "Invalid visible group header"); group = groups.get(header[1]);
      assert.ok(group && !seenGroups.has(group.id), "Unknown or repeated visible group");
      assert.equal(header[2], group.namespace, "The visible group changes namespace"); namespace = group.namespace;
      assert.equal(header[3], group.controller ?? "controller unavailable", "The visible group changes controller");
      assert.equal(Number(header[4]), group.pods.length, "The visible group changes observed pod count");
      seenGroups.add(group.id);
      continue;
    }
    const identity = /^(P\d+) ([^:]+): Ready=(True|False|Unknown); (.*); events=(present|none|unavailable)\n$/u.exec(row);
    if (identity && !statusHeader) {
      // Hybrid indices keep exceptional pods expanded and give only the bare
      // identities a later status cohort. Each pod still has exactly one status.
      addIdentity(identity[1], identity[2], true);
      addStatus(identity[1], identity[3], identity[4], identity[5]);
      continue;
    }
    const bare = /^(P\d+) ([^:\s]+)\n$/u.exec(row);
    if (bare) {
      assert.ok(!statusHeader, "Misplaced visible identity format"); hasBareIdentities = true;
      addIdentity(bare[1], bare[2], false);
      continue;
    }
    if (row === "Generated status index (not source quotes):\n") {
      assert.ok(hasBareIdentities && !statusHeader && !indexClosed, "Misplaced or repeated generated status header");
      assert.equal(podNames.size, group.pods.length, "Generated status header precedes complete identities");
      statusHeader = true; continue;
    }
    const cohort = /^(P\d+(?: P\d+)*): Ready=(True|False|Unknown); (.*); events=(present|none|unavailable)\n$/u.exec(row);
    if (cohort) {
      assert.ok(hasBareIdentities && statusHeader, "Ungrouped or unlabeled visible status cohort");
      for (const id of cohort[1].split(" ")) addStatus(id, cohort[2], cohort[3], cohort[4]);
      continue;
    }
    assert.ok(!/^P\d/u.test(row), "Unknown visible index form");
    if (row.startsWith("Events: unavailable for ")) {
      closeIndex();
      const missing = [...podNames].filter(([, name]) => summaries.get(name).events === "unavailable").map(([id]) => id);
      assert.ok(!unavailableSeen && missing.length, "Repeated or invented unavailable-events warning");
      assert.equal(row, `Events: unavailable for ${missing.join(" ")} (section not rendered).\n`,
        "The unavailable-events warning changes pod ownership");
      unavailableSeen = true; continue;
    }
    if (row.startsWith("# ")) closeIndex();
    if (row.startsWith("# Differences and observed events — ") || row.startsWith("# Readiness and state — ")) declaredShared = false;
    else if (row.startsWith("# Exactly equal in every observed pod — ")) declaredShared = true;
    const subject = /^# (Init container|Container) ([^ /\n]+)/u.exec(row);
    const event = /^# Events; container ([^\n]+)/u.exec(row);
    if (subject) {
      container = subject[2]; scope = subject[1] === "Init container" ? "Init Containers" : "Containers";
      multipleContainers = false;
    } else if (event) {
      container = event[1] === "unknown" ? null : event[1]; scope = "Events"; multipleContainers = false;
    } else if (row.startsWith("# Pod")) {
      container = null; scope = "Pod"; multipleContainers = false;
    } else if (/^# Containers(?: \/ [^\n]+)?\n$/u.test(row)) {
      container = null; scope = "Containers"; multipleContainers = true;
    }
    const marker = (multipleContainers ? containersPattern : markerPattern).exec(row);
    if (!marker) continue;
    const occurrences = multipleContainers ? [...marker[1].matchAll(/([a-z0-9][a-z0-9.-]*)\[([^\]]+)\]/gu)]
      .flatMap(match => match[2].split(" ").map(reference => ({ container: match[1], reference }))) :
      marker[1].split(" ").map(reference => ({ container, reference }));
    if (declaredShared) {
      assert.ok(podNames.size >= 2 && scope !== "Events", "Invalid shared-configuration scope");
      for (const owner of new Set(occurrences.map(item => item.container))) {
        const witnesses = occurrences.filter(item => item.container === owner).map(item => item.reference.split(":")[0]);
        assert.deepEqual(witnesses.sort(), [...podNames.keys()].sort(),
          "A shared block must have exactly one witness from every observed pod for each container");
      }
    }
    const body = [];
    while (index + 1 < displayed.length && !/^[@#] /u.test(displayed[index + 1])) body.push(displayed[++index]);
    assert.ok(body.length, "Empty literal source block"); blocks++;
    for (const occurrence of occurrences) {
      const { reference, container: owner } = occurrence;
      const match = /^(P\d+):(\d+)(?:-(\d+))?$/u.exec(reference);
      const name = podNames.get(match[1]);
      assert.ok(name, "A visible source occurrence references an unknown pod");
      if (scope === "Containers" || scope === "Init Containers") {
        assert.ok(summaries.get(name).containers.some(item => item.name === owner && item.kind === scope),
          "A visible source occurrence changes container identity or kind");
      }
      const first = Number(match[2]), last = Number(match[3] ?? match[2]);
      assert.equal(last - first + 1, body.length, "Visible range length differs from literal block");
      witnessOccurrences++;
      for (const [offset, literal] of body.entries()) {
        const number = first + offset;
        assert.equal(literal, original[number - 1], "The view changes an original line");
        const key = JSON.stringify([name, scope, owner, number, literal]);
        if (declaredShared) {
          assert.ok(sharedLines.has(key), "The visible shared section relabels a differing or partial field as shared");
          sharedObservationLines++;
        }
        add(actual, key);
      }
    }
  }
  closeGroup();
  assert.equal(seenGroups.size, view.groups.length, "Visible groups are incomplete or repeated");
  assert.equal(identityEntries, view.pods.length, "Visible pod index is incomplete or repeated");
  for (const field of view.evidence) {
    if (identities.has(field.field)) continue;
    for (const [offset, literal] of rows(field.text).entries()) {
      add(expected, observation(field, offset, literal));
    }
  }
  assert.deepEqual([...actual].sort(), [...expected].sort(), "The view loses, duplicates or reassigns a parsed observation");
  return { status: "verified", blocks, witnessOccurrences, identityEntries, sharedObservationLines,
    observationLines: [...actual.values()].reduce((sum, value) => sum + value, 0),
    scope: "Parsed nonidentity observation lines, container kinds and complete group-owned identity/readiness index",
    completeNativeReconstruction: false, arbitraryNativeOwnershipVerified: false };
}
