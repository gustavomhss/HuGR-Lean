import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import plugin from "../src/index.js";
import { filterAutomatic, type AutomaticObservation } from "../src/core/index.js";
import { reduceAutomaticJson } from "../src/profiles/auto-json.js";

const root = new URL("../fixtures/observed-output/", import.meta.url);
const read = (file: string): string => readFileSync(new URL(file, root), "utf8");
const generic = [{ id: "auto-json", reduce: reduceAutomaticJson }];
const cases: AutomaticObservation[] = [
  ...["difference", "identities", "limited", "no-gain"].map(name => ({
    tool: "kafka_search_messages", args: JSON.parse(read(`kafka/native/${name}.arguments.json`)),
    output: read(`kafka/native/${name}.text.json`),
  })),
  ...["case-1-versions", "case-2-partial-fanout", "case-3-unrelated-equal", "case-4-no-gain"].map(name => ({
    tool: "kafka_copy_message", args: JSON.parse(read(`multihop/native/${name}.request.json`)).arguments,
    output: read(`multihop/native/${name}.txt`),
  })),
].map(item => ({ ...item, source: "mcp", metadata: {}, status: "success", completeness: "complete" }));

function expected(observation: AutomaticObservation): string {
  const result = filterAutomatic(observation, { reducers: generic });
  return "replacement" in result ? result.replacement : observation.output;
}

test("default public core keeps every Kafka candidate on its stable generic fallback", () => {
  for (const observation of cases) {
    const before = structuredClone(observation);
    assert.deepEqual(filterAutomatic(observation), filterAutomatic(observation, { reducers: generic }),
      `${observation.tool}: a held experiment entered the default registry`);
    assert.deepEqual(observation, before, "Default filtering mutated native evidence");
  }
});

test("default public plugin keeps Kafka experiments isolated in summarize and lossless modes", async () => {
  for (const options of [{}, { mode: "lossless" }, { mode: "summarize" }]) {
    const hooks = await plugin({}, options), hook = hooks["tool.execute.after"];
    assert.equal(typeof hook, "function");
    for (const observation of cases) {
      const input = { tool: observation.tool, args: structuredClone(observation.args) }, inputBefore = structuredClone(input);
      const block = { type: "text", text: observation.output, annotations: { audience: ["assistant"] } };
      const image = { type: "image", mimeType: "image/png", data: "retained-native-attachment" };
      const structuredContent = { native: "retained", applied: false }, metadata = { source: "native" };
      const output = { content: [block, image], structuredContent, _meta: metadata };
      await hook!(input, output);
      const first = output.content[0]!; assert.ok("text" in first && "annotations" in first);
      assert.equal(first.text, expected(observation), `${observation.tool}: default plugin enabled a held experiment`);
      assert.deepEqual(input, inputBefore); assert.equal(output.content[1], image);
      assert.equal(output.structuredContent, structuredContent); assert.equal(output._meta, metadata);
      assert.deepEqual(first.annotations, block.annotations);
    }
  }
});

test("Kafka isolation preserves generic lexical JSON reduction and explicit automatic opt-out", async () => {
  const output = ' { "kind": "ordinary", "int64": 9007199254740993, "literal": "sameAs =0", "value": false } \n';
  const compact = '{"kind":"ordinary","int64":9007199254740993,"literal":"sameAs =0","value":false}';
  const observation: AutomaticObservation = { source: "mcp", tool: "kafka_search_messages", output, args: {},
    metadata: {}, status: "success", completeness: "complete" };
  const result = filterAutomatic(observation);
  assert.equal(result.status, "reduced"); assert.ok("replacement" in result);
  assert.equal(result.profile, "auto-json"); assert.equal(result.replacement, compact);
  const hooks = await plugin({}, {}), packet = { content: [{ type: "text", text: output }] };
  await hooks["tool.execute.after"]!({ tool: observation.tool, args: {} }, packet);
  assert.equal(packet.content[0]!.text, compact);
  const disabled = await plugin({}, { automatic: false }), original = structuredClone(packet);
  original.content[0]!.text = output;
  await disabled["tool.execute.after"]!({ tool: observation.tool, args: {} }, original);
  assert.equal(original.content[0]!.text, output);
  const off = await plugin({}, { raw: false });
  await off["tool.execute.after"]!({ tool: observation.tool, args: {} }, original);
  assert.equal(original.content[0]!.text, output);
});
