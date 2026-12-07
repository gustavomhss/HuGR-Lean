import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const { verifyGhActionsScriptEvidence: verify } = await import(new URL("../scripts/gh-actions-script-proof.mjs", import.meta.url).href);
const { verifyGhActionsRenderedEvidence: rendered } = await import(new URL("../scripts/gh-actions-render-proof.mjs", import.meta.url).href);
const expectation = { step: "UNKNOWN STEP", commands: ["make check VERBOSE=yes", "git diff --exit-code"],
  failedJobs: ["windows (arm64)", "windows (i386)", "windows (amd64)"],
  siblingJobs: ["macos (arm64)", "macos (amd64)", "linux (amd64)"],
  failureBody: "FAIL: tests/shtest", siblingBody: "PASS: tests/shtest" };
const stamp = "2026-12-02T15:00:00.123456789Z";
const allJobs = [...expectation.failedJobs, ...expectation.siblingJobs];
const echo = (command: string) => `\x1b[36;1m${command}\x1b[0m`;
type Body = { body: string; step?: string; timestamp?: string; newOccurrence?: boolean };
type Row = { line: number; job: string; step: string; timestamp: string; body: string; occurrence: number };
type Job = { label: string; rows: Row[]; run: Row; echoes: Row[]; result: Row; script: string; comparison: string };
const body = (text: string): Body => ({ body: text });
const text = (value: string) => value.replaceAll("\x1b", "\\x1b");

function excerpt(title: string, rows: Row[]) {
  const first = rows[0]!, last = rows.at(-1)!;
  return `${title} — #${first.occurrence} ${first.job} | ${first.step} | L${first.line}` +
    (last.line === first.line ? "" : `–L${last.line}`) + "\n" +
    rows.map(row => `  L${row.line} ${row.timestamp} ${text(row.body)}\n`).join("");
}

function header(commands = expectation.commands, shell = "/bin/bash --noprofile --norc -e -o pipefail {0}"): Body[] {
  return [body(`##[group]Run ${commands[0]}`), ...commands.map(command => body(echo(command))),
    body(`shell: ${shell}`), body("working-directory: /owned/jq"), body("env:"),
    body("  CI: true"), body("  CC: clang"), body("##[endgroup]")];
}

function fixture(change: (job: string, rows: Body[]) => Body[] = (_job, rows) => rows, order = allJobs) {
  const rows: Row[] = [], jobs: Job[] = []; let occurrence = 0;
  for (const label of order) {
    occurrence++;
    const failed = expectation.failedJobs.includes(label), resultBody = failed ? expectation.failureBody : expectation.siblingBody;
    const input = [body("Current runner version: '2.338.2'"), body("native setup"),
      ...header(expectation.commands, failed ? "C:\\msys64\\usr\\bin\\bash.EXE --noprofile --norc -e -o pipefail {0}" : "/bin/bash -e {0}"),
      body("native test output"), body(resultBody), ...(failed ? [body(resultBody)] : []),
      body("##[group]Post cleanup"), body("native cleanup"), body("##[endgroup]")];
    const own = change(label, input).map(item => {
      if (item.newOccurrence) occurrence++;
      const row = { line: rows.length + 1, job: label, step: item.step ?? expectation.step,
        timestamp: item.timestamp ?? stamp, body: item.body, occurrence };
      rows.push(row); return row;
    });
    const run = own.slice().reverse().find(row => row.body.startsWith("##[group]Run ")) ?? own[0]!;
    const start = own.indexOf(run), echoes = [];
    for (let index = start + 1; index < own.length && /^\x1b\[36;1m/u.test(own[index]!.body); index++) echoes.push(own[index]!);
    const result = own.find(row => row.body === resultBody)!;
    assert.ok(result, "Controlled fixture needs a result row to render independently");
    const script = excerpt(failed ? "Observed Run script" : "Exact common Run script", [run, ...echoes]);
    const comparison = excerpt(failed ? "Emitted failure" : "Same observed Run script; observed test result", [result]);
    jobs.push({ label, rows: own, run, echoes, result, script, comparison });
  }
  const original = rows.map(row => `${row.job}\t${row.step}\t${row.timestamp} ${row.body}\r\n`).join("");
  const view = "GitHub Actions — compact evidence\n\n" + jobs.map(job => job.script + job.comparison).join("");
  return { original, view, rows, jobs };
}

function semanticFailure(source: ReturnType<typeof fixture>, pattern: RegExp) {
  assert.ok(rendered(source.original, source.view).renderedRows > 0, "Counterexample retains exact displayed source bytes");
  assert.throws(() => verify(source.original, source.view, expectation), pattern);
}

test("script proof requires all six jobs, complete original commands, and in-scope divergent results", () => {
  const sample = fixture(), proof = verify(sample.original, sample.view, expectation);
  assert.equal(proof.renderedRows, 24); assert.equal(proof.renderedExcerpts, 12);
  assert.deepEqual(proof.script.commands, expectation.commands); assert.equal(proof.script.step, "UNKNOWN STEP");
  assert.equal(proof.script.expectedJobs, 6); assert.equal(proof.script.displayedJobs, 6);
  assert.equal(proof.script.displayedFailureJobs, 3); assert.equal(proof.script.displayedSiblingJobs, 3);
  assert.deepEqual(proof.script.locations.map((item: { job: string }) => item.job), allJobs);
  const identity = JSON.stringify([expectation.step, "##[group]Run make check VERBOSE=yes", ...expectation.commands.map(echo)]);
  assert.equal(proof.script.identitySha256, createHash("sha256").update(identity).digest("hex"));
  for (const [index, location] of proof.script.locations.entries()) {
    assert.equal(location.nativeResultRows, index < 3 ? 2 : 1, "Repeated native FAIL is one script, not another execution");
    assert.equal(location.displayedResultRows, 1);
    assert.deepEqual(location.resultLines, [sample.jobs[index]!.result.line]);
    assert.equal(location.echoEndLine - location.echoStartLine + 1, 2);
    assert.ok(location.resultLines[0] > location.headerEndLine && location.resultLines[0] <= location.scopeEndLine);
  }
});

test("an identical result excerpt repeated in the view never inflates native job coverage", () => {
  const sample = fixture(), doubled = sample.view + sample.jobs[0]!.comparison;
  const proof = verify(sample.original, doubled, expectation);
  assert.equal(proof.script.displayedJobs, 6); assert.equal(proof.script.locations[0]!.displayedResultRows, 1);
  const last = sample.jobs[2]!, later = last.rows.filter(row => row.body === expectation.failureBody).at(-1)!;
  const alternate = sample.view.replace(last.comparison, excerpt("Same observed Run script; observed test result", [later]));
  assert.deepEqual(verify(sample.original, alternate, expectation).script.locations[2]!.resultLines, [later.line]);
});

test("Run header validation permits absent env/working-directory and differing native OS metadata", () => {
  const sample = fixture((_job, rows) => rows.filter(row => !/^(?:working-directory:|env:|  (?:CI|CC):)/u.test(row.body)));
  assert.equal(verify(sample.original, sample.view, expectation).script.displayedJobs, 6);
  const progress = "\x1b[?25l\r\x1b[K\r\x1b[36m⣾\x1b[0m\x1b[?25h\r\x1b[K".repeat(3);
  assert.equal(verify(progress + "\ufeff" + sample.original, sample.view, expectation).script.displayedJobs, 6);
});

test("same first command with a different or missing later command cannot establish script identity", () => {
  for (const commands of [[expectation.commands[0]!, "git diff --stat"], [expectation.commands[0]!],
    [...expectation.commands, "echo unobserved-third-command"]]) {
    const sample = fixture((job, rows) => job !== allJobs[3] ? rows :
      [rows[0]!, rows[1]!, ...header(commands), ...rows.slice(11)]);
    semanticFailure(sample, /full Run script is missing, invalid or repeated/u);
  }
});

test("displaying Run plus only the first echo cannot conceal an omitted command", () => {
  const sample = fixture();
  for (const job of sample.jobs) {
    const shortened = excerpt(job.label.startsWith("windows") ? "Observed Run script" : "Exact common Run script", [job.run, job.echoes[0]!]);
    semanticFailure({ ...sample, view: sample.view.replace(job.script, shortened) }, /complete original Run and all command echoes/u);
  }
});

test("each of three Windows failures and each of three sibling PASS rows is mandatory", () => {
  const sample = fixture();
  for (const job of sample.jobs) {
    semanticFailure({ ...sample, view: sample.view.replace(job.comparison, "") }, /required in-scope .* result comparison/u);
  }
});

test("semantic titles are required even when original rows and all source attribution remain correct", () => {
  const sample = fixture();
  for (const [before, after, message] of [
    ["Observed Run script", "Observed command anchor", /complete original Run and all command echoes/u],
    ["Exact common Run script", "Exact common command anchor", /complete original Run and all command echoes/u],
    ["Same observed Run script; observed test result", "Same command anchor; observed test result", /required in-scope sibling/u],
    ["Same observed Run script; observed test result", "Emitted test result", /required in-scope sibling/u],
  ] as const) semanticFailure({ ...sample, view: sample.view.replace(before, after) }, message);
});

test("a result from the previous Run cannot be borrowed by the matching current script", () => {
  const sample = fixture((job, rows) => job !== allJobs[3] ? rows : [rows[0]!, rows[1]!,
    ...header(["make check VERBOSE=no", "echo previous script"]), body(expectation.siblingBody),
    ...header(), body("target script emitted no expected result")]);
  semanticFailure(sample, /result is absent from the complete Run script scope/u);
});

test("correct coverage cannot excuse an additional comparison borrowed from an earlier different Run", () => {
  const sample = fixture((job, rows) => job !== allJobs[3] ? rows : [rows[0]!, rows[1]!,
    ...header(["echo previous run", "git diff --stat"]), body(expectation.siblingBody), ...rows.slice(2)]);
  const job = sample.jobs[3]!, current = job.rows.filter(row => row.body === expectation.siblingBody).at(-1)!;
  const valid = sample.view.replace(job.comparison, excerpt("Same observed Run script; observed test result", [current]));
  assert.equal(verify(sample.original, valid, expectation).script.displayedJobs, 6);
  semanticFailure({ ...sample, view: valid + job.comparison }, /comparison borrows an expected result outside/u);
});

test("new unknown Run, other group, or endgroup terminates the previous complete script", () => {
  for (const boundary of ["##[group]Run completely-unknown-command", "Run unknown bare command", "\x1b[KRun unknown command",
    "##[group]Other phase", "##[endgroup]", "##[error]Process completed with exit code 2.",
    "##[error]Process completed with exit code 2. extra diagnostic"]) {
    const sample = fixture((job, rows) => job !== allJobs[3] ? rows :
      rows.flatMap(row => row.body === expectation.siblingBody ? [body(boundary), row] : [row]));
    semanticFailure(sample, /result is absent from the complete Run script scope/u);
  }
});

test("step switches, runner restarts and timestamp rollback cannot retain prior Run scope", () => {
  for (const barrier of [
    { body: "another step", step: "Other" },
    { body: "Current runner version: 'replacement'", newOccurrence: true },
    { body: "##[group]Current runner version: 'replacement'", newOccurrence: true },
    { body: "time went backwards", timestamp: "2026-12-02T14:59:59.999999999Z", newOccurrence: true },
  ] satisfies Body[]) {
    const sample = fixture((job, rows) => job !== allJobs[3] ? rows :
      rows.flatMap(row => row.body === expectation.siblingBody ? [barrier, row] : [row]));
    semanticFailure(sample, /ambiguous native occurrences|result is absent from the complete Run script scope/u);
  }
  const sample = fixture((job, rows) => job !== allJobs[3] ? rows :
    rows.map(row => row.body === expectation.siblingBody ? { ...row, step: "Test" } : row));
  semanticFailure(sample, /result is absent from the complete Run script scope/u);
});

test("repeated script identities and separated duplicate job labels remain ambiguous", () => {
  const repeated = fixture((job, rows) => job !== allJobs[3] ? rows :
    [rows[0]!, rows[1]!, ...header(), body("earlier execution"), ...rows.slice(2)]);
  semanticFailure(repeated, /full Run script is missing, invalid or repeated/u);
  const duplicate = fixture(undefined, [...allJobs, allJobs[0]!]);
  semanticFailure(duplicate, /ambiguous native occurrences/u);
});

test("same raw Run repeated with a different or invalid later header makes the earlier result ambiguous", () => {
  for (const later of [header([expectation.commands[0]!, "git diff --stat"]),
    [body(`##[group]Run ${expectation.commands[0]}`), body("unverified later header"), body("##[endgroup]")]]) {
    const sample = fixture((job, rows) => job === allJobs[3] ? [...rows, ...later] : rows);
    const job = sample.jobs[3]!, earlier = job.rows.findIndex(row => row.body === `##[group]Run ${expectation.commands[0]}`);
    // Keep the entire valid first script and its original PASS displayed. Only the ambiguous source changed.
    const view = sample.view.replace(job.script, excerpt("Exact common Run script", job.rows.slice(earlier, earlier + 3)));
    semanticFailure({ ...sample, view }, /raw Run anchor repeats/u);
  }
});

test("strict Run grammar rejects malformed ANSI echoes, shell, env and header closure", () => {
  const mutations: ((rows: Body[]) => Body[])[] = [
    rows => rows.map(row => row.body === echo(expectation.commands[0]!) ? body(echo("make check VERBOSE=no")) : row),
    rows => rows.map(row => row.body === echo(expectation.commands[1]!) ? body(row.body.replace("36;1m", "31m")) : row),
    rows => rows.map(row => row.body.startsWith("shell:") ? body("shell: /bin/bash without-placeholder") : row),
    rows => rows.map(row => row.body.startsWith("shell:") ? body("shell: /bin/bash \x1b[31m{0}") : row),
    rows => rows.flatMap(row => row.body.startsWith("shell:") ? [row, body(echo("git diff --stat"))] : [row]),
    rows => rows.flatMap(row => row.body.startsWith("working-directory:") ? [row, row] : [row]),
    rows => rows.flatMap(row => row.body === "  CI: true" ? [row, row] : [row]),
    rows => rows.map(row => row.body === "  CI: true" ? body("  INVALID-NAME: true") : row),
    rows => rows.map(row => row.body === "env:" ? body("unknown-metadata:") : row),
    rows => rows.filter((row, index) => !(row.body === "##[endgroup]" && index === 10)),
  ];
  for (const mutate of mutations) {
    const sample = fixture((job, rows) => job === allJobs[3] ? mutate(rows) : rows);
    semanticFailure(sample, /full Run script is missing, invalid or repeated/u);
  }
});

test("inventory text and shared payloads cannot substitute for any required comparison", () => {
  const sample = fixture(), job = sample.jobs[3]!;
  for (const section of ["Observed blocks (labels may repeat; each occurrence stays separate)",
    "Shared payloads (exact text; source occurrences below)"]) {
    const view = sample.view.replace(job.comparison, "") + section + "\n" + job.comparison;
    semanticFailure({ ...sample, view }, /required in-scope sibling/u);
  }
});

test("printed occurrence numbers, body bytes, timestamps and line references cannot be corrupted", () => {
  const sample = fixture(), job = sample.jobs[3]!;
  for (const view of [
    sample.view.replace(`#${job.run.occurrence} ${job.label}`, `#99 ${job.label}`),
    sample.view.replace(`  L${job.result.line} ${stamp} PASS: tests/shtest`, `  L${job.result.line} ${stamp} PASS: tests/changed`),
    sample.view.replace(`  L${job.result.line} ${stamp}`, `  L${job.result.line + 1} ${stamp}`),
    sample.view.replace(`  L${job.result.line} ${stamp}`, `  L${job.result.line} 2026-12-02T00:00:00Z`),
  ]) assert.throws(() => verify(sample.original, view, expectation), { code: "ERR_ASSERTION" });
});

test("expectation cannot omit jobs, merge roles, rename UNKNOWN STEP or weaken exact bodies", () => {
  const sample = fixture();
  for (const invalid of [undefined, { ...expectation, step: "Test" }, { ...expectation, failedJobs: expectation.failedJobs.slice(1) },
    { ...expectation, siblingJobs: expectation.failedJobs }, { ...expectation, commands: [] },
    { ...expectation, commands: ["make check\nsecond"] }, { ...expectation, siblingBody: expectation.failureBody },
    { ...expectation, failureBody: "FAIL: tests/shtest " }]) {
    assert.throws(() => verify(sample.original, sample.view, invalid), { code: "ERR_ASSERTION" });
  }
});

test("bounded CLI requires expectation and rejects non-UTF8, oversized and semantically incomplete evidence", () => {
  const sample = fixture(), directory = mkdtempSync(join(tmpdir(), "gh-script-proof-"));
  const raw = join(directory, "raw.txt"), view = join(directory, "view.txt"), expected = join(directory, "expected.json");
  const script = fileURLToPath(new URL("../scripts/gh-actions-script-proof.mjs", import.meta.url));
  const run = (args = [raw, view, expected]) => spawnSync(process.execPath, [script, ...args],
    { encoding: "utf8", timeout: 10_000, maxBuffer: 128 * 1024 });
  try {
    writeFileSync(raw, sample.original); writeFileSync(view, sample.view); writeFileSync(expected, JSON.stringify(expectation));
    const valid = run(); assert.equal(valid.status, 0, valid.stderr); assert.equal(valid.stderr, "");
    assert.deepEqual(JSON.parse(valid.stdout), verify(sample.original, sample.view, expectation));
    assert.ok(Buffer.byteLength(valid.stdout) <= 65536); assert.ok(!valid.stdout.includes("native test output"));
    assert.equal(run([raw, view]).status, 1);
    writeFileSync(view, sample.view.replace(sample.jobs[5]!.comparison, ""));
    const incomplete = run(); assert.equal(incomplete.status, 1); assert.equal(incomplete.stdout, "");
    assert.match(JSON.parse(incomplete.stderr).error, /required in-scope sibling/u);
    writeFileSync(view, sample.view); writeFileSync(raw, Buffer.concat([Buffer.from(sample.original), Buffer.from([0xff])]));
    assert.match(JSON.parse(run().stderr).error, /not exact UTF-8/u);
    writeFileSync(raw, sample.original); writeFileSync(view, "x".repeat(65537));
    assert.match(JSON.parse(run().stderr).error, /byte limit/u);
    writeFileSync(view, sample.view); writeFileSync(expected, " ".repeat(16385));
    assert.match(JSON.parse(run().stderr).error, /byte limit/u);
    const implementation = readFileSync(script, "utf8");
    assert.doesNotMatch(implementation, /(?:from|import\s*\().*["'][^"']*(?:src|dist)\//u, "Proof must not import production parsing or scope code");
  } finally { rmSync(directory, { recursive: true, force: true }); }
});
