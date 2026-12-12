import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { capturedDocumentReport } from "../src/cli/captured-document.js";
import { admitKubectlNodeJson, kubectlNodesShellReport } from "../src/cli/kubectl-nodes.js";
import { createKubectlNodeSummary } from "../src/profiles/kubectl-nodes.js";
import { RawStore } from "../src/raw/index.js";

const directory = new URL("../fixtures/kubectl-deployments/", import.meta.url);
const source = readFileSync(new URL("Node-all.json", directory), "utf8");
const argv = ["kubectl", "get", "nodes", "--chunk-size=0", "-o", "json"];
const command = argv.join(" ");

test("Node admission binds one literal cluster-scoped command without rewriting arguments", () => {
  const original = [...argv];
  assert.equal(admitKubectlNodeJson(argv), true);
  assert.deepEqual(argv, original);
  assert.ok(kubectlNodesShellReport(command), "exact Node command must be admitted");
  for (const changed of [
    command.replace("nodes", "node"), command.replace("nodes", "no"), command.replace("nodes", "pods"),
    command.replace("nodes", "deployments"), command.replace("nodes", "replicasets"),
    command.replace("nodes", "nodes -n demo"), command.replace("nodes", "nodes -A"),
    command.replace("nodes", "nodes -l kubernetes.io/hostname=example"), command + " example-node",
    command.replace("--chunk-size=0 ", ""), command.replace("-o json", "--output=json"),
    command.replace("--chunk-size=0 -o json", "-o json --chunk-size=0"),
    command.replace("nodes", "'nodes'"), command.replace("nodes", "$RESOURCE"),
    command.replace("kubectl", "/usr/bin/kubectl"), "command " + command, "env " + command,
    command + " --watch", command + " --show-managed-fields", command + " --context other", command + " --",
    command + " | cat", "printf input | " + command, command + " > result.json", command + " 2>&1",
    command + " >&1", command + " < /dev/null", command + "; :", command + " && true",
    command + "\n", command + " ", command + " # comment", " " + command, command.replace(" get ", "  get "),
    command + " ".repeat(4096),
  ]) assert.equal(kubectlNodesShellReport(changed), undefined, changed.slice(0, 160));
  for (let i = 0; i < argv.length; i++) assert.equal(admitKubectlNodeJson(argv.filter((_, at) => at !== i)), false);
  assert.equal(admitKubectlNodeJson([...argv, "extra"]), false);
});

test("shared document selection keeps Node and namespaced resource response grammars separate", async t => {
  const saved: string[] = [];
  t.mock.method(RawStore.prototype, "putVerified", async (original: string) => { saved.push(original); return "b".repeat(32); });
  const report = capturedDocumentReport(command);
  assert.ok(report, "Node report must be registered");
  assert.deepEqual(report.document, { maxBytes: 1024 * 1024, idleMs: 2000, replyMs: 2000 });
  for (const [kind, resource] of [["Deployment", "deployments"], ["ReplicaSet", "replicasets"]]) {
    const raw = readFileSync(new URL(kind + "-varied.json", directory), "utf8");
    const namespaced = capturedDocumentReport("kubectl get " + resource + " -n lean-dom-varied --chunk-size=0 -o json");
    assert.ok(namespaced, kind + " report remains registered");
    assert.equal(await report.reduce(raw), undefined);
    assert.equal(await namespaced.reduce(source), undefined);
  }
  assert.equal(saved.length, 0);
  assert.ok(await report.reduce(source), "matching Node report must summarize its source");
  assert.deepEqual(saved, [source]);
  assert.equal(capturedDocumentReport("gh run view 123 --log")?.document?.replyMs, 12000);
  for (const resource of ["services", "pods"]) assert.equal(capturedDocumentReport(command.replace("nodes", resource)), undefined);
});

test("Node publication saves the exact complete original before exposing default recall", async t => {
  const id = "d".repeat(32), saved: string[] = [];
  t.mock.method(RawStore.prototype, "putVerified", async (original: string) => { saved.push(original); return id; });
  const report = kubectlNodesShellReport(command)!;
  for (const original of [source, source.replaceAll("\n", "\r\n"), source.trimEnd()]) {
    const body = createKubectlNodeSummary(original); assert.ok(body, "retained Node formatting must remain admissible");
    const digest = createHash("sha256").update(original).digest("hex");
    const expected = body.text + "# original " + Buffer.byteLength(original) + " bytes SHA-256 " + digest +
      "\n[full output: hugr-lean recall " + id + "]\n";
    assert.equal(await report.reduce(original), expected);
    assert.ok(Buffer.byteLength(expected) < Buffer.byteLength(original), "complete Node view including receipt must be smaller");
  }
  assert.deepEqual(saved, [source, source.replaceAll("\n", "\r\n"), source.trimEnd()]);
});

test("Node namespace contamination and unknown image diagnostics never publish or save", async t => {
  const save = t.mock.method(RawStore.prototype, "putVerified", async () => { throw new Error("unexpected save"); });
  const report = kubectlNodesShellReport(command)!;
  const namespaced = JSON.parse(source); namespaced.items[0].metadata.namespace = "example";
  const diagnostic = JSON.parse(source); diagnostic.items[0].status.images[0].error = "original image diagnostic";
  const partial = JSON.parse(source); partial.metadata.continue = "remaining-page";
  for (const refused of [JSON.stringify(namespaced), JSON.stringify(diagnostic), JSON.stringify(partial),
    "{", "{}", source.slice(0, -10), readFileSync(new URL("Node-single.json", directory), "utf8"),
    readFileSync(new URL("ReplicaSet-varied.json", directory), "utf8"),
    '{"apiVersion":"v1","kind":"Status","status":"Failure","message":"original forbidden diagnostic"}']) {
    assert.equal(await report.reduce(refused), undefined);
  }
  assert.equal(save.mock.callCount(), 0, "invalid Node evidence must never reach raw publication");
});

test("Node unavailable storage or malformed receipt leaves native output intact", async t => {
  const save = t.mock.method(RawStore.prototype, "putVerified", async () => { throw new Error("storage failed"); });
  const report = kubectlNodesShellReport(command)!;
  assert.equal(await report.reduce(source), undefined);
  for (const id of ["", "a".repeat(31), "a".repeat(33), "A".repeat(32), "../record"]) {
    save.mock.mockImplementation(async () => id);
    assert.equal(await report.reduce(source), undefined);
  }
});
