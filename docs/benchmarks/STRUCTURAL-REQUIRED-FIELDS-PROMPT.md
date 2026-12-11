# Immediate retrieval of required fields: prompt diagnostic

This is one new matched diagnostic in draft #247, after the completed
[roster-preference campaign](STRUCTURAL-ROSTER-POLICY.md). That result remains
unchanged: native 9/10 versus compact 10/10, 40,574 versus 56,809 total tokens.
It did not justify changing the product's strict → operations → roster policy.

The prior discovery question on omitted PORTS used 15,584 compact tokens in
the call that requested the original, then 4,057 in its continuation. Its
wrapper directed immediate retrieval only for questions asking for complete
rows. The follow-up tests a general instruction covering any required field,
including fields used to discover which names qualify. It is a development
hypothesis informed by the prior result, not a fresh unseen evaluation.

## Exact change fixed before dispatch

The prior wrapper's complete-row-only instruction is replaced with:

> If any field needed to answer is missing or encoded, request rows immediately
> with {"read_rows":["exact-name"]} instead of inferring or decoding it.
> Use visible information to narrow the needed names; use {"read_rows":[]} if
> every row must be checked.

The remaining wrapper is unchanged: return the required JSON shape, use
printed counts directly, answer directly from a complete seven-column Docker
table, and answer after at most one lookup. The same wrapper is applied to
both arms of all ten tasks. It contains no task-specific field, name, target
count, correct answer, or predetermined retrieval choice. The model chooses
which names to request, or whether the entire original is necessary.

Model `meta/muse-ember-1.1:free`, free Meta-only routing and provider defaults
remain fixed. The request body still contains only `model`, `messages` and
`provider`; no reasoning, sampling, output limit, tool or response-format
parameter is added. Transport, request spacing, timeout, strict JSON grading,
exact-name selection, follow-up text and usage accounting are unchanged.

Protocol identifier: `direct-table-or-immediate-required-fields`.

## Frozen inputs and source identity

Restore only `pack/`, `prepared-views/` and `research-display/` from
[artifact 16561896981](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48858009319/artifacts/16561896981).
All **67 files** are reused byte-for-byte. The old `model-evidence/` directory
is not copied into the new execution. Neither the renderer nor `RawStore.put`
runs: no new display, binding or locator is generated or selected.

- Source roster comparator: `5f6d565243f723500ba6bc068a7b19c84207df7f`, run `48858009319`, attempt 1.
- Source roster ZIP SHA-256: `22d93e5fbc67e841e20da0c8d80a171f28a5f36f728cbd5629be2d70a069ef7e`.
- Reused display manifest SHA-256: `0a65860a8cadf229f1639a426d9d010f7c564057b13e41137cc44fbb05403cb4`.
- Original qualified package: `8b477d76130a5133f2d2ac4048c51c448c237747`, run `48834849118`; package SHA-256 `4339ed7324e764c9711e638fe16d0de723cb38deb77187643faa6c400c5d1201`.
- V39 observation ZIP SHA-256: `6d3e12acb44d1ea79717833f95caafc7ef65c7eb648cfae610259d161a7828c1`; original plan SHA-256 `062eb2906ce387befc42f80f51f91483ad8d012c2ccff967f02e78075c4b46be`.
- Two-question extension SHA-256: `6463099224e1a7d60e567721fc8fbf21c623602a5448fe759ca04e542c06d5eb`.

The six exact views still total **8,610 native / 1,618 compact tokens**. Their
per-view 70% floor and six byte-exact recoveries are reused audited evidence,
not newly executed product qualification. Current source metadata separately
identifies the old qualification, the retained roster artifact and the new
inference execution. The retained manifest's publication/recovery counters
describe its source run, not new work in this follow-up.

## Matched protocol and reporting

Keep the original eight pairs and their sixteen alternating initial slots,
then the two discovery pairs and their four slots, in exactly the previous
order. Questions, truths and both observations are unchanged. Both arms run
afresh under the new shared wrapper; no historical native or compact response
is substituted. The old native error remains in the old campaign.

Keep the same **32-call cap**, at most one lookup per slot, no retries and only
workflow attempt 1. There are twenty initial slots; the cap is not a guarantee
that every possible second call can finish. All attempts count. If the cap or
another error stops execution, retain incomplete pairs, undispatched slots,
known usage and any unknown usage explicitly. Do not reset the cap or remove
cases to obtain a complete or favourable total.

Report all ten pairs and every round, with separate groups for the original
eight, the two discovery tasks and all ten. Counts include prompt tokens and
completion tokens, with reasoning already inside completion, and every
recovery continuation and repeated context. Report factual correctness and
coverage independently. A correct answer about an omitted field without enough
retrieved evidence does not establish field preservation.

For discovery, verify coverage of the complete candidate set identified from
visible fields. Count an explicit list of all names as effective full recovery
if it returns the full original, even if `fullOriginal` is false. Record native
lookups for fields already present without removing their cost; such retrieval
would compromise a clean native-baseline claim. Preserve factual or JSON-shape
errors rather than repairing or regrading them after the result.

The current control is a fresh native arm with the same new prompt. Descriptive
changes from the prior campaign may be reported, but a single new run does not
isolate a causal prompt effect or estimate variance. No old compact policy arm
is added. The two-in-ten frequency of discovery questions is not an estimate of
real usage. Even a positive result would remain specific to this corpus, model,
wrapper and research-only exact-name lookup; it would not automatically change
the native product or establish broad inference savings.

## Outcome

Pending the single matched run and independent audits. The previous campaign
and its decision remain closed and intact. This follow-up does not change the
product, trigger a new native qualification, or authorize merge or release.
