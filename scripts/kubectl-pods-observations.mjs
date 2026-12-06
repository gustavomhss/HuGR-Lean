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

export function verifyVisibleObservations(source, view) {
  const original = rows(source), displayed = rows(view.text);
  const actual = new Map(), expected = new Map(), podNames = new Map();
  const summaries = new Map(view.pods.map(pod => [`${pod.namespace}/${pod.name}`, pod]));
  const sharedLines = new Set(view.shared.flatMap(field => field.sources).flatMap(field =>
    rows(field.text).map((literal, offset) => observation(field, offset, literal))));
  let container = null, scope = "Pod", multipleContainers = false, declaredShared = false, namespace;
  let blocks = 0, witnessOccurrences = 0, identityEntries = 0, sharedObservationLines = 0;
  for (let index = 0; index < displayed.length; index++) {
    const row = displayed[index];
    if (row.startsWith("# Group ")) {
      podNames.clear(); container = null; scope = "Pod"; multipleContainers = false; declaredShared = false;
      const group = /^# Group g\d+: namespace ([^;]+); /u.exec(row);
      assert.ok(group, "Invalid visible group namespace"); namespace = group[1];
    }
    if (row.startsWith("# Differences and observed events — ") || row.startsWith("# Readiness and state — ")) declaredShared = false;
    else if (row.startsWith("# Exactly equal in every observed pod — ")) declaredShared = true;
    const identity = /^(P\d+) ([^:]+): Ready=(True|False|Unknown); (.*); events=(present|none|unavailable)\n$/u.exec(row);
    if (identity) {
      // R3 used namespace/name in the index. R4 names its namespace once in
      // the group, then uses the original bare Name. Both remain auditable.
      const name = identity[2].includes("/") ? identity[2] : `${namespace}/${identity[2]}`;
      const pod = summaries.get(name);
      assert.ok(pod, "The visible index invents a pod identity");
      assert.equal(pod.namespace, namespace, "The visible index crosses its group namespace");
      assert.equal(identity[3], pod.ready, "The visible index changes pod readiness");
      assert.equal(identity[5], pod.events, "The visible index changes event availability");
      const containers = identity[4].split(", ").map(value => {
        const match = /^(init )?([a-z0-9.-]+)\.Ready=(True|False|Unknown)$/u.exec(value);
        assert.ok(match, "Unknown visible container readiness form");
        return [match[1] ? "Init Containers" : "Containers", match[2], match[3]];
      });
      assert.deepEqual(containers.sort(), pod.containers.map(c => [c.kind, c.name, c.ready]).sort(),
        "The visible index changes container identity or readiness");
      assert.ok(!podNames.has(identity[1]), "Repeated index within a group");
      podNames.set(identity[1], name); identityEntries++;
      continue;
    }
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
    scope: "Parsed nonidentity observation lines, container kinds and visible identity/readiness index",
    completeNativeReconstruction: false, arbitraryNativeOwnershipVerified: false };
}
