#!/usr/bin/env node
// Paired built-runner measurements. Generated load shapes are not native support or utility evidence.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { performance } from "node:perf_hooks";
import { loadResearchFilter } from "./research-injection.mjs";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const hash = value => createHash("sha256").update(value).digest("hex");
const bytes = value => Buffer.byteLength(value, "utf8");
const percentile = values => [...values].sort((a, b) => a - b)[Math.ceil(values.length * 0.95) - 1];

if (process.argv[2] === "--worker") {
  const [, , , file, enabled, configuredLimit] = process.argv;
  const observation = JSON.parse(await readFile(file, "utf8"));
  assert(["yes", "no"].includes(enabled));
  const { filterAutomatic, reducerIds } = await loadResearchFilter(path.join(ROOT, "dist"), enabled === "yes");
  const options = { maxInputBytes: Number(configuredLimit) };
  const run = () => {
    const start = performance.now(), result = filterAutomatic(observation, options);
    return { milliseconds: performance.now() - start, result };
  };
  const cold = run();
  for (let index = 0; index < 5; index++) run();
  const times = []; let last;
  for (let index = 0; index < 30; index++) { last = run(); times.push(last.milliseconds); }
  process.stdout.write(JSON.stringify({ enabled: enabled === "yes", reducerIds, scope: enabled === "yes" ? "explicit research injection" : "product defaults", coldMilliseconds: cold.milliseconds,
    warmMilliseconds: times, p95Milliseconds: percentile(times), peakRSSKiB: process.resourceUsage().maxRSS,
    status: last.result.status, reason: last.result.reason, profile: last.result.profile,
    inputBytes: last.result.inputBytes, outputBytes: last.result.outputBytes }) + "\n");
} else {
  const destination = process.argv[2];
  assert.ok(destination, "usage: resources.mjs NEW_OUTPUT_DIRECTORY");
  const directory = path.resolve(destination); await mkdir(directory, { recursive: false });
  const kafka = JSON.parse(await readFile(path.join(ROOT, "fixtures/observed-output/kafka/native/difference.text.json"), "utf8"));
  const copy = JSON.parse(await readFile(path.join(ROOT, "fixtures/observed-output/multihop/native/case-1-versions.txt"), "utf8"));
  const cases = [];
  for (const family of ["search", "copy"]) for (const limit of [4, 16]) for (const shape of family === "search"
    ? ["repetitive", "high-cardinality", "deep-json-decline"] : ["repetitive", "high-cardinality"]) {
    const size = limit * 1024 * 1024, count = 64;
    const original = family === "search" ? kafka : copy;
    const source = structuredClone(original);
    const rows = Array.from({ length: count }, (_, index) => {
      const row = structuredClone(family === "search" ? kafka.matches[0] : copy.results[0]);
      const message = family === "search" ? row : row.result.message;
      message.offset = index; message.partition = 0; message.value = ""; message.value_bytes = 0;
      message.format = shape === "deep-json-decline" ? "json" : "text";
      if (shape === "high-cardinality") {
        message.key = `unique-key-${index}`;
        message.timestamp = new Date(Date.UTC(2026, 0, 1, 0, 0, index)).toISOString();
        message.headers = Object.fromEntries(Object.keys(message.headers).map(key => [key, `${key}-${index}`]));
      }
      if (family === "copy") {
        row.index = index; row.result.source_offset = index; row.result.written_offset = index;
        row.result.note = `copied to cluster ${row.result.destination_cluster} topic ${row.result.destination_topic} partition 0 offset ${index}`;
        if (shape === "high-cardinality") row.result.warnings = row.result.warnings.map(warning => `${warning} (${index})`);
      }
      return row;
    });
    let args;
    if (family === "search") {
      source.matches = rows; source.match_count = count; source.scanned_messages = count;
      source.matches_by_partition = [{ matches: count, partition: 0 }];
      source.scanned_ranges = [{ end: count, partition: 0, start: 0 }];
      args = { topic: source.topic, direction: "oldest_first", max_matches: count,
        max_messages_scanned: count, max_value_bytes: 1024 * 1024, timeout_seconds: 10 };
    } else {
      source.results = rows; source.succeeded = count; source.applied = count;
      args = { confirm: true, items: rows.map(row => ({ source_topic: row.result.source_topic,
        source_partition: 0, source_offset: row.index, destination_topic: row.result.destination_topic, max_value_bytes: 1024 * 1024 })) };
    }
    // Fixed-width ASCII payloads make both shapes equal-sized. There are 64 distinct values in the
    // high-cardinality case; exact sharing across rows is unavailable. No data is generated in the worker.
    const fill = length => rows.forEach((row, index) => {
      const message = family === "search" ? row : row.result.message;
      const pattern = shape === "repetitive" ? "x" : hash(`observed-output-${family}-${index}`);
      message.value = shape === "deep-json-decline"
        ? "[".repeat(Math.floor((length - 1) / 2)) + "0" + "]".repeat(Math.floor((length - 1) / 2))
        : pattern.repeat(Math.ceil(length / pattern.length)).slice(0, length);
      message.value_bytes = bytes(message.value);
    });
    let length = Math.floor((size - bytes(JSON.stringify(source))) / count);
    fill(length);
    while (bytes(JSON.stringify(source)) > size) fill(--length);
    let output = JSON.stringify(source);
    assert.ok(size - bytes(output) < count * 10, "Unexpected boundary padding");
    output += " ".repeat(size - bytes(output));
    assert.equal(bytes(output), size);
    const observation = { source: "mcp", tool: family === "search" ? "kafka_search_messages" : "kafka_copy_message",
      args, output, metadata: {}, status: "success", completeness: "complete" };
    const label = `${family}-${limit}MiB-${shape}`, file = path.join(directory, `${label}.json`);
    await writeFile(file, JSON.stringify(observation));
    const pair = [];
    for (const enabled of cases.length % 2 ? [true, false] : [false, true]) {
      const worker = spawnSync(process.execPath, [fileURLToPath(import.meta.url), "--worker", file, enabled ? "yes" : "no", String(size)],
        { cwd: ROOT, encoding: "utf8", timeout: 180000, maxBuffer: 2 * 1024 * 1024 });
      assert.equal(worker.error, undefined); assert.equal(worker.status, 0, worker.stderr);
      pair.push(JSON.parse(worker.stdout));
    }
    const enabled = pair.find(item => item.enabled), disabled = pair.find(item => !item.enabled);
    const expectedProfile = family === "search" ? "auto-kafka-search" : "auto-kafka-copy";
    assert.ok(!disabled.profile?.startsWith("auto-kafka-"), "Disabled measurement used a new reducer");
    if (shape === "repetitive") {
      assert.equal(enabled.status, "reduced", "Repetitive positive control did not reduce");
      assert.equal(enabled.profile, expectedProfile, "Positive control missed its intended reducer; check build/registration/schema");
      assert.ok(enabled.outputBytes < enabled.inputBytes);
    }
    if (shape === "deep-json-decline") assert.ok(!enabled.profile?.startsWith("auto-kafka-"), "Decoded JSON body bypassed bounded admission");
    const pairedWarmIncrements = enabled.warmMilliseconds.map((time, index) => time - disabled.warmMilliseconds[index]);
    const p95IncrementMilliseconds = percentile(pairedWarmIncrements);
    const peakRSSIncrementMiB = (enabled.peakRSSKiB - disabled.peakRSSKiB) / 1024;
    const multiplier = limit / 4;
    const entry = { label, shape, inputBytes: size, inputSHA256: hash(output), rows: count,
      enabled, disabled, pairedWarmIncrements, p95IncrementMilliseconds, peakRSSIncrementMiB,
      acceptance: p95IncrementMilliseconds <= 250 * multiplier && peakRSSIncrementMiB <= 64 * multiplier,
      admission: enabled.profile?.startsWith("auto-kafka-") ? "new reducer accepted" : "new reducer declined; not compression evidence" };
    cases.push(entry); await writeFile(path.join(directory, `${label}.measurement.json`), JSON.stringify(entry, null, 2) + "\n");
    console.log(JSON.stringify({ label, accepted: entry.admission, p95IncrementMilliseconds, peakRSSIncrementMiB, pass: entry.acceptance }));
  }
  const { filterAutomatic } = await import("../../dist/core/automatic.js");
  const over = { source: "mcp", tool: "kafka_search_messages", args: {}, output: "x".repeat(16 * 1024 * 1024 + 1),
    metadata: {}, status: "success", completeness: "complete" };
  const refused = filterAutomatic(over, { maxInputBytes: 16 * 1024 * 1024 });
  assert.equal(refused.reason, "input_limit"); assert.equal(refused.replacement, undefined);
  const report = { candidateSHA: process.env.CANDIDATE_SHA ?? null, node: process.version, platform: os.platform(),
    release: os.release(), architecture: os.arch(), cpu: os.cpus()[0]?.model,
    method: "Paired separate processes, same built runner and input; 5 warmups + 30 timed calls. Absolute process peak RSS includes input loading and cold call equally in both conditions. Cold filter time reported separately; no claim about service/host startup.",
    synthetic: true, productionActivation: false, scope: "research injection versus unchanged product defaults", cases, overLimit: { bytes: bytes(over.output), reason: refused.reason, unchanged: true },
    pass: cases.every(entry => entry.acceptance) };
  await writeFile(path.join(directory, "report.json"), JSON.stringify(report, null, 2) + "\n");
  if (!report.pass) process.exitCode = 1;
}
