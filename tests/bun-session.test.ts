import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { filterBunSession } from "../src/profiles/bun-session.js";

interface Streams { stdout: string; stderr: string }
type Capture = Streams & { version: string; name: string; command: string; code: number; expected?: Partial<Streams> };
const fixtures = JSON.parse(readFileSync(new URL("../fixtures/bun-session/captures.json", import.meta.url), "utf8")) as Capture[];

for (const capture of fixtures) {
  test("Bun " + capture.version + " " + capture.name, () => {
    const actual = filterBunSession(capture.command, capture, capture.code, true);
    assert.deepEqual(actual, capture.expected);
    if (!actual) return;
    const bytes = (result: Streams) => Buffer.byteLength(result.stdout) + Buffer.byteLength(result.stderr);
    assert.ok(bytes({ ...capture, ...actual }) < bytes(capture));
  });
}

const sample = (name: string) => fixtures.find(item => item.name === name)!;
test("Bun retains the original streams on inconsistent summaries or unfamiliar output", () => {
  const run = sample("test");
  assert.equal(filterBunSession(run.command, run, 1, true), undefined);
  assert.equal(filterBunSession(run.command, run, 0, false), undefined);
  for (const stderr of [
    run.stderr.replace("10 pass", "9 pass"),
    run.stderr.replace("across 1 file", "across 2 files"),
    run.stderr.replace("tests/pass.test.ts", "tests/other.test.ts"),
    run.stderr.replace("(pass) case 2", "warning: lost test\n(pass) case 2"),
    run.stderr.replace("(pass) case 2", "\n(pass) case 2"),
    run.stderr.slice(0, -1),
  ]) {
    assert.notEqual(stderr, run.stderr);
    assert.equal(filterBunSession(run.command, { ...run, stderr }, 0, true), undefined);
  }
  assert.equal(filterBunSession(run.command, { ...run, stdout: run.stdout + "user log\n" }, 0, true), undefined);
  assert.equal(filterBunSession(run.command + " --watch", run, 0, true), undefined);
  const install = sample("install");
  assert.equal(filterBunSession(install.command, { ...install, stderr: install.stderr + "warning: lifecycle scripts blocked\n" }, 0, true), undefined);
  const build = sample("build");
  assert.equal(filterBunSession(build.command, { ...build, stderr: "warning: output conflict\n" }, 0, true), undefined);
  const undercount = build.stdout.replace("Bundled 3 modules", "Bundled 1 module");
  assert.notEqual(undercount, build.stdout);
  assert.equal(filterBunSession(build.command, { ...build, stdout: undercount }, 0, true), undefined);
});

test("Bun preserves UTF-16 test names, timings and footer", () => {
  const run = sample("test");
  const stderr = run.stderr.replace("case 2", "café 🔥");
  const result = filterBunSession(run.command, { ...run, stderr }, 0, true);
  assert.ok(result?.stderr);
  assert.equal(result.stderr, run.expected?.stderr?.replace("case 2", "café 🔥"));
});
