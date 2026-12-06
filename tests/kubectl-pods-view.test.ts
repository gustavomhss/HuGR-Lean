import assert from "node:assert/strict";
import test from "node:test";
import { verifyVisibleObservations } from "../scripts/kubectl-pods-observations.mjs";
import { lines } from "../src/core/lines.js";
import { prototypeKubectlPods, type KubectlPodsPrototype } from "../src/profiles/kubectl-pods.js";

// Authored layout fixtures. Real native captures remain outside the repository.
function events(messages: string[]): string {
  const rows = [["Type", "Reason", "Age", "From", "Message"], ["----", "------", "----", "----", "-------"],
    ...messages.map(message => ["Warning", "Unhealthy", "4s (x2 over 8s)", "kubelet", message])];
  const widths = [0, 1, 2, 3].map(column => Math.max(...rows.map(row => row[column]!.length)) + 2);
  return "Events:\n" + rows.map(row => "  " + row.map((cell, column) => column < 4 ? cell.padEnd(widths[column]!) : cell).join("") + "\n").join("");
}

function pod(index: number, owner = "worker-old", messages: string[] = ["spec.containers{app}: Readiness probe failed"]): string {
  const container = (name: string) => `  ${name}:
    Container ID:  containerd://unique-${index}-${name}
    Image:         image:stable
    Image ID:      image@sha256:shared
    Command:
      sleep
      3600
    State:          Running
      Started:      Sat, 05 Dec 2026 17:18:${String(10 + index).padStart(2, "0")} +0000
    Ready:          ${index === 1 && name === "app" ? "False" : "True"}
    Restart Count:  0
    Environment:    <none>
    Mounts:
      /var/run/secrets/kubernetes.io/serviceaccount from kube-api-access-${index} (ro)
`;
  return `Name:             worker-${index}
Namespace:        checkout
Priority:         0
Node:             ${index % 2 ? "node-a" : "node-b"}/10.0.0.1
Labels:           app=worker
Annotations:      <none>
Status:           Running
Controlled By:    ReplicaSet/${owner}
Containers:
${container("app")}${container("observer")}Conditions:
  Type               Status
  Initialized        True
  Ready              ${index === 1 ? "False" : "True"}
  ContainersReady    ${index === 1 ? "False" : "True"}
  PodScheduled       True
Volumes:
  kube-api-access-${index}:
    Type:                    Projected (a volume that contains injected data from multiple sources)
    TokenExpirationSeconds:  3607
    ConfigMapName:           kube-root-ca.crt
    ConfigMapOptional:       <nil>
    DownwardAPI:             true
QoS Class:       BestEffort
Node-Selectors:  <none>
Tolerations:     node.kubernetes.io/not-ready:NoExecute op=Exists for 300s
${events(messages)}`;
}

const join = (...pods: string[]): string => pods.join("\n\n");
const identities = new Set(["Name", "Namespace", "Controlled By"]);
const add = (map: Map<string, number>, key: string) => map.set(key, (map.get(key) ?? 0) + 1);

/** Independent text decoder: verifies every displayed witness against the raw
 * original and reconstructs the complete multiset of parsed observation lines.
 * It intentionally does not claim reconstruction of the whole native document. */
function observations(source: string, view: KubectlPodsPrototype): Map<string, number> {
  const original = lines(source), displayed = view.text.match(/[^\n]*\n/gu)!;
  const result = new Map<string, number>(), podNames = new Map<string, string>();
  let container: string | null = null, mixedContainers = false, namespace: string | undefined, statusCohorts = false;
  for (let index = 0; index < displayed.length; index++) {
    const row = displayed[index]!;
    if (row.startsWith("# Group ")) {
      podNames.clear(); statusCohorts = false; namespace = /^# Group g\d+: namespace ([^;]+);/u.exec(row)?.[1];
      assert.ok(namespace);
    }
    if (row === "Generated status index (not source quotes):\n") { statusCohorts = true; continue; }
    const name = statusCohorts ? null : /^(P\d+) ([^:\s]+)(?:: Ready=|\n)/u.exec(row);
    if (name) { podNames.set(name[1]!, `${namespace}/${name[2]!}`); continue; }
    const subject = /^# (?:Init container|Container) ([^ /\n]+)/u.exec(row);
    const event = /^# Events; container ([^\n]+)/u.exec(row);
    if (row.startsWith("# ")) mixedContainers = /^# Containers(?: \/ [^\n]+)?\n$/u.test(row);
    if (subject) container = subject[1]!;
    else if (event) container = event[1] === "unknown" ? null : event[1]!;
    else if (row.startsWith("# Pod")) container = null;
    const marker = /^@ ((?:P\d+:\d+(?:-\d+)? ?)+)\n$/u.exec(row);
    const mixed: RegExpExecArray | null = mixedContainers ? /^@ ([^\n]+)\n$/u.exec(row) : null;
    if (!marker && !mixed) continue;
    const references: { container: string | null; value: string }[] = [];
    if (mixed) {
      const groups: RegExpExecArray[] = [...mixed[1]!.matchAll(/([a-z0-9.-]+)\[((?:P\d+:\d+(?:-\d+)? ?)+)\]/gu)];
      assert.equal(groups.map(group => group[0]).join(" "), mixed[1], "Invalid container-qualified witness syntax");
      for (const group of groups) {
        for (const value of group[2]!.split(" ")) references.push({ container: group[1]!, value });
      }
    } else for (const value of marker![1]!.split(" ")) references.push({ container, value });
    const body: string[] = [];
    while (index + 1 < displayed.length && !/^[@#] /u.test(displayed[index + 1]!)) body.push(displayed[++index]!);
    assert.ok(body.length, "Empty literal source block");
    for (const reference of references) {
      const parsed = /^(P\d+):(\d+)(?:-(\d+))?$/u.exec(reference.value)!;
      const name = podNames.get(parsed[1]!);
      assert.ok(name, "A source occurrence references an unknown pod");
      const first = Number(parsed[2]), last = Number(parsed[3] ?? parsed[2]);
      assert.equal(last - first + 1, body.length, "Range length differs from literal block");
      for (const [offset, literal] of body.entries()) {
        const number = first + offset, line = original[number - 1];
        assert.ok(line, "Source reference is outside original");
        assert.equal(literal, source.slice(...line.span), "Displayed literal changed original bytes");
        add(result, JSON.stringify([name, reference.container, number, literal]));
      }
    }
  }
  return result;
}

function checkObservationMultiset(source: string, view: KubectlPodsPrototype): void {
  assert.equal(verifyVisibleObservations(source, view).status, "verified");
  const expected = new Map<string, number>();
  for (const evidence of view.evidence) {
    if (identities.has(evidence.field)) continue;
    for (const [offset, literal] of evidence.text.match(/[^\n]*\n/gu)!.entries()) {
      add(expected, JSON.stringify([`${evidence.namespace}/${evidence.pod}`, evidence.container, evidence.line + offset, literal]));
    }
  }
  assert.deepEqual([...observations(source, view)].sort(), [...expected].sort(),
    "The view must reconstruct every observation occurrence exactly once, with its original ownership");
}

test("layout reconstruction preserves every field and event occurrence with original ownership", () => {
  const duplicate = "spec.containers{app}: Readiness probe failed";
  const source = join(...Array.from({ length: 12 }, (_, index) => pod(index + 1, "worker-old", index === 0 ?
    [duplicate, duplicate, "Readiness failed without explicit container", "spec.containers{observer}: Previous failure"] : [duplicate])));
  const view = prototypeKubectlPods(source)!;
  assert.ok(view);
  checkObservationMultiset(source, view);
  assert.match(view.text, /Controlled capture only; native text does not authenticate pod boundaries\./u);
  assert.match(view.text, /# Pod \/ Volumes/u);
  assert.equal(view.evidence.filter(evidence => evidence.pod === "worker-1" && evidence.field === "Events/row").length, 4);
  assert.ok(view.text.indexOf("P12 worker-12\n") < view.text.indexOf("# Readiness"), "Full pod index precedes original readiness evidence");
  assert.match(view.text, /Index is generated; quote only original blocks below @ references\./u);
  assert.doesNotMatch(view.text, /^P\d+ checkout\//mu);
});

test("groups repeated navigation states without altering literal evidence or event availability", () => {
  const source = join(...Array.from({ length: 12 }, (_, index) => {
    let value = pod(index + 1);
    if (index === 2 || index === 3) value = value.replace("  Ready              True\n", "");
    if (index === 4 || index === 5) value = value.replace(/Events:\n[\s\S]*$/u, "");
    if (index === 6 || index === 7) value = value.replace(/Events:\n[\s\S]*$/u, "Events: <none>\n");
    return value;
  }));
  const view = prototypeKubectlPods(source)!;
  checkObservationMultiset(source, view);
  assert.match(view.text, /Generated status index \(not source quotes\):\n/u);
  for (const index of [3, 4]) assert.match(view.text,
    new RegExp(`^P${index} worker-${index}: Ready=Unknown; app.Ready=True, observer.Ready=True; events=present$`, "mu"));
  assert.match(view.text, /^P5 P6: Ready=True; app.Ready=True, observer.Ready=True; events=unavailable$/mu);
  assert.match(view.text, /^P7 P8: Ready=True; app.Ready=True, observer.Ready=True; events=none$/mu);
  assert.match(view.text, /^Events: unavailable for P5 P6 \(section not rendered\)\.$/mu);
  assert.equal(view.outputBytes, Buffer.byteLength(view.text));
});

test("every equally unready replica retains its full identity beside current readiness", () => {
  const source = join(...Array.from({ length: 12 }, (_, index) => {
    const value = pod(index + 1);
    return index === 1 ? value.replace("    Ready:          True", "    Ready:          False")
      .replace("  Ready              True", "  Ready              False")
      .replace("  ContainersReady    True", "  ContainersReady    False") : value;
  }));
  const view = prototypeKubectlPods(source)!;
  checkObservationMultiset(source, view);
  for (const index of [1, 2]) assert.match(view.text,
    new RegExp(`^P${index} worker-${index}: Ready=False; app.Ready=False, observer.Ready=True; events=present$`, "mu"));
  assert.doesNotMatch(view.text, /^P1 P2: /mu);
  assert.match(view.text, /^P3 P4 P5 P6 P7 P8 P9 P10 P11 P12: Ready=True;/mu);
  const ready = view.evidence.find(field => field.pod === "worker-1" && field.field === "Containers/Ready" && field.container === "app")!;
  assert.equal(view.text.split(ready.text).length - 1, 1, "The equal original readiness field still appears once");
});

test("container-only false or unknown readiness retains a complete individual pod row", () => {
  const init = "Init Containers:\n  setup:\n    Image:         image:stable\n    Ready:          False\n";
  const source = join(...Array.from({ length: 12 }, (_, index) => {
    let value = pod(index + 1);
    if (index === 1) value = value.replace("    Ready:          True\n", "");
    if (index === 2) value = value.replace("    Ready:          True", "    Ready:          False");
    // Keep the same container identities so this remains one comparison group.
    return value.replace("Containers:\n", (index === 3 ? init : init.replace("False", "True")) + "Containers:\n");
  }));
  const view = prototypeKubectlPods(source)!;
  checkObservationMultiset(source, view);
  assert.match(view.text, /^P2 worker-2: Ready=True; init setup.Ready=True, app.Ready=Unknown, observer.Ready=True;/mu);
  assert.match(view.text, /^P3 worker-3: Ready=True; init setup.Ready=True, app.Ready=False, observer.Ready=True;/mu);
  assert.match(view.text, /^P4 worker-4: Ready=True; init setup.Ready=False, app.Ready=True, observer.Ready=True;/mu);
  assert.match(view.text, /^P5 P6 P7 P8 P9 P10 P11 P12: Ready=True;/mu);
});

test("retains the expanded index when distinct statuses make grouping larger", () => {
  const source = join(pod(1), pod(2)), view = prototypeKubectlPods(source)!;
  checkObservationMultiset(source, view);
  assert.doesNotMatch(view.text, /Generated status index/u);
  assert.match(view.text, /^P1 worker-1: Ready=False; app.Ready=False, observer.Ready=True; events=present$/mu);
  assert.match(view.text, /^P2 worker-2: Ready=True; app.Ready=True, observer.Ready=True; events=present$/mu);
  const expanded = /^P\d+ [^\n]+\n/gmu;
  const grouped = "P1 worker-1\nP2 worker-2\nGenerated status index (not source quotes):\n" +
    view.text.match(expanded)!.map(row => row.replace(/^(P\d+) [^:]+:/u, "$1:")).join("");
  const alternative = view.text.replace(/(?:^P\d+ [^\n]+\n)+/mu, grouped);
  assert.ok(Buffer.byteLength(alternative) > view.outputBytes, "The complete grouped view would be larger");
});

test("original shared readiness precedes events once with all pod witnesses", () => {
  const second = pod(2).replace("    Ready:          True", "    Ready:          False")
    .replace("  Ready              True", "  Ready              False")
    .replace("  ContainersReady    True", "  ContainersReady    False");
  const source = join(pod(1), second), view = prototypeKubectlPods(source)!;
  checkObservationMultiset(source, view);
  const firstEvent = view.text.indexOf("# Events; container");
  const condition = view.shared.find(field => field.field === "Conditions")!;
  const readiness = view.shared.find(field => field.field === "Containers/Ready" && field.container === "app")!;
  assert.ok(condition && readiness && firstEvent > 0);
  for (const field of [condition, readiness]) {
    const position = view.text.indexOf(field.text);
    assert.ok(position >= 0 && position < firstEvent, "Shared current evidence must precede historical events");
    assert.equal(view.text.split(field.text).length - 1, 1, "Original shared evidence is printed once");
    assert.deepEqual(field.sources.map(row => row.pod), ["worker-1", "worker-2"]);
  }
  assert.match(view.text, /# Exactly equal in every observed pod — g1\n# Pod\n@ P1:/u);
});

test("differing readiness and last termination retain source evidence before events", () => {
  const terminated = pod(1).replace("    Ready:          False", "    Last State:     Terminated\n      Reason:       Error\n      Exit Code:    1\n    Ready:          False");
  const source = join(terminated, pod(2)), view = prototypeKubectlPods(source)!;
  checkObservationMultiset(source, view);
  const firstEvent = view.text.indexOf("# Events; container");
  for (const field of view.evidence.filter(field => field.field === "Containers/Last State" || field.field === "Containers/Ready")) {
    assert.ok(view.text.indexOf(field.text) < firstEvent);
  }
  assert.match(view.text, /Last State:     Terminated\n      Reason:       Error\n      Exit Code:    1/u);
});

test("never relabels a partial cohort as shared or mixes same names across ReplicaSets", () => {
  const source = join(pod(1), pod(2), pod(3), pod(4, "worker-new"), pod(5, "worker-new"));
  const view = prototypeKubectlPods(source)!;
  checkObservationMultiset(source, view);
  assert.equal(view.groups.length, 2);
  for (const shared of view.shared) {
    const group = view.groups.find(group => group.id === shared.group)!;
    assert.deepEqual(shared.sources.map(source => source.pod).sort(), [...group.pods].sort());
    assert.ok(shared.sources.every(source => source.text === shared.text));
  }
  assert.ok(!view.shared.some(field => field.group === "g1" && field.container === "app" && field.field === "Containers/Ready"));
});

test("factoring preserves CRLF, all event variants and repeated distinct observations", () => {
  const source = join(pod(1, "worker-old", ["spec.containers{app}: Readiness failed"]),
    pod(2, "worker-old", ["spec.containers{app}: Readiness failed later"]))
    .replace("4s (x2 over 8s)", "7s (x3 over 9s)").replaceAll("\n", "\r\n");
  const view = prototypeKubectlPods(source)!;
  checkObservationMultiset(source, view);
  assert.equal(view.evidence.filter(evidence => evidence.field === "Events/row").length, 2);
});

test("unknown events and malformed or one-pod inputs retain the conservative boundary", () => {
  const without = pod(1).replace(/Events:\n[\s\S]*$/u, "");
  const source = join(without, pod(2));
  const view = prototypeKubectlPods(source)!;
  checkObservationMultiset(source, view);
  assert.equal(view.pods[0]!.events, "unavailable");
  assert.match(view.text, /Events: unavailable for P1/u);
  assert.equal(prototypeKubectlPods(pod(1)), undefined);
  assert.equal(prototypeKubectlPods(source.replace("    Ready:          False", "    Ready:          Unexpected")), undefined);
});

test("equal regular-container blocks retain each owner when native container order differs", () => {
  let reversed = pod(2);
  const app = reversed.indexOf("  app:\n"), observer = reversed.indexOf("  observer:\n"), end = reversed.indexOf("Conditions:\n");
  reversed = reversed.slice(0, app) + reversed.slice(observer, end) + reversed.slice(app, observer) + reversed.slice(end);
  const source = join(pod(1), reversed, pod(3));
  const view = prototypeKubectlPods(source)!;
  checkObservationMultiset(source, view);
  assert.match(view.text, /^# Containers\n@ app\[P1:/mu);
  assert.match(view.text, / observer\[P1:/u);
  const reassigned = { ...view, text: view.text.replace("@ app[", "@ fabricated[") };
  assert.throws(() => checkObservationMultiset(source, reassigned), /container identity|observation occurrence/u);
});

test("partial cohorts and multiline container values keep every occurrence and sharedness", () => {
  const environment = "    Environment:\n      MODE:    review\n      MESSAGE: a deliberately long native value repeated without editing its characters\n";
  const first = pod(1).replaceAll("    Environment:    <none>\n", environment);
  const second = pod(2).replaceAll("    Environment:    <none>\n", environment)
    .replace("    Image ID:      image@sha256:shared", "    Image ID:      image@sha256:different");
  const source = join(first, second, pod(3).replaceAll("    Environment:    <none>\n", environment));
  const view = prototypeKubectlPods(source)!;
  checkObservationMultiset(source, view);
  assert.ok(!view.shared.some(field => field.container === "app" && field.field === "Containers/Image ID"));
  assert.ok(view.shared.some(field => field.container === "observer" && field.field === "Containers/Image ID"));
  assert.match(view.text, /image@sha256:different/u);
});

test("container factoring never crosses an init-container or event boundary", () => {
  const init = `Init Containers:
  setup:
    Image:         image:stable
    Image ID:      image@sha256:shared
    Command:
      sleep
      3600
    State:          Terminated
      Reason:       Completed
      Exit Code:    0
    Ready:          True
    Restart Count:  0
    Environment:    <none>
`;
  const source = join(pod(1).replace("Containers:\n", init + "Containers:\n"),
    pod(2).replace("Containers:\n", init + "Containers:\n"));
  const view = prototypeKubectlPods(source)!;
  checkObservationMultiset(source, view);
  assert.doesNotMatch(view.text, /^@ .*setup\[/mu);
  assert.match(view.text, /^# Init container setup$/mu);
  assert.match(view.text, /^# Events; container app$/mu);
});
