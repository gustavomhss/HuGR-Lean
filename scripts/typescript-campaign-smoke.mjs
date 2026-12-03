import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { access, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { delimiter, isAbsolute, join } from "node:path";

const [selector, nativeBin, classicBin] = process.argv.slice(2);
if (![selector, nativeBin, classicBin].every(value => value && isAbsolute(value)) || process.platform === "win32") {
  throw new Error("Usage (POSIX): node scripts/typescript-campaign-smoke.mjs <installed Lean shell> <native compiler bin directory> <classic compiler bin directory>");
}
await access(selector);
const env = { ...process.env, NO_COLOR: "1", FORCE_COLOR: "0", LC_ALL: "C", TZ: "UTC", HUGR_LEAN_REAL_SHELL: "/bin/sh" };
delete env.GITHUB_ACTIONS;
const root = await mkdtemp(join(tmpdir(), "hugr-lean-typescript-"));
const clock = /^\d{1,2}:\d{2}:\d{2} [AP]M - /gmu;
const canonicalClock = buffer => buffer.toString().replace(clock, "[clock] ");
function expectedBuild(buffer) {
  let previous;
  return buffer.toString().replace(clock, prefix => {
    const duplicate = prefix === previous;
    previous = prefix;
    return duplicate ? "" : "[clock] ";
  });
}
const withoutElapsed = buffer => buffer.toString().replace(/\[\d+(?:\.\d+)?(?:ms|s)\]/gu, "[elapsed]");

function run(shell, command, cwd, bin) {
  const result = spawnSync(shell, ["-c", command], {
    cwd, env: { ...env, PATH: [bin, env.PATH].join(delimiter) }, timeout: 60000,
  });
  assert.equal(result.error, undefined);
  assert.equal(result.signal, null);
  assert.notEqual(result.status, null);
  return result;
}

async function fixture(name) {
  const workspace = join(root, name);
  await mkdir(workspace);
  const members = ["a", "b", "c", "d"];
  for (const part of members) {
    const directory = join(workspace, part);
    await mkdir(directory);
    await writeFile(join(directory, "tsconfig.json"), JSON.stringify({
      compilerOptions: { composite: true, outDir: "./dist" }, include: ["index.ts"],
    }));
    await writeFile(join(directory, "index.ts"), "export const n: number = 42;\n");
  }
  await writeFile(join(workspace, "tsconfig.json"), JSON.stringify({
    files: [], references: members.map(path => ({ path })),
  }));
  return workspace;
}

try {
  const compilers = [
    { name: "classic", cli: "tsc", version: "5.9.3", bin: classicBin, project: "tsconfig.json " },
    { name: "stable-native", cli: "tsc", version: "7.0.2", bin: nativeBin, project: "tsconfig.json " },
    { name: "native-preview", cli: "tsgo", version: "7.0.0-dev.20260707.2", bin: nativeBin, project: "" },
  ];
  for (const { name, cli, version, bin, project } of compilers) {
    const workspace = await fixture(name);
    const command = cli + " -b " + project + "--verbose --pretty false --force";
    const versionCommand = cli + " --version";
    const versionNative = run("/bin/sh", versionCommand, workspace, bin);
    const versionLean = run(selector, versionCommand, workspace, bin);
    assert.equal(versionNative.stdout.toString().trim(), "Version " + version);
    assert.equal(versionLean.status, versionNative.status);
    assert.deepEqual(versionLean.stdout, versionNative.stdout);
    assert.deepEqual(versionLean.stderr, versionNative.stderr);

    let native = run("/bin/sh", command, workspace, bin);
    const lean = run(selector, command, workspace, bin);
    assert.equal(native.status, 0, native.stdout.toString());
    assert.equal(lean.status, 0, lean.stdout.toString());
    assert.equal(native.stderr.length, 0);
    assert.deepEqual(lean.stderr, native.stderr);
    const selected = canonicalClock(lean.stdout);
    // Separate runs can cross different whole-second boundaries. Try additional
    // native controls and compare only against observed native clock groupings.
    for (let attempt = 0; attempt < 3 && selected !== expectedBuild(native.stdout); attempt++) {
      native = run("/bin/sh", command, workspace, bin);
      assert.equal(native.status, 0);
      assert.equal(native.stderr.length, 0);
    }
    assert.equal(selected, expectedBuild(native.stdout));
    assert.ok(lean.stdout.length < native.stdout.length);

    await writeFile(join(workspace, "a", "index.ts"), "export const diagnostic: string = 42;\n");
    const failedNative = run("/bin/sh", command, workspace, bin);
    const failedLean = run(selector, command, workspace, bin);
    assert.ok(failedNative.status > 0);
    assert.equal(failedLean.status, failedNative.status);
    assert.match(failedLean.stdout.toString(), /a\/index\.ts.*TS2322/gu);
    assert.equal(canonicalClock(failedLean.stdout), canonicalClock(failedNative.stdout));
    assert.deepEqual(failedLean.stderr, failedNative.stderr);
    console.log(name, version, native.stdout.length + " -> " + lean.stdout.length, "bytes; failure preserved");
  }

  const workspace = await fixture("bun");
  assert.equal(run("/bin/sh", "bun --version", workspace, nativeBin).stdout.toString().trim(), "1.3.14");
  for (const [name, expected, status] of [["pass", 1, 0], ["fail", 2, 1]]) {
    await writeFile(join(workspace, name + ".test.ts"),
      'import { expect, test } from "bun:test";\ntest("campaign evidence", () => expect(1).toBe(' + expected + '));\n');
    const command = "bun test ./" + name + ".test.ts";
    const native = run("/bin/sh", command, workspace, nativeBin);
    const lean = run(selector, command, workspace, nativeBin);
    assert.equal(native.status, status);
    assert.equal(lean.status, status);
    assert.deepEqual(lean.stdout, native.stdout);
    assert.equal(withoutElapsed(lean.stderr), withoutElapsed(native.stderr));
    assert.match(lean.stderr.toString(), /\((?:pass|fail)\) campaign evidence/u);
    console.log("Bun", name, "stdout", lean.stdout.length, "stderr", lean.stderr.length, "exit", lean.status);
  }
} finally {
  await rm(root, { recursive: true, force: true });
}
