import assert from "node:assert/strict";
import { test } from "node:test";
import { createGhActionsView, parseGhActionsLog } from "../src/profiles/gh-actions.js";

const row = (job: string, body: string, step = "UNKNOWN STEP") =>
  `${job}\t${step}\t2026-12-05T12:00:00.000Z ${body}\n`;
const padding = (job: string) => Array.from({ length: 60 }, (_, i) => row(job, `detail ${i} ${"x".repeat(100)}`)).join("");
const first = "##[group]Run go test ./first";
const result = (line: number) => new RegExp(`Same command anchor; observed package result[^\\n]*\\| L${line}(?:\\n|–)`, "u");

test("House: UNKNOWN STEP comparison cannot include a sibling result from the next command", () => {
  const source = row("linux", first) + padding("linux") + row("linux", "ok\tacme/pkg\tFIRST") +
    row("linux", "##[endgroup]") + row("linux", "##[group]Run go test ./second") + row("linux", "FAIL\tacme/pkg\tSECOND") +
    row("windows", first) + padding("windows") + row("windows", "FAIL\tacme/pkg\tFIRST");
  const parsed = parseGhActionsLog(source)!;
  const view = createGhActionsView(source)!;
  assert.ok(view);
  const firstResult = parsed.rows.find(record => record.body === "ok\tacme/pkg\tFIRST")!.line;
  const secondResult = parsed.rows.find(record => record.body === "FAIL\tacme/pkg\tSECOND")!.line;
  assert.match(view.text, result(firstResult), "matching command evidence must remain available");
  assert.doesNotMatch(view.text, result(secondResult), "a later command is not evidence for the common anchor");
});

test("House: an unrecognized subsequent Run group cannot borrow the previous recognized anchor", () => {
  const source = row("linux", first) + padding("linux") + row("linux", "ok\tacme/pkg\tFIRST") +
    row("linux", "##[endgroup]") + row("linux", "##[group]Run ./deploy-check.sh") + row("linux", "FAIL\tacme/pkg\tOUTSIDE_GROUP") +
    row("windows", first) + padding("windows") + row("windows", "FAIL\tacme/pkg\tFIRST");
  const parsed = parseGhActionsLog(source)!;
  const view = createGhActionsView(source)!;
  assert.ok(view);
  const unrelated = parsed.rows.find(record => record.body === "FAIL\tacme/pkg\tOUTSIDE_GROUP")!.line;
  assert.doesNotMatch(view.text, result(unrelated));
});

test("House: native command-header endgroup does not mean the command finished", () => {
  const header = (job: string) => row(job, first) + row(job, "\x1b[36;1mgo test ./first\x1b[0m") +
    row(job, "shell: /usr/bin/bash -e {0}") + row(job, "##[endgroup]");
  const source = header("linux") + padding("linux") + row("linux", "ok\tacme/pkg\tFIRST") +
    header("windows") + padding("windows") + row("windows", "FAIL\tacme/pkg\tFIRST");
  const parsed = parseGhActionsLog(source)!;
  const view = createGhActionsView(source)!;
  assert.ok(view);
  const counterpart = parsed.rows.find(record => record.body === "ok\tacme/pkg\tFIRST")!.line;
  assert.match(view.text, result(counterpart));
});

test("House: raw controls and timestamp-less continuation evidence retain exact spans without active escapes", () => {
  const attack = "##[error]\x1b]52;c;Y2xpcGJvYXJk\x07\u009b31m bad\r\tvalue\u202e";
  const source = row("linux", first) + padding("linux") + row("linux", "ok\tacme/pkg\tFIRST") +
    row("windows", first) + padding("windows") + row("windows", attack) +
    "windows\tUNKNOWN STEP\t    original continuation 🌍\twith tab\r\n";
  const parsed = parseGhActionsLog(source)!;
  const view = createGhActionsView(source)!;
  assert.ok(view);
  assert.doesNotMatch(view.text, /[\x00-\x08\x0b-\x1f\x7f-\x9f\u202a-\u202e]/u);
  assert.match(view.text, /\\x1b\]52/u);
  assert.equal(parsed.rows.map(record => source.slice(...record.span)).join(""), source);
  assert.ok(view.excerpts.every(excerpt => {
    const original = source.split(/(?<=\n)/u).slice(excerpt.lineStart - 1, excerpt.lineEnd).join("");
    return source.slice(...excerpt.span) === original;
  }));
});
