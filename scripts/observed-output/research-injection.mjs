// CI/research only. Never register held Kafka reducers in the distributed product.
import assert from "node:assert/strict";
import { cp, mkdir, writeFile, realpath } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HELD = ["auto-kafka-search", "auto-kafka-copy"];
export function assertHeld(defaults) {
  const ids = defaults.map(entry => entry.id);
  assert.equal(new Set(ids).size, ids.length, "Duplicate default reducer");
  assert.ok(HELD.every(id => !ids.includes(id)), "Held Kafka reducer entered production defaults");
  assert.equal(ids.filter(id => id === "auto-json").length, 1, "Missing or ambiguous JSON fallback");
}
export function researchRegistry(defaults, search, copy) {
  assertHeld(defaults);
  assert.equal(typeof search, "function"); assert.equal(typeof copy, "function");
  const at = defaults.findIndex(entry => entry.id === "auto-json");
  return Object.freeze([...defaults.slice(0, at), Object.freeze({ id: HELD[0], reduce: search }),
    Object.freeze({ id: HELD[1], reduce: copy }), ...defaults.slice(at)]);
}
const moduleURL = (dist, file) => pathToFileURL(path.join(dist, file)).href;
export async function loadResearchFilter(dist, enabled) {
  assert.equal(typeof enabled, "boolean");
  const root = await realpath(dist);
  const { filterAutomatic } = await import(moduleURL(root, "core/automatic.js"));
  const { automaticReducers } = await import(moduleURL(root, "core/automatic-registry.js"));
  assertHeld(automaticReducers);
  let reducers = automaticReducers;
  if (enabled) {
    const { reduceAutomaticKafkaSearch } = await import(moduleURL(root, "profiles/auto-kafka-search.js"));
    const { reduceAutomaticKafkaCopy } = await import(moduleURL(root, "profiles/auto-kafka-copy.js"));
    reducers = researchRegistry(automaticReducers, reduceAutomaticKafkaSearch, reduceAutomaticKafkaCopy);
  }
  return { reducerIds: reducers.map(entry => entry.id), filterAutomatic: (observation, options = {}) =>
    filterAutomatic(observation, { ...options, reducers }) };
}
export async function writeResearchPlugin(dist, file) {
  const root = await realpath(dist);
  const source = `// Temporary research proof plugin; not installed or exported by the package.
import assert from "node:assert/strict";
import { loadResearchFilter } from ${JSON.stringify(import.meta.url)};
import { createAfterHook } from ${JSON.stringify(moduleURL(root, "opencode/index.js"))};
import { parseOptions } from ${JSON.stringify(moduleURL(root, "opencode/config.js"))};
const { filterAutomatic } = await loadResearchFilter(${JSON.stringify(root)}, true);
export default async function researchOnly(_context, value) {
  const options = parseOptions(value);
  assert(options && options.mode === "lossless" && options.raw === undefined && typeof options.automatic === "boolean", "Research-only proof options required");
  return { "tool.execute.after": createAfterHook(options, { automaticFilter: filterAutomatic }) };
}
`;
  await writeFile(file, source, { flag: "wx" });
  return file;
}
export async function prepareUtilityModule(dist, target) {
  const source = await realpath(dist), out = path.resolve(target);
  assert(out !== source && !out.startsWith(source + path.sep) && !source.startsWith(out + path.sep), "Research build must be separate");
  await mkdir(out);
  await cp(source, out, { recursive: true, force: false, errorOnExist: true });
  await writeFile(path.join(out, "package.json"), '{"type":"module"}\n', { flag: "wx" });
  await cp(fileURLToPath(import.meta.url), path.join(out, "core/research-injection.js"), { force: false, errorOnExist: true });
  const file = path.join(out, "core/automatic-research.js");
  await writeFile(file, `import { fileURLToPath } from "node:url";
import { loadResearchFilter } from "./research-injection.js";
export const { filterAutomatic } = await loadResearchFilter(fileURLToPath(new URL("../", import.meta.url)), true);
`, { flag: "wx" });
  return file;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  assert.equal(process.argv.length, 4); assert.equal(process.argv[2], "--prepare-utility");
  console.log(await prepareUtilityModule(fileURLToPath(new URL("../../dist/", import.meta.url)), process.argv[3]));
}
