// Release checks also run on clean runners with no checkout install. Seed only
// npm's isolated cache in a disposable project before the offline Lean install.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, isAbsolute, join } from "node:path";

const read = path => JSON.parse(readFileSync(path, "utf8"));
const main = "hugr-omni";

export function verifyOmniCacheLock(expected, observed) {
  const version = expected[""].dependencies[main];
  assert.equal(version, "0.1.0");
  const natives = expected["node_modules/" + main].optionalDependencies;
  assert.equal(Object.keys(natives).length, 8);
  const packages = [main, ...Object.keys(natives)].map(name => "node_modules/" + name);
  assert.deepEqual(Object.keys(observed).sort(), ["", ...packages].sort(), "Unexpected Omni cache graph");
  for (const path of packages) {
    const pin = expected[path], got = observed[path];
    assert.equal(pin.version, version);
    assert.match(pin.integrity, /^sha512-/);
    for (const key of ["version", "resolved", "integrity"]) {
      assert.equal(got[key], pin[key], path + ": cache differs from package-lock.json at " + key);
    }
  }
  assert.deepEqual(observed["node_modules/" + main].optionalDependencies, natives);
  return packages.slice(1);
}

export function primeOmniCache(env, npmCli) {
  assert.ok(isAbsolute(env.npm_config_cache), "Provide an isolated npm cache");
  const expected = read(new URL("../package-lock.json", import.meta.url)).packages;
  const cwd = mkdtempSync(join(tmpdir(), "lean-omni-seed-"));
  try {
    writeFileSync(join(cwd, "package.json"), JSON.stringify({ private: true }));
    // npm ci with a lock only caches the tarballs. An independent npm install
    // also needs registry metadata, including that of optional platforms.
    const args = ["install", "--ignore-scripts", "--no-fund", "--no-audit", "--save-exact",
      "--include=optional", "--registry=https://registry.npmjs.org/", "hugr-omni@0.1.0"];
    const cli = npmCli ?? realpathSync(process.env.npm_execpath ?? join(dirname(process.execPath),
      process.platform === "win32" ? "node_modules/npm/bin/npm-cli.js" : "npm"));
    execFileSync(process.execPath, [cli, ...args],
      { cwd, env, stdio: ["ignore", "pipe", "pipe"], timeout: 90000 });
    const natives = verifyOmniCacheLock(expected, read(join(cwd, "package-lock.json")).packages);
    assert.ok(natives.some(path => expected[path].cpu.includes(process.arch) &&
      expected[path].os.includes(process.platform) && existsSync(join(cwd, path, "package.json"))),
      "Missing host package while seeding the Omni cache");
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}
