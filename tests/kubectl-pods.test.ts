import assert from "node:assert/strict";
import test from "node:test";
import { parseKubectlPods, prototypeKubectlPods } from "../src/profiles/kubectl-pods.js";

// Authored synthetic grammar controls, never represented as native captures.
function pod(name: string, options: { ready?: boolean; image?: string; owner?: string | null; namespace?: string;
  events?: string | null; sidecarReady?: boolean; init?: boolean; state?: string; node?: string; env?: string } = {}): string {
  const ready = options.ready !== false, owner = options.owner === undefined ? "checkout-123" : options.owner;
  const container = (name: string, isReady: boolean, state: string, image: string) => `  ${name}:
    Container ID:  containerd://id-${name}
    Image:         ${image}
    Image ID:      registry.example/${name}@sha256:digest
    Port:          <none>
    Host Port:     <none>
    Command:
      sleep
      3600
    State:          ${state}
    Ready:          ${isReady ? "True" : "False"}
    Restart Count:  0
    Limits:
      memory:  32Mi
    Requests:
      memory:  32Mi
    Readiness:  exec [test ! -f /tmp/not-ready] delay=0s timeout=1s period=2s successThreshold=1 failureThreshold=3
    Environment:    ${options.env ?? "<none>"}
    Mounts:
      /tmp from data (rw)
`;
  return `Name:             ${name}
Namespace:        ${options.namespace ?? "checkout"}
Priority:         0
Service Account:  default
Node:             ${options.node ?? "worker/10.0.0.1"}
Start Time:       Sat, 05 Dec 2026 12:00:00 +0000
Labels:           app=checkout
                  pod-template-hash=123
Annotations:      <none>
Status:           Running
IP:               10.1.0.2
IPs:
  IP:           10.1.0.2
${owner ? `Controlled By:  ReplicaSet/${owner}\n` : ""}${options.init ? `Init Containers:\n${container("setup", true, "Terminated\n      Reason:       Completed\n      Exit Code:    0", "busybox:1.37.0")}` : ""}Containers:
${container("app", ready, options.state ?? "Running\n      Started:      Sat, 05 Dec 2026 12:00:01 +0000", options.image ?? "busybox:1.37.0")}${container("sidecar", options.sidecarReady !== false, "Running\n      Started:      Sat, 05 Dec 2026 12:00:01 +0000", "busybox:1.37.0")}Conditions:
  Type              Status
  Initialized       True
  Ready             ${ready && options.sidecarReady !== false ? "True" : "False"}
  ContainersReady   ${ready && options.sidecarReady !== false ? "True" : "False"}
  PodScheduled      True
Volumes:
  data:
    Type:       EmptyDir (a temporary directory that shares a pod's lifetime)
    Medium:
    SizeLimit:  <unset>
QoS Class:       Burstable
Node-Selectors:  <none>
Tolerations:     node.kubernetes.io/not-ready:NoExecute op=Exists for 300s
${options.events === null ? "" : options.events ?? "Events:         <none>\n"}`;
}

function capture(...pods: string[]): string { return pods.join("\n\n"); }
const warning = (message: string) => `Events:
  Type     Reason     Age                From     Message
  ----     ------     ----               ----     -------
  Warning  Unhealthy  14s (x3 over 18s)  kubelet  ${message}
`;

test("compares replicas with literal source ownership and current readiness", () => {
  const raw = capture(pod("checkout-good"), pod("checkout-pull", { ready: false,
    image: "registry.invalid/no-image", state: "Waiting\n      Reason:       ImagePullBackOff",
    events: warning("Failed to pull image registry.invalid/no-image") }),
  pod("checkout-probe", { ready: false, events: warning("spec.containers{app}: Readiness probe failed") }));
  const view = prototypeKubectlPods(raw)!;
  assert.ok(view);
  assert.equal(view.groups.length, 1);
  assert.deepEqual(view.pods.map(item => item.ready), ["True", "False", "False"]);
  assert.equal(view.evidence.find(item => item.pod === "checkout-pull" && item.field === "Events/row")?.container, null);
  assert.equal(view.evidence.find(item => item.pod === "checkout-probe" && item.field === "Events/row")?.container, "app");
  for (const evidence of view.evidence) {
    assert.equal(raw.slice(...evidence.span), evidence.text);
    assert.equal(raw.slice(0, evidence.span[0]).split("\n").length, evidence.line);
  }
  assert.match(view.text, /checkout-probe: Ready=False/u);
  assert.match(view.text, /Reason:       ImagePullBackOff/u);
  assert.match(view.text, /14s \(x3 over 18s\)  kubelet/u);
});

test("shares only exact complete fields inside the same compatible ReplicaSet", () => {
  const view = prototypeKubectlPods(capture(pod("a"), pod("b", { image: "changed:tag" }), pod("c", { owner: "checkout-new" })))!;
  assert.equal(view.groups.length, 2);
  assert.ok(!view.shared.some(field => field.container === "app" && field.field === "Containers/Image"));
  assert.ok(view.shared.some(field => field.container === "sidecar" && field.field === "Containers/Image"));
  for (const field of view.shared) assert.ok(field.sources.every(source => source.text === field.text));
  assert.match(view.text, /Image:         changed:tag/u);
  const isolated = prototypeKubectlPods(capture(pod("a"), pod("b"), pod("missing", { owner: null })))!;
  assert.equal(isolated.groups[1]!.controller, null);
  assert.deepEqual(isolated.groups[1]!.pods, ["missing"]);
});

test("missing Events stays unavailable; old warnings do not change readiness", () => {
  const view = prototypeKubectlPods(capture(pod("a", { events: null }), pod("b", { events: warning("Old readiness failure") }), pod("c")))!;
  assert.deepEqual(view.pods.map(item => item.events), ["unavailable", "present", "none"]);
  assert.deepEqual(view.pods.map(item => item.ready), ["True", "True", "True"]);
  assert.match(view.text, /Events: unavailable/u);
  assert.match(view.text, /Old readiness failure/u);
});

test("separates same named fields across app, sidecar and init containers", () => {
  const view = prototypeKubectlPods(capture(pod("a", { init: true }), pod("b", { init: true, sidecarReady: false })))!;
  assert.equal(view.pods[1]!.containers.find(item => item.name === "app")!.ready, "True");
  assert.equal(view.pods[1]!.containers.find(item => item.name === "sidecar")!.ready, "False");
  assert.ok(view.evidence.some(item => item.container === "setup" && item.field === "Init Containers/State" && item.text.includes("Exit Code:    0")));
  assert.ok(!view.shared.some(item => item.container === "sidecar" && item.field === "Containers/Ready"));
});

test("keeps multiline values and UTF-16 ranges without rewriting", () => {
  const raw = capture(pod("a", { env: "\n      MESSAGE:  café 🐈\n      MODE:     review" }), pod("b", { env: "\n      MESSAGE:  café 🐈\n      MODE:     review" }));
  const view = prototypeKubectlPods(raw)!;
  assert.ok(view);
  assert.ok(view.shared.some(item => item.text.includes("café 🐈")));
  for (const item of view.evidence) assert.equal(raw.slice(...item.span), item.text);
  assert.equal(view.inputBytes, Buffer.byteLength(raw));
});

test("retains last termination and repeated but distinct warnings", () => {
  const events = warning("Readiness probe failed") + "  Warning  Unhealthy  5s (x2 over 9s)    kubelet  Readiness probe failed again\n";
  const one = pod("a", { events }).replace("    Ready:          True", "    Last State:     Terminated\n      Reason:       OOMKilled\n      Exit Code:    137\n    Ready:          True");
  const view = prototypeKubectlPods(capture(one, pod("b")))!;
  assert.ok(view);
  assert.equal(view.evidence.filter(item => item.field === "Events/row").length, 2);
  assert.match(view.text, /OOMKilled/u);
  assert.match(view.text, /Readiness probe failed again/u);
});

test("fails open for unsupported, incomplete, hostile or misleading boundaries", () => {
  const raw = capture(pod("a"), pod("b"));
  const cases = ["", pod("a"), raw.slice(0, -1), raw.replace("Priority:         0", "Unexpected:       0"),
    raw.replace("Annotations:      <none>", "Annotations:      fake: ok\nStatus:           Pending"),
    raw.replace("      3600", "    Ready:          False"), raw.replace("Ready:          True", "Ready:          Maybe"),
    raw.replace("Name:             b", "Name:             a"), raw.replace("\n\nName:", "\nName:"),
    raw.replace("busybox:1.37.0", "busybox:\u001b[2J"), raw.replace("busybox:1.37.0", "busybox:\u202e"),
    raw.replace("busybox:1.37.0", "busybox:\ud800")];
  for (const value of cases) assert.equal(prototypeKubectlPods(value), undefined);
});

test("does not group labels, controllers, namespaces or container identities by prefix", () => {
  assert.equal(prototypeKubectlPods(capture(pod("a", { owner: "checkout-111" }), pod("b", { owner: "checkout-222" }))), undefined);
  assert.equal(prototypeKubectlPods(capture(pod("a", { owner: null }), pod("b", { owner: null }))), undefined);
  assert.equal(prototypeKubectlPods(capture(pod("a"), pod("b", { namespace: "different" }))), undefined);
  assert.equal(prototypeKubectlPods(capture(pod("a"), pod("b").replace("app=checkout", "app=other"))), undefined);
  assert.equal(prototypeKubectlPods(capture(pod("a"), pod("b").replace("  sidecar:", "  another:"))), undefined);
});

test("missing readiness remains unknown instead of inferring it from Running", () => {
  const raw = capture(pod("a"), pod("b").replace("  Ready             True\n", ""));
  assert.equal(parseKubectlPods(raw)![1]!.ready, "Unknown");
});
