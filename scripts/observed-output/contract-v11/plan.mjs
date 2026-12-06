// Protocol 11 plan. No process, model, or producer calls occur on import.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CLIENT, MODEL, ENVIRONMENT, ARGV, clientConfig } from "../utility-client.mjs";
import { LIFECYCLE, CLEANUP_BOUNDS } from "../utility-client-lifecycle.mjs";
import { NATIVE_DEPENDENCIES_SPEC } from "../utility-client-dependencies.mjs";
import { NODE_RUNTIME, validateCurrentNode, validateNodeIdentity, validateSetupReceipt, validateNativeDependencySource } from "../utility-codemode-v10-plan.mjs";
import { SOURCE_TREE, CASE_IDS, json, hash, safe, artifact, put, names, verified, checkedModelMetadata } from "../utility-codemode-plan.mjs";
import { SYSTEM } from "../utility.mjs";
import { validateNativeCorpus } from "./corpus-admission.mjs";
import { readTaskRevision } from "./task-revision.mjs";
export { CLIENT, MODEL, NODE_RUNTIME, SOURCE_TREE, CASE_IDS, LIFECYCLE, CLEANUP_BOUNDS, json, hash, safe, artifact, put, names, verified,
  checkedModelMetadata, validateCurrentNode, validateNodeIdentity, validateSetupReceipt, validateNativeDependencySource };
export const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, "../../..");
export const PROTOCOL = "CLIENT-UTILITY-CONTRACT-V11-PROTOCOL.md";
export const CONDITIONS = ["native-current", "lean-current", "native-explicit", "lean-explicit"];
export const CONTRACT_SHA256 = "4c2a6f8a1b0ca42f212d63d1d86d4ef252696e71f706fb2ac6acd6b52832a86d";
export const SYSTEM_HASHES = Object.freeze({ current: "d15b8a36d5de61e1b41bd4b5166b79515f78892391b5b57ae5891703c05172a3",
  explicit: "09124cb8b8cd1f6fcc027b61990ba48a11eab08ef753f226557806d09a0a4788" });
export const CONTROLS = { protocol: 11, client: CLIENT, model: MODEL, environment: ENVIRONMENT, argv: ARGV, lifecycle: LIFECYCLE,
  nodeRuntime: NODE_RUNTIME, nativeDependencies: NATIVE_DEPENDENCIES_SPEC,
  scope: "Four fresh native cases crossed with original/Lean evidence and current/explicit system contracts; native no-tools final answers only",
  cap: { workflowMilliseconds: 300000, observerCleanupReserveMilliseconds: 10000, minimumSubmissionIntervalMilliseconds: 10000,
    modelOutputTokens: 4096, plannedSubmissions: 32, modelRepairs: 0, operatorRetries: 0, availabilityRequests: 0,
    nativeRetries: "unchanged pinned host policy; every observed SDK attempt counts" } };
export function checkedContracts(contractBytes, systems) {
  const contract = JSON.parse(contractBytes);
  assert.equal(hash(contractBytes), CONTRACT_SHA256, "Frozen prospective contract changed");
  assert.equal(contract.schema, "response-contract-study-v11-1"); assert.equal(contract.historicalCandidateSourceTree, SOURCE_TREE);
  assert.deepEqual(contract.conditions, CONDITIONS); assert.equal(contract.plannedFreshSubmissions, 32);
  for (const variant of ["current", "explicit"]) {
    assert.equal(typeof systems[variant], "string"); assert.equal(hash(systems[variant]), SYSTEM_HASHES[variant]);
    assert.equal(hash(systems[variant]), contract[variant].sha256); assert.equal(Buffer.byteLength(systems[variant]), contract[variant].bytes);
  }
  assert.equal(systems.current, SYSTEM); return contract;
}
export async function readContracts(directory = HERE) {
  const contractBytes = await readFile(path.join(directory, "contract.json"));
  const systems = Object.fromEntries(await Promise.all(["current", "explicit"].map(async key => [key, await readFile(path.join(directory, key + ".txt"), "utf8")])));
  return { contractBytes, systems, contract: checkedContracts(contractBytes, systems) };
}
export function checkedPublicEndpoints(bytes, receiptBytes) {
  const metadata = JSON.parse(bytes), receipt = JSON.parse(receiptBytes);
  assert.equal(receipt.sha256, hash(bytes)); assert.equal(receipt.bytes, bytes.length); assert.equal(receipt.modelRequests, 0);
  assert.equal(receipt.url, "https://openrouter.ai/api/v1/models/nvidia/nemotron-3-ultra-550b-a55b:free/endpoints");
  assert(Number.isFinite(Date.parse(receipt.retrievedAt))); assert.equal(metadata.data.id, MODEL.modelID);
  const endpoints = metadata.data.endpoints.filter(endpoint => endpoint.provider_name === MODEL.responseProvider && endpoint.tag === "nvidia");
  assert.equal(endpoints.length, 1); const endpoint = endpoints[0]; assert.equal(endpoint.model_id, MODEL.modelID);
  for (const key of ["prompt", "completion"]) assert.equal(Number(endpoint.pricing[key]), 0, "Selected public endpoint is not free");
  if (Object.hasOwn(endpoint.pricing, "request")) assert.equal(Number(endpoint.pricing.request), 0);
  assert(endpoint.supported_parameters.includes("temperature") && endpoint.supported_parameters.includes("max_tokens"));
  return metadata;
}
export function buildCorpus(manifest, sources) {
  assert.equal(manifest.schema, "contract-v11-native-corpus-1"); assert.equal(manifest.contractSHA256, CONTRACT_SHA256);
  assert.deepEqual(manifest.cases.map(entry => entry.id), CASE_IDS); assert(manifest.metadata && typeof manifest.metadata === "object");
  assert(Array.isArray(manifest.files) && manifest.files.length >= 12);
  assert.equal(new Set(manifest.files.map(item => safe(item.file))).size, manifest.files.length);
  for (const item of manifest.files) {
    const bytes = sources.get(item.file); assert(bytes, `Missing captured file: ${item.file}`);
    assert.equal(bytes.length, item.bytes); assert.equal(hash(bytes), item.sha256, `Changed native capture: ${item.file}`);
  }
  return manifest.cases.map(entry => {
    assert(typeof entry.question === "string" && entry.question.trim());
    assert(Array.isArray(entry.criticalRubric) && entry.criticalRubric.length && entry.criticalRubric.every(x => typeof x === "string" && x.trim()));
    assert(entry.oracleExpectedFacts && typeof entry.oracleExpectedFacts === "object" && !Array.isArray(entry.oracleExpectedFacts));
    for (const key of ["requestFile", "rpcFile", "textFile"]) assert(manifest.files.some(item => item.file === safe(entry[key])));
    const original = sources.get(entry.textFile).toString("utf8"), call = JSON.parse(sources.get(entry.requestFile));
    const packet = JSON.parse(sources.get(entry.rpcFile)).result;
    assert.equal(call.name, "copy_message"); assert.deepEqual(Object.keys(call).sort(), ["arguments", "name"]);
    assert(call.arguments && !Array.isArray(call.arguments)); assert.deepEqual(packet.content, [{ type: "text", text: original }]);
    assert.notEqual(packet.isError, true); if (Object.hasOwn(packet, "structuredContent")) assert.deepEqual(packet.structuredContent, JSON.parse(original));
    return { id: entry.id, question: entry.question, call, original, critical: entry.criticalRubric, expected: entry.oracleExpectedFacts,
      expectedReduction: entry.id !== "case-4-no-gain" };
  });
}
export async function readCorpus(directory) {
  const raw = await readFile(path.join(directory, "manifest.json")), manifest = JSON.parse(raw), sources = new Map();
  for (const item of manifest.files) sources.set(safe(item.file), await verified(directory, item));
  const { contract } = await readContracts();
  const provenance = validateNativeCorpus(manifest, sources, { contractSHA256: CONTRACT_SHA256, systems: SYSTEM_HASHES,
    contractFixedAt: contract.createdAt, sourceTree: SOURCE_TREE, nodeRuntime: NODE_RUNTIME });
  const capturedCorpus = buildCorpus(manifest, sources), revised = await readTaskRevision(raw, capturedCorpus);
  return { raw, manifest, sources, provenance, capturedCorpus, ...revised };
}
export const userPrompt = (entry, text) => `Question:\n${entry.question}\n\nNative call:\n${JSON.stringify(entry.call)}\n\nCompleted native result:\n${text}`;
export function matrixSlots() {
  const slots = [];
  for (const trial of [1, 2]) for (const [index, id] of CASE_IDS.entries()) {
    const rotated = [...CONDITIONS.slice(index), ...CONDITIONS.slice(0, index)]; if (trial === 2) rotated.reverse();
    for (const condition of rotated) {
      const [representation, contract] = condition.split("-");
      slots.push({ id: `${id}-${condition}-${trial}`, case: id, trial, condition, representation, contract,
        kind: "final", ordinal: slots.length + 1 });
    }
  }
  return slots;
}
export function studyPlan(corpus, views, systems) {
  assert.deepEqual(corpus.map(entry => entry.id), CASE_IDS); const prompts = new Map();
  for (const key of ["current", "explicit"]) assert.equal(hash(systems[key]), SYSTEM_HASHES[key]);
  const cases = corpus.map(entry => ({ ...entry, original: artifact(`sources/${entry.id}.txt`, entry.original),
    candidate: artifact(`views/${entry.id}.txt`, views.get(entry.id)) }));
  const workflows = matrixSlots().map(slot => {
    const entry = corpus.find(item => item.id === slot.case);
    const bytes = Buffer.from(userPrompt(entry, slot.representation === "native" ? entry.original : views.get(entry.id).toString("utf8")));
    const prompt = artifact(`prompts/${slot.id}.txt`, bytes); prompts.set(prompt.file, bytes);
    return { ...slot, prompt, systemSHA256: SYSTEM_HASHES[slot.contract] };
  });
  return { cases, workflows, systems, configs: Object.fromEntries(["current", "explicit"].map(key => [key, clientConfig(systems[key])])), prompts };
}
export function validateMatrix(manifest) {
  for (const [key, value] of Object.entries(CONTROLS)) assert.deepEqual(manifest[key], value, `Changed study control: ${key}`);
  const slots = matrixSlots(); assert.equal(manifest.workflows.length, 32);
  assert.deepEqual(manifest.workflows.map(({ prompt, systemSHA256, ...slot }) => slot), slots, "Changed frozen Latin order or slots");
  assert.deepEqual(manifest.cases.map(entry => entry.id), CASE_IDS);
  for (const variant of ["current", "explicit"]) {
    assert.equal(hash(manifest.systems[variant]), SYSTEM_HASHES[variant]);
    assert.deepEqual(manifest.configs[variant], clientConfig(manifest.systems[variant]), "Actual native config must use the condition system");
  }
  for (const slot of manifest.workflows) assert.equal(slot.systemSHA256, SYSTEM_HASHES[slot.contract]); return manifest;
}
