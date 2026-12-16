import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { linkCliRuntime } from "./cli-build-runtime.js";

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

const publicationBridge = String.raw`
import importlib.util, json, os, select, signal, sys, tempfile, time
from pathlib import Path
spec = importlib.util.spec_from_file_location('producer', Path.cwd() / 'scripts/gh_actions_handled_signal_fixture.py')
producer = importlib.util.module_from_spec(spec)
spec.loader.exec_module(producer)
with tempfile.TemporaryDirectory(prefix='lean-ready-publication-') as folder:
    area = Path(folder)
    phase_read, phase_write = os.pipe()
    release_read, release_write = os.pipe()
    pid = os.fork()
    if pid == 0:
        os.close(phase_read); os.close(release_write)
        sink = os.open(os.devnull, os.O_WRONLY)
        os.dup2(sink, 1); os.close(sink)
        os.environ.update(LAMPORT_SIGNAL_AREA=folder, LAMPORT_SIGNAL_NUMBER=str(signal.SIGTERM))
        sys.argv = ['controlled-producer', 'run', 'view', '123']
        original_open, original_clock = Path.open, time.monotonic
        gated, published = False, False
        def gated_open(path, mode='r', *args, **kwargs):
            global gated
            stream = original_open(path, mode, *args, **kwargs)
            if not gated and path.parent == area and any(flag in mode for flag in ('w', 'x')):
                gated = True
                os.write(phase_write, b'O')
                if os.read(release_read, 1) != b'G':
                    os._exit(92)
            return stream
        def after_publication():
            global published
            if gated and not published:
                published = True
                os.write(phase_write, b'P')
            return original_clock()
        Path.open, time.monotonic = gated_open, after_publication
        try:
            os._exit(producer.main())
        except BaseException:
            os._exit(93)
    os.close(phase_write); os.close(release_read)
    released, reaped = False, False
    try:
        def phase(expected):
            assert select.select([phase_read], [], [], 8)[0], 'producer did not reach observable publication barrier'
            assert os.read(phase_read, 1) == expected, 'producer publication phase differs'
        phase(b'O')
        ready_path = area / 'ready.json'
        visible_while_open = ready_path.exists()
        premature_error = None
        if visible_while_open:
            try:
                json.loads(ready_path.read_text())
            except json.JSONDecodeError:
                premature_error = 'JSONDecodeError'
        os.write(release_write, b'G'); released = True
        phase(b'P')
        ready = json.loads(ready_path.read_text())
        assert ready['pid'] == pid
        assert not (area / 'handled.json').exists() and not (area / 'exiting.json').exists()
        sent = time.monotonic_ns()
        os.kill(pid, signal.SIGTERM)
        waited, status = os.waitpid(pid, 0); reaped = True
        assert waited == pid
        handled = json.loads((area / 'handled.json').read_text())
        exiting = json.loads((area / 'exiting.json').read_text())
        calls = [json.loads(line) for line in (area / 'calls.jsonl').read_text().splitlines()]
        result = {'visibleWhileWriterOpen': visible_while_open, 'prematureReadError': premature_error,
                  'completeAfterPublication': set(ready) == {'pid', 'timeNS'},
                  'oneOriginalCall': len(calls) == 1 and calls[0]['pid'] == pid and calls[0]['argv'] == sys.argv[1:],
                  'handlerReadyAtPublication': handled['pid'] == pid and handled['signal'] == signal.SIGTERM,
                  'signalPhasePreserved': ready['timeNS'] < sent <= handled['timeNS'] < exiting['timeNS'],
                  'nativeExit': os.waitstatus_to_exitcode(status), 'recordedExit': exiting['code']}
    finally:
        if not released:
            try: os.write(release_write, b'G')
            except OSError: pass
        if not reaped:
            try: os.kill(pid, signal.SIGKILL)
            except ProcessLookupError: pass
            os.waitpid(pid, 0)
        os.close(phase_read); os.close(release_write)
print(json.dumps(result))
`;

test("handled-signal readiness is invisible until complete JSON publication", { skip: process.platform !== "linux" }, () => {
  const run = spawnSync("python3", ["-B", "-c", publicationBridge, "run", "view", "123"], {
    encoding: "utf8", cwd: root, timeout: 25_000,
  });
  assert.ifError(run.error);
  assert.equal(run.status, 0, run.stderr);
  assert.equal(run.stderr, "");
  const result = JSON.parse(run.stdout);
  assert.deepEqual({ visible: result.visibleWhileWriterOpen, readError: result.prematureReadError },
    { visible: false, readError: null }, "ready.json became visible while its producer stream was still empty");
  assert.equal(result.completeAfterPublication, true);
  assert.equal(result.oneOriginalCall, true);
  assert.equal(result.handlerReadyAtPublication, true);
  assert.equal(result.signalPhasePreserved, true);
  assert.equal(result.nativeExit, 0);
  assert.equal(result.recordedExit, 0);
});

test("foreground collectors preserve successful native signal handlers and reject the status mutant",
  { skip: !supported, timeout: 120_000 }, async t => {
    const build = await mkdtemp(join(tmpdir(), "lean-handled-signals-"));
    t.after(() => rm(build, { recursive: true, force: true }));
    await writeFile(join(build, "package.json"), '{"type":"module"}');
    execFileSync(process.execPath, [join(root, "node_modules/typescript/bin/tsc"), "-p", "tsconfig.build.json", "--outDir", build], { cwd: root });
    await linkCliRuntime(build);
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
