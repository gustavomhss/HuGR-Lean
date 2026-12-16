import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

const root = fileURLToPath(new URL("../", import.meta.url));

test("developer scripts preserve disjoint product and retained research entrypoints", () => {
  const { scripts } = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  assert.equal(scripts.test, "node scripts/ci-test-partition.mjs general");
  assert.equal(scripts["test:research"], "node scripts/ci-test-partition.mjs research");
  assert.match(scripts.check, /(?:^| && )npm test(?: && |$)/);
});

test("release gate validates both lockfile identities and unique nonempty notes", t => {
  const dir = mkdtempSync(join(tmpdir(), "lean-release-gate-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(join(dir, "scripts")); mkdirSync(join(dir, "docs"));
  copyFileSync(join(root,"scripts/release-tag.mjs"),join(dir,"scripts/release-tag.mjs"));
  const put = (path: string, value: string) => writeFileSync(join(dir,path),value);
  const manifest = { name: "hugr-lean", version: "9.8.7" };
  const lock = { ...manifest, packages: { "": { ...manifest } } };
  const section = "## 9.8.7 — 2026-12-07\n\nCurrent notes.\n";
  put("package.json",JSON.stringify(manifest)); put("package-lock.json",JSON.stringify(lock));
  put("CHANGELOG.md",section); put("docs/RELEASE.md",section+"\n## 9.8.6 — earlier\nHistorical.\n");
  const run = (...args: string[]) => spawnSync(process.execPath,[join(dir,"scripts/release-tag.mjs"),...args],{encoding:"utf8",cwd:dir});
  const success = run("v9.8.7","--notes",join(dir,"notes.md"));
  assert.equal(success.status,0,success.stderr); assert.equal(readFileSync(join(dir,"notes.md"),"utf8"),"Current notes.\n");
  assert.notEqual(run("v9.8.6").status,0);
  assert.notEqual(run("v9.8.7","--notes",join(dir,"notes.md"),"extra").status,0);
  put("package-lock.json",JSON.stringify({...lock,version:"9.8.6"})); assert.notEqual(run("v9.8.7").status,0);
  put("package-lock.json",JSON.stringify({...lock,packages:{"":{...manifest,version:"9.8.6"}}})); assert.notEqual(run("v9.8.7").status,0);
  put("package-lock.json",JSON.stringify(lock));
  put("CHANGELOG.md",section+section); assert.notEqual(run("v9.8.7").status,0);
  put("CHANGELOG.md",section);
  put("docs/RELEASE.md","## 9.8.7 — 2026-12-07\n\n## 9.8.6 — earlier\nOld.\n"); assert.notEqual(run("v9.8.7").status,0);
  put("docs/RELEASE.md",section+section); assert.notEqual(run("v9.8.7").status,0);
  put("docs/RELEASE.md",section); assert.equal(run("v9.8.7").status,0);
});

// The checkout must preserve Git blob bytes even when a user's Git defaults to CRLF.
test("byte-sensitive checkout policy preserves LF and deliberate CRLF under core.autocrlf=true", t => {
  const dir = mkdtempSync(join(tmpdir(), "lean-checkout-policy-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  function git(...args: string[]) {
    const result = spawnSync("git", args, { cwd: dir });
    assert.equal(result.status, 0, result.stderr.toString());
    return result.stdout;
  }
  git("init", "-q");
  git("config", "core.autocrlf", "true");
  copyFileSync(join(root, ".gitattributes"), join(dir, ".gitattributes"));
  const inputs = [
    ["src/probe.ts", "export const probe = 1;\n"],
    ["docs/probe.md", "# Frozen contract\n\nExact source bytes.\n"],
    ["fixtures/observed-output/probe.txt", "first\r\nsecond\nlast\r\n"],
  ] as const;
  for (const [file, value] of inputs) {
    mkdirSync(join(dir, file, ".."), { recursive: true });
    writeFileSync(join(dir, file), value);
  }
  git("add", ".");
  for (const [file, value] of inputs) {
    assert.deepEqual(git("show", ":" + file), Buffer.from(value));
    rmSync(join(dir, file));
    git("checkout", "--", file);
    assert.deepEqual(readFileSync(join(dir, file)), Buffer.from(value));
  }
});

test("the actual release notes and both manifest versions identify the same candidate", () => {
  const { version } = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  const result = spawnSync(process.execPath, ["scripts/release-tag.mjs", "v" + version], { cwd: root, encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  assert.ok(result.stdout.includes("hugr-lean@" + version));
});
