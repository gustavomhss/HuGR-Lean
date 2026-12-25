# Controller implementation and acceptance plan

Frozen before scored inference; this describes qualification gates, not results. The [pre-collection model amendment](model-amendment.md) supersedes the original Nvidia route in step 5; all other experimental constraints remain unchanged.
Study source: 15ddf6902977f17af616e0771efe8302eb81b218; run 51665289906,
artifact 17800352292, manifest ec252fc8c085369e278678b5dad2df79c7da4b0f280340d34be3cf00694ec471.

## Five axioms and verification

| Axiom | Acceptance evidence |
| --- | --- |
| Invariants | Compare every input digest, exact argv and original exit; independently recover bytes; common tool and observation policy; only benchmark paths changed; zero-cost route pinned; sanitized credential-free children. |
| Success | Exact typed phase answers using frozen judge AND phase-specific observed evidence; measure total provider-reported tokens and tools through final answer, not initial bytes alone. |
| Quality | Pinned pack and releases, fresh isolated trial state, frozen order, real CLI and stateful MCP discovery/calls, staged prompts, scripted regression in all arms and independent evidence checks; no model key in worker subprocesses. |
| Completeness | Immutable 144-slot ledger (128 main, 16 stress), including untouched, interrupted, invalid, unsupported and wrong; no reroll; report observed usage and unknown usage separately; stratify and compare matched correct blocks. |
| Done | Runner qualification plus actual provider diagnostics, committed reproduction instructions, exact hashes/IDs, sanitized evidence, report and explicit blockers; do not merge, publish, change product or claim universal savings. |

## Qualification sequence

1. Verify current branch against frozen source and review existing files. Verify artifact on hosted runner before use; never substitute a regenerated pack. Verify pinned RTK and Lean package hashes as in offline preflight.
2. Separate adapter, per-phase evidence tracker, provider transport, controller and reporting. Test common UTF-8 cap and paginated backing storage, native receipt ownership, strict selector validation, allowed jobs and no shell. Rerun means replay frozen bytes through same arm, not regenerate. Follow exact phase questions without coaching. Keep answer key inaccessible to evaluated model and tool parameters.
3. Test scripted regression and all scheduled slots. Include forged receipts, invalid answers, Unicode, missing usage, forbidden job, provider/model drift, and crash/restart. Do not grade simulated trials as real.
4. Qualify collection via request-only push on the exact branch with a secretless fake provider; use a single concurrency group, immutable per-slot start artifact persisted and verified before first scored request, outcomes bound to start digest, reconstruct from verified history. If history is lost or contradictory fail closed. Never use a workflow-generated GITHUB_TOKEN push to trigger another workflow. No queued batches. Reject unknown fields, changed code, mismatched driver/pack/checkpoint and duplicate request.
5. Gate live inference on exact Nvidia endpoint, zero price, context/tool support, actual authentication, quota and unscored tool exchange. No fallback/retry/paid path. Use minimum four seconds between requests, 90-second timeout, 10 generations/12 calls per trial, 4096 completion tokens per generation. Do not start a scored slot without sufficient conservative remaining quota. Fail closed on unknown quota, status or provider drift. Check quota reset and resume untouched slots only.
6. Separate phase correctness from evidence validation, provider interruption from model mistakes, full ledger from matched subset, stress from main, replay from native-host claims. Report token totals only where usage observed; unknown is not zero.

## Pre-collection bias audit

- Common cutoff can obscure direct raw evidence even when the native context would fit. Record pre-cap bytes, exact delivered spans, and truncation independently; do not attribute cutoff to compression. All arms have equal pages and source reads.
- The extra MCP schema is part of that treatment's cost. CLI access remains in MCP arm; report actual selection and do not prompt the agent to prefer either.
- Public fixtures and expected answers may be memorized: require observed evidence specific to each answer at the time of answer; no key in model input.
- Frozen duration values and strict types require exact captured evidence, not rerun timings. Retained original lines must correspond to those exact captures.
- Balanced order mitigates temporal confounds; provider failures can produce nonrandom missingness. Report full schedule and correct matched blocks without outcome-based exclusions. Report model/provider revision and route health separately.
- Wrapper failures must block affected matched block rather than silently substitute another arm or change limits.

The published zero-price endpoint's 2026-12-24 public metadata supports tool calling and lists a 1M context, but recent availability is poor. Actual live access must be checked on the runner. No inference or results are implied by this plan.
