import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

test("native Docker observer requires fresh stops, no resume and bound receipts", {
  skip: !["linux", "darwin"].includes(process.platform),
}, () => {
  const script = fileURLToPath(new URL("../scripts/docker-ps-observer-test.py", import.meta.url));
  const result = spawnSync("python3", ["-B", script, "-v"], { encoding: "utf8", timeout: 30_000 });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stderr, /\bOK\b/);
});
