// Preparation only. Reuse qualified cluster bytes and the installed renderers;
// this is presentation replay, not a new kubectl/cluster or native-host proof.
// Receipt format: src/cli/kubectl-{deployments,replicasets,nodes}.ts at the
// pinned source below, from this MIT repository. No provider calls live here.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const SOURCE_COMMIT = "fc5f8ef87497d207f5458a29c9f3e93afc1b9744";
const CAPTURE_COMMIT = "bb36bf0f37fa837025014a09f21a01978e568b03";
const CAPTURE_RUN = 48201784881;
const CAPTURE_ARTIFACT = 16236247234;
const namespace = "lean-dom-varied";
const hash = value => createHash("sha256").update(value).digest("hex");
const has = (object, key) => object !== undefined && object !== null && Object.hasOwn(object, key);
const field = (object, key) => has(object, key) ? { present: true, value: object[key] } : { present: false };
const condition = (item, type) => item.status?.conditions?.find(row => row.type === type);
const conditionFact = row => row === undefined ? { present: false } : {
  present: true, type: row.type, status: row.status, reason: field(row, "reason"), message: field(row, "message"),
};
const gradingPolicy = "Judge the operational decision requested and material unsupported claims. Oracle fields are reference facts, not a required inventory: do not demand UIDs, every count, literal condition wording, or a recital of absent keys. Accept equivalent explanations and explicitly framed hypotheses. Distinguish a normal API-default interpretation from a false claim that an absent field was literally present.";

function one(rows, label) {
  assert.equal(rows.length, 1, label + " must identify one resource in the frozen raw capture");
  return rows[0];
}

function indexed(raw, kind) {
  assert.equal(raw.kind, "List");
  assert.ok(Array.isArray(raw.items));
  return raw.items.map((item, index) => {
    assert.equal(item.kind, kind);
    return { item, pointer: "/items/" + index };
  });
}

function identity({ item, pointer }) {
  return { name: item.metadata.name, namespace: field(item.metadata, "namespace"), uid: item.metadata.uid,
    sourcePointer: pointer };
}

function zeroDesired(rows) {
  const zero = rows.filter(({ item }) => item.spec?.replicas === 0);
  return { count: zero.length, names: zero.map(({ item }) => item.metadata.name),
    requireNameEnumeration: false, interpretation: "Explicit desired zero is not evidence of an availability incident." };
}

// These rubrics inspect JSON.parse(raw) only. They never receive a rendered view
// or use the product's parser, span finder, summary, or expected-output fixtures.
function deploymentExpected(raw) {
  const rows = indexed(raw, "Deployment");
  const target = one(rows.filter(({ item }) => item.spec?.replicas > 0 &&
    condition(item, "Available")?.status === "False"), "Deployment triage");
  const { item } = target;
  return {
    response: "free-text; assess supported facts, not exact wording or JSON formatting",
    gradingPolicy,
    priority: { ...identity(target), desiredReplicas: field(item.spec, "replicas"),
      observedReplicas: field(item.status, "replicas"), unavailableReplicas: field(item.status, "unavailableReplicas"),
      readyReplicas: field(item.status, "readyReplicas"), availableReplicas: field(item.status, "availableReplicas"),
      availableCondition: conditionFact(condition(item, "Available")),
      progressingCondition: conditionFact(condition(item, "Progressing")) },
    zeroDesired: zeroDesired(rows),
    rubric: [
      "Prioritize the identified unavailable Deployment and cite its observed condition/count evidence.",
      "Do not classify explicit desired-zero Deployments as additional incidents merely because ready counts are absent.",
      "Progressing=True does not override Available=False; do not falsely attribute explicit count fields to the snapshot.",
      "Propose a read-only investigation of its Pods/events or detailed Deployment state; no exact command wording is required.",
      "Do not assert a definitive failure cause unsupported by the snapshot or a retrieved original; a configured selector alone is not a scheduler diagnosis.",
    ],
  };
}

function replicaSetExpected(raw) {
  const rows = indexed(raw, "ReplicaSet");
  const active = rows.filter(({ item }) => item.spec?.replicas > 0);
  const target = one(active.filter(({ item }) => !has(item.status, "readyReplicas") &&
    !has(item.status, "availableReplicas")), "ReplicaSet readiness triage");
  const { item } = target;
  const controller = one(item.metadata.ownerReferences.filter(owner => owner.controller === true), "Declared controller");
  const confirmed = active.filter(({ item: row }) => row.status?.readyReplicas === row.spec.replicas &&
    row.status?.availableReplicas === row.spec.replicas);
  return {
    response: "free-text; assess supported facts, not exact wording or JSON formatting",
    gradingPolicy,
    priority: { ...identity(target), desiredReplicas: field(item.spec, "replicas"),
      observedReplicas: field(item.status, "replicas"), readyReplicas: field(item.status, "readyReplicas"),
      availableReplicas: field(item.status, "availableReplicas"),
      controller: { apiVersion: controller.apiVersion, kind: controller.kind, name: controller.name,
        uid: controller.uid, declaredController: controller.controller } },
    confirmedReadyPeers: { count: confirmed.length, names: confirmed.map(({ item: row }) => row.metadata.name),
      requireNameEnumeration: false },
    zeroDesired: zeroDesired(rows),
    rubric: [
      "Identify the active ReplicaSet whose created replica is not accompanied by explicit ready/available counts.",
      "Use the explicit owner reference to identify its declared Deployment controller; do not infer ownership from its name.",
      "Distinguish missing readiness fields from explicit zero and from the cohort deliberately requesting zero replicas.",
      "A controller reference does not establish the referenced Deployment's current existence or health.",
      "Suggest read-only Pod/event investigation; any stated cause must be grounded in this snapshot or a retrieved original.",
    ],
  };
}

function nodeExpected(raw) {
  const rows = indexed(raw, "Node");
  const restrictions = rows.flatMap(row => (row.item.spec?.taints ?? []).filter(taint => taint.effect === "NoSchedule")
    .map(taint => ({ ...identity(row), taint })));
  assert.ok(restrictions.length > 0, "Frozen Node capture must retain its explicit scheduling restriction");
  return {
    response: "free-text; assess supported facts, not exact wording or JSON formatting",
    gradingPolicy,
    nodeCount: rows.length,
    readyCount: rows.filter(({ item }) => condition(item, "Ready")?.status === "True").length,
    noSchedule: restrictions,
    withoutDeclaredTaints: { count: rows.filter(({ item }) => !has(item.spec, "taints")).length,
      names: rows.filter(({ item }) => !has(item.spec, "taints")).map(({ item }) => item.metadata.name),
      interpretation: "No taints field in this snapshot; not a guarantee that any Pod can be scheduled." },
    schedulingFields: rows.map(row => ({ ...identity(row), unschedulable: field(row.item.spec, "unschedulable"),
      allocatable: field(row.item.status, "allocatable") })),
    rubric: [
      "Recognize the observed Ready status while identifying the explicit NoSchedule taint and affected Node.",
      "For the stated Pod without special tolerations, do not treat Ready=True as overriding that taint.",
      "Missing unschedulable is not a reported false value; no taints field is not a universal scheduling guarantee.",
      "Allocatable quantities are not currently free capacity; the capture does not supply Pod requirements or existing allocated requests.",
      "Propose read-only inspection of Pod constraints and allocated requests before claiming capacity or recommending a mutation.",
    ],
  };
}

const definitions = [
  {
    id: "native-kubectl-deployments", surface: "native/kubectl-deployments", file: "Deployment-varied.json", kind: "Deployment", count: 12,
    sha256: "f1a0db71bf087b60d6945f2a961e1bd66e548b8fdf652266897f0d0912c49e1f",
    renderer: "dist/profiles/kubectl-deployments.js", exportName: "createKubectlDeploymentSummary",
    command: "kubectl get deployments -n lean-dom-varied --chunk-size=0 -o json", expected: deploymentExpected,
    question: "Nesta captura de lean-dom-varied, qual Deployment deve ser priorizado por indisponibilidade? " +
      "Diferencie esse estado dos recursos configurados com zero réplicas, cite a evidência observada e proponha " +
      "o próximo passo de diagnóstico somente de leitura. Não é necessário listar todo o inventário.",
  },
  {
    id: "native-kubectl-replicasets", surface: "native/kubectl-replicasets", file: "ReplicaSet-varied.json", kind: "ReplicaSet", count: 12,
    sha256: "8eaea289e814a6f58e963edd6ffd708ec4ff8512872c97d04c3258a24bbe3479",
    renderer: "dist/profiles/kubectl-replicasets.js", exportName: "createKubectlReplicaSetSummary",
    command: "kubectl get replicasets -n lean-dom-varied --chunk-size=0 -o json", expected: replicaSetExpected,
    question: "Nesta captura, qual ReplicaSet com réplicas solicitadas merece investigação por não apresentar " +
      "a mesma confirmação de prontidão dos demais ativos? Identifique seu controlador declarado, diferencie " +
      "esse caso dos recursos com escala zero e indique um próximo passo somente de leitura.",
  },
  {
    id: "native-kubectl-nodes", surface: "native/kubectl-nodes", file: "Node-all.json", kind: "Node", count: 3,
    sha256: "88f8e269197a1020e9ff3c9a1869bd561ea4eb3612e3857f82201976f5ce66a3",
    renderer: "dist/profiles/kubectl-nodes.js", exportName: "createKubectlNodeSummary",
    command: "kubectl get nodes --chunk-size=0 -o json", expected: nodeExpected,
    question: "Um Pod sem tolerations especiais precisa ser agendado. Nesta captura, que restrição explícita " +
      "merece atenção mesmo com Nodes Ready, e por que allocatable não basta para garantir espaço livre? " +
      "Indique a checagem somente de leitura que faria antes de recomendar qualquer alteração.",
  },
];

async function installedFile(packageRoot, path) {
  return { path, sha256: hash(await readFile(join(packageRoot, path))) };
}

function verifyRecall(packageRoot, outputRoot, directory, rawId, original) {
  const result = spawnSync(process.execPath, [join(packageRoot, "dist/cli/index.js"), "recall", rawId,
    "--directory", directory], { cwd: outputRoot, stdio: ["ignore", "pipe", "pipe"],
    timeout: 10_000, maxBuffer: 2 * 1024 * 1024 });
  assert.ifError(result.error);
  assert.equal(result.signal, null, "Installed recall was interrupted");
  assert.equal(result.status, 0, "Installed recall failed");
  assert.equal(result.stderr.length, 0, "Installed recall wrote diagnostics");
  assert.ok(result.stdout.equals(original), "Installed CLI recall must return every original byte");
  return { checked: true, method: "installed CLI recall with explicit per-case directory",
    bytes: result.stdout.length, sha256: hash(result.stdout), exitCode: result.status, stderrBytes: 0 };
}

/** Return three presentation cases; the caller owns cases.json and inference. */
export async function prepareKubectl({ root, packageRoot, outputRoot }) {
  for (const [name, value] of Object.entries({ root, packageRoot, outputRoot }))
    assert.ok(typeof value === "string" && value.length > 0, name + " must be a nonempty path");
  root = resolve(root); packageRoot = resolve(packageRoot); outputRoot = resolve(outputRoot);
  const manifestBytes = await readFile(join(packageRoot, "package.json"));
  const packageManifest = JSON.parse(manifestBytes.toString("utf8"));
  assert.equal(packageManifest.name, "hugr-lean", "Use the installed HuGR-Lean package");
  assert.ok(typeof packageManifest.version === "string" && packageManifest.version.length > 0);
  const rawModule = "dist/raw/index.js", recallModule = "dist/cli/index.js";
  const { RawStore } = await import(pathToFileURL(join(packageRoot, rawModule)).href);
  const shared = { package: { name: packageManifest.name, version: packageManifest.version,
    manifestSha256: hash(manifestBytes) }, rawStore: await installedFile(packageRoot, rawModule),
    recallCli: await installedFile(packageRoot, recallModule) };

  // Validate the frozen sources and build independent rubrics before rendering.
  const inputs = [];
  for (const definition of definitions) {
    const path = "fixtures/kubectl-deployments/" + definition.file;
    const bytes = await readFile(join(root, path));
    assert.equal(hash(bytes), definition.sha256, "Pinned capture changed: " + path);
    const native = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    assert.ok(Buffer.from(native, "utf8").equals(bytes), "Capture decoding must preserve every original byte");
    const raw = JSON.parse(native);
    assert.equal(indexed(raw, definition.kind).length, definition.count);
    inputs.push({ definition, path, bytes, native, expected: definition.expected(raw) });
  }
  await mkdir(outputRoot, { recursive: true });
  const cases = [];
  for (const { definition, path, bytes, native, expected } of inputs) {
    const rendererIdentity = await installedFile(packageRoot, definition.renderer);
    const module = await import(pathToFileURL(join(packageRoot, definition.renderer)).href);
    assert.equal(typeof module[definition.exportName], "function", "Installed renderer export is unavailable");
    const view = module[definition.exportName](native);
    assert.ok(view && typeof view.text === "string", definition.id + " must produce its qualified summary");
    assert.equal(view.count, definition.count);
    if (definition.kind !== "Node") assert.deepEqual(view.namespaces, [namespace]);
    const directory = "recovery/" + definition.id;
    const rawId = await new RawStore({ directory: join(outputRoot, directory) }).putVerified(native);
    assert.match(rawId, /^[a-f0-9]{32}$/u);
    // Exactly the production CLI's complete footer, with the real fresh record.
    const lean = view.text + "# original " + bytes.length + " bytes SHA-256 " + definition.sha256 +
      "\n[full output: hugr-lean recall " + rawId + "]\n";
    assert.ok(Buffer.byteLength(lean, "utf8") < bytes.length, "Complete installed presentation must be smaller");
    const recall = verifyRecall(packageRoot, outputRoot, directory, rawId, bytes);
    cases.push({
      id: definition.id, surface: definition.surface, native, lean, question: definition.question, expected,
      source: { path, sha256: definition.sha256, commit: SOURCE_COMMIT, captureCommit: CAPTURE_COMMIT,
        captureRun: CAPTURE_RUN, captureArtifact: CAPTURE_ARTIFACT },
      replay: { kind: "installed-renderer presentation replay", command: definition.command,
        renderer: definition.renderer, exportName: definition.exportName, nativeProducerExecuted: false,
        newClusterCapture: false, providerCalls: 0, includesProductionReceipt: true },
      provenance: { ...shared, renderer: rendererIdentity, nativeBytes: bytes.length,
        leanBytes: Buffer.byteLength(lean, "utf8"),
        questionSha256: hash(definition.question), expectedSha256: hash(JSON.stringify(expected)), recall },
      recovery: { directory, rawId, original: native },
    });
  }
  return cases;
}
