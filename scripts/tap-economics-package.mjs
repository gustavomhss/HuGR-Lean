import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { assertPack, runPackageSmoke } from "./package-smoke.mjs";

// One exact package feeds the existing installed smoke and the new TAP matrix.
// MIT package-proof pattern: scripts/readable-reports-package.mjs at 9cf600113cab9a8693077e5eb8a35202c3bd0716.
const root = fileURLToPath(new URL("../", import.meta.url));
const out = resolve(process.argv[2] ?? "tap-economics-package-evidence");
const published = process.argv[3] ? resolve(process.argv[3]) : undefined;
const sha = value => createHash("sha256").update(value).digest("hex");
mkdirSync(out, { recursive: true });
function command(binary, args, options = {}) {
  const result = spawnSync(binary, args, { cwd: root, encoding: "utf8", timeout: 120000,
    maxBuffer: 8 * 1024 * 1024, ...options });
  assert.ifError(result.error);
  assert.equal(result.signal, null);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  return result.stdout;
}
const source = command("git", ["rev-parse", "HEAD"]).trim();
assert.equal(source, process.env.CANDIDATE_SHA ?? source);
command("git", ["diff", "--exit-code", "HEAD", "--", "src"]);
const metadata = JSON.parse(command("npm", ["pack", "--ignore-scripts", "--json", "--pack-destination", out]));
writeFileSync(join(out, "pack.json"), JSON.stringify(metadata, null, 2) + "\n");
const archive = join(out, assertPack(metadata).filename), archiveBytes = readFileSync(archive);
const provenance = { schema: "hugr-lean/tap-economics-package/1", source,
  tree: command("git", ["rev-parse", "HEAD^{tree}"]).trim(), node: process.version, platform: process.platform,
  workflow: process.env.GITHUB_WORKFLOW_SHA ?? null, run: process.env.GITHUB_RUN_ID ?? null,
  attempt: process.env.GITHUB_RUN_ATTEMPT ?? null,
  filename: metadata[0].filename, bytes: archiveBytes.length, sha256: sha(archiveBytes), integrity: metadata[0].integrity };
assert.equal(metadata[0].integrity, "sha512-" + createHash("sha512").update(archiveBytes).digest("base64"));
writeFileSync(join(out, "package-provenance.json"), JSON.stringify(provenance, null, 2) + "\n");
const smoke = await runPackageSmoke({ root, archive: { path: archive, sha256: provenance.sha256, metadata } });
writeFileSync(join(out, "installed-smoke.json"), JSON.stringify(smoke, null, 2) + "\n");
const temporary = mkdtempSync(join(tmpdir(), "lean-tap-package-"));
try {
  const install = (name, path) => {
    const consumer = join(temporary, name); mkdirSync(consumer);
    command("npm", ["install", path, "--ignore-scripts", "--no-audit", "--no-fund", "--package-lock=false"], { cwd: consumer });
    return join(consumer, "node_modules", "hugr-lean");
  };
  const installed = install("candidate", archive);
  let baseline;
  if (published) {
    assert.equal(sha(readFileSync(published)), "d1303a0dbcc0c19de2b0f468387de41d1025c5dc3af6f908fb9341c7cdde54ec");
    baseline = install("published", published);
  }
  const args = ["scripts/tap-economics-qualification.mjs", installed, join(out, "qualification"), ...(baseline ? [baseline] : [])];
  const result = command(process.execPath, args, { env: { ...process.env, TAP_QUALIFICATION_SOURCE_SHA: source } });
  writeFileSync(join(out, "qualification.log"), result);
} finally { rmSync(temporary, { recursive: true, force: true }); }
console.log(JSON.stringify({ source, sha256: provenance.sha256, installedSmoke: "passed", qualification: "passed" }));
