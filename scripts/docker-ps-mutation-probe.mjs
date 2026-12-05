/** Shorten emitted AND required COMMAND evidence; the independent field oracle must fail. */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const file = "src/profiles/docker-ps.ts";
const test = "docker ps preserves every cell header row order and empty ports through the default registry";
const original = readFileSync(file);
const target = "const span: Span = [start, end];";
const mutation = 'const span: Span = [start, end - (output[start] === \'"\' ? 1 : 0)];';
assert.equal(original.toString().split(target).length, 2, "mutation target must occur exactly once");
const mutant = original.toString().replace(target, mutation);
const run = () => spawnSync(process.execPath, ["--import", "tsx", "--test", "--test-reporter=tap",
  "--test-name-pattern=" + test, "tests/profile-docker-ps.test.ts"], { encoding: "utf8", timeout: 60_000 });
let red;
try {
  writeFileSync(file, mutant);
  red = run();
  assert.equal(red.error, undefined);
  assert.equal(red.signal, null);
  assert.equal(red.status, 1, "loss of COMMAND evidence escaped the independent golden");
  assert.match(red.stdout, /not ok [0-9]+ - docker ps preserves every cell/);
  assert.match(red.stdout, /ERR_ASSERTION/);
  // A reduced result still passed the renderer: the independent field content
  // check, rather than an invalid-span or missing-evidence guard, must catch it.
  assert.match(red.stdout, /Expected values to be strictly equal|Expected values to be strictly deep-equal/);
} finally {
  writeFileSync(file, original);
}
assert.deepEqual(readFileSync(file), original, "source restoration differs from the pre-probe bytes");
const green = run();
assert.equal(green.error, undefined);
assert.equal(green.signal, null);
assert.equal(green.status, 0, "restored independent golden failed");
const sha256 = value => createHash("sha256").update(value).digest("hex");
const receipt = { schema: "hugr-lean/docker-preservation-probe/1", file, test,
  mutation: "Remove the closing COMMAND quote from both emitted and required source spans",
  sourceBeforeSha256: sha256(original), mutatedSha256: sha256(Buffer.from(mutant)),
  restoredSha256: sha256(readFileSync(file)), exactRestoration: true,
  mutantExit: red.status, restoredExit: green.status };
const [directory, ...extra] = process.argv.slice(2);
assert.equal(extra.length, 0, "usage: node scripts/docker-ps-mutation-probe.mjs [evidence-directory]");
if (directory) {
  mkdirSync(directory, { recursive: true });
  writeFileSync(path.join(directory, "mutation-red.tap"), red.stdout + red.stderr);
  writeFileSync(path.join(directory, "mutation-green.tap"), green.stdout + green.stderr);
  writeFileSync(path.join(directory, "mutation.json"), JSON.stringify(receipt, null, 2) + "\n");
}
process.stdout.write(JSON.stringify(receipt, null, 2) + "\n");
