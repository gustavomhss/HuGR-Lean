/** Independent Run-script oracle: physical native frames, never product parsers/spans/indexes. */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { open } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { verifyGhActionsRenderedEvidence } from "./gh-actions-render-proof.mjs";

const limits = { raw: 16 * 1024 * 1024, view: 64 * 1024, expectation: 16 * 1024,
  rows: 250_000, scopes: 4096, headerRows: 256, commands: 32, output: 64 * 1024 };
const echo = /^\x1b\[36;1m([^\x1b\r\n]*)\x1b\[0m$/u;
const plain = value => !/[\x00-\x1f\x7f-\x9f\u2028-\u202e\u2066-\u2069]/u.test(value);
const sha256 = text => createHash("sha256").update(text).digest("hex");
const same = (left, right) => JSON.stringify(left) === JSON.stringify(right);
// CSI removal only identifies scope barriers; it never normalizes script identity or evidence.
const structural = value => value.replace(/\x1b\[[0-?]*[ -/]*[@-~]/gu, "");
const endSection = line => line === "Observed blocks (labels may repeat; each occurrence stays separate)" ||
  line === "Shared payloads (exact text; source occurrences below)";

function expectationContract(expected) {
  assert.ok(expected && typeof expected === "object" && !Array.isArray(expected), "script expectation is required");
  assert.equal(expected.step, "UNKNOWN STEP", "script proof must preserve the literal UNKNOWN STEP label");
  const label = value => typeof value === "string" && value.length > 0 &&
    Buffer.byteLength(value) <= 256 && plain(value);
  const line = value => typeof value === "string" && value.length > 0 &&
    Buffer.byteLength(value) <= 512 && plain(value);
  assert.ok(Array.isArray(expected.commands) && expected.commands.length >= 1 &&
    expected.commands.length <= limits.commands && expected.commands.every(line), "commands must be complete exact single-line commands");
  for (const key of ["failedJobs", "siblingJobs"]) {
    assert.ok(Array.isArray(expected[key]) && expected[key].length === 3 && expected[key].every(label),
      `${key} must name all three expected native jobs`);
  }
  assert.equal(new Set([...expected.failedJobs, ...expected.siblingJobs]).size, 6, "all six expected job labels must be distinct");
  assert.ok(line(expected.failureBody) && line(expected.siblingBody), "expected results must be exact native single-line bodies");
  assert.notEqual(expected.failureBody, expected.siblingBody, "expected results must diverge");
}

function nativeFrames(original) {
  const lines = original.split("\n");
  if (original.endsWith("\n")) lines.pop();
  assert.ok(lines.length <= limits.rows, "native row limit exceeded");
  let occurrence = 0, previous, lastStamp;
  return lines.map((physical, index) => {
    let line = physical.replace(/\r$/u, "");
    if (index === 0) {
      if (line.startsWith("\x1b[?25l")) {
        const progress = /^(?:\x1b\[\?25l(?:\r|\x1b\[(?:K|36m|0m)|[⣾⣽⣻⢿⡿⣟⣯⣷])*\x1b\[\?25h\r\x1b\[K){3}/u.exec(line);
        assert.ok(progress, "unverified native progress boundary");
        line = line.slice(progress[0].length);
      }
      line = line.replace(/^\ufeff/u, "");
    }
    const fields = /^([^\t]+)\t([^\t]+)\t(.*)$/su.exec(line);
    assert.ok(fields, `unframed native physical row L${index + 1}`);
    const timestamp = /^(\ufeff?\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.(\d{1,9}))?Z ?(.*)$/su.exec(fields[3]);
    const stamp = timestamp ? timestamp[1].replace(/^\ufeff/u, "") + (timestamp[2] ?? "").padEnd(9, "0") : undefined;
    const body = timestamp?.[3] ?? fields[3];
    const newOccurrence = !previous || fields[1] !== previous.job ||
      (stamp !== undefined && lastStamp !== undefined && stamp < lastStamp) ||
      /^(?:##\[group\])?Current runner version:/u.test(structural(body));
    if (newOccurrence) { occurrence++; lastStamp = undefined; }
    if (stamp !== undefined) lastStamp = stamp;
    const row = { line: index + 1, job: fields[1], step: fields[2], body, occurrence };
    previous = row;
    return row;
  });
}

/** Header grammar is reconstructed directly from native bodies, including all echoed commands. */
function runHeader(rows, start) {
  const first = rows[start], title = /^##\[group\]Run (.+)$/u.exec(first.body);
  if (!title || !plain(title[1])) return;
  const within = index => index < rows.length && index - start < limits.headerRows &&
    rows[index].occurrence === first.occurrence && rows[index].step === first.step;
  let cursor = start + 1;
  const echoes = [], commands = [];
  while (within(cursor)) {
    const command = echo.exec(rows[cursor].body);
    if (!command) break;
    if (!command[1] || !plain(command[1]) || commands.length === limits.commands) return;
    commands.push(command[1]); echoes.push(rows[cursor]); cursor++;
  }
  if (!commands.length || commands[0] !== title[1] || !within(cursor)) return;
  const shell = /^shell: (\S.*)$/u.exec(rows[cursor].body);
  if (!shell || !plain(shell[1]) || !shell[1].includes("{0}")) return;
  cursor++;
  if (within(cursor) && rows[cursor].body.startsWith("working-directory:")) {
    const directory = /^working-directory: (\S.*)$/u.exec(rows[cursor].body);
    if (!directory || !plain(directory[1])) return;
    cursor++;
  }
  if (within(cursor) && rows[cursor].body === "env:") {
    cursor++;
    const names = new Set();
    while (within(cursor) && rows[cursor].body.startsWith("  ")) {
      const variable = /^  ([A-Za-z_][A-Za-z0-9_]*): (.*)$/u.exec(rows[cursor].body);
      if (!variable || !plain(variable[2]) || names.has(variable[1])) return;
      names.add(variable[1]); cursor++;
    }
    if (!names.size) return;
  }
  if (!within(cursor) || rows[cursor].body !== "##[endgroup]") return;
  return { first, commands, echoes, headerEnd: rows[cursor].line, endIndex: cursor,
    identity: JSON.stringify([first.step, first.body, ...echoes.map(row => row.body)]), results: [], end: undefined };
}

function sourceScripts(rows, expected) {
  const scopes = [];
  let active;
  const close = end => { if (active) active.end = end; active = undefined; };
  for (let index = 0; index < rows.length; index++) {
    const row = rows[index];
    if (active && (row.occurrence !== active.first.occurrence || row.step !== active.first.step)) close(row.line - 1);
    // Any new group or Run closes the previous script, even an unknown or malformed command.
    const marker = structural(row.body);
    const boundary = /^(?:##\[group\]|##\[endgroup\]|Run(?:\s|$))/u.test(marker) ||
      /^##\[error\]Process completed with exit code [0-9]+\./u.test(marker);
    if (boundary) {
      close(row.line - 1);
      const header = runHeader(rows, index);
      if (header) {
        assert.ok(scopes.length < limits.scopes, "native script count limit exceeded");
        scopes.push(header); active = header; index = header.endIndex;
      }
      continue;
    }
    if (active && (row.body === expected.failureBody || row.body === expected.siblingBody)) active.results.push(row);
  }
  close(rows.at(-1)?.line ?? 0);
  return scopes;
}

function visibleExcerpts(viewText, rows) {
  const excerpts = [];
  for (const line of viewText.split("\n")) {
    if (endSection(line)) break;
    const heading = /^(.*?) — #([1-9]\d*) .* \| L([1-9]\d*)(?:–L([1-9]\d*))?$/u.exec(line);
    if (!heading) continue;
    const start = Number(heading[3]), end = Number(heading[4] ?? heading[3]);
    const first = rows[start - 1];
    assert.ok(first && Number(heading[2]) === first.occurrence, "displayed occurrence differs from native physical boundaries");
    for (let number = start; number <= end; number++) {
      const row = rows[number - 1];
      assert.ok(row && row.occurrence === first.occurrence, "displayed excerpt crosses native occurrences");
    }
    excerpts.push({ title: heading[1], occurrence: first.occurrence, start, end });
  }
  return excerpts;
}

/** Every expected job must show its complete original Run/echo evidence and an in-scope original result. */
export function verifyGhActionsScriptEvidence(original, viewText, expected) {
  assert.equal(typeof original, "string"); assert.equal(typeof viewText, "string");
  assert.ok(Buffer.byteLength(original) <= limits.raw && Buffer.byteLength(viewText) <= limits.view, "proof input byte limit exceeded");
  // Fidelity is the first proof: semantics below cannot excuse a changed source row or attribution.
  const rendered = verifyGhActionsRenderedEvidence(original, viewText);
  expectationContract(expected);
  const rows = nativeFrames(original), scopes = sourceScripts(rows, expected), excerpts = visibleExcerpts(viewText, rows);
  const locations = [];
  let identity;
  for (const [role, jobs, body] of [["failure", expected.failedJobs, expected.failureBody],
    ["sibling", expected.siblingJobs, expected.siblingBody]]) {
    for (const job of jobs) {
      const occurrences = new Set(rows.filter(row => row.job === job).map(row => row.occurrence));
      assert.equal(occurrences.size, 1, `expected job has missing or ambiguous native occurrences: ${job}`);
      const candidates = scopes.filter(scope => scope.first.job === job && scope.first.step === expected.step &&
        same(scope.commands, expected.commands));
      assert.equal(candidates.length, 1, `expected full Run script is missing, invalid or repeated: ${job}`);
      const scope = candidates[0];
      assert.equal(rows.filter(row => row.job === job && row.step === expected.step && row.body === scope.first.body).length,
        1, `raw Run anchor repeats, including invalid or differing later scripts: ${job}`);
      if (identity === undefined) identity = scope.identity;
      assert.equal(scope.identity, identity, `full original Run script differs between jobs: ${job}`);
      const results = scope.results.filter(row => row.body === body);
      assert.ok(results.length > 0, `expected result is absent from the complete Run script scope: ${job}`);
      const own = excerpts.filter(excerpt => excerpt.occurrence === scope.first.occurrence);
      for (const excerpt of own.filter(item => item.title === "Same observed Run script; observed test result")) {
        for (let number = excerpt.start; number <= excerpt.end; number++) {
          const row = rows[number - 1];
          if (row.body === expected.failureBody || row.body === expected.siblingBody) {
            assert.ok(row.step === expected.step && row.line > scope.headerEnd && row.line <= scope.end,
              `comparison borrows an expected result outside its complete Run script scope: ${job}`);
          }
        }
      }
      const script = own.filter(excerpt => ["Observed Run script", "Exact common Run script"].includes(excerpt.title) &&
        excerpt.start === scope.first.line && excerpt.end === scope.echoes.at(-1).line);
      assert.ok(script.length > 0, `view lacks the complete original Run and all command echoes: ${job}`);
      const titles = role === "sibling" ? ["Same observed Run script; observed test result"] :
        ["Emitted failure", "Emitted test result", "Same observed Run script; observed test result"];
      const shown = new Set();
      for (const excerpt of own.filter(item => titles.includes(item.title))) {
        for (const result of results) if (result.line >= excerpt.start && result.line <= excerpt.end) shown.add(result.line);
      }
      assert.ok(shown.size > 0, `view lacks the required in-scope ${role} result comparison: ${job}`);
      locations.push({ job, role, occurrence: scope.first.occurrence, step: expected.step,
        runLine: scope.first.line, echoStartLine: scope.echoes[0].line, echoEndLine: scope.echoes.at(-1).line,
        headerEndLine: scope.headerEnd, scopeEndLine: scope.end,
        nativeResultRows: results.length, displayedResultRows: shown.size, resultLines: [...shown].sort((a, b) => a - b) });
    }
  }
  const proof = { ...rendered, script: { step: expected.step, commands: expected.commands,
    identitySha256: sha256(identity), expectedJobs: 6, displayedJobs: locations.length,
    displayedFailureJobs: locations.filter(item => item.role === "failure").length,
    displayedSiblingJobs: locations.filter(item => item.role === "sibling").length, locations } };
  assert.ok(Buffer.byteLength(JSON.stringify(proof)) + 1 <= limits.output, "proof JSON byte limit exceeded");
  return proof;
}

async function exactUtf8(file, maximum) {
  const source = await open(file, "r");
  try {
    const metadata = await source.stat();
    assert.ok(metadata.isFile() && metadata.size <= maximum, "proof input file exceeds byte limit or is not regular");
    const chunks = []; let bytes = 0;
    while (true) {
      const chunk = Buffer.alloc(Math.min(65536, maximum + 1 - bytes));
      const { bytesRead } = await source.read(chunk, 0, chunk.length, null);
      if (!bytesRead) break;
      bytes += bytesRead; assert.ok(bytes <= maximum, "proof input file exceeds byte limit");
      chunks.push(chunk.subarray(0, bytesRead));
    }
    const captured = Buffer.concat(chunks), text = captured.toString("utf8");
    assert.ok(Buffer.from(text, "utf8").equals(captured), "proof input is not exact UTF-8");
    return text;
  } finally { await source.close(); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const args = process.argv.slice(2);
    assert.equal(args.length, 3, "usage: node gh-actions-script-proof.mjs RAW_FILE VIEW_FILE EXPECTATION_JSON");
    const [original, view, expected] = await Promise.all(args.map((file, index) =>
      exactUtf8(file, [limits.raw, limits.view, limits.expectation][index])));
    process.stdout.write(JSON.stringify(verifyGhActionsScriptEvidence(original, view, JSON.parse(expected))) + "\n");
  } catch (error) {
    process.stderr.write(JSON.stringify({ error: (error instanceof Error ? error.message : "script evidence verification failed").slice(0, 4096) }) + "\n");
    process.exitCode = 1;
  }
}
