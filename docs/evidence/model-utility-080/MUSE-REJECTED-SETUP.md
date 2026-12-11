# Muse initial configuration rejection — separate setup cohort

Source: `lean080-muse1/execution`, Actions run 48853519332, artifact 16557534177; parent retained ZIP SHA256 `53fa97f24c90c4662be2b034f76453808d266c128b0acd7330fc74c0fea1a141`. The original artifact, input corpus, executor and plan remain unchanged.

Independent raw reconciliation confirms **one request attempt, zero returned generation IDs, one unknown-use attempt, zero valid pairs**. The request pins `meta/muse-ember-1.1:free` to Meta, omits seed, and sends `reasoning: {enabled:false, effort:none}`. The API returns HTTP 400 with the error: “Reasoning is mandatory for this endpoint and cannot be disabled.” No usage object or successful assistant generation is returned.

The empty known subtotal is zero; **actual token consumption is unknown**, not measured zero. The attempt stays in overhead/accounting and cannot qualify a functional case or become one arm of a later successful pair. All 62 case results in this setup cohort are BLOQUEADO/PARCIAL, without quality-failure or savings claims. Request/response hashes, executor hash and final overview counters agree with the retained artifact.

Its inferred legacy configuration identity is `muse-meta-disabled-reasoning-v1`. The corrected prospective plan explicitly declares `muse-meta-mandatory-reasoning-default-v1`, and omits both `seed` and `reasoning` from requests. Those are separate cohorts despite sharing model/provider and case IDs. The generalized reconciler rejects combining them.

Reasoning reported by the corrected endpoint is retained as a subset of completion/output tokens and is not added twice. Missing subcounts stay unknown. The grading function, usage interpretation and case decision rules are AST-identical to the previous independent reconciler; only admitted configuration/cohort validation and diagnostic metadata were extended.

Sixteen offline tests pass. New tests verify explicit reasoning omission, rejection of a reasoning field under the corrected profile, nonzero reported reasoning counted only once, and refusal to merge rejected setup with corrected fresh pairs. No model calls were performed by this review.

Machine results: `muse-setup-reconciled/{summary,calls,tasks,pairs,cases}.json`.
