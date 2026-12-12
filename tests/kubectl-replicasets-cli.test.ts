import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { capturedDocumentReport } from "../src/cli/captured-document.js";
import { admitKubectlReplicaSetJson, kubectlReplicaSetsShellReport } from "../src/cli/kubectl-replicasets.js";
import { createKubectlReplicaSetSummary } from "../src/profiles/kubectl-replicasets.js";
import { RawStore } from "../src/raw/index.js";

const directory = new URL("../fixtures/kubectl-deployments/", import.meta.url);
const source = readFileSync(new URL("ReplicaSet-varied.json", directory), "utf8");
const argv = ["kubectl", "get", "replicasets", "-n", "lean-dom-varied", "--chunk-size=0", "-o", "json"];
const command = argv.join(" ");

test("ReplicaSet admission binds the exact literal command without rewriting arguments", () => {
  const original = [...argv];
  assert.equal(admitKubectlReplicaSetJson(argv), "lean-dom-varied");
  assert.deepEqual(argv, original);
  assert.ok(kubectlReplicaSetsShellReport(command));
  for (const changed of [
    command.replace("replicasets", "rs"), command.replace("replicasets", "replicaset"),
    command.replace("replicasets", "deployments"), command.replace("replicasets", "nodes"),
    command.replace("-n lean-dom-varied", "--namespace lean-dom-varied"),
    command.replace("-n lean-dom-varied", "-A"), command.replace("-n lean-dom-varied", "-n bad.namespace"),
    command.replace("--chunk-size=0 ", ""), command.replace("-o json", "--output=json"),
    command.replace("replicasets", "'replicasets'"), command.replace("lean-dom-varied", "$NAMESPACE"),
    command.replace("kubectl", "/usr/bin/kubectl"), "command " + command, "env " + command,
    command + " --watch", command + " --show-managed-fields", command + " --context other", command + " --",
    command + " | cat", "printf input | " + command, command + " > result.json", command + " 2>&1",
    command + " >&1", command + " < /dev/null", command + "; :", command + " && true",
    command + "\n", command + " ", command + " # comment", " " + command, command.replace(" get ", "  get "),
    command + " ".repeat(4096),
  ]) assert.equal(kubectlReplicaSetsShellReport(changed), undefined, changed.slice(0, 160));
  for (let i = 0; i < argv.length; i++) assert.equal(admitKubectlReplicaSetJson(argv.filter((_, at) => at !== i)), undefined);
  assert.equal(admitKubectlReplicaSetJson([...argv, "extra"]), undefined);
});

test("shared document selection keeps separate Deployment and ReplicaSet response grammars", async t => {
  const saved: string[] = [];
  t.mock.method(RawStore.prototype, "putVerified", async (original: string) => { saved.push(original); return "b".repeat(32); });
  const replicaReport = capturedDocumentReport(command);
  const deploymentReport = capturedDocumentReport(command.replace("replicasets", "deployments"));
  assert.ok(replicaReport); assert.ok(deploymentReport);
  assert.deepEqual(replicaReport.document, { maxBytes: 1024 * 1024, idleMs: 2000, replyMs: 2000 });
  const deployments = readFileSync(new URL("Deployment-varied.json", directory), "utf8");
  assert.equal(await replicaReport.reduce(deployments), undefined);
  assert.equal(await deploymentReport.reduce(source), undefined);
  assert.equal(saved.length, 0);
  assert.ok(await replicaReport.reduce(source));
  assert.ok(await deploymentReport.reduce(deployments));
  assert.deepEqual(saved, [source, deployments]);
  assert.equal(capturedDocumentReport("gh run view 123 --log")?.document?.replyMs, 12000);
  for (const resource of ["services", "pods", "nodes"]) {
    assert.equal(capturedDocumentReport(command.replace("replicasets", resource)), undefined);
  }
});

test("ReplicaSet publication saves complete exact originals before exposing the default recall receipt", async t => {
  const id = "c".repeat(32), saved: string[] = [];
  t.mock.method(RawStore.prototype, "putVerified", async (original: string) => { saved.push(original); return id; });
  const report = kubectlReplicaSetsShellReport(command)!;
  for (const original of [source, source.replaceAll("\n", "\r\n"), source.trimEnd()]) {
    const body = createKubectlReplicaSetSummary(original); assert.ok(body);
    const digest = createHash("sha256").update(original).digest("hex");
    const expected = body.text + "# original " + Buffer.byteLength(original) + " bytes SHA-256 " + digest +
      "\n[full output: hugr-lean recall " + id + "]\n";
    assert.equal(await report.reduce(original), expected);
    assert.ok(Buffer.byteLength(expected) < Buffer.byteLength(original));
  }
  assert.deepEqual(saved, [source, source.replaceAll("\n", "\r\n"), source.trimEnd()]);
});

test("ReplicaSet namespace mismatch and ambiguous owner references never publish or save", async t => {
  const save = t.mock.method(RawStore.prototype, "putVerified", async () => { throw new Error("unexpected save"); });
  const report = kubectlReplicaSetsShellReport(command)!;
  const owners = JSON.parse(source);
  owners.items[0].metadata.ownerReferences.push({ apiVersion: "apps/v1", kind: "Deployment", controller: true,
    name: "other-deployment", uid: "other-deployment-uid" });
  for (const refused of [source.replaceAll("lean-dom-varied", "another-namespace"), JSON.stringify(owners),
    "{", "{}", source.slice(0, -10), readFileSync(new URL("Deployment-varied.json", directory), "utf8"),
    '{"apiVersion":"v1","kind":"Status","status":"Failure","message":"original forbidden diagnostic"}']) {
    assert.equal(await report.reduce(refused), undefined);
  }
  assert.equal(save.mock.callCount(), 0);
});

test("ReplicaSet unavailable storage or malformed receipt leaves native output intact", async t => {
  const save = t.mock.method(RawStore.prototype, "putVerified", async () => { throw new Error("storage failed"); });
  const report = kubectlReplicaSetsShellReport(command)!;
  assert.equal(await report.reduce(source), undefined);
  for (const id of ["", "a".repeat(31), "a".repeat(33), "A".repeat(32), "../record"]) {
    save.mock.mockImplementation(async () => id);
    assert.equal(await report.reduce(source), undefined);
  }
});
