import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { createKubectlReplicaSetSummary } from "../src/profiles/kubectl-replicasets.js";

interface ReplicaSet {
  apiVersion: string;
  kind: string;
  metadata: Record<string, unknown>;
  spec: Record<string, unknown>;
  status?: unknown;
  [key: string]: unknown;
}
interface Inventory {
  apiVersion: string;
  kind: string;
  metadata?: unknown;
  items: ReplicaSet[];
  [key: string]: unknown;
}
const directory = new URL("../fixtures/kubectl-deployments/", import.meta.url);
const hash = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");
const owner = (ordinal = 0): Record<string, unknown> => ({ apiVersion: "apps/v1", kind: "Deployment",
  name: "actual-controller-" + ordinal, uid: "deployment-uid-" + ordinal, controller: true, blockOwnerDeletion: true });

function fixture(count = 2): Inventory {
  return { apiVersion: "v1", kind: "List", metadata: { continue: "", remainingItemCount: 0 },
    items: Array.from({ length: count }, (_, ordinal) => ({
      apiVersion: "apps/v1", kind: "ReplicaSet",
      metadata: { name: "misleading-prefix-" + ordinal + "-hash", namespace: "example", uid: "rs-uid-" + ordinal,
        generation: 3, ownerReferences: [owner(ordinal)], annotations: { context: "unabridged metadata in raw ".repeat(60) } },
      spec: { replicas: 2, template: { metadata: { labels: { app: "example" } } } },
      status: { observedGeneration: 2, replicas: 2, readyReplicas: 0,
        conditions: [{ type: "ReplicaFailure", status: "True", reason: "FailedCreate", message: "Original create failure." }] },
    })) };
}
const sourceOf = (data = fixture()) => JSON.stringify(data, null, 2) + "\n";
const blocksOf = (view: string) => view.split(/(?=^ReplicaSet [^\n]+ \(source \/items\/[0-9]+\)\n)/m).slice(1);

test("retained ReplicaSet corpus keeps each original owner/status block and its declared Deployment association", () => {
  const manifest = JSON.parse(readFileSync(new URL("manifest.json", directory), "utf8")) as {
    cases: { stdout: string; count: number; namespace: string | null; receipt: { stdoutBytes: number; stdoutSha256: string } }[];
  };
  // The retained manifest describes the prior Deployment delivery. This new
  // profile has its own explicit disposition without rewriting that evidence.
  const eligible = new Set(["ReplicaSet-similar.json", "ReplicaSet-varied.json"]);
  assert.equal(manifest.cases.length, 9);
  let accepted = 0;
  for (const entry of manifest.cases) {
    const bytes = readFileSync(new URL(entry.stdout, directory));
    assert.equal(bytes.length, entry.receipt.stdoutBytes, entry.stdout);
    assert.equal(hash(bytes), entry.receipt.stdoutSha256, entry.stdout);
    const source = bytes.toString("utf8"), summary = createKubectlReplicaSetSummary(source);
    if (!eligible.has(entry.stdout)) { assert.equal(summary, undefined, entry.stdout); continue; }
    assert.ok(summary, entry.stdout); accepted++;
    assert.equal(summary.count, entry.count);
    assert.deepEqual(summary.namespaces, [entry.namespace]);
    assert.equal(summary.inputBytes, bytes.length);
    assert.equal(summary.outputBytes, Buffer.byteLength(summary.text));
    assert.ok(summary.outputBytes < summary.inputBytes);
    // Independent regex oracles use the retained kubectl indentation, not the
    // production AST or renderer, to identify whole source fragments.
    const statuses = [...source.matchAll(/^            "status": (\{[\s\S]*?^            \})/gm)].map(match => match[1]!);
    const references = [...source.matchAll(/^                "ownerReferences": (\[[\s\S]*?^                \])/gm)].map(match => match[1]!);
    type Identity = { name: string; namespace: string; uid: string };
    type Ref = { apiVersion: string; kind: string; name: string; uid: string; controller?: boolean };
    const native = JSON.parse(source) as { items: { metadata: Identity & { ownerReferences: Ref[] }; status: unknown }[] };
    const peers = JSON.parse(readFileSync(new URL(entry.stdout.replace("ReplicaSet-", "Deployment-"), directory), "utf8")) as {
      items: { metadata: Identity }[];
    };
    const deployments = new Map(peers.items.map(item => [item.metadata.uid, item.metadata]));
    const blocks = blocksOf(summary.text);
    assert.equal(statuses.length, entry.count); assert.equal(references.length, entry.count); assert.equal(blocks.length, entry.count);
    for (const [ordinal, item] of native.items.entries()) {
      const block = blocks[ordinal]!, pointer = "/items/" + ordinal;
      assert.deepEqual(JSON.parse(statuses[ordinal]!), item.status);
      assert.deepEqual(JSON.parse(references[ordinal]!), item.metadata.ownerReferences);
      assert.ok(block.startsWith("ReplicaSet " + item.metadata.namespace + "/" + item.metadata.name + " (source " + pointer + ")\n"));
      assert.ok(block.includes("uid: " + item.metadata.uid + "\n"));
      assert.ok(block.includes("status (original JSON, " + pointer + "/status):\n" + statuses[ordinal] + "\n"));
      assert.ok(block.includes("ownerReferences (original JSON, " + pointer + "/metadata/ownerReferences):\n" + references[ordinal] + "\n"));
      const controllers = item.metadata.ownerReferences.filter(reference => reference.controller === true);
      assert.equal(controllers.length, 1);
      const controller = controllers[0]!, peer = deployments.get(controller.uid);
      assert.ok(peer, "referenced Deployment exists in this pinned corpus");
      assert.equal(peer.namespace, item.metadata.namespace); assert.equal(peer.name, controller.name);
      assert.equal(controller.kind, "Deployment"); assert.equal(controller.apiVersion, "apps/v1");
      assert.ok(block.includes("controller reference: Deployment " + controller.name + " (apiVersion apps/v1; uid " + controller.uid + ")\n"));
    }
  }
  assert.equal(accepted, 2);
});

test("ReplicaSet ownerReferences and status retain complete source spans with lexical diagnostics", () => {
  const references = '[\r\n  {"apiVersion":"v1","kind":"ConfigMap","name":"evidence","uid":"other-owner","controller":false},\r\n' +
    '  {"apiVersion":"apps/v1","kind":"Deployment","name":"actual-controller","uid":"full-owner-uid","controller":true,' +
    '"unknown":{"counter":9007199254740993,"zero":-0,"exponent":1e-4,"message":"não 🚀\\nunchanged\\t\\\"quote\\\""}}\r\n]';
  const status = '{\r\n\t"conditions" : [{"type":"ReplicaFailure","status":"True","reason":"FailedCreate","message":"Original diagnostic 🚀\\nline two"}],\r\n' +
    '\t"unknownDiagnostic" : {"integer":9007199254740993,"negativeZero":-0,"scientific":1e-4}\r\n}';
  const data = fixture(); data.items[0]!.metadata.annotations = { context: "🚀 context ".repeat(180) };
  for (const item of data.items) { item.metadata.ownerReferences = "__OWNERS__"; item.status = "__STATUS__"; }
  const source = JSON.stringify(data).replaceAll('"__OWNERS__"', () => references).replaceAll('"__STATUS__"', () => status);
  const summary = createKubectlReplicaSetSummary(source); assert.ok(summary, "lexical ReplicaSet fixture must produce a summary");
  const blocks = blocksOf(summary.text); assert.equal(blocks.length, 2);
  for (const [ordinal, block] of blocks.entries()) {
    assert.ok(block.includes("ownerReferences (original JSON, /items/" + ordinal + "/metadata/ownerReferences):\n" + references + "\n"),
      "ReplicaSet " + ordinal + " original ownerReferences span changed");
    assert.ok(block.includes("status (original JSON, /items/" + ordinal + "/status):\n" + status + "\n"),
      "ReplicaSet " + ordinal + " original status span changed");
    assert.ok(block.includes("controller reference: Deployment actual-controller (apiVersion apps/v1; uid full-owner-uid)\n"),
      "ReplicaSet " + ordinal + " explicit controller reference changed");
    assert.equal(block.includes("controller reference: Deployment misleading-prefix"), false);
  }
  assert.equal(summary.text.split(references).length - 1, 2);
  assert.equal(summary.text.split(status).length - 1, 2);
  assert.equal(summary.inputBytes, Buffer.byteLength(source));
  assert.ok(summary.inputBytes > source.length, "UTF-8 byte counts must retain the multibyte fixture");
});

test("absent, empty, false and unspecified owners remain distinguishable without inferring a controller", () => {
  const unspecified = owner(); delete unspecified.controller;
  const cases: [unknown, string | undefined][] = [[undefined, "absent"], [[], "[]"], [[{ ...owner(), controller: false }], undefined], [[unspecified], undefined]];
  for (const [references, literal] of cases) {
    const data = fixture(); data.items[0]!.metadata.ownerReferences = references;
    const summary = createKubectlReplicaSetSummary(sourceOf(data)); assert.ok(summary);
    const block = blocksOf(summary.text)[0]!;
    assert.ok(block.includes("controller reference: not declared\n"));
    if (literal !== undefined) assert.ok(block.includes("/items/0/metadata/ownerReferences):\n" + literal + "\n"));
    else {
      assert.ok(block.includes('"name": "actual-controller-0"'));
      assert.equal(block.includes('"controller": false'), references !== undefined && (references as Record<string, unknown>[])[0]!.controller === false);
    }
  }
  const unrelated = fixture(); unrelated.items[0]!.metadata.ownerReferences = [{ ...owner(), apiVersion: "v1", kind: "ConfigMap", controller: false }];
  assert.ok(blocksOf(createKubectlReplicaSetSummary(sourceOf(unrelated))!.text)[0]!.includes("controller reference: not declared\n"));
});

test("malformed, ambiguous, duplicate and self owner references refuse the whole inventory", () => {
  const reference = owner();
  const cases: unknown[] = [null, {}, "owners", [null], [[]], ["owner"], [{}],
    [{ ...reference, kind: "StatefulSet" }], [{ ...reference, apiVersion: "apps/v1beta1" }],
    [reference, owner(1)], [{ ...reference, uid: "rs-uid-0" }],
    [{ ...reference, controller: false }, { ...reference, name: "other", controller: false }],
    [{ ...reference, controller: false }, { ...reference, uid: "different", apiVersion: "apps/v1beta1", controller: false }],
    Array.from({ length: 17 }, (_, ordinal) => ({ ...owner(ordinal), controller: false })),
  ];
  for (const key of ["apiVersion", "kind", "name", "uid"]) {
    const absent = { ...reference }; delete absent[key]; cases.push([absent]);
    for (const value of ["", null, true, 1, {}, "x".repeat(key === "uid" ? 255 : 254)]) cases.push([{ ...reference, [key]: value }]);
  }
  for (const key of ["controller", "blockOwnerDeletion"])
    for (const value of [null, 0, 1, "true", [], {}]) cases.push([{ ...reference, [key]: value }]);
  for (const [key, values] of [["name", ["UPPER", "bad_name", "name..other", "-name", "name\nother"]],
    ["uid", [".bad", "bad uid", "bad\nuid"]]] as const)
    for (const value of values) cases.push([{ ...reference, [key]: value }]);
  for (const references of cases) {
    const data = fixture(); data.items[0]!.metadata.ownerReferences = references;
    assert.equal(createKubectlReplicaSetSummary(sourceOf(data)), undefined, JSON.stringify(references));
  }
  const bounded = fixture(); bounded.items[0]!.metadata.ownerReferences = Array.from({ length: 16 }, (_, ordinal) => ({ ...owner(ordinal), controller: ordinal === 15 }));
  const summary = createKubectlReplicaSetSummary(sourceOf(bounded)); assert.ok(summary);
  assert.ok(blocksOf(summary.text)[0]!.includes("controller reference: Deployment actual-controller-15 (apiVersion apps/v1; uid deployment-uid-15)\n"));
});

test("missing status, zero replicas and deletion metadata keep their exact separate meanings", () => {
  const data = fixture();
  delete data.items[0]!.metadata.generation; delete data.items[0]!.spec.replicas; delete data.items[0]!.status;
  data.items[1]!.metadata.generation = 0; data.items[1]!.metadata.deletionTimestamp = null;
  data.items[1]!.spec.replicas = 0; data.items[1]!.status = {};
  const summary = createKubectlReplicaSetSummary(sourceOf(data)); assert.ok(summary);
  const blocks = blocksOf(summary.text);
  assert.ok(blocks[0]!.includes("generation: absent; desired replicas: absent\n"));
  assert.ok(blocks[0]!.includes("deletionTimestamp: absent\n"));
  assert.ok(blocks[0]!.includes("/items/0/status):\nabsent\n"));
  assert.ok(blocks[1]!.includes("generation: 0; desired replicas: 0\n"));
  assert.ok(blocks[1]!.includes("deletionTimestamp: null\n"));
  assert.ok(blocks[1]!.includes("/items/1/status):\n{}\n"));
  data.items[1]!.metadata.deletionTimestamp = "2026-12-12T17:00:00Z";
  assert.ok(createKubectlReplicaSetSummary(sourceOf(data))!.text.includes('deletionTimestamp: "2026-12-12T17:00:00Z"\n'));
});

test("displayed source counts reject rounding, exponents, negative zero and nonnumeric values", () => {
  const original = sourceOf();
  for (const [key, current] of [["generation", "3"], ["replicas", "2"]]) {
    const needle = '"' + key + '": ' + current;
    for (const numeric of ["-0", "-1", "2.0", "2e0", "0.5", "9007199254740992", "9007199254740993", "1e400", "02", "true", "null", '"2"', "[]", "{}"])
      assert.equal(createKubectlReplicaSetSummary(original.replace(needle, '"' + key + '": ' + numeric)), undefined, key + "=" + numeric);
    for (const numeric of ["0", "9007199254740991"]) {
      const summary = createKubectlReplicaSetSummary(original.replace(needle, '"' + key + '": ' + numeric)); assert.ok(summary);
      assert.ok(summary.text.includes((key === "generation" ? "generation: " : "desired replicas: ") + numeric));
    }
  }
});

test("incomplete pagination, unknown envelopes and invalid identities cannot authorize summaries", () => {
  for (const metadata of [undefined, {}, { continue: "" }, { remainingItemCount: 0 }]) {
    const data = fixture(); data.metadata = metadata; assert.ok(createKubectlReplicaSetSummary(sourceOf(data)));
  }
  for (const metadata of [null, [], "", 0, { continue: "next-page" }, { continue: null }, { continue: 0 },
    { remainingItemCount: 1 }, { remainingItemCount: -1 }, { remainingItemCount: "0" }, { remainingItemCount: null }]) {
    const data = fixture(); data.metadata = metadata; assert.equal(createKubectlReplicaSetSummary(sourceOf(data)), undefined);
  }
  assert.equal(createKubectlReplicaSetSummary(sourceOf().replace('"remainingItemCount": 0', '"remainingItemCount": 0e0')), undefined);
  const edits: ((data: Inventory) => void)[] = [
    data => { data.error = { message: "original error" }; }, data => { data.status = "Failure"; },
    data => { data.kind = "ReplicaSetList"; }, data => { data.apiVersion = "apps/v1"; },
    data => { data.items[0]!.error = "unknown diagnostic"; }, data => { data.items[0]!.kind = "Deployment"; },
    data => { data.items[0]!.apiVersion = "apps/v1beta1"; },
    ...[null, [], "Failure"].map(value => (data: Inventory) => { data.items[0]!.status = value; }),
    data => { Object.assign(data.items[0]!, { metadata: null }); }, data => { Object.assign(data.items[0]!, { spec: [] }); },
    data => { data.items[0]!.metadata.deletionTimestamp = false; },
  ];
  for (const edit of edits) { const data = fixture(); edit(data); assert.equal(createKubectlReplicaSetSummary(sourceOf(data)), undefined); }
  for (const [field, values] of [["name", ["", "UPPER", "bad_name", "name..other", "-name", "x".repeat(254)]],
    ["namespace", ["", "UPPER", "a.b", "x".repeat(64)]], ["uid", ["", ".bad", "bad\nuid", "x".repeat(255)]]] as const) {
    for (const value of values) { const data = fixture(); data.items[0]!.metadata[field] = value; assert.equal(createKubectlReplicaSetSummary(sourceOf(data)), undefined); }
    const absent = fixture(); delete absent.items[0]!.metadata[field]; assert.equal(createKubectlReplicaSetSummary(sourceOf(absent)), undefined);
  }
  for (const field of ["name", "uid"]) { const data = fixture(); data.items[1]!.metadata[field] = data.items[0]!.metadata[field]; assert.equal(createKubectlReplicaSetSummary(sourceOf(data)), undefined); }
  const separate = fixture(); separate.items[1]!.metadata.namespace = "another";
  separate.items[1]!.metadata.name = separate.items[0]!.metadata.name;
  assert.deepEqual(createKubectlReplicaSetSummary(sourceOf(separate))!.namespaces, ["example", "another"]);
});

test("duplicate decoded keys, unsafe input and source limits retain the native output", () => {
  const valid = sourceOf();
  for (const source of ["", "{}", "[]", "null", "plain text", valid.slice(0, -8), "warning\n" + valid, valid + "extra",
    "\ufeff" + valid, valid + "\0", valid + "\u001b", valid + "\u202e", valid + "\ud800", " ".repeat(1024 * 1024) + valid,
    valid.replace('"kind": "List"', '"kind": "List", "ki\\u006ed": "List"'),
    valid.replace('"controller": true', '"controller": true, "contr\\u006fller": false'),
    valid.replace('"replicas": 2', '"replicas": 2, "repl\\u0069cas": 2')])
    assert.equal(createKubectlReplicaSetSummary(source), undefined);
  const deep = fixture(); deep.items[0]!.spec.nested = JSON.parse("[".repeat(65) + "0" + "]".repeat(65));
  assert.equal(createKubectlReplicaSetSummary(sourceOf(deep)), undefined);
  const large = fixture(); large.items[0]!.spec.nodes = Array(25000).fill(null);
  assert.equal(createKubectlReplicaSetSummary(sourceOf(large)), undefined);
  for (const count of [0, 1, 257]) assert.equal(createKubectlReplicaSetSummary(sourceOf(fixture(count))), undefined);
  assert.equal(createKubectlReplicaSetSummary(sourceOf(fixture(256)))!.count, 256);
  const small = fixture();
  for (const item of small.items) { delete item.metadata.annotations; delete item.metadata.generation; delete item.metadata.ownerReferences; item.spec = {}; delete item.status; }
  assert.equal(createKubectlReplicaSetSummary(JSON.stringify(small)), undefined);
});
