import assert from "node:assert/strict";
import test from "node:test";
import { verifyVisibleObservations } from "../scripts/kubectl-pods-observations.mjs";

// Authored excerpts for the visible-view verifier, not native parser fixtures.
const literal = "    Image:         image:stable\n";
const source = literal.repeat(6);
function fixture(mixed = true, bareNames = false) {
  const pods = ["worker-1", "worker-2"].map(name => ({ name, namespace: "checkout", ready: "True", events: "unavailable",
    containers: [{ kind: "Containers", name: "app", ready: "True" },
      { kind: "Containers", name: "sidecar", ready: "True" }, { kind: "Init Containers", name: "seed", ready: "False" }] }));
  const evidence = [["worker-1", "app", 1], ["worker-1", "sidecar", 2], ["worker-2", "app", 3],
    ["worker-2", "sidecar", 4], ["worker-1", "seed", 5], ["worker-2", "seed", 6]].map(([pod, container, line]) => ({
      namespace: "checkout", pod: String(pod), container: String(container), line: Number(line), text: literal,
      field: `${container === "seed" ? "Init Containers" : "Containers"}/Image`,
    }));
  const shared = ["app", "sidecar", "seed"].map(container => ({ sources: evidence.filter(field => field.container === container) }));
  const text = "# Group g1: namespace checkout; ReplicaSet/worker; 2 observed pod(s)\n" +
    pods.map((pod, index) => `P${index + 1} ${bareNames ? "" : "checkout/"}${pod.name}: Ready=True; app.Ready=True, sidecar.Ready=True, init seed.Ready=False; events=unavailable\n`).join("") +
    "# Exactly equal in every observed pod — g1\n" + (mixed ?
      "# Containers\n@ app[P1:1 P2:3] sidecar[P1:2 P2:4]\n" + literal :
      "# Container app\n@ P1:1 P2:3\n" + literal + "# Container sidecar\n@ P1:2 P2:4\n" + literal) +
    "# Init container seed\n@ P1:5 P2:6\n" + literal;
  return { text, pods, evidence, shared };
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
