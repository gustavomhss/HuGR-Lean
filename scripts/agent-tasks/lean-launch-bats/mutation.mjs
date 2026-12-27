import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";

const path = "src/cli/kubectl-bootstrap.ts", original = readFileSync(path);
const text = original.toString("utf8");
const needle = "!unsafe_environment(1) &&\n      ordinary_environment_names()";
const replacement = "(!unsafe_environment(1) || argc > 0) &&\n      (ordinary_environment_names() || argc > 0)";
assert.equal(text.split(needle).length, 2, "Exactly one launch guard mutation must engage");
const mutated = text.replace(needle,replacement);
const testName = "launch exported functions remain native without a recovery receipt";
const run = () => spawnSync(process.execPath, ["--import","tsx","--test","--test-name-pattern",testName,"tests/cli.test.ts"],
  { encoding: "utf8", timeout: 120000, maxBuffer: 4*1024*1024 });
try {
  writeFileSync(path,mutated);
  const red=run();
  process.stdout.write(red.stdout ?? ""); process.stderr.write(red.stderr ?? "");
  assert.equal(red.error,undefined); assert.equal(red.signal,null);
  assert.equal(red.status,1,"Disabling the environment guard must fail the preservation regression");
  assert.match(red.stdout,/not ok .*launch exported functions remain native/);
  assert.doesNotMatch(red.stdout,/error TS\d+/);
} finally { writeFileSync(path,original); }
assert.deepEqual(readFileSync(path),original);
const green=run();process.stdout.write(green.stdout??"");process.stderr.write(green.stderr??"");
assert.equal(green.error,undefined);assert.equal(green.signal,null);assert.equal(green.status,0);
assert.match(green.stdout,/ok .*launch exported functions remain native/);
console.log("BATS MUTATION rejected unsafe collector admission; exact source restored "+createHash("sha256").update(original).digest("hex"));
