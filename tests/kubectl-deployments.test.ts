import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { createKubectlDeploymentSummary } from "../src/profiles/kubectl-deployments.js";

interface Deployment {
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
  items: Deployment[];
  [key: string]: unknown;
}
const directory = new URL("../fixtures/kubectl-deployments/", import.meta.url);
const hash = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");

function fixture(count = 2): Inventory {
  return { apiVersion: "v1", kind: "List", metadata: { continue: "", remainingItemCount: 0 },
    items: Array.from({ length: count }, (_, ordinal) => ({
      apiVersion: "apps/v1", kind: "Deployment",
      metadata: { name: "workload-" + ordinal, namespace: "example", uid: "uid-" + ordinal,
        generation: 3, annotations: { context: "unabridged metadata in raw ".repeat(60) } },
      spec: { replicas: 2, template: { metadata: { labels: { app: "example" } } } },
      status: { observedGeneration: 2, replicas: 2, readyReplicas: 0,
        conditions: [{ type: "Available", status: "False", reason: "MinimumReplicasUnavailable",
          message: "Deployment does not have minimum availability." }] },
    })) };
}
const sourceOf = (data = fixture()) => JSON.stringify(data, null, 2) + "\n";

test("retained cluster corpus has exact hashes and only complete Deployment inventories acquire summaries", () => {
  const manifest = JSON.parse(readFileSync(new URL("manifest.json", directory), "utf8")) as {
    cases: { stdout: string; expected: "summary" | "native"; count: number; namespace: string | null;
      receipt: { stdoutBytes: number; stdoutSha256: string } }[];
  };
  assert.equal(manifest.cases.length, 9);
  let accepted = 0;
  for (const entry of manifest.cases) {
    const bytes = readFileSync(new URL(entry.stdout, directory));
    assert.equal(bytes.length, entry.receipt.stdoutBytes, entry.stdout);
    assert.equal(hash(bytes), entry.receipt.stdoutSha256, entry.stdout);
    const source = bytes.toString("utf8"), summary = createKubectlDeploymentSummary(source);
    if (entry.expected === "native") { assert.equal(summary, undefined, entry.stdout); continue; }
    assert.ok(summary, entry.stdout); accepted++;
    assert.equal(summary.count, entry.count);
    assert.deepEqual(summary.namespaces, [entry.namespace]);
    assert.equal(summary.inputBytes, bytes.length);
    assert.equal(summary.outputBytes, Buffer.byteLength(summary.text));
    assert.ok(summary.outputBytes < summary.inputBytes);
    // Independent oracle for this retained kubectl indentation: no production
    // AST or renderer determines the complete original status fragments.
    const statusFragments = [...source.matchAll(/^            "status": (\{[\s\S]*?^            \})/gm)].map(match => match[1]!);
    const native = JSON.parse(source) as { items: { metadata: { name: string; namespace: string; uid: string }; status: unknown }[] };
    assert.equal(statusFragments.length, entry.count, "every native status is captured by the independent oracle");
    for (const [ordinal, item] of native.items.entries()) {
      assert.deepEqual(JSON.parse(statusFragments[ordinal]!), item.status);
      assert.ok(summary.text.includes("Deployment " + item.metadata.namespace + "/" + item.metadata.name + " (source /items/" + ordinal + ")\n"));
      assert.ok(summary.text.includes("uid: " + item.metadata.uid + "\n"));
      assert.ok(summary.text.includes("status (original JSON, /items/" + ordinal + "/status):\n" + statusFragments[ordinal] + "\n"));
    }
  }
  assert.equal(accepted, 2);
});

test("complete status spans retain whitespace, escapes, unknown diagnostics, numeric lexemes and repeated occurrences", () => {
  const status = '{\r\n\t"conditions" : [{"type":"Available","status":"False","reason":"OriginalReason","message":"não 🚀\\nline two\\t\\\"quoted\\\""}],\r\n' +
    '\t"unknownDiagnostic" : {"integer":9007199254740993,"negativeZero":-0,"scientific":1e-4,"message":"unmodified"}\r\n}';
  const data = fixture();
  data.items[0]!.metadata.annotations = { context: "🚀 context ".repeat(180) };
  const items = data.items.map(item => {
    delete item.status;
    return JSON.stringify(item).slice(0, -1) + ',"status":' + status + "}";
  });
  const source = '{"apiVersion":"v1","kind":"List","items":[' + items.join(",") + "]}\r\n";
  const summary = createKubectlDeploymentSummary(source);
  assert.ok(summary);
  assert.equal(summary.text.split(status).length - 1, 2, "each resource retains its own full status");
  assert.ok(summary.text.includes("9007199254740993"));
  assert.ok(summary.text.includes('"negativeZero":-0'));
  assert.ok(summary.text.includes('"scientific":1e-4'));
  assert.equal(summary.inputBytes, Buffer.byteLength(source));
  assert.ok(summary.inputBytes > source.length, "UTF-8 bytes differ from source indices");
});

test("missing, zero, null deletion time and empty status have separate visible meanings without readiness inference", () => {
  const data = fixture();
  delete data.items[0]!.metadata.generation;
  delete data.items[0]!.spec.replicas;
  delete data.items[0]!.status;
  data.items[1]!.metadata.generation = 0;
  data.items[1]!.metadata.deletionTimestamp = null;
  data.items[1]!.spec.replicas = 0;
  data.items[1]!.status = {};
  const summary = createKubectlDeploymentSummary(sourceOf(data));
  assert.ok(summary);
  assert.ok(summary.text.includes("generation: absent; desired replicas: absent\n"));
  assert.ok(summary.text.includes("generation: 0; desired replicas: 0\n"));
  assert.ok(summary.text.includes("deletionTimestamp: absent\n"));
  assert.ok(summary.text.includes("deletionTimestamp: null\n"));
  assert.ok(summary.text.includes("/items/0/status):\nabsent\n"));
  assert.ok(summary.text.includes("/items/1/status):\n{}\n"));
  assert.equal(summary.text.includes("healthy resources"), false);
  data.items[1]!.metadata.deletionTimestamp = "2026-12-12T17:00:00Z";
  assert.ok(createKubectlDeploymentSummary(sourceOf(data))!.text.includes('deletionTimestamp: "2026-12-12T17:00:00Z"\n'));
});

test("strict source numbers reject rounding, negative zero, exponents, fractions and nonnumeric values", () => {
  const original = sourceOf();
  for (const [key, current] of [["generation", "3"], ["replicas", "2"]]) {
    const needle = '"' + key + '": ' + current;
    for (const numeric of ["-0", "-1", "2.0", "2e0", "2E+0", "0.5", "9007199254740992", "9007199254740993",
      "1e400", "02", "true", "null", '"2"', "[]", "{}"])
      assert.equal(createKubectlDeploymentSummary(original.replace(needle, '"' + key + '": ' + numeric)), undefined, key + "=" + numeric);
    for (const numeric of ["0", "9007199254740991"]) {
      const summary = createKubectlDeploymentSummary(original.replace(needle, '"' + key + '": ' + numeric));
      assert.ok(summary, key + "=" + numeric);
      assert.ok(summary.text.includes((key === "generation" ? "generation: " : "desired replicas: ") + numeric));
    }
  }
});

test("pagination must demonstrably be complete and unknown root or resource payloads remain native", () => {
  for (const metadata of [undefined, {}, { continue: "" }, { remainingItemCount: 0 }, { continue: "", remainingItemCount: 0 }]) {
    const data = fixture(); data.metadata = metadata;
    assert.ok(createKubectlDeploymentSummary(sourceOf(data)));
  }
  for (const metadata of [null, [], "", 0, { continue: "next-page" }, { continue: null }, { continue: 0 },
    { remainingItemCount: 1 }, { remainingItemCount: -1 }, { remainingItemCount: "0" }, { remainingItemCount: null }]) {
    const data = fixture(); data.metadata = metadata;
    assert.equal(createKubectlDeploymentSummary(sourceOf(data)), undefined, JSON.stringify(metadata));
  }
  assert.equal(createKubectlDeploymentSummary(sourceOf().replace('"remainingItemCount": 0', '"remainingItemCount": 0e0')), undefined);
  const edits: ((data: Inventory) => void)[] = [
    data => { data.error = { message: "original error" }; },
    data => { data.status = "Failure"; },
    data => { data.kind = "DeploymentList"; },
    data => { data.apiVersion = "apps/v1"; },
    data => { data.items[0]!.error = "unrecognized diagnostic"; },
    data => { data.items[0]!.kind = "ReplicaSet"; },
    data => { data.items[0]!.apiVersion = "apps/v1beta1"; },
    data => { data.items[0]!.status = null; },
    data => { data.items[0]!.status = []; },
    data => { data.items[0]!.status = "Failure"; },
    data => { Object.assign(data.items[0]!, { metadata: null }); },
    data => { Object.assign(data.items[0]!, { spec: [] }); },
    data => { data.items[0]!.metadata.deletionTimestamp = false; },
  ];
  for (const edit of edits) {
    const data = fixture(); edit(data);
    assert.equal(createKubectlDeploymentSummary(sourceOf(data)), undefined);
  }
});

test("identities are bounded and unambiguous, with every namespace returned to the CLI", () => {
  const badNames = ["", "UPPER", "under_score", ".name", "name.", "name..other", "-name", "name-", "x".repeat(254)];
  for (const [field, values] of [["name", badNames], ["namespace", [...badNames, "a.b", "x".repeat(64)]],
    ["uid", ["", ".bad", "bad\nuid", "x".repeat(255)]]] as const) {
    for (const value of values) {
      const data = fixture(); data.items[0]!.metadata[field] = value;
      assert.equal(createKubectlDeploymentSummary(sourceOf(data)), undefined, field + "=" + value);
    }
    const absent = fixture(); delete absent.items[0]!.metadata[field];
    assert.equal(createKubectlDeploymentSummary(sourceOf(absent)), undefined, "missing " + field);
  }
  for (const field of ["name", "uid"]) {
    const data = fixture(); data.items[1]!.metadata[field] = data.items[0]!.metadata[field];
    assert.equal(createKubectlDeploymentSummary(sourceOf(data)), undefined, "duplicate " + field);
  }
  const separate = fixture();
  separate.items[1]!.metadata.namespace = "another";
  separate.items[1]!.metadata.name = separate.items[0]!.metadata.name;
  assert.deepEqual(createKubectlDeploymentSummary(sourceOf(separate))!.namespaces, ["example", "another"]);
});

test("duplicate decoded keys, incomplete input, unsafe source and parser limits never produce a view", () => {
  const valid = sourceOf();
  for (const source of ["", "{}", "[]", "null", "plain text", valid.slice(0, -8), "warning\n" + valid, valid + "extra",
    "\ufeff" + valid, valid + "\0", valid + "\u001b", valid + "\u202e", valid + "\ud800", " ".repeat(1024 * 1024) + valid,
    valid.replace('"kind": "List"', '"kind": "List", "ki\\u006ed": "List"'),
    valid.replace('"replicas": 2', '"replicas": 2, "repl\\u0069cas": 2')])
    assert.equal(createKubectlDeploymentSummary(source), undefined);
  const deep = fixture(); deep.items[0]!.spec.nested = JSON.parse("[".repeat(65) + "0" + "]".repeat(65));
  assert.equal(createKubectlDeploymentSummary(sourceOf(deep)), undefined);
  const large = fixture(); large.items[0]!.spec.nodes = Array(25000).fill(null);
  assert.equal(createKubectlDeploymentSummary(sourceOf(large)), undefined);
});

test("small, excessive and nonprofitable inventories remain native without a percentage floor", () => {
  for (const count of [0, 1, 257]) assert.equal(createKubectlDeploymentSummary(sourceOf(fixture(count))), undefined, "count=" + count);
  assert.equal(createKubectlDeploymentSummary(sourceOf(fixture(256)))!.count, 256);
  const small = fixture();
  for (const item of small.items) {
    delete item.metadata.annotations; delete item.metadata.generation;
    item.spec = {}; delete item.status;
  }
  assert.equal(createKubectlDeploymentSummary(JSON.stringify(small)), undefined);
});
