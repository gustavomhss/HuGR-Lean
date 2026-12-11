# W05 GraphQL — compact-v1 result

**Exact-fact codec suite PASS. Four of six output cohorts PASS the current 70% floor. Overall qualification and production promotion remain HOLD.**

Evaluated candidate: [`0ba3f3db632083509cd222715d55f68fb2a81fc1`](https://github.com/gustavomhss/HuGR-Lean/commit/0ba3f3db632083509cd222715d55f68fb2a81fc1).
Completed [Linux CI 48816381994](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48816381994), first execution of the distinct [compact-v1 protocol](W05-GRAPHQL-COMPACT.md).
The prior [admission result](W05-GRAPHQL-ADMISSION-RESULT.md), frozen renderer/inverse/guard, historical evidence and all original denominators remain unchanged.

## Outcome

The new presentation reduces eligible output from **74,759 to 63,677 tokens**: 11,082 fewer tokens, or **14.8236% less output than the previous guarded presentation**. Against the original 239,250 eligible tokens, reduction improves from **68.7528% to 73.3847%**.

Development compact and V3 compact now clear 70%. Both holdout cohorts still fail. Passing the aggregate does not override those cohort failures.

| Eligible cohort | Original tokens | Previous output | Compact-v1 output | Previous reduction | New reduction | 70% gate |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Development compact | 31,854 | 9,731 | 7,723 | 69.4512% | 75.7550% | PASS |
| Development pretty | 51,480 | 9,723 | 7,715 | 81.1131% | 85.0136% | PASS |
| Holdout compact | 33,154 | 15,858 | 14,284 | 52.1687% | 56.9162% | FAIL |
| Holdout pretty | 53,548 | 20,904 | 19,330 | 60.9621% | 63.9015% | FAIL |
| V3 compact | 26,646 | 9,276 | 7,317 | 65.1880% | 72.5400% | PASS |
| V3 pretty | 42,568 | 9,267 | 7,308 | 78.2301% | 82.8322% | PASS |

| Aggregate | Original tokens | Previous guarded output | Compact-v1 output | Previous reduction | New reduction |
| --- | ---: | ---: | ---: | ---: | ---: |
| All 24 eligible observations | 239,250 | 74,759 | 63,677 | 68.7528% | 73.3847% |
| All 38 observations, including native controls | 297,687 | 133,196 | 122,114 | 55.2564% | 58.9791% |

The combined compact-layout eligible cohort is still 68.0058%, because the holdout fallback remains included. There is no broader claim of universal 70% coverage, model-token savings or competitive superiority.

## What changed

The codec wraps the unchanged semantic guard. It encodes type and directive ordering as space-separated name strings and standard scalars as ordered name/description pairs, restoring their fixed null fields during decoding. It removes ignored SDL whitespace while keeping complete string lexemes and default literal spelling.

Application definitions, standard introspection definitions, every description, default string, URL, deprecation reason and order fact remain in the display. The actual archived recovery footer is unchanged. No standard-schema version reference, external dictionary or opaque compressed blob substitutes for the inline facts.

The decoder restores the old envelope and delegates to the frozen inverse. The complete reconstructed object must equal the original introspection response. Only the full wrapper performs semantic and exact-query admission; low-level codec helpers do not independently qualify arbitrary schemas.

## Validation

| Check | Result |
| --- | --- |
| New codec CI controls | 39/39 PASS; zero errors |
| Archived observations | 38 unique corpus/ID pairs |
| Original eligible denominator | 24, unchanged |
| Eligible observations admitted | 22/24, unchanged |
| Native controls | 14, unchanged |
| Complete application/standard AST comparison | PASS for all 22 emitted views |
| Complete independent GraphQL reintrospection | PASS for all 22 emitted views |
| Frozen inverse and exact source-fact equality | PASS for all 22 emitted views |
| Actual archived footer reconciliation | 24/24; included as one of the 39 controls |
| Syntax, typecheck and build | PASS |
| Structure, architecture and documentation checks | PASS |
| Architecture/ledger/documentation regression suite | 14/14 PASS |
| Provider calls | 0 |
| Tracked production changes | 0 |

The prior 105 semantic controls are retained historical evidence for the unchanged guard. They were **not rerun or added to the new control count**.

The new oracle compares both complete SDL ASTs, preserves exact default-literal substrings, validates the rebuilt application schema, compares standard definitions with GraphQL.js's printer, and performs full reintrospection. Only the original top-level type/directive order is restored before equality comparison.

CI used Ubuntu 24.04, Node 22.17.1, GraphQL.js 16.11.0 and `@dqbd/tiktoken@1.0.22` with `o200k_base`. The complete body plus real footer is tokenized for every admitted observation. Every refusal keeps its complete original cost. The source-freeze and repository checks passed; structure inspected 604 code files and five production modules.

After downloading the completed artifact, root verified its ZIP digest, every emitted body/view hash, all 22 emitted footers against the archived originals, every cohort count/sum/reduction and all native fallback costs.

## Independent codec review

The separate reviewer exercised 46 focused cases: 28 valid full-wrapper round trips, 13 malformed/tampered envelopes and five malformed lexer cases. All passed after one correction.

The initial lexer removed a necessary separator between a numeric default and the next argument or input-field description. The frozen inverse refused the result, causing an unnecessary native fallback; it did not emit incorrect facts. The repaired lexer preserves a separator before the quoted description. Both full-wrapper regressions also pass in the CI study.

Reviewed codec SHA-256: `f6b56ad32ddfe3a53e0c2c42f780bbcc55d875dc40f8dd877e5449a0598dfafd`.

The independent 46-case review is separate evidence and is not added to the 39-control CI count. No further concrete codec defect was identified in that focused review; it is not a completeness proof.

## Why the holdout remains below the floor

Both laboratory layouts remain native because their non-null custom scalar defaults require coercion knowledge the introspection response does not provide. The new presentation does not relax that admission policy.

| Holdout layout | Native laboratory cost | Other three outputs now | Allowed other-output budget at 70% |
| --- | ---: | ---: | ---: |
| Compact | 8,269 | 6,015 | 1,677 |
| Pretty | 13,327 | 6,003 | 2,737 |

The compact standard-introspection block still contains 6,001 UTF-8 bytes and measures **1,260 tokens in isolation**. Its 51 quoted string values measure 855 tokens when serialized together as a JSON array. Every emitted view still carries the full standard block.

Those section measurements explain the remaining cost in this representation. They are **not additive token totals or an information-theoretic lower bound**: tokenizer boundary effects and substantially different encodings exist. They do show why small additional whitespace edits are not an evidence-based plan to shrink each whole holdout report to an average of 559 tokens while retaining native laboratory fallback and all facts inline.

The mathematical zero-output ceiling with those fallbacks is 75.0588% compact and 75.1120% pretty. It establishes a tight budget, not practical attainability. No cohort was dropped or reclassified.

## Timing and evidence

Across 64 rotated V3 guarded compact proofs, the observed in-process times were p50 **2.4839 ms**, p95 **3.5286 ms**, maximum **4.3754 ms**. Token counting and independent-oracle execution are outside this timer. It does not include producer, persistence or native activation costs, and does not establish a speed improvement over runs on another host.

Artifact: **16539800933**, `dominance-w05-graphql-compact-0ba3f3db632083509cd222715d55f68fb2a81fc1`.

- ZIP SHA-256: `662448082a406cc2c812826f6ac86db920deee126ab8c33d821389c887f03592`.
- Report JSON SHA-256: `6f296c3e8309a86eea7cc7966b934e30d41def3ad02e2143cd8a1ba0bd98f8d1`.
- Source admission report SHA-256: `3d31a5317f8a8af3eb16191c63128304b0a37e23da65c9ec2a8f6aee2aaaffd5`.
- Frozen inverse report SHA-256: `b34f2316883ca335c0db684a16fae958ecccb09370ff9eb7942dbee990efb115`.

The completed report records `COMPACT_EXACT_FACT_SUITE_PASS` and `HOLD_CURRENT_70_PERCENT_FLOOR`. CI intentionally exits nonzero for the two missed cohorts after completing all checks.

## Disposition

Keep compact-v1 as a distinct measured research candidate: it closes two numerical failures and reduces output without changing admission or losing measured facts.

Further small whitespace tuning is not the principal remaining task. Closing the holdout requires a separately justified strategy for the dominant standard-fact payload or custom-scalar coverage, under the same exactness and accounting rules. Any revised contract must be explicit and separately qualified; admitting opaque scalar values, omitting standard descriptions or changing the denominator is not an acceptable shortcut.

The new display has no model-utility qualification. The research manifest remains explicit, installed composition is untested for this codec, and prior first-screen utility, persistence latency and tracked runtime integration gates remain open. No provider trial was repeated. The PR remains draft; production promotion stays HOLD, with no merge or release.
