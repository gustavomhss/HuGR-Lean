import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

test("native Docker trace keeps ordering, writer provenance and failure boundaries", {
  skip: !["linux", "darwin"].includes(process.platform),
}, () => {
  const script = fileURLToPath(new URL("../scripts/docker-ps-trace-test.py", import.meta.url));
  const result = spawnSync("python3", ["-B", script, "-v"], { encoding: "utf8", timeout: 30_000 });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stderr, /\bOK\b/);
});
