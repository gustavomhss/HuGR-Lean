import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { filter, type Observation } from "../src/core/index.js";
import { nodeTestProfile } from "../src/profiles/node-test.js";

const header = "✔ place (👨 café) (2.443ms)\n✔ refund (0.047ms)\n";
const summary = "ℹ tests 2\nℹ suites 0\nℹ pass 2\nℹ fail 0\nℹ cancelled 0\nℹ skipped 0\nℹ todo 0\nℹ duration_ms 93.218\n";
const original = header + summary;
const observe = (output = original, command = "node --test orders.cjs"): Observation => ({
  source: "shell", command, output, completeness: "complete", termination: { kind: "exited", code: 0 },
  presentation: "unknown",
});

function exact(input: Observation) {
  const result = filter(input);
  assert.equal(result.status, "passthrough");
  assert.equal(result.outputBytes, Buffer.byteLength(input.output));
  assert.equal(nodeTestProfile.reduce(input.output, input), undefined);
}

test("default Node spec retains every footer span and no passing progress", () => {
  for (const eol of ["\n", "\r\n"]) {
    const source = original.replaceAll("\n", eol);
    const expected = summary.replaceAll("\n", eol);
    const input = observe(source);
    const result = filter(input);
    assert.equal(result.status, "reduced");
    assert.equal(result.replacement, expected);
    assert.equal(result.inputBytes, Buffer.byteLength(source));
    assert.equal(result.outputBytes, Buffer.byteLength(expected));
    const spans = [...source.matchAll(/ℹ [^\n]+\n/g)].map(m => [m.index, m.index + m[0].length]);
    assert.deepEqual(nodeTestProfile.reduce(source, input), { required: spans, pieces: spans });
  }
});

test("explicit Node spec works with concurrency and literal paths", () => {
  const result = filter(observe(original, "node --test --test-concurrency=2 --test-reporter=spec 'unit tests/orders.cjs'"));
  assert.equal(result.status, "reduced");
  assert.equal(result.replacement, summary);
});

test("spec rejects contradictory reporters and ambiguous invocations", () => {
  for (const command of ["tsx --test", "node --test --test-reporter=tap", "node --test --test-reporter=json",
    "node --test --test-reporter=spec --test-reporter=spec", "node --test x.cjs --test-reporter=spec",
    "node --test --test-reporter=spec --test-reporter=tap", "node --test | cat"]) exact(observe(original, command));
});

test("spec preserves failures, diagnostics, unexpected progress and incomplete summaries", () => {
  for (const patch of [{ completeness: "truncated" }, { completeness: "unknown" }, { source: "other" },
    { termination: { kind: "exited", code: 1 } }, { termination: { kind: "timed_out" } }] as const)
    exact({ ...observe(), ...patch });
  for (const bad of ["", summary, original.slice(0, -1), original + "extra\n", "warning!\n" + original,
    original.replace("✔", "✖"), original.replace("✔", "  ✔"), original.replace("✔", "▶ suite\n  ✔"),
    original.replace("✔", "\x1b[33m✔"), original.replace("✔", "﹣"), original.replace("👨", "\u2028"),
    original.replace("place", "place\rlog"), original.replace("refund", "  "), original.replace("refund", "a\tb"),
    original.replace("2.443", "NaN"), original.replace("2.443", "-1"), original.replace("93.218", "1e999"),
    original.replace("ms)\n", "ms) # TODO\n"), original.replace("ms)\n", "ms) # SKIP\n"),
    original.replace("ℹ tests 2", "ℹ tests 02"), original.replace("ℹ pass 2", "ℹ pass 1"),
    original.replace("ℹ tests 2", "ℹ tests 1"), original.replace("ℹ fail 0", "ℹ fail 1"),
    original.replace("ℹ todo 0", "ℹ todo 1"), original.replace("ℹ cancelled 0", "ℹ cancelled 1"),
    original.replace("ℹ skipped 0", "ℹ skipped 1"), original.replace("ℹ suites 0", "ℹ suites 1"),
    original.replace("ℹ duration_ms", "ℹ duration")]) exact(observe(bad));
});

test("real Node runner preserves failure, skip, diagnostic and nested reports", t => {
  const cwd = mkdtempSync(join(tmpdir(), "lean-spec-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const run = (more: string, code: number, explicit = true) => {
    writeFileSync(join(cwd, "orders.cjs"), "const test = require('node:test');\n" +
      "for(let i=1;i<=6;i++) test('checkout '+i,()=>{});\n" + more);
    const args = ["--test", ...(explicit ? ["--test-reporter=spec"] : []), "orders.cjs"];
    const child = spawnSync(process.execPath, args, { cwd, encoding: "utf8",
      env: { ...process.env, NODE_TEST_CONTEXT: undefined, FORCE_COLOR: undefined, NO_COLOR: "1" } });
    assert.ifError(child.error);
    assert.equal(child.status, code, child.stderr);
    const input = observe(child.stdout, ["node", ...args].join(" "));
    return { ...input, termination: { kind: "exited", code } } as const;
  };
  for (const explicit of [true, false]) {
    const input = run("", 0, explicit);
    const result = filter(input);
    assert.equal(result.status, "reduced");
    const spec = explicit || Number(process.versions.node.split(".")[0]) >= 23;
    if (spec) assert.equal(result.replacement, input.output.slice(input.output.indexOf("ℹ tests 6\n")));
    else assert.match(result.replacement, /# pass 6\n/);
  }
  for (const extra of ["test.skip('skipped',()=>{})", "test.todo('future')", "console.log('debug output')",
    "test('parent',async t=>{await t.test('child',()=>{})})"]) exact(run(extra, 0));
  const failed = run("test('refund',()=>{throw Error('refund declined')})", 1);
  assert.match(failed.output, /refund declined/);
  exact(failed);
});
