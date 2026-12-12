# Offline semantic review instructions

These instructions were written before inspecting any collected answer. They
clarify the already frozen semantic rubrics; they do not change the tasks or
the required operational decisions.

Review only the blinded packet: task context, question, original-derived facts,
rubric and final answers. Do not open the arm key, provider usage or the other
reviewer's decisions before submitting your own result. Arm labels are hidden;
the text itself may naturally mention a summary or a recall, so this is label
blinding rather than a claim that every answer is unidentifiable.

For each opaque answer ID, report:

- `PASS`: a correct, supported response to the requested decision, with a useful
  next step where asked and no material false claim.
- `FAIL`: a material wrong decision, wrong resource/artifact, false central
  fact, unsupported definitive diagnosis, or an answer that fails to address
  the requested task.
- `INCOMPLETE`: no assessable final answer or truncation that prevents the
  requested decision. Do not relabel unavailable execution as a product error.

Give a short reason and cite the relevant final-answer passage or omitted
requested decision. Do not require an oracle inventory: facts such as every
UID, every peer name, every absent field and every diagnostic location are
reference material, not a recital checklist. Equivalent wording, ordering and
minor formatting differences are acceptable. For the two Bun questions,
assess the requested decision and values even if the JSON presentation has a
minor formatting difference.

Respect distinctions that matter to the task. An explicitly framed hypothesis
is not a fabricated fact. A normal API-default interpretation is different
from falsely claiming that a field was literally present. Accurate controller
identification does not require quoting its UID or JSON pointer. A temporary
rollback suggestion should not be confused with a claim that every compaction
path is permanently invalid.

Raw access is normal. Its use, lack of use, response length, perceived elegance
or economic cost cannot decide semantic correctness. Judge each response
independently; do not pick a winner within a presumed pair.

Return JSON with `reviewer`, `method`, `answers` containing `{blindId, verdict,
reason}`, and any `rubricAmbiguities`. A second reviewer works independently.
The lead resolves material disagreements with the frozen raw-derived rubric,
preserving both original judgments, then joins the arm key and usage.

Three repetitions per presentation do not establish a general success rate or
a statistically reliable performance effect. Final reporting must keep that
scope alongside the observed correctness and consumption.
