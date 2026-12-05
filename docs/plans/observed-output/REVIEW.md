# Adversarial review record

Status: READY_FOR_EXECUTION — plan only. All three reviewers independently verified the revised plan; no open blocker or important finding remains.

Scope: [observed-output expansion plan](PLAN.md), based on Lean `29b7d343b2a5c68e615390ca90186220becadd2c`.

Three independent agents review the written plan, not feature code. Dr. House is a fictional review lens; the other reviewers assess systems simplicity and engineer utility. These are simulated agent reviews, not endorsements by named people or customer validation.

Reviewers must identify concrete blockers and unnecessary complexity, cite the relevant plan/code boundary, propose the smallest correction and distinguish planning readiness from unproved implementation. The author resolves findings, records dispositions here and asks the same reviewers to verify the revised document. An approval applies only to the recorded document digest.

## First pass

Review target: PLAN.md SHA-256 `210b37bef29d1708a12b05077ddd3c12afe1340f02aee8bc88d81c4e976da60d`.

| Reviewer | Agent task | Verdict | Findings |
| --- | --- | --- | --- |
| Dr. House lens — evidence and falsifiable claims | `plan_house_review` | REQUEST_CHANGES | H1–H3 important; H4 minor |
| Principal systems engineer — KISS and native boundaries | `plan_systems_review` | REQUEST_CHANGES | S1–S2 important; S3–S4 minor |
| Engineer as user — utility, adoption and competitive fit | `plan_product_review` | REQUEST_CHANGES | P1 blocker; P2–P4 important |

The reviewers used separate contexts and read the draft and relevant repository contracts independently. Their findings overlap; the table below consolidates twelve findings into ten corrections without counting duplicated concerns as separate discoveries.

## Findings and dispositions

| ID / source | Problem found | Correction in PLAN.md | Disposition |
| --- | --- | --- | --- |
| R1 — H1, P1 | A single-source Kafka table could receive the distributed family's completion label; one CDP format could imply WS/SSE coverage. | Sections 1, 3, 4 and 6 separate the optional table pilot from the required multi-source objective. At least two identified sources and a real grouped result are needed. Source units and metadata-vs-message claims are explicit. Each event protocol receives its own status. | Closed; H/P verified |
| R2 — H2, S2a | Default OpenCode summarization can modify native shell output after conservative filtering, invalidating an unconditional end-to-end preservation claim. | Section 2 fixes shell proof to global activation without the Lean plugin and MCP proof to the existing lossless plugin configuration. Default summarize-mode observations are separate. | Closed; H/S verified |
| R3 — H3, S1 | A new Kafka profile does not automatically cover a normal foreground terminal. Kafka is absent from the current global program dispatch. | Sections 3–4 require separate captured-shell and foreground route decisions. The integrator owns narrow registration/admission work. Harness-only success cannot satisfy the combined gate; a new collector holds the route. | Closed; H/S verified |
| R4 — S2b | A new reducer declining JSON does not imply byte-exact final output: existing generic JSON processing can still apply. | Sections 2, 5 and 6 distinguish a whole-route conservative rejection from a format-local decline. The latter must match current Lean's existing fallback behavior, without broadening this campaign into routing changes. | Closed; S verified |
| R5 — H4 | A literal requirement for all nine scenarios conflicts with families legitimately held in W0. | Section 5 evaluates real admitted families and retains explicit held outcomes. No synthetic replacement can satisfy an unavailable native route. | Closed; H verified |
| R6 — P2 | A better existing workflow could be excluded from replay and then escape the product decision. | Section 5 makes separate task-level comparisons govern promotion too. A better existing workflow with no demonstrated incremental Lean benefit holds/rejects the slice. Unavailable relevant competitors leave differentiation unverified and status experimental. | Closed; P verified |
| R7 — P3 | The 20% target could mean aggregate savings, allowing a large family to conceal a weak one. | Section 5 makes the frozen token target per promoted family, including its no-gain control, instructions and follow-ups. Aggregate results are supplementary. | Closed; P verified |
| R8 — P4 | The model study could grow with every malformed-input control and unlimited follow-ups. | Section 5 fixes four model cases per family, at most three conditions, two fresh runs, at most two follow-up calls and five minutes per session: at most 72 initial sessions for all three. Exhaustive parser controls remain deterministic. One rerun of a failed family's frozen matrix is allowed. | Closed; P verified |
| R9 — S3 | Owners and shared-file dependencies were principles without an assignment point. | Section 4 makes W0 name owners/integrator, freeze format/test paths and declare shared-seam dependencies before implementation. No new coordination system. | Closed; S verified |
| R10 — S4 | Incremental RSS and cold start lacked a measurement baseline; repetitive inputs alone could hide costly no-gain cases. | Section 5 specifies paired built-runner measurements with the new reducer enabled/disabled, repetitive and high-cardinality inputs, preserved parser limits, and separately reported cold start. | Closed; S verified |

The author also tightened the critical-question gate: unanswered critical questions and exhausted model sessions block promotion. Thresholds remain experiment targets, not measured results. No new collector, daemon, public API, package or work package was added to address the reviews.

## Final verification

All three reviewers independently verified PLAN.md SHA-256:

`143b9003ed8af792c71e3d8de675a9a771f4ad39446a70039577e625ceb4fc42`

| Reviewer | Second-pass verdict | Remaining blocker / important findings | Meaning |
| --- | --- | --- | --- |
| Dr. House lens | READY_FOR_EXECUTION | 0 / 0 | Evidence claims, native qualification and objective completion are sufficiently specified. |
| Principal systems engineer | READY_FOR_EXECUTION | 0 / 0 | Existing boundaries can be investigated without introducing a new framework; routing and fallback assumptions are explicit. |
| Engineer as user | READY_FOR_EXECUTION | 0 / 0 | Each family must prove utility against a bounded, practical comparison; a pilot cannot stand in for the product promise. |

All original findings are closed, including minor ones. The next separately authorized step is W0. The document may guide that work; it does not establish input feasibility, native compatibility, actual token savings, resource compliance or market differentiation. No implementation, merge or publication was performed as part of this planning review.

Document validation: the reviewed plan digest is unchanged; all eight local links resolve; `git diff --cached --check`, `npm run structure` and `npm run typecheck` pass on the planning checkout. Structure reports only existing file-size warnings. The change contains these two Markdown files only; no feature test, native proof or performance result is represented as executed.
