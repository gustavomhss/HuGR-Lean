// Protocol 10 prompt delta. Corpus, ordering and strict parser are reused unchanged
// from the repository's Protocol 9 implementation at 18649ab.
import assert from "node:assert/strict";
import { artifact, json, studyPlan as legacyPlan } from "./utility-codemode-plan.mjs";
import { parseGeneration } from "./utility-codemode.mjs";

export const GENERATION_EXAMPLE = '{"answer":{"code":"<nonempty JavaScript program>"},"limitations":[]}';
export const GENERATION_INSTRUCTION = `Return exactly one JSON object with this shape:\n${GENERATION_EXAMPLE}\nanswer is an object with exactly one property, code, whose value is a nonempty string. limitations is an empty array. Return the complete JSON object as the response, with no additional text.`;
export const FINAL_CONTEXT = "This task concerns an immutable response captured from an earlier producer call. The code and execution status below describe analysis of that capture, not a new producer call. Determine facts about the earlier operation from returned evidence; if necessary evidence is missing, say so.";
const prefix = entry => `Question:\n${entry.question}\n\nNative call:\n${JSON.stringify(entry.call)}`;
export const generationPrompt = (entry, descriptor) => `${prefix(entry)}\n\nProduce one JavaScript program for the official tool below. Read the captured result of the supplied native call exactly once and return the evidence needed to answer the question. The program runs once; no repair or follow-up is available. ${GENERATION_INSTRUCTION}\n\nOfficial full tool descriptor:\n${json(descriptor)}`;
export const finalTemplate = entry => `${prefix(entry)}\n\n${FINAL_CONTEXT}\n\nGenerated program or generation failure (JSON):\n{{GENERATION_JSON}}\n\nComplete official execution result or explicit failure (JSON):\n{{EXECUTION_JSON}}`;
export function finalPrompt(entry, generation, execution) {
  const values = { GENERATION_JSON: json(generation).trimEnd(), EXECUTION_JSON: json(execution) };
  return finalTemplate(entry).replace(/\{\{(GENERATION_JSON|EXECUTION_JSON)\}\}/g, (_match, key) => values[key]);
}
export function validateGenerationPrompt(prompt) {
  assert.equal(prompt.split(GENERATION_INSTRUCTION).length, 2, "Actual generation prompt must contain the exact nested-envelope instruction once");
  assert.equal(prompt.split(GENERATION_EXAMPLE).length, 2, "Actual generation prompt must contain the literal nested example once");
  const actualExample = prompt.slice(prompt.indexOf("Return exactly one JSON object with this shape:\n") + "Return exactly one JSON object with this shape:\n".length).split("\n")[0];
  assert.equal(actualExample, GENERATION_EXAMPLE, "Delivered generation example changed");
  const accepted = parseGeneration({ answer: actualExample, attempts: [{ finishReason: "stop", failed: false }] });
  assert.equal(accepted.valid, true, "Actual prompt example is incompatible with the unchanged strict parser");
  assert.equal(accepted.code, "<nonempty JavaScript program>");
  return { example: actualExample, parserAccepted: true };
}
export function studyPlan(corpus, views, descriptor) {
  const plan = legacyPlan(corpus, views, descriptor);
  for (const phase of plan.phases) {
    if (phase.kind !== "generation" && !phase.dynamic) continue;
    const entry = corpus.find(item => item.id === phase.case);
    const text = phase.kind === "generation" ? generationPrompt(entry, descriptor) : finalTemplate(entry);
    if (phase.kind === "generation") validateGenerationPrompt(text);
    phase.prompt = artifact(phase.prompt.file, text); plan.prompts.set(phase.prompt.file, Buffer.from(text));
  }
  return plan;
}
