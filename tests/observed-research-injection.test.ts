import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { filterAutomatic } from "../src/core/automatic.js";
import { automaticReducers } from "../src/core/automatic-registry.js";
import { reduceAutomaticKafkaSearch } from "../src/profiles/auto-kafka-search.js";
import { reduceAutomaticKafkaCopy } from "../src/profiles/auto-kafka-copy.js";
import { assertKafkaSearchExact } from "./helpers/kafka-search-oracle.js";
import { assertCopyEquivalent } from "./helpers/kafka-copy-oracle.js";

const { researchRegistry, assertHeld } = await import(new URL("../scripts/observed-output/research-injection.mjs", import.meta.url).href);
const { partitionTests, pinnedResearch } = await import(new URL("../scripts/ci-test-partition.mjs", import.meta.url).href);
const read = (file: string) => readFile(new URL("../fixtures/observed-output/" + file, import.meta.url), "utf8");

test("retained research partition neither drops nor duplicates tests", () => {
  const files = [...pinnedResearch, "tests/product.test.ts"];
  const groups = partitionTests(files);
  assert.deepEqual(groups.general, ["tests/product.test.ts"]);
  assert.deepEqual(groups.research, pinnedResearch);
  assert.throws(() => partitionTests(files.slice(1)), /Missing pinned/);
  assert.throws(() => partitionTests([...files, files[0]]), /Duplicate/);
});

test("explicit research registry preserves the unchanged default order and refuses activation", () => {
  const before = automaticReducers.map(entry => entry.id);
  const research = researchRegistry(automaticReducers, reduceAutomaticKafkaSearch, reduceAutomaticKafkaCopy);
  assertHeld(automaticReducers);
  assert.deepEqual(research.filter((entry: { id: string }) => !entry.id.startsWith("auto-kafka-")), automaticReducers);
  assert.deepEqual(automaticReducers.map(entry => entry.id), before);
  assert.throws(() => assertHeld(research), /entered production/);
  assert.throws(() => researchRegistry(automaticReducers.filter(entry => entry.id !== "auto-json"), reduceAutomaticKafkaSearch, reduceAutomaticKafkaCopy), /fallback/);
});

test("held Kafka defaults remain native while explicitly injected research reconstructs exact data", async () => {
  const reducers = researchRegistry(automaticReducers, reduceAutomaticKafkaSearch, reduceAutomaticKafkaCopy);
  for (const [file, argFile, tool, profile, oracle] of [
    ["kafka/native/difference.text.json", "kafka/native/difference.arguments.json", "kafka_search_messages", "auto-kafka-search", assertKafkaSearchExact],
    ["multihop/native/case-1-versions.txt", "multihop/native/case-1-versions.request.json", "kafka_copy_message", "auto-kafka-copy", assertCopyEquivalent],
  ] as const) {
    const output = await read(file), input = JSON.parse(await read(argFile));
    const observation = { source: "mcp", tool, args: input.arguments ?? input, output, metadata: {},
      status: "success", completeness: "complete" } as const;
    const product = filterAutomatic(observation);
    // Narrow the discriminated result before inspecting reduction-only fields.
    assert.equal(product.status, "passthrough");
    assert.equal(product.inputBytes, Buffer.byteLength(output, "utf8"));
    assert.equal(product.outputBytes, product.inputBytes);
    assert(!("replacement" in product));
    assert(!("profile" in product));
    const research = filterAutomatic(observation, { reducers });
    assert.equal(research.status, "reduced"); assert.equal(research.profile, profile);
    assert(typeof research.replacement === "string");
    oracle(output, research.replacement);
  }
});
