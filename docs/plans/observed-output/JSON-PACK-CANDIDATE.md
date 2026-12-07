# Integrated lossless JSON packing candidate

**Disposition: HOLD for production and for the complete-workflow acceptance
goal.** Exact reconstruction passed, but the most compact selected view did
not preserve the model's factual performance. After two independent reviews
and explicit adjudication, Pack scored 39/50 critical criteria in each
contract; fresh Native scored 42/50 and 46/50. The explicit cost reduction was
also below 40%. The evidence below is retained as a failed candidate result,
not as a rollout or an accepted 40–90% result.

## Objective and scope

The user's acceptance floor is **40% fewer tokens for complete equivalent
workflows**, with a **70–90% target**. This candidate removes repetition across
object structures, equal values and string fragments while retaining every
field, type, occurrence and provenance relation. Savings measured on an evidence
string alone do not establish that floor.

The immutable input baseline is `e67de6d67e331b7f9381620e001c31297f9483ca`
(PR #206). All files present in that tree, including production code, package
dependencies, historical campaigns and the first named-field study, remain
unchanged. New code lives under `scripts/observed-output/json-pack` with an
independent test oracle. It is not registered in the production runtime.

## Representation and preservation

`lean-json-pack/1` declares disjoint array paths; data elsewhere remains literal.
Arrays contain ordered literal segments and object templates instantiated with
ordered named records. Original key spelling/order and scalar lexemes survive.
Missing members are not inferred from nulls, and equal occurrences are not
merged. Different shapes/types become literal slots or separate segments.

Five explicit operations compose inside templates:

| Operation | Meaning |
| --- | --- |
| `field` | Insert an opaque value from the current named record. |
| `literal` | Preserve an array or other value without interpreting its contents. |
| `json-string` | Expand a compact object/array and quote its exact text as a string. |
| `join` | Join exact raw string-token prefix, record slot and suffix. |
| `strings` | Apply shared exact edges to every ordered string-array slot. |

Equal **vectors of raw slot lexemes** can share an alias across multiple
explicit template leaves. Each occurrence and field location still exists.
Aliases resolve directly to literal record values, never through other aliases.
Original arrays that resemble operators are protected as opaque literals.

Only a canonical, compact, UTF-8-stable JSON string can be opened, at most one
layer. Opening consumes cumulative original-plus-opened byte/node budgets.
Fragments never split an escape or a surrogate pair, including backslash runs
whose apparent suffixes have different lexical boundaries. Large/ambiguous or
unprofitable inputs decline and retain their original representation.

Nested shape signatures use interned child IDs so source depth does not cause
exponential escaping/allocation. Aliases are bounded at 96 UTF-16 units; original
field names remain in the template. Path metadata and all output concatenation
are budgeted before large serialization. Three isolated regressions exercise
deep objects, long colliding aliases and repeated long path components under a
96 MiB heap and five-second deadline.

The full envelope and its exact operation-specific instructions count toward
size and token totals. The encoder requires a smaller complete byte
representation; this is not treated as proof of token savings.

## Feature interactions and selection

The benchmark evaluates all eight combinations of JSON-string opening, string
factoring and equal-slot sharing. `encodeJsonPack(input)` means all features
enabled. It does not silently select a different combination.

Separate, explicit policies measure the default, the smallest complete byte
view, and the smallest complete-prompt token count. Selection uses only the
input and candidate sizes, never case names, expected answers or model outputs.
Original input remains an eligible choice. An additional diagnostic includes
the old current and named-field formats and is labeled separately.

More layers can increase tokens. In this development corpus, string factoring
plus equal-slot sharing generally beats also opening JSON strings; all eight
outcomes remain in the report. No case, singleton or empty control is omitted.

## Evidence and accounting

The twelve pinned captures consist of four P13 copies, four multihop copies
and four searches. They were already inspected during development; they are
not held-out data, twelve production distributions or new producer executions.
Reduced views are independently reconstructed and compared lexically;
unchanged views are verified by byte identity.
Whitespace outside tokens may change under the format; the retained captures
also reconstruct byte-exactly.

The official Nemotron tokenizer assets and research dependencies are reused
from the immutable named-fields manifest. Before reporting candidate counts,
the script reproduces all 32 historical provider input counts exactly and also
reproduces all 16 historical Lean inputs by replacing the recorded native
result. This covers 86,928 calibration input tokens, not new inference.

Full-prompt accounting preserves the recorded system messages, questions,
native-call display, framing and answer contracts. Result-only is the primary
scope compatible with the existing after-hook. A call-plus-result display
diagnostic is separate: it does not modify actual arguments/invocations and is
not an installed integration claim.

Measurements reproduced by the exact-source Linux qualification:

| Metric | Native | Candidate selected by bytes | Reduction |
| --- | ---: | ---: | ---: |
| P13 result evidence, four captures | 10,342 | 3,563 | 65.55% |
| Multihop result evidence, four captures | 12,695 | 3,583 | 71.78% |
| Search result evidence, four captures | 3,131 | 1,660 | 46.98% |
| P13 complete input, current contract, eight workflows | 25,106 | 11,548 | 54.00% |
| P13 complete input, explicit contract, eight workflows | 25,986 | 12,428 | 52.17% |

Keeping the *old* Lean outputs would imply 41.93% and 40.12% complete savings;
those are counterfactuals, not observed candidate results. The explicit margin
is only 42 tokens, so no full-workflow acceptance follows from that projection.
New provider outputs, semantic quality and complete usage must be observed
against an equivalent fresh Native condition. The 70–90% complete target has
not been demonstrated.

## Verification and reproduction

The independent oracle imports no production parser, encoder or syntax
constants. It validates the envelope, operations, path isolation, exact rule,
record keys, output size/depth/node bounds and complete lexical reconstruction.
Focused tests cover provenance, absence/null, large numbers, escape spellings,
duplicate keys, marker-like data, Unicode, order and repeated occurrences.
Five disposable source mutations must fail through independent reconstruction:
wrong occurrence, corrupt shared fragment, null-to-string, dropped occurrence
and normalized escapes. Baseline and exact restoration must pass.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run structure
npm run typecheck
node --import tsx --test tests/observed-json-pack.test.ts
node scripts/observed-output/json-pack/mutation.mjs /tmp/pack-mutations-new
node --import tsx scripts/observed-output/json-pack/benchmark.mjs --out /tmp/pack-benchmark-new
python3 -m venv /tmp/pack-tokenizer-runtime-new
/tmp/pack-tokenizer-runtime-new/bin/python -m pip install --no-deps --only-binary=:all: \
  -r scripts/observed-output/named-fields/requirements.txt
PYTHONDONTWRITEBYTECODE=1 /tmp/pack-tokenizer-runtime-new/bin/python \
  scripts/observed-output/json-pack/tokens.py --prepare \
  --tokenizer-dir /tmp/pack-tokenizer-assets-new \
  --report /tmp/pack-benchmark-new/report.json --out /tmp/pack-benchmark-new/tokens.json
```

The dedicated Linux workflow binds checkout, event, workflow and requested
commit identities, checks every baseline file unchanged, runs focused gates and
retains reviewable artifacts. Ordinary candidate pushes perform no inference.
Promotion requires fresh complete accounting and independent semantic review;
exact decoding alone cannot establish model comprehension.

## Prospective direct-API comparison

The separate campaign `JSON-PACK-20261207-api-replay-1` plans four known cases ×
two answer contracts × Native/Pack × two repetitions: 32 fresh responses. It
reuses the historical balanced slot order, with new IDs and output paths.
The sixteen Native request bodies are retained byte for byte from the pinned
P13 transport archive. Each Pack body derives from its paired Native body and
changes only the completed-result text to the frozen smallest-byte view.
System wrappers, content-block shape, questions, actual-call display, model and
sampling controls remain identical within each pair. All complete request
bodies and expected official input counts are pinned before inference.

This is a direct API experiment on inspected development cases. It does not
execute OpenCode, invoke a native producer, demonstrate installed integration
or establish held-out generalization. P13 remains an immutable source of input
bodies and task rubrics, not the denominator for the new observed comparison.

The unchanged P13 gateway supplies 32 one-dispatch leases. A new client checks
the entire body before dispatch, reconciles gateway hashes, and reads complete
raw SSE through a separate parser. Input/output/total usage comes from provider
receipts. Known usage survives answer defects; unknown or contradictory usage,
transport failure, identity drift or duplicated response IDs stop later
dispatches. Every planned position remains in the ledger. No retry, replacement,
repair, availability model probe, paid route or provider fallback is allowed.
Reported zero cost is distinct from independently verified billing, which stays
unknown; remote internal request/retry counts also remain unknown.

The route is the previously selected Nemotron 3 Ultra free model through
OpenRouter, NVIDIA only, with prompt/completion/request price ceilings of zero.
The cap is one POST per slot, 4,096 output tokens and five minutes per attempt,
with ten seconds between completed attempts. Current public endpoint metadata
must pass the existing zero-price NVIDIA check before the live step reads the
existing Actions credential. No credential value is used during planning or
stored in the evidence.

The live step can run only on a **branch-creation push event** for
`codex/lean-json-pack-live-20261207`, at run attempt 1. The lead creates that branch once
at a concrete reviewed commit after its ordinary candidate CI passes. Updates,
workflow dispatch and reruns cannot start additional live requests. This event
guard is not a repository-wide lifetime lock if someone deletes and recreates
the branch; this campaign does neither. The prior P13 live reference is not changed.

Before live execution, the exact 32 planned bodies are exercised against owned
loopback fixtures. Normal completion, unknown usage, duplicated response
identity and invalid final JSON are distinct controls. Fixture token counters
are explicitly synthetic and are never counted as provider usage or semantic
success.

The observed denominator is fresh Native input plus output for the same eight
positions in each contract; Pack totals include its full instructions and
answers. All counters must be qualified. The acceptance floor remains 40%, the
target remains 70–90%, and neither can pass without independent semantic review
of all critical facts, unsupported assertions and whole-answer quality. Output
syntax, exact reconstruction and a favorable percentage cannot substitute for
that review.

## Executed comparison and retained evidence

The frozen execution source is
`7c53ae0d4d6ae74faba9a646c2ab896208026cf8`, tree
`2e0534b81b20faf830e1ba948c93d18e8dfd98ba`. Qualification run
[47829600819](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47829600819)
passed 128 focused tests, all five independent reconstruction mutations and all
four loopback controls. The 96 result views contain 68 independently
reconstructed transformations and 28 byte-identical fallbacks. The 96 count is
not a count of independent source captures.

Live run
[47829963422](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47829963422)
completed all 32 positions with 32 distinct qualified provider receipts. Its
plan is byte-identical to the qualified plan, SHA-256
`422a9194434bd34046805d59107c81355f903ef1dc072c92f22eba64f5afb919`.
An independent accounting reviewer reconciled every request, raw gateway
response, SSE mirror, analysis, receipt and ledger row, including 776 artifact
pins and 157 source pins. No request was retried or replaced.

| Contract | Representation | Complete inputs | Actual outputs | Actual total |
| --- | --- | ---: | ---: | ---: |
| Current | Fresh Native | 25,106 | 7,357 | 32,463 |
| Current | Pack | 11,548 | 7,152 | 18,700 |
| Explicit | Fresh Native | 25,986 | 7,608 | 33,594 |
| Explicit | Pack | 12,428 | 7,992 | 20,420 |

The observed complete reductions are **42.395958% current** and
**39.215336% explicit**. The explicit condition is below the 40% numerical floor.
Its Pack outputs consume 384 more tokens than its fresh Native outputs. The
whole experiment consumed 105,177 reported tokens; reported cost is zero.
Independent billing and internal provider request/retry counts remain unknown.
Neither the historical-output projection nor a pooled average is used to
replace the failed per-contract floor. Semantic acceptance is reported in the
independent review artifacts, separately from CI and usage qualification.

`fixtures/observed-output/json-pack/results-20261207` retains both original
Actions ZIPs, source/run/artifact identities, the exact live plan and ledger,
provider totals, public route metadata and the independent accounting reports.
The qualification ZIP is 833,246 bytes, SHA-256
`e76231d00709d1576e0f8dddd02f1daed5a6d928f197680bcdf3de7a7a289e49`.
The live ZIP is 1,215,454 bytes, SHA-256
`75de48f1c985ea5ceb174d7f0980d667e89a2d8511729c021c817cc3be486053`.
Source added later for review and analysis is not part of the frozen execution
closure and does not retroactively change its identity or result.

## Independent semantic review and decision

Two reviewers in separate fresh contexts each evaluated all 32 raw answers
against the same original evidence and 200 critical criterion instances. They
had no private mapping, usage, costs, treatment labels, trial labels or access
to each other's judgments before sealing their exact files. The notation and
public contract can reveal the treatment, so this is administrative blinding.
A third fresh reviewer explicitly adjudicated all 37 disputed fields while
remaining without the private mapping or costs. Original opinions, seals,
disputes and explanations remain preserved in `semantic-review/`.

| Condition | Critical facts | Whole answers correct | Contract compliant | Structurally valid only |
| --- | ---: | ---: | ---: | ---: |
| Native current | 42/50 | 0/8 | 1/8 | 8/8 |
| Pack current | 39/50 | 3/8 | 4/8 | 8/8 |
| Native explicit | 46/50 | 2/8 | 0/8 | 8/8 |
| Pack explicit | 39/50 | 0/8 | 0/8 | 8/8 |

These are four known cases with repetitions, not 32 independent cases. Whole
correctness includes unsupported factual extras; extra contract requirements
remain separate from the common critical rubric. Both reviews and the
adjudicator used raw text, including a duplicated answer property, without
silently repairing or normalizing the answer. A success count clearly stated
in prose is accepted as a fact; a missing field is not silently equated with
JSON null. Negatives scoped to the observed batch are distinguished from
unsupported claims about other destinations or times.

The selected representation caused a concrete readability problem in the
versions case: the shared JSON-string suffix contained the final `d` of
`released`/`held`, while record slots contained `release`/`hel`. The oracle
restores the original strings exactly, but the model repeatedly reported the
unexpanded fragments as complete states. Other answers confused current and
historical coordinates, lost coordinate types, omitted an occurrence or
miscounted equal-source groups. Native also made factual errors; those errors
do not excuse additional candidate failures.

The declared common gate requires all Pack critical facts, no unsupported
extras, whole-answer quality at least equal to fresh Native, complete usage,
and at least 40% complete savings in both contracts. **Both contracts fail the
quality gate; explicit also fails the numerical floor.** Common, target and
strict-contract acceptance are therefore all `false`, with no unresolved
disputes. The raw runner summary retains its original `null` semantic fields;
the separately hashed reconciliation supplies the later decision.

The codec's default opens canonical JSON strings and retains their inner
scalars explicitly. That already-qualified offline representation costs 136
additional input tokens per contract compared with the smallest-byte policy;
it was not the treatment used in this run. A future readability comparison
must be a separately identified, prospectively frozen experiment with fresh
Native controls. It cannot replace or relabel these failed observations.

## Remaining complete-workflow budget

The post-execution `budget.py` diagnostic independently reproduces all 32 fresh
input counts as well as the 32 historical calibration counts. It preserves
every original system instruction, question, call display and message wrapper
while measuring an intentionally empty result. Empty evidence is **not** a
candidate representation or an acceptable delivery.

| Diagnostic, same fresh Native denominator | Current | Explicit |
| --- | ---: | ---: |
| Maximum total tokens at 40% reduction | 19,477 | 20,156 |
| Maximum total tokens at 70% reduction | 9,738 | 10,078 |
| Maximum total tokens at 90% reduction | 3,246 | 3,359 |
| Observed Pack input alone | 11,548 | 12,428 |
| Fixed input with an empty result | 4,422 | 5,302 |

The current Pack input alone exceeds the entire 70% budget, even if its answer
were empty. At 90%, the unchanged framing alone exceeds the entire budget,
even with an empty result and answer. These calculations identify the limits
of this result-only boundary; they do not establish globally optimal
compression or permit deleting evidence. The explicit condition needs at
least 264 fewer complete tokens at the observed denominator merely to cross
40%; a future answer length is unobserved and cannot be assumed constant.

A further canonical-input prototype factored repeated object-key prefixes.
After including its full rule, it saved 12 evidence tokens in each of two P13
cases, or 48 input tokens per contract. Other cases declined or grew. This
same-author prototype reverser was followed by the old independent lexical
oracle; it is not an independent qualification of a new key codec. It was not
used in the live experiment, activated, or credited as observed model savings.
