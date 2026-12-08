// Every root test runs in exactly one required Linux job. Preserve historical runtime admission.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, realpathSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
export const pinnedResearch = Object.freeze([
  "tests/contract-p13-driver.test.ts",
  "tests/contract-v11-admission.test.ts",
  "tests/contract-v11-study.test.ts",
  "tests/observed-json-pack-nominal.test.ts",
  "tests/observed-json-pack-readable.test.ts",
  "tests/observed-output-codemode-v10-study.test.ts",
]);
export function partitionTests(files) {
  assert.equal(new Set(files).size, files.length, "Duplicate test path");
  const research = [...pinnedResearch];
  for (const file of research) assert(files.includes(file), "Missing pinned research test: " + file);
  const general = files.filter(file => !research.includes(file));
  assert(general.length > 0);
  assert.deepEqual([...general, ...research].sort(), [...files].sort(), "Incomplete test inventory");
  return { general, research };
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const files = readdirSync(new URL("../tests/", import.meta.url), { withFileTypes: true })
    .filter(entry => entry.isFile() && entry.name.endsWith(".test.ts")).map(entry => "tests/" + entry.name).sort();
  const groups = partitionTests(files), mode = process.argv[2];
  assert(mode === "general" || mode === "research", "Expected general or research");
  if (process.platform === "darwin") {
    const temporary = process.env.TMPDIR;
    assert(temporary, "macOS test partition requires TMPDIR");
    const canonical = realpathSync(temporary);
    assert(statSync(canonical).isDirectory(), "macOS test partition requires a temporary directory");
    assert.equal(realpathSync(canonical), canonical, "macOS temporary directory must be canonical");
    process.env.TMPDIR = canonical;
  }
  if (process.platform === "win32") {
    // Windows hosted runners may expose an 8.3 alias through TEMP/TMP.
    // Canonicalize the fixture root, not any retained evidence or symlink check.
    const canonical = realpathSync.native(tmpdir());
    assert(statSync(canonical).isDirectory(), "Windows test partition requires a temporary directory");
    assert.equal(realpathSync.native(canonical), canonical, "Windows temporary directory must be canonical");
    process.env.TEMP = canonical;
    process.env.TMP = canonical;
    process.env.TMPDIR = canonical;
    // The Node/Python proof bridges exchange UTF-8 JSON and exact Unicode strings.
    process.env.PYTHONUTF8 = "1";
    process.env.PYTHONIOENCODING = "utf-8";
  }
  if (mode === "research") {
    assert.equal(process.platform, "linux"); assert.equal(process.arch, "x64");
    assert.equal(process.version, "v24.22.3");
    assert.equal(createHash("sha256").update(readFileSync(process.execPath)).digest("hex"),
      "a7ec1b37e6ff9d187e4198c5b6df9a4eb1c74dd31804fb3bac55cc4ceca1ac01");
  }
  console.log(JSON.stringify({ mode, node: process.version, totalFiles: files.length, generalFiles: groups.general.length,
    researchFiles: groups.research, selectedFiles: groups[mode] }));
  const args = [...(mode === "research" ? ["--max-old-space-size=384"] : []), "--import", "tsx", "--test",
    "--test-concurrency=" + (mode === "research" ? "1" : "2"), ...groups[mode]];
  const result = spawnSync(process.execPath, args, { cwd: root, stdio: "inherit" });
  if (result.error) throw result.error;
  assert.equal(result.signal, null, "Test process terminated by signal");
  process.exitCode = result.status ?? 1;
}
