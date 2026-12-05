import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { createGhActionsView } from "../src/profiles/gh-actions.js";

const { verifyGhActionsRenderedEvidence: verify } = await import(new URL("../scripts/gh-actions-render-proof.mjs", import.meta.url).href);
const row = (job: string, body: string, step = "UNKNOWN STEP") =>
  `${job}\t${step}\t2026-12-05T12:00:00.000Z ${body}\r\n`;
const original = ["linux", "windows"].map(job => row(job, "##[group]Run go test ./...") +
  Array.from({ length: 40 }, (_, index) => row(job, `detail ${index} ${"x".repeat(60)}`)).join("") +
  row(job, `${job === "windows" ? "FAIL" : "ok"}\tacme/pkg\t0.123s`) +
  (job === "windows" ? row(job, "##[error] café 😀\t\x1b[31mexact evidence\x1b[0m\u202e") +
    "windows\tUNKNOWN STEP\t    timestamp-less continuation\tkept\r\n" : "")).join("");

test("rendered source lines are independently verified against the captured bytes", () => {
  const view = createGhActionsView(original)!;
  assert.ok(view);
  const proof = verify(original, view.text);
  assert.ok(proof.renderedRows > 0 && proof.renderedExcerpts > 0);
  const mutations = [
    view.text.replace(/(  L)([1-9]\d*)/u, (_: string, prefix: string, number: string) => prefix + (Number(number) + 1)),
    view.text.replace("exact evidence", "corrupted evidence"),
    view.text.replace(/(  L\d+ )2026/u, (_: string, prefix: string) => prefix + "2025"),
    view.text.replace(/(Emitted failure — #[1-9]\d* )windows/u, "$1linux"),
    view.text.replace(/^(  L\d+ .*\n)/mu, "$1$1"),
    view.text.replace(/^  L\d+ .*\n/mu, ""),
  ];
  for (const mutant of mutations) {
    assert.notEqual(mutant, view.text, "rendered-evidence mutation must apply");
    // Source and metadata remain correct: only the consumer-visible evidence is damaged.
    assert.throws(() => verify(original, mutant), { code: "ERR_ASSERTION" });
  }
  assert.deepEqual(verify(original, view.text), proof);
});

test("render oracle rejects removal of an entire excerpt body with its heading retained", () => {
  const view = createGhActionsView(original)!;
  assert.ok(view);
  const lines = view.text.split("\n");
  const start = lines.findIndex(line => line.startsWith("  L"));
  assert.ok(start > 0);
  let end = start;
  while (lines[end]?.startsWith("  L")) end++;
  const mutant = [...lines.slice(0, start), ...lines.slice(end)].join("\n");
  assert.ok(mutant.includes(lines[start - 1]!), "the original excerpt heading remains");
  assert.match(mutant, /^  L\d+ /mu, "another excerpt body remains available");
  assert.throws(() => verify(original, mutant), { code: "ERR_ASSERTION" });
  assert.throws(() => verify(original, lines[start] + "\n" + view.text), { code: "ERR_ASSERTION" },
    "an orphan source row must still be rejected");
});

test("render oracle independently verifies occurrence numbers and rejects ranges across retries", () => {
  const time = "2026-12-05T12:00:00.000Z";
  const cases = [
    { source: row("repeat", "first") + row("other", "middle") + row("repeat", "FAIL: test"), line: 3, occurrence: 3 },
    { source: row("repeat", "first").replace(time, "2026-12-05T12:01:00.000Z") + row("repeat", "FAIL: test"), line: 2, occurrence: 2 },
    { source: row("repeat", "first") + row("repeat", "##[group]Current runner version: 2") + row("repeat", "FAIL: test"), line: 3, occurrence: 2 },
  ];
  for (const { source, line, occurrence } of cases) {
    const heading = `Emitted failure — #${occurrence} repeat | UNKNOWN STEP | L${line}\n`;
    const body = `  L${line} ${time} FAIL: test\n`;
    assert.deepEqual(verify(source, heading + body), { renderedRows: 1, renderedExcerpts: 1 });
    assert.throws(() => verify(source, heading.replace(`#${occurrence} `, "#1 ") + body), { code: "ERR_ASSERTION" });
  }
  const source = row("repeat", "first") + row("repeat", "Current runner version: 2");
  const crossed = "Emitted failure — #1 repeat | UNKNOWN STEP | L1–L2\n" +
    `  L1 ${time} first\n  L2 ${time} Current runner version: 2\n`;
  assert.throws(() => verify(source, crossed), { code: "ERR_ASSERTION" });
});

test("render oracle does not interpret shared native payload text as an excerpt heading", () => {
  const source = ["linux", "windows"].map(job =>
    row(job, "copy | Build | L1", "Emitted failure — #1 payload") +
    original.split(/(?<=\n)/u).filter(line => line.startsWith(job + "\t")).join("")
  ).join("");
  const view = createGhActionsView(source)!;
  assert.ok(view);
  const shared = view.text.split("Shared payloads (exact text; source occurrences below)\n")[1];
  assert.ok(shared?.includes("Emitted failure — #1 payload: copy | Build | L1"));
  assert.ok(verify(source, view.text).renderedRows > 0);
});

test("render oracle keeps native progress, BOM, control escaping and missing timestamps distinct", () => {
  const episode = "\x1b[?25l\r\x1b[K\r\x1b[36m⣾\x1b[0m\x1b[?25h\r\x1b[K";
  const preamble = episode.repeat(3);
  const source = preamble + "\ufeff" + original;
  const view = createGhActionsView(source)!;
  assert.ok(view);
  assert.ok(verify(source, view.text).renderedRows > 0);
  const first = "Observed command or first source row — #1 linux | Set up job | L1\n  L1 \ufeff2026-12-05T12:00:00.000Z café\n";
  const firstSource = preamble + "linux\tSet up job\t\ufeff2026-12-05T12:00:00.000Z café\r\n";
  assert.deepEqual(verify(firstSource, first), { renderedRows: 1, renderedExcerpts: 1 });
  assert.throws(() => verify(firstSource, first.replace("café", "cafe")), { code: "ERR_ASSERTION" });
});

test("render oracle keeps a Braille job label after the final native progress episode", () => {
  const source = "\x1b[?25l\x1b[?25h\r\x1b[K".repeat(3) + original.replace(/^linux\t/gmu, "⣾linux\t");
  const view = createGhActionsView(source)!;
  assert.ok(view);
  assert.match(view.text, /Exact common command anchor — #1 ⣾linux/u);
  assert.ok(verify(source, view.text).renderedRows > 0);
});

test("render oracle requires bodies under Automake and complete-script headings", () => {
  const source = row("linux", "PASS: tests/shtest", "Test");
  for (const title of ["Emitted test result", "Same command anchor; observed test result",
    "Observed Run script", "Exact common Run script", "Same observed Run script; observed test result"]) {
    const heading = `${title} — #1 linux | Test | L1\n`;
    const body = "  L1 2026-12-05T12:00:00.000Z PASS: tests/shtest\n";
    assert.deepEqual(verify(source, heading + body), { renderedRows: 1, renderedExcerpts: 1 });
    assert.throws(() => verify(source, heading), { code: "ERR_ASSERTION" });
    assert.throws(() => verify(source, heading + body.replace("shtest", "another-test")), { code: "ERR_ASSERTION" });
  }
});

const python = process.platform === "win32" ? "python" : "python3";
const available = spawnSync(python, ["--version"], { timeout: 5_000 }).status === 0;
test("native harness proof rejects missing activation and unavailable model consumption", { skip: !available }, () => {
  const result = spawnSync(python, [fileURLToPath(new URL("./gh-actions-harness-proof.py", import.meta.url))],
    { encoding: "utf8", timeout: 15_000 });
  assert.equal(result.error, undefined);
  assert.equal(result.status, 0, result.stdout + result.stderr);
});
