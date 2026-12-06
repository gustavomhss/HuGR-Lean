#!/usr/bin/env node
// Load-bearing stop mutation. Always restore exact bytes, then rerun the same test.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { ROOT, HERE, hash, json, validateCurrentNode } from "./plan.mjs";
const execute = promisify(execFile);
export async function mutationProof(out) {
  await validateCurrentNode(); await mkdir(out); const file = path.join(HERE, "runner.mjs"), original = await readFile(file);
  const target = "if (!status.complete) blocked = true;", source = original.toString("utf8");
  assert.equal(source.split(target).length, 2, "Expected exactly one load-bearing stop gate");
  const args = ["--import", "tsx", "--test", "--test-name-pattern", "^forced cleanup retains known cost", "tests/contract-v11-study.test.ts"];
  const probe = async name => {
    let receipt;
    try { const result = await execute(process.execPath, args, { cwd: ROOT, timeout: 60000, maxBuffer: 2 ** 20 }); receipt = { exitCode: 0, signal: null, stdout: result.stdout, stderr: result.stderr }; }
    catch (error) { receipt = { exitCode: error.code, signal: error.signal ?? null, stdout: error.stdout ?? "", stderr: error.stderr ?? "" }; }
    await writeFile(path.join(out, name + ".stdout"), receipt.stdout, { flag: "wx" }); await writeFile(path.join(out, name + ".stderr"), receipt.stderr, { flag: "wx" });
    return { exitCode: receipt.exitCode, signal: receipt.signal, stdoutSHA256: hash(receipt.stdout), stderrSHA256: hash(receipt.stderr) };
  };
  let red;
  try { await writeFile(file, source.replace(target, "/* mutation: omit stop after failed observation */")); red = await probe("mutation-red"); }
  finally { await writeFile(file, original); }
  const restoredByteExact = (await readFile(file)).equals(original), green = await probe("restoration-green");
  const report = { protocol: 11, probe: "Remove observation-stop gate; forced-cleanup test must reject later submission", sourceSHA256: hash(original),
    mutationRejected: red.exitCode === 1 && red.signal === null, restoredByteExact, restoredTestsPassed: green.exitCode === 0 && green.signal === null, red, green };
  await writeFile(path.join(out, "report.json"), json(report), { flag: "wx" });
  assert(report.mutationRejected && report.restoredByteExact && report.restoredTestsPassed, "Mutation/restoration proof failed"); return report;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await mutationProof(path.resolve(process.argv[2]));
