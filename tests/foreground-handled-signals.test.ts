import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const supported = process.platform === "linux" && "execve" in process && existsSync("/usr/bin/ruby");
type Outcome = {
  status: number;
  bytes: number;
  outputSHA256: string;
  exactOriginal: boolean;
  executions: number;
  nativeHandledSignalBeforeExit0: boolean;
  collectorObserved: boolean;
  collectorMode: "document" | "lines" | null;
};
type Proof = {
  originalBytes: number;
  originalSHA256: string;
  allPreserved: boolean;
  cases: { case: string; native: Outcome; activated: Outcome; preserved: boolean }[];
};

function probe(cli: string, expectedExit: number): Proof {
  const run = spawnSync("python3", [join(root, "scripts/gh-actions-handled-signal-smoke.py"), process.execPath, cli], {
    encoding: "utf8", timeout: 30_000,
  });
  assert.ifError(run.error);
  assert.equal(run.status, expectedExit, run.stderr || run.stdout);
  return JSON.parse(run.stdout) as Proof;
}

function evidence(proof: Proof, preserved: boolean): void {
  assert.equal(proof.allPreserved, preserved);
  assert.equal(proof.cases.length, 8);
  for (const observed of proof.cases) {
    const mode = observed.case.startsWith("gh-") ? "document" : "lines";
    const signal = observed.case.includes("SIGTERM") ? -15 : -2;
    assert.equal(observed.native.status, 0, observed.case);
    assert.equal(observed.activated.status, preserved ? 0 : signal, observed.case);
    assert.equal(observed.preserved, preserved, observed.case);
    assert.equal(observed.native.collectorObserved, false);
    assert.equal(observed.activated.collectorObserved, true);
    assert.equal(observed.activated.collectorMode, mode);
    for (const outcome of [observed.native, observed.activated]) {
      assert.equal(outcome.bytes, proof.originalBytes);
      assert.equal(outcome.outputSHA256, proof.originalSHA256);
      assert.equal(outcome.exactOriginal, true);
      assert.equal(outcome.executions, 1);
      assert.equal(outcome.nativeHandledSignalBeforeExit0, true);
    }
  }
}

function replaceOnce(source: string, before: string, after: string): string {
  assert.equal(source.split(before).length, 2, "compiled protocol boundary must occur exactly once");
  return source.replace(before, after);
}

test("foreground collectors preserve successful native signal handlers and reject the status mutant",
  { skip: !supported, timeout: 120_000 }, async t => {
    const build = await mkdtemp(join(tmpdir(), "lean-handled-signals-"));
    t.after(() => rm(build, { recursive: true, force: true }));
    await writeFile(join(build, "package.json"), '{"type":"module"}');
    execFileSync(process.execPath, [join(root, "node_modules/typescript/bin/tsc"), "-p", "tsconfig.build.json", "--outDir", build], { cwd: root });
    const cli = join(build, "cli/index.js");
    await t.test("targeted and group SIGTERM/SIGINT preserve status, argv and exact bytes on both routes", () => {
      evidence(probe(cli, 0), true);
    });
    await t.test("early and malformed native-exit messages do not advance completion or signal phase", async () => {
      const file = join(build, "cli/foreground-terminal-child.js");
      const original = await readFile(file, "utf8");
      let injected = replaceOnce(original, '  control.puts "ready"',
        '  control.puts "exited 0 -"\n  control.puts "ready"');
      injected = replaceOnce(injected, '  target = Process.spawn(environment, executable, *arguments,',
        '  ["exited - -", "exited 256 -", "exited 0 15", "exited 0 - extra"].each { |line| control.puts line }\n' +
        '  target = Process.spawn(environment, executable, *arguments,');
      try {
        await writeFile(file, injected);
        evidence(probe(cli, 0), true);
      } finally {
        await writeFile(file, original);
        assert.equal(await readFile(file, "utf8"), original);
      }
    });
    await t.test("overriding successful native status with any earlier signal fails all eight controls", async () => {
      const file = join(build, "cli/foreground-terminal.js");
      const original = await readFile(file, "utf8");
      let mutant = replaceOnce(original, "return observedExit(result, afterNativeExit);", "return observedExit(result, pending);");
      mutant = replaceOnce(mutant, "signal: pending ?? outcome?.signal ?? null }, afterNativeExit);",
        "signal: pending ?? outcome?.signal ?? null }, pending);");
      try {
        await writeFile(file, mutant);
        evidence(probe(cli, 1), false);
      } finally {
        await writeFile(file, original);
        assert.equal(await readFile(file, "utf8"), original);
      }
    });
  });
