import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { capturedDocumentReport } from "../src/cli/captured-document.js";
import { admitKubectlDeploymentJson, kubectlDeploymentsShellReport } from "../src/cli/kubectl-deployments.js";
import { createKubectlDeploymentSummary } from "../src/profiles/kubectl-deployments.js";
import { RawStore } from "../src/raw/index.js";

const fixture = new URL("../fixtures/kubectl-deployments/", import.meta.url);
const source = readFileSync(new URL("Deployment-varied.json", fixture), "utf8");
const argv = ["kubectl", "get", "deployments", "-n", "lean-dom-varied", "--chunk-size=0", "-o", "json"];
const command = argv.join(" ");

test("Deployment admission retains one literal command and rejects alternate shell evaluation", () => {
  const original = [...argv];
  assert.equal(admitKubectlDeploymentJson(argv), "lean-dom-varied");
  assert.deepEqual(argv, original);
  assert.ok(kubectlDeploymentsShellReport(command));
  for (const changed of [
    command.replace("deployments", "replicasets"), command.replace("deployments", "nodes"),
    command.replace("deployments", "deploy"), command.replace("-n lean-dom-varied", "--namespace lean-dom-varied"),
    command.replace("-n lean-dom-varied", "-A"), command.replace("-n lean-dom-varied", "-n wrong.namespace"),
    command.replace("-o json", "--output=json"), command.replace("-o json", "-o yaml"),
    command.replace("--chunk-size=0 ", ""), command.replace("deployments", "'deployments'"),
    command.replace("lean-dom-varied", "$NAMESPACE"), command.replace("kubectl", "/usr/bin/kubectl"),
    command.replace("kubectl", "command kubectl"), command + " --watch", command + " --context custom",
    command + " --", command + " --chunk-size=0", command + " | cat", "printf x | " + command,
    command + " > output.json", command + " < /dev/null", command + " 2>&1", command + " >&1",
    command + "; :", command + " && true", command + "\n", command + " ", command + " # comment",
    " " + command, command.replace(" get ", "  get "), command + " ".repeat(4096),
  ]) assert.equal(kubectlDeploymentsShellReport(changed), undefined, changed.slice(0, 160));
  for (let at = 0; at < argv.length; at++) {
    assert.equal(admitKubectlDeploymentJson(argv.filter((_, i) => i !== at)), undefined);
  }
  assert.equal(admitKubectlDeploymentJson([...argv, "extra"]), undefined);
});

test("document selection composes Deployment with existing GH without registering other Kubernetes kinds", () => {
  assert.deepEqual(capturedDocumentReport(command)?.document, { maxBytes: 1024 * 1024, idleMs: 2000, replyMs: 2000 });
  assert.equal(capturedDocumentReport("gh run view 123 --log")?.document?.maxBytes, 16 * 1024 * 1024);
  assert.equal(capturedDocumentReport("gh run view 123 --log")?.document?.replyMs, 12000);
  for (const refused of ["gh run view --log", "gh run view 123 --json jobs", "echo native",
    command.replace("deployments", "replicasets"), command.replace("deployments", "services"),
    "kubectl get nodes --chunk-size=0 -o json", "kubectl get pods -n x -l app=x -o json"]) {
    assert.equal(capturedDocumentReport(refused), undefined, refused);
  }
});

test("Deployment publication keeps the exact complete source behind the existing default recall receipt", async t => {
  const id = "a".repeat(32), saved: string[] = [];
  t.mock.method(RawStore.prototype, "putVerified", async (original: string) => { saved.push(original); return id; });
  for (const original of [source, source.replaceAll("\n", "\r\n"), source.trimEnd()]) {
    const body = createKubectlDeploymentSummary(original); assert.ok(body);
    const digest = createHash("sha256").update(original).digest("hex");
    const expected = body.text + "# original " + Buffer.byteLength(original) + " bytes SHA-256 " + digest +
      "\n[full output: hugr-lean recall " + id + "]\n";
    assert.equal(await kubectlDeploymentsShellReport(command)!.reduce(original), expected);
    assert.ok(Buffer.byteLength(expected) < Buffer.byteLength(original));
  }
  assert.deepEqual(saved, [source, source.replaceAll("\n", "\r\n"), source.trimEnd()]);
});

test("Deployment namespace mismatch and unsupported documents never save or publish", async t => {
  const save = t.mock.method(RawStore.prototype, "putVerified", async () => { throw new Error("unexpected save"); });
  const report = kubectlDeploymentsShellReport(command)!;
  const thin = JSON.stringify({ apiVersion: "v1", kind: "List", items: [0, 1].map(i => ({
    apiVersion: "apps/v1", kind: "Deployment", metadata: { name: "a" + i, namespace: "lean-dom-varied", uid: "u" + i },
    spec: {}, status: {},
  })) });
  for (const refused of ["{", "{}", source.slice(0, -10), source.replaceAll("lean-dom-varied", "other-namespace"), thin,
    readFileSync(new URL("Deployment-empty.json", fixture), "utf8"),
    readFileSync(new URL("ReplicaSet-varied.json", fixture), "utf8"),
    '{"apiVersion":"v1","kind":"Status","message":"Original forbidden diagnostic","status":"Failure"}']) {
    assert.equal(await report.reduce(refused), undefined);
  }
  assert.equal(save.mock.callCount(), 0);
});

test("Deployment storage failure or malformed receipt leaves original bytes to the relay", async t => {
  const save = t.mock.method(RawStore.prototype, "putVerified", async () => { throw new Error("store unavailable"); });
  const report = kubectlDeploymentsShellReport(command)!;
  assert.equal(await report.reduce(source), undefined);
  for (const id of ["", "a".repeat(31), "A".repeat(32), "../record", "a".repeat(33)]) {
    save.mock.mockImplementation(async () => id);
    assert.equal(await report.reduce(source), undefined);
  }
});
