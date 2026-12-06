# Protocol 9 generation envelope: independent interpretation review

Date: 2026-12-06.

Reviewer: Lamport independent adversarial review agent.

Finding: **material underspecification in the model-facing generation prompt,
followed by the prespecified parser rejection before official execution.** The
parser matches the frozen written protocol. Calling this an ordinary strategy
failure describes its accounting/control-flow classification; it does not
remove the prompt-level defect or establish a failure of the official executor.

## Scope and independence

The review read the frozen generator prompt, system instruction, descriptor,
protocol and parser/control flow, plus only the following three generation
receipts and their generation-phase prompt/system files under
`/tmp/l99-codemode-study-run-metadata-20261206`:

- `multihop-case-1-versions-codemode-1/generation.json`
- `multihop-case-2-partial-fanout-codemode-1/generation.json`
- `multihop-case-3-unrelated-equal-codemode-1/generation.json`

No final answer, cost report, grading artifact or later generation was read.
No credential was accessed. No model request, code execution, repair, probe,
test or resubmission was performed. This report is the only file written by
this review. The independently reported cleanup hard stop is a separate event
outside this review; nothing here relaxes its treatment or permits resumption.

## Exact frozen contract

The generation instruction delivered to the model says:

> Return exactly a JSON object with answer containing only a nonempty code string and limitations equal to [].

The common system instruction asks for a concise JSON object with `answer`
and `limitations`, without specifying the type of `answer`. The full official
descriptor defines the executor's input as an object with a required `code`
string. It does not define the benchmark response envelope or say that the
executor input object must be nested inside `answer`.

The written protocol, in contrast, explicitly specifies:

```json
{
  "answer": {
    "code": "nonempty JavaScript string"
  },
  "limitations": []
}
```

`parseGeneration` in frozen `utility-codemode.mjs`, lines 36-46, implements
that written protocol literally. After parsing JSON and requiring exactly
the outer keys `answer,limitations`, it requires `answer` to be an ordinary
object whose only key is `code`; that value must be a nonempty string. The
limitations array must be empty. No alternate envelope is accepted.

The generator was not shown that literal nested envelope or the requirement
that `answer` itself be an object. The descriptor's input schema gives a model
a possible basis for inferring it, but the bridging instruction is absent.
Reading “answer containing only a nonempty code string” as a string-valued
`answer` is reasonable. Therefore the rejected shape is not clear evidence
that the model disobeyed an unambiguous model-facing nested-envelope command.

## Observed evidence, restricted to three generations

All three `rawAnswer` values independently parse as JSON. Each has exactly
the outer keys `answer` and `limitations`; `answer` is a nonempty string
beginning with a JavaScript async arrow function, and `limitations` is `[]`.
Each receipt has `valid: false` and error code `invalid_generation`, with the
frozen detail requiring `{answer:{code:nonempty string},limitations:[]}`.

This is a value-type/envelope mismatch, not malformed JSON. No claim is made
here about whether the generated programs would execute, satisfy the exact
reader contract, return sufficient evidence or support correct final answers.

| Workflow, trial 1 | Generation receipt SHA-256 | Raw answer SHA-256 |
| --- | --- | --- |
| `case-1-versions` | `031f5b8b561c9f3ec8db5f0af183e8e9ee20b041559c8a73695d6d4dea548a62` | `cddc14df92290fdf6efbba9b3f324daab91efe00d76f2d730c76edc1818128e7` |
| `case-2-partial-fanout` | `a5bcbcae83fd4e303c0875af2a1cc56de598afa91c02f846e48e6357b394374d` | `3576686b7615254c264396f8adf76e1ce9c5b792cc72d37cacca37cb5082876d` |
| `case-3-unrelated-equal` | `974cf97fef613dae03fbdbd7a3d5ff51432f86e36e3b4b977c163f55e422378e` | `f1375d4387d2648f3cb0350cebc7c2d41a1763ead442e40da5576ddea824bba4` |

The three actual generation prompts match the prepared prompts byte for byte.
Their actual system instructions also match the frozen manifest's system
instruction. The respective prompt SHA-256 values are:

- `case-1-versions`: `249f33d11af38a8720eefa529dd721bb11de0815ba04552e8dd5b089b9ce77e7`
- `case-2-partial-fanout`: `024824cea3a0c11666d9b8ef0ed448df353b91eafc78b1d4057884ae974dd4aa`
- `case-3-unrelated-equal`: `5148781eecf8767023d1967cefed090c2d30ca44997a3e2126601a7a793257b5`

Thus this is a defect already present in the frozen prompt-to-parser contract,
not evidence that the live launcher substituted a different prompt.

## Classification and consequences

| Question | Finding |
| --- | --- |
| Does the parser disagree with the written protocol? | No. Both require the exact nested `answer.code` envelope. |
| Does the model-facing prompt state that envelope clearly? | No. The type and nesting of `answer` are materially underspecified. |
| Is the parser rejection prespecified? | Yes. Protocol lines 182-188 classify missing/wrong code fields as ordinary strategy failures and require the planned final error request, subject to hard stops. |
| Was the official executor tested by these rejected generations? | No. The frozen branch invokes replay only when `generation.valid` is true. The false branch sets `status: not_executed`, carries the parser error and supplies explicit undefined output. |
| Does this alone require the global hard stop? | No. The envelope rejection is distinct from observation, accounting, access, identity, runtime-infrastructure or cleanup failure. The separately reported cleanup stop remains binding. |
| Can these outcomes show that Code Mode itself failed to execute or preserve evidence? | No. They demonstrate failure of this benchmark's generation-to-parser handoff before execution. |

The valid-JSON string envelope must remain rejected in the historical run
under the frozen parser. There must be no retrospective wrapping into
`answer.code`, code extraction, replay, repaired prompt, extra trial,
resubmission or exclusion of these attempts. Known observed attempts retain
their physical costs under the frozen accounting rules; incomplete or
unattempted observations remain unknown. This review did not audit those
costs and does not independently qualify any condition total.

The final report should identify the failures as **valid JSON rejected before
execution because the generated `answer` was a string while the frozen parser
required an object containing `code`, under an underspecified prompt**. It
should separately disclose that the preexecution prompt review did not catch
this gap. The label `invalid_generation` is a machine classification, not a
sufficient causal explanation.

These three outcomes cannot distinguish an intrinsic code-generation or
Code Mode limitation from the effect of the ambiguous envelope instruction.
Any observed task/cost comparison must retain this limitation. No inference
about the remaining generations, final-answer grades or complete matrix is
made by this three-receipt review.

If a later separately authorized study addresses this issue, its complete
response envelope should be made explicit in the model-facing contract and
frozen before any answers are observed. That prospective recommendation does
not authorize changing or rerunning the present matrix.

## Frozen source bindings

Prepared bundle: `/tmp/l99-codemode-study-prepared-3`.

| Artifact | SHA-256 |
| --- | --- |
| Manifest | `3f34fe7cecbe843d3550879c931b2ef6807d84401f07719b0f9c5c718c68f497` |
| `harness/utility-codemode-plan.mjs` | `17958383a79d0c8387007c85bc08c1205e8a389f03c80357285a3d65c4d75ace` |
| `harness/utility-codemode.mjs` | `217d632d272a90611e78cd89e3bf5b65b230cc0a38b6aafd2ac4694f63ad4a2a` |
| `CLIENT-UTILITY-CODEMODE-PROTOCOL.md` | `0151b7ac86fb32d3114a5148c3583bae1eaa8a13e112b1f5f3d3f8b3c842bd9d` |
| `runtime-descriptor.json` | `17dce4c67fcc844b4ba369630ba38cddf6b71ebe7d90e1774033dfa8a08f1502` |

Decision: preserve the frozen outcomes and the independent cleanup stop;
disclose the material prompt-contract defect; attribute these three rejections
to the benchmark handoff rather than the uninvoked official executor. No
repair, rerun or historical reclassification is recommended.
