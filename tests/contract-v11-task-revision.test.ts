import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import test from "node:test";
// @ts-expect-error Research helpers do not ship declarations.
import { readCorpus, readContracts, studyPlan, hash } from "../scripts/observed-output/contract-v11/plan.mjs";
// @ts-expect-error Research helpers do not ship declarations.
import { applyTaskRevision, TASK_REVISION_SHA256 } from "../scripts/observed-output/contract-v11/task-revision.mjs";
import type { Data } from "./contract-v11-fixtures.js";
const corpusDirectory = fileURLToPath(new URL("../fixtures/observed-output/contract-v11/corpus", import.meta.url));
test("prospective task amendment preserves original corpus, call/result bytes, expected facts and all systems", async () => {
  const checked = await readCorpus(corpusDirectory), originalBytes = await readFile(corpusDirectory + "/manifest.json");
  assert.equal(hash(originalBytes), "1c5ec5b8d65ba8923032a1a47c855a94ef80bc02c2e0542c9b27770773aef2f2");
  assert.equal(checked.taskRevisionSHA256, TASK_REVISION_SHA256); assert.deepEqual(checked.raw, originalBytes);
  assert.equal(checked.corpus[1].question.includes("preserve their observed value types"), true);
  assert.equal(checked.corpus[3].question.includes("batch totals and atomicity"), true);
  assert.equal(checked.corpus[0].critical[3].includes("does not fail merely for omitting"), true);
  for (let i = 0; i < 4; i++) for (const field of ["original", "call", "expected"]) assert.deepEqual(checked.corpus[i][field], checked.capturedCorpus[i][field]);
  const { systems } = await readContracts(), views = new Map(checked.corpus.map((entry: Data) => [entry.id, Buffer.from(entry.original)]));
  const fixed = studyPlan(checked.corpus, views, systems);
  for (const slot of fixed.workflows) {
    const entry = checked.corpus.find((candidate: Data) => candidate.id === slot.case);
    assert(fixed.prompts.get(slot.prompt.file).toString().startsWith(`Question:\n${entry.question}\n`));
  }
  assert.deepEqual(fixed.systems, systems);
});
test("changed or omitted amendment, wrong triggering review and changed original corpus are rejected", async () => {
  const checked = await readCorpus(corpusDirectory);
  const apply = (raw: Buffer, corpus: Data[], revision: Buffer, review: Buffer) => applyTaskRevision(raw, corpus, revision, review);
  assert.throws(() => apply(checked.raw, checked.capturedCorpus, Buffer.from("{}"), checked.reviewBytes));
  assert.throws(() => apply(checked.raw, checked.capturedCorpus, checked.revisionBytes, Buffer.from("Another review")));
  assert.throws(() => apply(Buffer.concat([checked.raw, Buffer.from("\n")]), checked.capturedCorpus, checked.revisionBytes, checked.reviewBytes));
  const changed = structuredClone(checked.capturedCorpus); changed[1].question += " changed";
  assert.throws(() => apply(checked.raw, changed, checked.revisionBytes, checked.reviewBytes));
  const replacement = JSON.parse(checked.revisionBytes.toString()); replacement.changes[0].after += " Changed requirement";
  assert.throws(() => apply(checked.raw, checked.capturedCorpus, Buffer.from(JSON.stringify(replacement)), checked.reviewBytes));
});
