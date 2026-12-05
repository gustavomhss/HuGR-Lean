// Required preservation probes: mutate only the owned profile, restore exact bytes, rerun green.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const root = new URL("../../", import.meta.url), source = new URL("src/profiles/auto-kafka-copy.ts", root);
const original = await readFile(source, "utf8");
const sha256 = value => createHash("sha256").update(value).digest("hex");
const run = pattern => {
  const result = spawnSync(process.execPath, ["--import", "tsx", "--test", "--test-name-pattern", pattern,
    "tests/auto-kafka-copy.test.ts"], { cwd: fileURLToPath(root), encoding: "utf8", timeout: 60_000, maxBuffer: 2 * 1024 * 1024 });
  if (result.error) throw result.error;
  return { status: result.status, log: `${result.stdout}${result.stderr}` };
};
const probes = [
  {
    name: "Shorten emitted and required source runs together",
    before: "const span: Span = [start, end];",
    after: "const span: Span = [start, end - (end - start > 20 ? 1 : 0)];",
    test: "^native Kafka copy corpus reconstructs every original byte, occurrence and explicit receipt$",
    reason: "kafka-copy-oracle",
    independent: true,
  },
  {
    name: "Remove source-message offset agreement",
    before: ' || integer(message.get("offset")) !== item.source_offset',
    after: "",
    test: "^closed copy schema, source relationships, order and native totals have conservative refusals$",
    reason: "The format-specific guard must decline",
    independent: false,
  },
  {
    name: "Remove UTC calendar consistency",
    before: "!utcTimestamp(timestamp)",
    after: 'typeof timestamp !== "string"',
    test: "^copy message UTC dates require a consistent calendar including leap years$",
    reason: "The format-specific guard must decline",
    independent: false,
  },
  {
    name: "Remove bounded JSON payload validation",
    before: '  if (scalar(message.get("format")) === "json" && scanJson(value, 0, 25000) < 0) return;\n',
    after: "",
    test: "^copy JSON bodies use bounded complete syntax validation without interpreting payload fields$",
    reason: "The format-specific guard must decline",
    independent: false,
  },
];
const results = [];
for (const probe of probes) {
  assert.equal(original.split(probe.before).length, 2, "Mutation must identify one owned source location");
  const positive = run(probe.test);
  assert.equal(positive.status, 0, positive.log);
  let negative;
  try {
    await writeFile(source, original.replace(probe.before, probe.after));
    negative = run(probe.test);
    assert.notEqual(negative.status, 0, "Load-bearing mutation must fail its protecting test");
    assert(negative.log.includes(probe.reason), `Unexpected mutation failure: ${negative.log}`);
    if (probe.independent) assert(!negative.log.includes("Invalid source-backed reduction"),
      "The renderer alone must not be the reason this preservation mutation fails");
  } finally { await writeFile(source, original); }
  assert.equal(await readFile(source, "utf8"), original);
  const restored = run(probe.test);
  assert.equal(restored.status, 0, restored.log);
  results.push({ name: probe.name, before: probe.before, after: probe.after, test: probe.test,
    greenBefore: positive.status, red: negative.status, greenRestored: restored.status,
    expectedFailure: probe.reason, independentReconstructionFailure: probe.independent,
    redOutputSha256: sha256(negative.log), restoredSourceSha256: sha256(await readFile(source)) });
}
const directory = new URL("fixtures/observed-output/multihop/w3/", root);
await mkdir(directory, { recursive: true });
const report = { checkedAt: new Date().toISOString(), node: process.version,
  sourceSha256: sha256(original), frozenOracleSha256: sha256(await readFile(new URL("fixtures/observed-output/multihop/oracle.json", root))),
  exactSourceRestored: (await readFile(source, "utf8")) === original, probes: results };
await writeFile(new URL("mutation-results.json", directory), `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report, null, 2));
