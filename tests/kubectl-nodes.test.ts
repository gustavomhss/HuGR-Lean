import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { createKubectlNodeSummary } from "../src/profiles/kubectl-nodes.js";

interface NodeItem {
  apiVersion: string;
  kind: string;
  metadata: Record<string, unknown>;
  spec?: unknown;
  status?: unknown;
  [key: string]: unknown;
}
interface Inventory {
  apiVersion: string;
  kind: string;
  metadata?: unknown;
  items: NodeItem[];
  [key: string]: unknown;
}
const directory = new URL("../fixtures/kubectl-deployments/", import.meta.url);
const hash = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");
const blocksOf = (view: string) => view.split(/(?=^Node [^\n]+ \(source \/items\/[0-9]+\)\n)/m).slice(1);
function fixture(count = 2): Inventory {
  return { apiVersion: "v1", kind: "List", metadata: { continue: "", remainingItemCount: 0 },
    items: Array.from({ length: count }, (_, ordinal) => ({ apiVersion: "v1", kind: "Node",
      metadata: { name: "node-" + ordinal, uid: "node-uid-" + ordinal, generation: 3,
        labels: { role: "worker", "node-role.kubernetes.io/worker": "" },
        annotations: { context: "unabridged metadata in raw ".repeat(60) } },
      spec: { unschedulable: false, taints: [{ key: "dedicated", effect: "NoSchedule" }] },
      status: { conditions: [{ type: "Ready", status: "Unknown", reason: "KubeletNotReady", message: "Original diagnostic.",
        lastTransitionTime: "2026-12-12T17:00:00Z" }],
        capacity: { cpu: "1000m", memory: "1Gi", storage: "0" }, allocatable: { cpu: "1000m", memory: "1Gi", storage: "0" },
        images: [{ names: ["registry.example/app:tag"], sizeBytes: 1024 }] },
    })) };
}
const sourceOf = (data = fixture()) => JSON.stringify(data, null, 2) + "\n";
const statusOf = (data: Inventory) => data.items[0]!.status as Record<string, unknown>;

test("archived Node inventory preserves each node's labels, spec, condition diagnostics and quantity maps", () => {
  const manifest = JSON.parse(readFileSync(new URL("manifest.json", directory), "utf8")) as {
    cases: { stdout: string; count: number; receipt: { stdoutBytes: number; stdoutSha256: string } }[];
  };
  assert.equal(manifest.cases.length, 9, "retained source inventory");
  let accepted = 0, statusValues = 0, conditions = 0, quantities = 0;
  for (const entry of manifest.cases) {
    const bytes = readFileSync(new URL(entry.stdout, directory));
    assert.equal(bytes.length, entry.receipt.stdoutBytes, entry.stdout + " bytes");
    assert.equal(hash(bytes), entry.receipt.stdoutSha256, entry.stdout + " hash");
    const source = bytes.toString("utf8"), summary = createKubectlNodeSummary(source);
    // Preserve the prior Deployment manifest; this profile has its own scope.
    if (entry.stdout !== "Node-all.json") { assert.equal(summary, undefined, entry.stdout + " native control"); continue; }
    assert.ok(summary, "complete three-node inventory is summarized"); accepted++;
    assert.equal(summary.count, 3, "node count");
    assert.equal(summary.inputBytes, bytes.length, "input bytes");
    assert.equal(summary.outputBytes, Buffer.byteLength(summary.text), "output bytes");
    assert.ok(summary.outputBytes < summary.inputBytes, "summary is smaller");
    // These independent oracles use the pinned kubectl indentation. They do
    // not import the production parser, its spans, or its rendering helpers.
    const labels = [...source.matchAll(/^                "labels": (\{[\s\S]*?^                \})/gm)].map(match => match[1]!);
    const specs = [...source.matchAll(/^            "spec": (\{[\s\S]*?^            \})/gm)].map(match => match[1]!);
    const statuses = [...source.matchAll(/^            "status": (\{[\s\S]*?^            \})/gm)].map(match => match[1]!);
    const native = JSON.parse(source) as { items: { metadata: { name: string; uid: string; labels: unknown }; spec: unknown;
      status: Record<string, unknown> & { images: unknown[]; conditions: unknown[] } }[] };
    const blocks = blocksOf(summary.text);
    assert.equal(labels.length, 3, "all labels objects"); assert.equal(specs.length, 3, "all spec objects");
    assert.equal(statuses.length, 3, "all status objects"); assert.equal(blocks.length, 3, "one block per source node");
    for (const [ordinal, item] of native.items.entries()) {
      const block = blocks[ordinal]!, pointer = "/items/" + ordinal;
      assert.ok(block.startsWith("Node " + item.metadata.name + " (source " + pointer + ")\n"), "source-order node identity");
      assert.ok(block.includes("uid: " + item.metadata.uid + "\n"), "full node UID");
      assert.deepEqual(JSON.parse(labels[ordinal]!), item.metadata.labels, "independent labels oracle");
      assert.deepEqual(JSON.parse(specs[ordinal]!), item.spec, "independent spec oracle");
      assert.ok(block.includes("labels (original JSON, " + pointer + "/metadata/labels):\n" + labels[ordinal] + "\n"), "original node labels span");
      assert.ok(block.includes("spec (original JSON, " + pointer + "/spec):\n" + specs[ordinal] + "\n"), "original node spec span");
      const fields = [...statuses[ordinal]!.matchAll(/^                ("[^"]+"): ([\s\S]*?)(?=,\n                "|\n            \}$)/gm)];
      assert.equal(fields.length, Object.keys(item.status).length, "all status properties found independently");
      for (const [, key, value] of fields) {
        const name = JSON.parse(key!) as string;
        assert.deepEqual(JSON.parse(value!), item.status[name], "independent status value oracle: " + name);
        if (name === "images") {
          assert.ok(block.includes("images: " + item.status.images.length + " catalog entries; details in full JSON at " + pointer + "/status/images\n"), "exact catalog entry count");
          assert.equal(block.includes(value!), false, "catalog detail omitted only after recognized grammar");
          continue;
        }
        statusValues++;
        assert.ok(block.includes("status field " + key + " (original JSON value, " + pointer + "/status):\n" + value + "\n"), "original status value: " + name);
        if (name === "conditions") conditions += item.status.conditions.length;
        if (name === "capacity" || name === "allocatable") quantities++;
      }
    }
  }
  assert.equal(accepted, 1, "only Node-all accepted"); assert.equal(statusValues, 21, "every non-image status value");
  assert.equal(conditions, 12, "all condition records"); assert.equal(quantities, 6, "all quantity maps");
});

test("Node spec and non-image status preserve exact lexical spans and quoted source keys", () => {
  const labels = '{\r\n "zone\\u002fname" : "São Paulo 🚀", "empty":""\r\n}';
  const spec = '{\r\n\t"unschedulable" : false, "taints":[{"key":"dedicated","effect":"NoSchedule"}],\r\n' +
    '\t"unknown":{"counter":9007199254740993,"negativeZero":-0,"exponent":1e-4,"message":"original\\nline two"}\r\n}';
  const diagnostic = '{\r\n  "message" : "original 🚀\\nline two\\t\\\"quote\\\"", "count":9007199254740993, "zero":-0, "exponent":1e-4\r\n}';
  const capacity = '{ "cpu" : "1000m", "memory":"1Gi", "storage":"0" }';
  const rawKey = '"line\\nkey\\u202e"';
  const status = '{"unknown":' + diagnostic + ',"capacity":' + capacity + ',"allocatable":' + capacity + ',' + rawKey + ':' + diagnostic + ',"images":[]}';
  const data = fixture();
  for (const item of data.items) { item.metadata.labels = "__LABELS__"; item.spec = "__SPEC__"; item.status = "__STATUS__"; }
  const source = JSON.stringify(data).replaceAll('"__LABELS__"', () => labels).replaceAll('"__SPEC__"', () => spec).replaceAll('"__STATUS__"', () => status);
  const summary = createKubectlNodeSummary(source); assert.ok(summary, "lexical Node fixture is admitted");
  const blocks = blocksOf(summary.text); assert.equal(blocks.length, 2, "both source nodes");
  for (const [ordinal, block] of blocks.entries()) {
    const pointer = "/items/" + ordinal;
    assert.ok(block.includes("labels (original JSON, " + pointer + "/metadata/labels):\n" + labels + "\n"), "original labels span changed");
    assert.ok(block.includes("spec (original JSON, " + pointer + "/spec):\n" + spec + "\n"), "original Node spec span changed");
    assert.ok(block.includes('status field "unknown" (original JSON value, ' + pointer + "/status):\n" + diagnostic + "\n"), "original non-image status span changed");
    assert.ok(block.includes("status field " + rawKey + " (original JSON value, " + pointer + "/status):\n" + diagnostic + "\n"), "original quoted status key changed");
    assert.ok(block.includes('status field "capacity" (original JSON value, ' + pointer + "/status):\n" + capacity + "\n"), "resource quantities changed");
    assert.equal(block.includes("line\nkey"), false, "escaped key newline must not become a terminal newline");
    assert.equal(block.includes("\u202e"), false, "escaped directional character must not be decoded into the heading");
    assert.ok(block.includes("images: 0 catalog entries; details in full JSON at " + pointer + "/status/images\n"), "empty catalog stays zero");
  }
  assert.equal(summary.inputBytes, Buffer.byteLength(source), "UTF-8 size");
  assert.ok(summary.inputBytes > source.length, "source spans are UTF-16 while sizes are UTF-8");
});

test("absent and empty labels, spec, status and image catalogs remain distinct", () => {
  const data = fixture();
  delete data.items[0]!.metadata.labels; delete data.items[0]!.spec; delete data.items[0]!.status;
  delete data.items[0]!.metadata.generation;
  data.items[1]!.metadata.labels = {}; data.items[1]!.spec = {}; data.items[1]!.status = {};
  data.items[1]!.metadata.generation = 0; data.items[1]!.metadata.deletionTimestamp = null;
  const summary = createKubectlNodeSummary(sourceOf(data)); assert.ok(summary, "absent and empty fixture");
  const blocks = blocksOf(summary.text);
  assert.ok(blocks[0]!.includes("/items/0/metadata/labels):\nabsent\n"), "labels absent");
  assert.ok(blocks[0]!.includes("/items/0/spec):\nabsent\n"), "spec absent");
  assert.ok(blocks[0]!.includes("status (/items/0/status): absent\n"), "status absent");
  assert.ok(blocks[0]!.includes("generation: absent\n"), "generation absent");
  assert.ok(blocks[0]!.includes("deletionTimestamp: absent\n"), "deletion absent");
  assert.ok(blocks[1]!.includes("/items/1/metadata/labels):\n{}\n"), "labels empty");
  assert.ok(blocks[1]!.includes("/items/1/spec):\n{}\n"), "spec empty");
  assert.ok(blocks[1]!.includes("status (/items/1/status): empty object\n"), "status empty");
  assert.ok(blocks[1]!.includes("generation: 0\n"), "generation zero");
  assert.ok(blocks[1]!.includes("deletionTimestamp: null\n"), "deletion null");
  for (const [ordinal, block] of blocks.entries()) assert.ok(block.includes("images: absent (/items/" + ordinal + "/status/images)\n"), "missing catalog is not zero");
  data.items[1]!.status = { images: [] }; data.items[1]!.metadata.deletionTimestamp = "2026-12-12T17:00:00Z";
  const next = createKubectlNodeSummary(sourceOf(data)); assert.ok(next, "empty images fixture");
  assert.ok(next.text.includes("images: 0 catalog entries; details in full JSON at /items/1/status/images\n"), "present empty catalog");
  assert.ok(next.text.includes('deletionTimestamp: "2026-12-12T17:00:00Z"\n'), "original deletion timestamp");
});

test("spec preserves unschedulable absence, false, true and a taint with no value", () => {
  for (const value of [undefined, false, true]) {
    const data = fixture(), spec: Record<string, unknown> = { taints: [{ key: "dedicated", effect: "NoExecute" }] };
    if (value !== undefined) spec.unschedulable = value;
    data.items[0]!.spec = spec;
    const summary = createKubectlNodeSummary(sourceOf(data)); assert.ok(summary, "spec state " + value);
    const block = blocksOf(summary.text)[0]!;
    assert.equal(block.includes('"unschedulable"'), value !== undefined, "unschedulable presence retained");
    if (value !== undefined) assert.ok(block.includes('"unschedulable": ' + value), "unschedulable literal retained");
    assert.ok(block.includes('"effect": "NoExecute"'), "taint effect retained");
    assert.equal(block.includes('"value":'), false, "no value is invented for the taint");
  }
});

test("only fully recognized image catalogs may be summarized", () => {
  const bad: unknown[] = [null, {}, "images", [null], [[]], ["image"], [{}], [{ names: ["name"] }], [{ sizeBytes: 0 }],
    [{ names: [], sizeBytes: 0 }], [{ names: "name", sizeBytes: 0 }], [{ names: ["name"], sizeBytes: 0, message: "original diagnostic" }],
    [{ names: ["name"], sizeBytes: 0, unknown: {} }]];
  for (const name of ["", null, 0, true, {}, [], "x".repeat(4097)]) bad.push([{ names: [name], sizeBytes: 0 }]);
  for (const size of [null, "0", true, {}, [], -1, 9007199254740992]) bad.push([{ names: ["name"], sizeBytes: size }]);
  bad.push([{ names: Array(257).fill("name"), sizeBytes: 0 }]);
  bad.push(Array.from({ length: 4097 }, () => ({ names: ["n"], sizeBytes: 0 })));
  for (const images of bad) { const data = fixture(); statusOf(data).images = images; assert.equal(createKubectlNodeSummary(sourceOf(data)), undefined, "malformed image catalog"); }
  for (const images of [[], [{ names: ["x".repeat(4096)], sizeBytes: 0 }], [{ names: Array(256).fill("n"), sizeBytes: 9007199254740991 }],
    Array.from({ length: 4096 }, () => ({ names: ["n"], sizeBytes: 0 }))]) {
    const data = fixture(); statusOf(data).images = images;
    const summary = createKubectlNodeSummary(sourceOf(data)); assert.ok(summary, "bounded recognized catalog");
    assert.ok(blocksOf(summary.text)[0]!.includes("images: " + images.length + " catalog entries;"), "entry count is not alias count");
  }
  for (const numeric of ["-0", "1.0", "1e3", "0.5", "9007199254740993", "1e400", "02"])
    assert.equal(createKubectlNodeSummary(sourceOf().replace('"sizeBytes": 1024', '"sizeBytes": ' + numeric)), undefined, "image size lexeme " + numeric);
});

test("Node identity, generation and envelope guards refuse ambiguous or incomplete inventories", () => {
  for (const namespace of [undefined, ""]) { const data = fixture(); data.items[0]!.metadata.namespace = namespace; assert.ok(createKubectlNodeSummary(sourceOf(data)), "cluster-scoped namespace variant"); }
  for (const namespace of ["default", null, false, 0, [], {}]) { const data = fixture(); data.items[0]!.metadata.namespace = namespace; assert.equal(createKubectlNodeSummary(sourceOf(data)), undefined, "unexpected Node namespace"); }
  for (const [field, values] of [["name", ["", "UPPER", "bad_name", "name..other", "-name", "x".repeat(254)]],
    ["uid", ["", ".bad", "bad\nuid", "x".repeat(255)]]] as const) {
    for (const value of values) { const data = fixture(); data.items[0]!.metadata[field] = value; assert.equal(createKubectlNodeSummary(sourceOf(data)), undefined, "invalid " + field); }
    const absent = fixture(); delete absent.items[0]!.metadata[field]; assert.equal(createKubectlNodeSummary(sourceOf(absent)), undefined, "missing " + field);
    const duplicate = fixture(); duplicate.items[1]!.metadata[field] = duplicate.items[0]!.metadata[field]; assert.equal(createKubectlNodeSummary(sourceOf(duplicate)), undefined, "duplicate " + field);
  }
  for (const numeric of ["-0", "-1", "3.0", "3e0", "0.5", "9007199254740992", "true", "null", '"3"', "[]", "{}"])
    assert.equal(createKubectlNodeSummary(sourceOf().replace('"generation": 3', '"generation": ' + numeric)), undefined, "generation " + numeric);
  assert.ok(createKubectlNodeSummary(sourceOf().replace('"generation": 3', '"generation": 9007199254740991')), "exact safe generation boundary");
  for (const metadata of [undefined, {}, { continue: "" }, { remainingItemCount: 0 }]) { const data = fixture(); data.metadata = metadata; assert.ok(createKubectlNodeSummary(sourceOf(data)), "complete list metadata"); }
  for (const metadata of [null, [], "", 0, { continue: "next" }, { continue: null }, { continue: 0 }, { remainingItemCount: 1 }, { remainingItemCount: "0" }, { remainingItemCount: null }]) {
    const data = fixture(); data.metadata = metadata; assert.equal(createKubectlNodeSummary(sourceOf(data)), undefined, "incomplete list metadata");
  }
  assert.equal(createKubectlNodeSummary(sourceOf().replace('"remainingItemCount": 0', '"remainingItemCount": 0e0')), undefined, "nonliteral remaining count");
  const edits: ((data: Inventory) => void)[] = [data => { data.error = "native error"; }, data => { data.status = "Failure"; },
    data => { data.kind = "NodeList"; }, data => { data.items[0]!.kind = "Deployment"; }, data => { data.items[0]!.apiVersion = "apps/v1"; },
    data => { data.items[0]!.error = "native item diagnostic"; }, data => { Object.assign(data.items[0]!, { metadata: null }); },
    data => { data.items[0]!.metadata.deletionTimestamp = false; }];
  for (const field of ["labels", "spec", "status"])
    for (const value of [null, [], "object", true]) edits.push(data => { if (field === "labels") data.items[0]!.metadata.labels = value; else data.items[0]![field] = value; });
  for (const edit of edits) { const data = fixture(); edit(data); assert.equal(createKubectlNodeSummary(sourceOf(data)), undefined, "unsupported envelope or object shape"); }
});

test("duplicate decoded keys, invalid source and bounded or nonprofitable cases stay native", () => {
  const valid = sourceOf();
  for (const source of ["", "{}", "[]", "null", "plain text", valid.slice(0, -8), "warning\n" + valid, valid + "extra",
    "\ufeff" + valid, valid + "\0", valid + "\u001b", valid + "\u202e", valid + "\ud800", " ".repeat(1024 * 1024) + valid,
    valid.replace('"kind": "List"', '"kind": "List", "ki\\u006ed": "List"'),
    valid.replace('"sizeBytes": 1024', '"sizeBytes": 1024, "size\\u0042ytes": 0'),
    valid.replace('"images": [', '"ima\\u0067es": [], "images": [')])
    assert.equal(createKubectlNodeSummary(source), undefined, "source grammar/encoding refusal");
  const deep = fixture(); statusOf(deep).nested = JSON.parse("[".repeat(65) + "0" + "]".repeat(65));
  assert.equal(createKubectlNodeSummary(sourceOf(deep)), undefined, "depth limit");
  const large = fixture(); statusOf(large).nodes = Array(25000).fill(null);
  assert.equal(createKubectlNodeSummary(sourceOf(large)), undefined, "parser node budget");
  for (const count of [0, 1, 257]) assert.equal(createKubectlNodeSummary(sourceOf(fixture(count))), undefined, "Node count " + count);
  assert.equal(createKubectlNodeSummary(sourceOf(fixture(256)))?.count, 256, "bounded maximum Node inventory");
  const small = fixture();
  for (const item of small.items) { delete item.metadata.annotations; delete item.metadata.generation; delete item.metadata.labels; delete item.spec; delete item.status; }
  assert.equal(createKubectlNodeSummary(JSON.stringify(small)), undefined, "nonprofitable body stays native");
});
