// Prospective common-task amendment; captured evidence and oracle facts stay exact.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
export const TASK_REVISION_SHA256 = "156bfdd4360adc2afd8d869912a89e20587360d66469cebd72493f5a959e8173";
export const TASK_REVISION_FILE = "scripts/observed-output/contract-v11/task-revision.json";
export const TRIGGER_REVIEW_FILE = "fixtures/observed-output/contract-v11/planning/house-method-preliminary.md";
const hash = bytes => createHash("sha256").update(bytes).digest("hex");
export function applyTaskRevision(corpusBytes, corpus, revisionBytes, reviewBytes) {
  assert.equal(hash(revisionBytes), TASK_REVISION_SHA256, "Changed prospective common-task revision");
  const revision = JSON.parse(revisionBytes), original = JSON.parse(corpusBytes);
  assert.equal(revision.schema, "contract-v11-common-task-revision-1"); assert.equal(revision.revision, 1);
  assert.equal(revision.modelCallsAtRevision, 0); assert.equal(revision.originalCorpusManifestSHA256, hash(corpusBytes), "Revision applies to another original corpus");
  assert.equal(revision.triggerReviewSHA256, hash(reviewBytes), "Missing or changed triggering independent review");
  assert(Number.isFinite(Date.parse(revision.createdAt)) && Date.parse(revision.createdAt) >= Date.parse(original.metadata.oracleConstructedAt));
  assert.equal(revision.changes.length, 3); const revised = structuredClone(corpus), fields = new Set();
  for (const change of revision.changes) {
    assert(["question", "criticalRubric"].includes(change.field), "Revision cannot change captured evidence or expected facts");
    const key = `${change.caseID}/${change.field}/${change.rubricIndex ?? ""}`;
    assert(!fields.has(key), "Duplicate task amendment"); fields.add(key);
    const captured = original.cases.find(entry => entry.id === change.caseID), entry = revised.find(entry => entry.id === change.caseID);
    assert(captured && entry); let before;
    if (change.field === "question") { assert.equal(change.rubricIndex, undefined); before = captured.question; assert.equal(entry.question, before); }
    else {
      assert(Number.isSafeInteger(change.rubricIndex) && change.rubricIndex >= 0 && change.rubricIndex < captured.criticalRubric.length);
      before = captured.criticalRubric[change.rubricIndex]; assert.equal(entry.critical[change.rubricIndex], before);
    }
    assert.equal(hash(before), change.beforeSHA256, "Original common-task field changed");
    assert(typeof change.after === "string" && change.after.trim()); assert.equal(hash(change.after), change.afterSHA256);
    if (change.field === "question") entry.question = change.after; else entry.critical[change.rubricIndex] = change.after;
  }
  return { corpus: revised, revision, taskRevisionSHA256: hash(revisionBytes) };
}
export async function readTaskRevision(corpusBytes, corpus) {
  const revisionBytes = await readFile(fileURLToPath(new URL("./task-revision.json", import.meta.url)));
  const reviewBytes = await readFile(fileURLToPath(new URL("../../../fixtures/observed-output/contract-v11/planning/house-method-preliminary.md", import.meta.url)));
  return { ...applyTaskRevision(corpusBytes, corpus, revisionBytes, reviewBytes), revisionBytes, reviewBytes };
}
