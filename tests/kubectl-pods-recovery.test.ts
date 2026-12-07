import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { prototypeKubectlPods } from "../src/profiles/kubectl-pods.js";
import { prototypeKubectlPodsWithRecovery } from "../src/profiles/kubectl-pods-recovery.js";
import { decodeKubectlPodsRecovery, kubectlPodsRecoveryInstruction, kubectlPodsRecoveryLimit } from "../src/profiles/kubectl-pods-recovery-decode.js";

// Authored benign format controls, not represented as native captures.
function pod(index: number, namespace = "checkout", owner = "worker-old"): string {
  const container = (name: string) => `  ${name}:
    Container ID:  containerd://id-${index}-${name}
    Image:         busybox:1.37.0
    Image ID:      registry.example/busybox@sha256:shared
    Port:          <none>
    Host Port:     <none>
    Command:
      sleep
      3600
    State:          Running
      Started:      Sat, 05 Dec 2026 17:18:10 +0000
    Ready:          ${index === 1 && name === "app" ? "False" : "True"}
    Restart Count:  0
    Limits:
      memory:  32Mi
    Requests:
      memory:  32Mi
    Readiness:  exec [test ! -f /tmp/not-ready] delay=0s timeout=1s period=2s successThreshold=1 failureThreshold=3
    Environment:
      MESSAGE:  café 🐈
      MODE:     review
    Mounts:
      /tmp from data (rw)
`;
  return `Name:             pod-${index}
Namespace:        ${namespace}
Priority:         0
Service Account:  default
Node:             worker/10.0.0.1
Labels:           app=worker
Annotations:      <none>
Status:           Running
IP:               10.1.0.${index}
IPs:
  IP:           10.1.0.${index}
Controlled By:    ReplicaSet/${owner}
Init Containers:
  setup:
    Image:         busybox:1.37.0
    State:          Terminated
      Reason:       Completed
      Exit Code:    0
    Ready:          True
    Restart Count:  0
Containers:
${container("app")}${container("observer")}Conditions:
  Type               Status
  Initialized        True
  Ready              ${index === 1 ? "False" : "True"}
  ContainersReady    ${index === 1 ? "False" : "True"}
  PodScheduled       True
Volumes:
  data:
    Type:       EmptyDir (a temporary directory that shares a pod's lifetime)
    Medium:
    SizeLimit:  <unset>
QoS Class:       Burstable
Node-Selectors:  <none>
Tolerations:     node.kubernetes.io/not-ready:NoExecute op=Exists for 300s
Events:         <none>
`;
}

const source = Array.from({ length: 12 }, (_, index) => pod(index + 1)).join("\n\n");
const captured = () => {
  const result = prototypeKubectlPodsWithRecovery(source);
  assert.ok(result);
  return result;
};
const replaceMetadata = (document: string, edit: (lines: string, bytes: string, hash: string) => string): string =>
  document.replace(/^# Recovery v1 (\d+) (\d+) ([a-f0-9]{64})$/mu, (_, lines: string, bytes: string, hash: string) => edit(lines, bytes, hash));

test("self-contained pod recovery retains the unchanged view and every original byte", () => {
  const view = captured();
  assert.ok(view.text.startsWith(prototypeKubectlPods(source)!.text));
  assert.equal(view.selfContained, true);
  assert.equal(view.originalSha256, createHash("sha256").update(source).digest("hex"));
  assert.equal(view.inputBytes, Buffer.byteLength(source, "utf8"));
  assert.equal(view.outputBytes, Buffer.byteLength(view.text, "utf8"));
  assert.ok(view.outputBytes < view.inputBytes);
  assert.ok(view.text.includes(kubectlPodsRecoveryInstruction));
  assert.deepEqual(Buffer.from(decodeKubectlPodsRecovery(view.text)!), Buffer.from(source));
  assert.match(view.text, /^@ [0-9 ]+\nName:             pod-1$/mu);
  assert.match(view.text, /^@ [0-9 ]+\nInit Containers:$/mu);
});

test("self-contained recovery preserves CRLF and Unicode without normalizing bytes", () => {
  const original = source.replaceAll("\n", "\r\n");
  const view = prototypeKubectlPodsWithRecovery(original);
  assert.ok(view);
  assert.ok(view.text.includes("café 🐈\r\n"));
  assert.deepEqual(Buffer.from(decodeKubectlPodsRecovery(view.text)!), Buffer.from(original));
  assert.notEqual(Buffer.byteLength(original), original.length);
});

test("recovery uses global lines despite repeated P numbers and names across groups", () => {
  const original = ["checkout", "billing"].flatMap(namespace =>
    Array.from({ length: 6 }, (_, index) => pod(index + 1, namespace))).join("\n\n");
  const view = prototypeKubectlPodsWithRecovery(original);
  assert.ok(view);
  assert.equal(view.groups.length, 2);
  assert.equal((view.text.match(/^P1 pod-1:/gmu) ?? []).length, 2);
  assert.equal(decodeKubectlPodsRecovery(view.text), original);
});

test("recovery wrapper refuses unsupported, oversize and nonshrinking inputs", () => {
  for (const input of ["", "not a pod description\n", pod(1), source.slice(0, -1), "x".repeat(kubectlPodsRecoveryLimit + 1)]) {
    assert.equal(prototypeKubectlPodsWithRecovery(input), undefined);
  }
  const minimal = (name: string) => `Name: ${name}\nNamespace: checkout\nLabels: app=worker\nStatus: Running\nControlled By: ReplicaSet/worker\nContainers:\n  app:\n    Image: x\nQoS Class: BestEffort\nTolerations: <none>\n`;
  const small = minimal("one") + "\n\n" + minimal("two");
  assert.ok(prototypeKubectlPods(small));
  assert.equal(prototypeKubectlPodsWithRecovery(small), undefined);
});

test("recovery rejects incomplete documents, unknown versions and extraneous footer text", () => {
  const { text } = captured();
  const footer = text.indexOf(kubectlPodsRecoveryInstruction);
  const cases = [text.slice(0, -1), text.slice(0, footer), text.replace("# Recovery v1 ", "# Recovery v2 "),
    text + "unexpected footer\n", text + kubectlPodsRecoveryInstruction,
    text.replace(kubectlPodsRecoveryInstruction, "# Recover: another command\n")];
  for (const document of cases) assert.equal(decodeKubectlPodsRecovery(document), undefined);
});

test("recovery rejects missing original lines and duplicate or conflicting occurrences", () => {
  const { text } = captured();
  const footer = text.indexOf("# Recovery v1 ");
  const firstGap = text.indexOf("@ ", footer);
  const afterMarker = text.indexOf("\n", firstGap) + 1;
  const afterLiteral = text.indexOf("\n", afterMarker) + 1;
  assert.equal(decodeKubectlPodsRecovery(text.slice(0, firstGap) + text.slice(afterLiteral)), undefined);
  assert.equal(decodeKubectlPodsRecovery(text + text.slice(firstGap, afterLiteral)), undefined);
  const firstReference = /P\d+:(\d+)(?:-(\d+))?/u.exec(text)!;
  assert.ok(firstReference);
  assert.equal(decodeKubectlPodsRecovery(text.replace(firstReference[0], `${firstReference[0]} ${firstReference[0]}`)), undefined);
  const conflict = text.slice(0, firstGap) + `@ ${firstReference[1]}\n` + text.slice(afterMarker);
  assert.equal(decodeKubectlPodsRecovery(conflict), undefined);
});

test("recovery rejects zero, reversed, unsafe and out-of-bounds line ranges", () => {
  const { text } = captured();
  const occurrence = /P\d+:(\d+)(?:-(\d+))?/u.exec(text)!;
  for (const replacement of ["P1:0", "P1:2-1", "P1:1-9999999", "P1:9007199254740993", "P1:1-2"]) {
    assert.equal(decodeKubectlPodsRecovery(text.replace(occurrence[0], replacement)), undefined, replacement);
  }
  const footer = text.indexOf("# Recovery v1 "), gap = text.indexOf("@ ", footer), end = text.indexOf("\n", gap);
  for (const invalid of ["0", "-1", "9007199254740993", "9999999", "2 1", "1 1"]) {
    assert.equal(decodeKubectlPodsRecovery(text.slice(0, gap) + `@ ${invalid}` + text.slice(end)), undefined, invalid);
  }
});

test("recovery rejects altered literal bytes and SHA-256", () => {
  const { text } = captured();
  // Same-length replacement: byte counts still agree, but the original digest
  // must prevent a changed shared literal from becoming a valid reconstruction.
  assert.equal(decodeKubectlPodsRecovery(text.replace("busybox:1.37.0", "busybox:1.37.1")), undefined);
  const changedDigest = replaceMetadata(text, (lines, bytes, hash) =>
    `# Recovery v1 ${lines} ${bytes} ${hash[0] === "0" ? "1" : "0"}${hash.slice(1)}`);
  assert.equal(decodeKubectlPodsRecovery(changedDigest), undefined);
});

test("recovery validates the complete generated index as well as source literals", () => {
  const { text } = captured();
  assert.equal(decodeKubectlPodsRecovery(text.replace("P1 pod-1:", "P1 changed-name:")), undefined);
  assert.equal(decodeKubectlPodsRecovery(text.replace("Ready=False;", "Ready=True;")), undefined);
  assert.equal(decodeKubectlPodsRecovery(text.replace("Exactly equal in every observed pod", "Unverified equal fields")), undefined);
});

test("recovery bounds declared sizes and rejects invalid display encodings", () => {
  const { text } = captured();
  for (const size of ["0", "-1", "9007199254740993", String(kubectlPodsRecoveryLimit + 1)]) {
    assert.equal(decodeKubectlPodsRecovery(replaceMetadata(text, (_, bytes, hash) => `# Recovery v1 ${size} ${bytes} ${hash}`)), undefined);
    assert.equal(decodeKubectlPodsRecovery(replaceMetadata(text, (lines, _, hash) => `# Recovery v1 ${lines} ${size} ${hash}`)), undefined);
  }
  assert.equal(decodeKubectlPodsRecovery(replaceMetadata(text, (lines, bytes, hash) => `# Recovery v1 ${Number(lines) + 1} ${bytes} ${hash}`)), undefined);
  assert.equal(decodeKubectlPodsRecovery(replaceMetadata(text, (lines, bytes, hash) => `# Recovery v1 ${lines} ${Number(bytes) - 1} ${hash}`)), undefined);
  for (const value of ["\u0000", "\ufffd", "\ud800", "\r", "\ufeff"]) {
    assert.equal(decodeKubectlPodsRecovery(text.replace("café", value)), undefined);
  }
  assert.equal(decodeKubectlPodsRecovery("x".repeat(kubectlPodsRecoveryLimit + 1) + "\n"), undefined);
});

test("the advertised recovery command emits all bytes only after complete validation", () => {
  const script = fileURLToPath(new URL("../scripts/kubectl-pods-recover.mjs", import.meta.url));
  const run = (input: Buffer | string) => spawnSync(process.execPath, [script], { input, timeout: 10000, maxBuffer: 2 * 1024 * 1024 });
  const { text } = captured();
  const valid = run(text);
  assert.equal(valid.status, 0, valid.stderr.toString());
  assert.equal(valid.stderr.length, 0);
  assert.deepEqual(valid.stdout, Buffer.from(source));
  for (const input of [text.slice(0, -1), text.replace("busybox:1.37.0", "busybox:1.37.1"), Buffer.from([0xff]), Buffer.alloc(kubectlPodsRecoveryLimit + 1, 32)]) {
    const rejected = run(input);
    assert.equal(rejected.status, 1, rejected.stderr.toString());
    assert.equal(rejected.stdout.length, 0, "No original prefix may escape failed validation");
    assert.match(rejected.stderr.toString(), /hugr-lean recovery:/u);
  }
});
