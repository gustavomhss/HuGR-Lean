#!/usr/bin/env node
// Prospective gated delivery: real Kafka/OpenCode boundary, local fixture model, no utility or promotion claim.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, readFile, realpath, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { runHostCase } from "../automatic-host-proof.mjs";
import { filterAutomatic } from "../../dist/core/automatic.js";
import { reduceAutomaticJson } from "../../dist/profiles/auto-json.js";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const env = process.env;
for (const name of ["KAFKA_MCP_BIN", "HUGR_OPENCODE_BINARY", "HUGR_SMOKE_DEPS", "OBSERVED_PROOF_OUTPUT", "INTEGRATION_PACKAGE_DIR"])
  assert.ok(env[name], `Missing ${name}`);
const directory = path.resolve(env.OBSERVED_PROOF_OUTPUT); await mkdir(directory, { recursive: false });
const binary = await realpath(env.KAFKA_MCP_BIN);
const hash = value => createHash("sha256").update(value).digest("hex");
assert.equal(hash(await readFile(binary)), "cb7d22ccc14dbf48e5a5635b6ae9dddda75aca8fcf865ba83774e987cb697332", "Unpinned producer binary");
assert.equal(hash(await readFile(env.HUGR_OPENCODE_BINARY)), "2fee0aef0b324aee38da52198a39bc344737996a4f0a9fc7926daafe9a0a28c2", "Unpinned OpenCode binary");
const sha = execFileSync("git", ["rev-parse", "HEAD"], { cwd: ROOT, encoding: "utf8" }).trim();
if (env.CANDIDATE_SHA) assert.equal(sha, env.CANDIDATE_SHA);
const packageDirectory = path.resolve(env.INTEGRATION_PACKAGE_DIR);
const provenance = JSON.parse(await readFile(path.join(packageDirectory, "package-provenance.json"), "utf8"));
assert.equal(provenance.candidateSHA, sha); assert.equal(provenance.defaultIsolation, true);
const tarballSHA256 = hash(await readFile(path.join(packageDirectory, provenance.filename)));
assert.equal(tarballSHA256, provenance.sha256);
const plugin = path.join(packageDirectory, "consumer/node_modules/hugr-lean/dist/index.js");
const options = { mode: "lossless", automatic: true, raw: false };
const syscallTrace = true; // Prospective delivery qualification always requires the complete native trace.
const searchDirectory = path.resolve(env.KAFKA_CAPTURE ?? path.join(ROOT, "fixtures/observed-output/kafka/native"));
const copyDirectory = path.resolve(env.MULTIHOP_CAPTURE ?? path.join(ROOT, "fixtures/observed-output/multihop/native"));
const searchConfig = path.resolve(env.KAFKA_CONFIG ?? path.join(ROOT, "fixtures/observed-output/kafka/setup/kafka-mcp.yaml"));
const copyConfig = path.join(copyDirectory, "kafka-mcp.json");
const cases = [
  { id: "search-difference", family: "search", file: "difference" },
  { id: "search-limited", family: "search", file: "limited" },
  { id: "search-no-gain", family: "search", file: "no-gain" },
  { id: "search-disabled", family: "search", file: "difference", disabled: true },
  { id: "copy-versions", family: "copy", file: "case-1-versions" },
  { id: "copy-partial", family: "copy", file: "case-2-partial-fanout" },
  { id: "copy-no-gain", family: "copy", file: "case-4-no-gain" },
  { id: "copy-disabled", family: "copy", file: "case-1-versions", disabled: true },
];
const reports = [];
for (const item of cases) {
  const area = path.join(directory, item.id); await mkdir(area);
  const search = item.family === "search", endpoint = search ? "w0" : "w0-multihop";
  const argsFile = path.join(search ? searchDirectory : copyDirectory, item.file + (search ? ".arguments.json" : ".request.json"));
  const sourceArgs = JSON.parse(await readFile(argsFile, "utf8"));
  const toolArgs = search ? sourceArgs : sourceArgs.arguments;
  const toolName = search ? "kafka_search_messages" : "kafka_copy_message";
  const trace = path.join(area, "producer.strace");
  // strace is proof instrumentation around the unchanged producer, not a new MCP server or per-call tool prefix.
  // Keep the producer as OpenCode's direct child so its SDK closes stdin before fallback signals.
  // A separate tracer process group protects its final flush from the harness's group cleanup.
  const command = syscallTrace ? ["strace", "--daemonize=pgroup", "-ff", "-ttt", "-s", "1048576", "-xx", "-e",
    "trace=execve,read,write,writev,clone,clone3,exit_group", "-o", trace, "--", binary, "--endpoint", endpoint]
    : [binary, "--endpoint", endpoint];
  const report = await runHostCase({ binary: env.HUGR_OPENCODE_BINARY, dependencies: env.HUGR_SMOKE_DEPS,
    plugin, pluginOptions: options, disabled: item.disabled ?? false, kind: "mcp-observed-output", toolName, toolArgs,
    timeout: 120000, mcp: { kafka: { type: "local", command, enabled: true, timeout: 60000,
      environment: { CONFIG_FILE: search ? searchConfig : copyConfig, LOG_LEVEL: "debug", LOG_PRETTY: "false" } } } });
  const sourceReport = path.join(report.root, "report.json");
  const execution = syscallTrace ? JSON.parse(execFileSync("python3", [path.join(ROOT, "scripts/observed-output/mcp-trace.py"), trace,
    binary, endpoint, sourceReport, area], { encoding: "utf8", timeout: 30000, maxBuffer: 2 * 1024 * 1024 })) : undefined;
  const before = report.hooks[0].output.content[0].text, after = report.hooks[1].output.content[0].text;
  assert.equal(report.result.content, after);
  const observation = { source: "mcp", tool: toolName, args: toolArgs, metadata: {}, output: before,
    status: "success", completeness: "complete" };
  const generic = filterAutomatic(observation, { reducers: [{ id: "auto-json", reduce: reduceAutomaticJson }] });
  assert.deepEqual(filterAutomatic(observation), generic, "Held Kafka reducer entered the default core");
  const expected = item.disabled ? before : "replacement" in generic ? generic.replacement : before;
  assert.equal(after, expected, "Installed native hook changed stable fallback behavior");
  assert.equal(after, before, "Pinned native producer's compact JSON must remain byte exact");
  if (execution) assert.equal(execution.nativeTextSHA256, hash(before));
  await writeFile(path.join(area, "before.txt"), before); await writeFile(path.join(area, "after.txt"), after);
  await writeFile(path.join(area, "next-model.txt"), report.result.content);
  await writeFile(path.join(area, "host-report.json"), JSON.stringify(report, null, 2) + "\n");
  const result = { case: item.id, candidateSHA: sha, tarballSHA256, tool: toolName, arguments: toolArgs,
    configuration: { ...options, ...(item.disabled ? { automatic: false } : {}) },
    inputBytes: Buffer.byteLength(before), outputBytes: Buffer.byteLength(after), modelBytes: Buffer.byteLength(report.result.content),
    inputSHA256: hash(before), outputSHA256: hash(after), modelSHA256: hash(report.result.content),
    nativeToolCalls: execution?.nativeToolCalls ?? null, hostNativeCompletions: 1, syscallTrace,
    modelRequests: report.requests, defaultKafkaIsolation: true, genericProfile: generic.profile ?? null,
    untouchedControl: true, hostArtifacts: report.root, fixtureModelController: true, realModelUtility: false };
  reports.push(result); await writeFile(path.join(area, "result.json"), JSON.stringify(result, null, 2) + "\n");
  console.log(JSON.stringify({ case: item.id, inputBytes: result.inputBytes, outputBytes: result.outputBytes, nativeToolCalls: result.nativeToolCalls }));
}
const genericControls = [];
for (const [kind, disabled] of [["mcp-json", false], ["mcp-attachments", false], ["mcp-error", false], ["mcp-json", true]]) {
  const report = await runHostCase({ binary: env.HUGR_OPENCODE_BINARY, dependencies: env.HUGR_SMOKE_DEPS,
    plugin, pluginOptions: options, kind, disabled, timeout: 120000 });
  genericControls.push({ kind, disabled, requests: report.requests, hostArtifacts: report.root,
    scope: "Real OpenCode with local MCP fixture; no live Kafka producer in these generic controls" });
}
assert.equal(reports.length, 8); assert.equal(genericControls.length, 4);
await writeFile(path.join(directory, "report.json"), JSON.stringify({ candidateSHA: sha, tarballSHA256,
  qualified: true, defaultKafkaIsolation: true, genericControls,
  host: "OpenCode 1.18.17", producer: "kafka-mcp 0.2.8 / 0988c0c220d909d40643632ef875c4a568a0f089",
  syscallTrace, boundary: syscallTrace
    ? "Complete observed native producer lifetime: syscall stdin/stdout, before/after existing plugin hook, actual next-model HTTP result. One tools/call per case; parameters/argv unchanged. This does not enumerate all broker traffic from the host."
    : "Transport-only local check: before/after existing plugin hook and actual next-model HTTP result. Native syscall execution/argv proof is NOT established by this run; full CI mode is required.",
  limitation: "Installed default Kafka nonactivation and generic fallback only. Experimental reconstruction and utility remain evidence of their original pinned source. The fixture model establishes byte passage, not real-model utility.",
  otherOutputProcessors: "Before/after observers only", reports }, null, 2) + "\n");
