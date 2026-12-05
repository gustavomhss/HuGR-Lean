// Independent decoder of the research view, for controlled-capture benchmarks.
// Checks preservation of parsed observations; does not authenticate native pod boundaries.
import assert from "node:assert/strict";

const identities = new Set(["Name", "Namespace", "Controlled By"]);
const add = (map, key) => map.set(key, (map.get(key) ?? 0) + 1);
const rows = text => text.match(/[^\n]*\n/gu) ?? [];

export function verifyVisibleObservations(source, view) {
  const original = rows(source), displayed = rows(view.text);
  const actual = new Map(), expected = new Map(), podNames = new Map();
  const summaries = new Map(view.pods.map(pod => [`${pod.namespace}/${pod.name}`, pod]));
  let container = null, blocks = 0, witnessOccurrences = 0, identityEntries = 0;
  for (let index = 0; index < displayed.length; index++) {
    const row = displayed[index];
    if (row.startsWith("# Group ")) podNames.clear();
    const identity = /^(P\d+) ([^:]+): Ready=(True|False|Unknown); (.*); events=(present|none|unavailable)\n$/u.exec(row);
    if (identity) {
      const pod = summaries.get(identity[2]);
      assert.ok(pod, "The visible index invents a pod identity");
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
      podNames.set(identity[1], identity[2]); identityEntries++;
      continue;
    }
    const subject = /^# (?:Init container|Container) ([^ /\n]+)/u.exec(row);
    const event = /^# Events; container ([^\n]+)/u.exec(row);
    if (subject) container = subject[1];
    else if (event) container = event[1] === "unknown" ? null : event[1];
    else if (row.startsWith("# Pod")) container = null;
    const marker = /^@ ((?:P\d+:\d+(?:-\d+)? ?)+)\n$/u.exec(row);
    if (!marker) continue;
    const body = [];
    while (index + 1 < displayed.length && !/^[@#] /u.test(displayed[index + 1])) body.push(displayed[++index]);
    assert.ok(body.length, "Empty literal source block"); blocks++;
    for (const reference of marker[1].split(" ")) {
      const match = /^(P\d+):(\d+)(?:-(\d+))?$/u.exec(reference);
      const name = podNames.get(match[1]);
      assert.ok(name, "A visible source occurrence references an unknown pod");
      const first = Number(match[2]), last = Number(match[3] ?? match[2]);
      assert.equal(last - first + 1, body.length, "Visible range length differs from literal block");
      witnessOccurrences++;
      for (const [offset, literal] of body.entries()) {
        const number = first + offset;
        assert.equal(literal, original[number - 1], "The view changes an original line");
        add(actual, JSON.stringify([name, container, number, literal]));
      }
    }
  }
  assert.equal(identityEntries, view.pods.length, "Visible pod index is incomplete or repeated");
  for (const field of view.evidence) {
    if (identities.has(field.field)) continue;
    for (const [offset, literal] of rows(field.text).entries()) {
      add(expected, JSON.stringify([`${field.namespace}/${field.pod}`, field.container, field.line + offset, literal]));
    }
  }
  assert.deepEqual([...actual].sort(), [...expected].sort(), "The view loses, duplicates or reassigns a parsed observation");
  return { status: "verified", blocks, witnessOccurrences, identityEntries,
    observationLines: [...actual.values()].reduce((sum, value) => sum + value, 0),
    scope: "Parsed nonidentity observation lines and visible identity/readiness index",
    completeNativeReconstruction: false, arbitraryNativeOwnershipVerified: false };
}
