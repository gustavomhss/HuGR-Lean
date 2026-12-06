import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import { filterAutomatic } from "../src/core/automatic.js";
import { reduceAutomaticKafkaSearch } from "../src/profiles/auto-kafka-search.js";
import { reduceAutomaticKafkaCopy } from "../src/profiles/auto-kafka-copy.js";
import { assertKafkaSearchExact } from "./helpers/kafka-search-oracle.js";
import { assertCopyEquivalent } from "./helpers/kafka-copy-oracle.js";

const root = new URL("../fixtures/observed-output/", import.meta.url);
const read = (file: string) => readFileSync(new URL(file, root), "utf8");

test("observed-output namespace retains every frozen native capture and oracle", () => {
  for (const [family, count] of [["kafka", 32], ["multihop", 46], ["events", 24]] as const) {
    const lines = read(`${family}/SHA256SUMS`).trimEnd().split("\n");
    assert.equal(lines.length, count, `${family}: frozen inventory changed`);
    const paths = new Set<string>();
    for (const line of lines) {
      const match = /^([a-f0-9]{64})  ([^\\]+)$/.exec(line);
      assert.ok(match, `${family}: malformed checksum record`);
      const [, expected, file] = match;
      assert.ok(file && !file.startsWith("/") && !file.split("/").includes(".."));
      assert.ok(!paths.has(file)); paths.add(file);
      const raw = readFileSync(new URL(`${family}/${file}`, root));
      assert.equal(createHash("sha256").update(raw).digest("hex"), expected, `${family}/${file}`);
    }
  }
  assert.equal(JSON.parse(read("events/manifest.json")).decision, "HOLD");
  assert.equal(read("events/fork-78148ee/window-2-ws-order.text-0.txt"),
    read("events/fork-78148ee/window-3-ws-interrupted.text-0.txt"), "Closure is absent from the native message window");
});

test("explicit research reducers reach both preserved native MCP candidates", () => {
  const search = read("kafka/native/difference.text.json");
  const copy = read("multihop/native/case-1-versions.txt");
  const cases = [
    { tool: "kafka_search_messages", profile: "auto-kafka-search", output: search,
      args: JSON.parse(read("kafka/native/difference.arguments.json")), reduce: reduceAutomaticKafkaSearch, verify: assertKafkaSearchExact },
    { tool: "kafka_copy_message", profile: "auto-kafka-copy", output: copy,
      args: JSON.parse(read("multihop/native/case-1-versions.request.json")).arguments, reduce: reduceAutomaticKafkaCopy, verify: assertCopyEquivalent },
  ];
  for (const item of cases) {
    const result = filterAutomatic({ ...item, source: "mcp", metadata: {}, status: "success", completeness: "complete" },
      { reducers: [{ id: item.profile, reduce: item.reduce }] });
    assert.equal(result.status, "reduced"); assert.ok("replacement" in result);
    assert.equal("profile" in result && result.profile, item.profile);
    item.verify(item.output, result.replacement);
  }
});
