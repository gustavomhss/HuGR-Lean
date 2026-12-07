import assert from "node:assert/strict";
import test from "node:test";
import { verifyVisibleObservations } from "../scripts/kubectl-pods-observations.mjs";

// Authored excerpts for the visible-view verifier, not native parser fixtures.
const literal = "    Image:         image:stable\n";
const source = literal.repeat(6);
function fixture(mixed = true, bareNames = false, grouped = false) {
  const pods = ["worker-1", "worker-2"].map(name => ({ name, namespace: "checkout", controller: "ReplicaSet/worker", ready: "True", events: "unavailable",
    containers: [{ kind: "Containers", name: "app", ready: "True" },
      { kind: "Containers", name: "sidecar", ready: "True" }, { kind: "Init Containers", name: "seed", ready: "False" }] }));
  const evidence = [["worker-1", "app", 1], ["worker-1", "sidecar", 2], ["worker-2", "app", 3],
    ["worker-2", "sidecar", 4], ["worker-1", "seed", 5], ["worker-2", "seed", 6]].map(([pod, container, line]) => ({
      namespace: "checkout", pod: String(pod), container: String(container), line: Number(line), text: literal,
      field: `${container === "seed" ? "Init Containers" : "Containers"}/Image`,
    }));
  const shared = ["app", "sidecar", "seed"].map(container => ({ sources: evidence.filter(field => field.container === container) }));
  const groups = [{ id: "g1", namespace: "checkout", controller: "ReplicaSet/worker", pods: pods.map(pod => pod.name) }];
  const status = "Ready=True; app.Ready=True, sidecar.Ready=True, init seed.Ready=False; events=unavailable\n";
  const index = grouped ? pods.map((pod, index) => `P${index + 1} ${pod.name}\n`).join("") +
    "Generated status index (not source quotes):\nP1 P2: " + status :
    pods.map((pod, index) => `P${index + 1} ${bareNames ? "" : "checkout/"}${pod.name}: ${status}`).join("");
  const text = "# Group g1: namespace checkout; ReplicaSet/worker; 2 observed pod(s)\n" +
    index + "Events: unavailable for P1 P2 (section not rendered).\n" +
    "# Exactly equal in every observed pod — g1\n" + (mixed ?
      "# Containers\n@ app[P1:1 P2:3] sidecar[P1:2 P2:4]\n" + literal :
      "# Container app\n@ P1:1 P2:3\n" + literal + "# Container sidecar\n@ P1:2 P2:4\n" + literal) +
    "# Init container seed\n@ P1:5 P2:6\n" + literal;
  return { text, pods, groups, evidence, shared };
}

function hybridFixture(expanded: 1 | 2, mixed = true) {
  const view = fixture(mixed, true, true), bare = expanded === 1 ? 2 : 1;
  const status = /^P1 P2: (.*\n)/mu.exec(view.text)![1]!;
  return { ...view, text: view.text.replace(`P${expanded} worker-${expanded}\n`, `P${expanded} worker-${expanded}: ${status}`)
    .replace(`P1 P2: ${status}`, `P${bare}: ${status}`) };
}

test("visible verifier accepts old and explicit multi-container references with identical ownership", () => {
  for (const mixed of [false, true]) for (const bareNames of [false, true]) {
    const result = verifyVisibleObservations(source, fixture(mixed, bareNames));
    assert.equal(result.observationLines, 6);
    assert.equal(result.witnessOccurrences, 6);
    assert.equal(result.sharedObservationLines, 6);
    assert.equal(result.completeNativeReconstruction, false);
    assert.equal(result.arbitraryNativeOwnershipVerified, false);
  }
});

test("grouped generated statuses preserve every identity, container and event state", () => {
  for (const mixed of [false, true]) {
    const result = verifyVisibleObservations(source, fixture(mixed, true, true));
    assert.equal(result.identityEntries, 2);
    assert.equal(result.observationLines, 6);
    assert.equal(result.sharedObservationLines, 6);
  }
});

test("hybrid indices preserve expanded identities before or after bare identities", () => {
  for (const expanded of [1, 2] as const) for (const mixed of [false, true]) {
    const result = verifyVisibleObservations(source, hybridFixture(expanded, mixed));
    assert.equal(result.identityEntries, 2);
    assert.equal(result.observationLines, 6);
    assert.equal(result.sharedObservationLines, 6);
  }
});

test("hybrid indices require exactly one complete status for each identity before closing", () => {
  for (const expanded of [1, 2] as const) {
    const view = hybridFixture(expanded), bare = expanded === 1 ? 2 : 1;
    const heading = "Generated status index (not source quotes):\n";
    const expandedRow = new RegExp(`^P${expanded} worker-${expanded}: .*\\n`, "mu").exec(view.text)![0];
    const bareRow = `P${bare} worker-${bare}\n`;
    const cohort = new RegExp(`^P${bare}: .*\\n`, "mu").exec(view.text)![0];
    for (const text of [
      view.text.replace(expandedRow, ""),
      view.text.replace(bareRow, ""),
      view.text.replace(expandedRow, expandedRow.repeat(2)),
      view.text.replace(bareRow, bareRow.repeat(2)),
      view.text.replace(cohort, ""),
      view.text.replace(cohort, cohort.repeat(2)),
      view.text.replace(cohort, cohort.replace(`P${bare}:`, `P${expanded} P${bare}:`)),
      view.text.replace(cohort, cohort.replace(`P${bare}:`, "P3:")),
      view.text.replace(heading, ""),
      view.text.replace(heading, heading.repeat(2)),
      view.text.replace(heading + cohort, cohort + heading),
      view.text.replace(expandedRow, "").replace(heading, heading + expandedRow),
      view.text.replace(bareRow, "").replace(heading, heading + bareRow),
      view.text.replace(heading + cohort, heading) + cohort,
      view.text.replace(expandedRow, "") + expandedRow,
      view.text.replace(bareRow, `P${bare} unobserved\n`),
    ]) assert.throws(() => verifyVisibleObservations(source, { ...view, text }));
  }
});

test("hybrid indices reject changed facts on either expanded or grouped statuses", () => {
  const view = hybridFixture(1);
  for (const prefix of ["P1 worker-1: ", "P2: "]) {
    const row = view.text.split("\n").find(line => line.startsWith(prefix))!;
    for (const changed of [
      row.replace("Ready=True;", "Ready=False;"),
      row.replace("app.Ready=True", "app.Ready=Unknown"),
      row.replace("app.Ready=True, ", ""),
      row.replace("init seed.Ready=False", "seed.Ready=False"),
      row.replace("events=unavailable", "events=none"),
    ]) assert.throws(() => verifyVisibleObservations(source, { ...view, text: view.text.replace(row, changed) }));
  }
});

test("grouped indices reject missing, duplicate, unknown or misplaced identities and statuses", () => {
  const view = fixture(true, true, true), heading = "Generated status index (not source quotes):\n";
  const status = /^P1 P2: .*\n/mu.exec(view.text)![0];
  for (const text of [
    view.text.replace("P2 worker-2\n", ""),
    view.text.replace("P2 worker-2\n", "P1 worker-2\n"),
    view.text.replace("P2 worker-2\n", "P2 worker-1\n"),
    view.text.replace("P2 worker-2\n", "P2 worker-other\n"),
    view.text.replace(heading, ""),
    view.text.replace(heading, heading.repeat(2)),
    view.text.replace("P1 P2: ", "P1: "),
    view.text.replace("P1 P2: ", "P1 P2 P2: "),
    view.text.replace("P1 P2: ", "P1 P3: "),
    view.text.replace(status, status.repeat(2)),
    view.text.replace(heading + status, status + heading),
    view.text.replace(heading + status, heading) + status,
    view.text.replace("P2 worker-2\n", "P2 worker-2: " + status.slice("P1 P2: ".length)),
  ]) assert.throws(() => verifyVisibleObservations(source, { ...view, text }));
});

test("both index forms reject changed status facts, incomplete containers and unavailable warnings", () => {
  for (const grouped of [false, true]) {
    const view = fixture(true, true, grouped);
    for (const text of [
      view.text.replace("Ready=True;", "Ready=False;"),
      view.text.replace("app.Ready=True", "app.Ready=Unknown"),
      view.text.replace("app.Ready=True, ", ""),
      view.text.replace("app.Ready=True", "app.Ready=True, app.Ready=True"),
      view.text.replace("init seed.Ready=False", "seed.Ready=False"),
      view.text.replace("events=unavailable", "events=none"),
      view.text.replace("Events: unavailable for P1 P2 (section not rendered).\n", ""),
      view.text.replace("unavailable for P1 P2", "unavailable for P1"),
      view.text.replace("unavailable for P1 P2", "unavailable for P1 P1 P2"),
    ]) assert.throws(() => verifyVisibleObservations(source, { ...view, text }));
  }
});

test("visible groups bind names and statuses to the observed namespace and controller", () => {
  const view = fixture(true, true, true);
  for (const text of [view.text.replace("namespace checkout", "namespace other"),
    view.text.replace("ReplicaSet/worker;", "ReplicaSet/another;"),
    view.text.replace("2 observed pod(s)", "3 observed pod(s)"),
    view.text.replace("# Group g1:", "# Group g2:")]) {
    assert.throws(() => verifyVisibleObservations(source, { ...view, text }));
  }
  assert.throws(() => verifyVisibleObservations(source, { ...view,
    pods: view.pods.map((pod, index) => index ? { ...pod, controller: "ReplicaSet/another" } : pod) }), /controller ownership/);
  assert.throws(() => verifyVisibleObservations(source, { ...view,
    groups: [{ ...view.groups[0]!, pods: ["worker-1", "unobserved"] }] }), /group membership/);
  assert.throws(() => verifyVisibleObservations(source, { ...view,
    groups: [...view.groups, { ...view.groups[0]!, id: "g2" }] }), /groups are incomplete/);
});

test("bare pod names resolve only inside the explicitly rendered namespace", () => {
  const view = fixture(true, true);
  for (const text of [view.text.replace("namespace checkout", "namespace another"),
    view.text.replace("P1 worker-1:", "P1 another/worker-1:"),
    view.text.replace("P1 worker-1:", "P1 worker-2:")]) {
    assert.throws(() => verifyVisibleObservations(source, { ...view, text }));
  }
});

test("readiness shared section keeps the full-group equality requirement", () => {
  const view = fixture(true, true);
  const text = view.text.replace("every observed pod — g1", "every observed pod — g1 / readiness and state");
  assert.equal(verifyVisibleObservations(source, { ...view, text }).sharedObservationLines, 6);
  assert.throws(() => verifyVisibleObservations(source, { ...view,
    text: text.replace("sidecar[P1:2 P2:4]", "sidecar[P1:2]") }), /every observed pod/);
});

test("identical literal bytes cannot conceal a changed container or init-container kind", () => {
  const view = fixture();
  for (const text of [view.text.replace("sidecar[P1:2 P2:4]", "app[P1:2 P2:4]"),
    view.text.replace("# Init container seed", "# Container seed"),
    view.text.replace("# Init container seed", "# Container app")]) {
    assert.throws(() => verifyVisibleObservations(source, { ...view, text }));
  }
});

test("the shared label requires every pod and only independently shared fields", () => {
  const view = fixture();
  const partial = view.text.replace("sidecar[P1:2 P2:4]", "sidecar[P1:2]") +
    "# Differences and observed events — g1\n# Container sidecar\n@ P2:4\n" + literal;
  assert.throws(() => verifyVisibleObservations(source, { ...view, text: partial }), /every observed pod/);
  assert.throws(() => verifyVisibleObservations(source, { ...view, shared: view.shared.slice(0, 2) }), /relabels/);
});

test("mixed references preserve source bytes, multiplicity and source range lengths", () => {
  const view = fixture();
  for (const text of [view.text.replace("image:stable", "image:changed"),
    view.text.replace("sidecar[P1:2 P2:4]", "sidecar[P1:2 P1:2 P2:4]"),
    view.text.replace("app[P1:1 P2:3]", "app[P1:1-2 P2:3]")]) {
    assert.throws(() => verifyVisibleObservations(source, { ...view, text }));
  }
});
