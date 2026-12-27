import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";

const path = "src/cli/kubectl-bootstrap.ts", original = readFileSync(path);
const text = original.toString("utf8");
const mutations = [
  ["utf8", "!valid_utf8(p + 1)", "(!valid_utf8(p + 1) && count == 0)", "launch validates native environment bytes before Node"],
  ["duplicate", "!memcmp(*prior, start, name_length)) return 0;", "!memcmp(*prior, start, name_length) && count == 0) return 0;", "launch rejects duplicate native environment names before Node"],
  ["argv0", "if (shell_entry && ordinary_argv0) argv[0]=(char *)target;", "if (shell_entry) argv[0]=(char *)target;", "launch preserves custom SHELL argv0 and login identity"],
  ["self-alias", "if (!managed_target(candidate, root)) {", "if (!managed_target(candidate, root) || root != NULL) {", "metadata-free launch skips helper file aliases without dropping distinct PATH directories"],
  ["production", '!strcmp(*item, "NODE_ENV=production")', '!strcmp(*item, "NODE_ENV=production-disabled")', "launch permits production data but keeps other Node startup settings native"],
];
const chosen = process.argv[2];
const selected = mutations.filter(([name]) => !chosen || name === chosen);
assert.ok(selected.length > 0);
for (const [name, needle, replacement, testName] of selected) {
  assert.equal(text.split(needle).length, 2, name+" must engage exactly once");
  const run = () => spawnSync(process.execPath, ["--import","tsx","--test","--test-name-pattern",testName,"tests/cli.test.ts"],
    { encoding: "utf8", timeout: 120000, maxBuffer: 4*1024*1024 });
  try {
    writeFileSync(path,text.replace(needle,()=>replacement));
    const red=run();
    process.stdout.write(red.stdout??""); process.stderr.write(red.stderr??"");
    assert.equal(red.error,undefined); assert.equal(red.signal,null); assert.equal(red.status,1,name);
    assert.ok(red.stdout.includes("not ok 1 - "+testName) || red.stdout.split("\n").some(x=>x.startsWith("not ok ")&&x.endsWith(testName)),name+" did not fail the intended test");
    assert.doesNotMatch(red.stdout,/error TS\d+/);
  } finally { writeFileSync(path,original); }
  assert.deepEqual(readFileSync(path),original);
  const green=run();process.stdout.write(green.stdout??"");process.stderr.write(green.stderr??"");
  assert.equal(green.error,undefined);assert.equal(green.signal,null);assert.equal(green.status,0,name);
  assert.ok(green.stdout.split("\n").some(x=>x.startsWith("ok ")&&x.endsWith(testName)),name+" did not pass the intended test");
  console.log("REVIEW MUTATION "+name+" rejected; exact source restored "+createHash("sha256").update(original).digest("hex"));
}
