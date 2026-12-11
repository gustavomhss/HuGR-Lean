# W05 GraphQL — semantic admission review and current qualification

**Semantic admission: bounded suite PASS. Current output-reduction qualification: HOLD. Production promotion: HOLD.**

Latest evaluated commit: [`8e15d127ba3a43499b6f7019400ead0a203c9e23`](https://github.com/gustavomhss/HuGR-Lean/commit/8e15d127ba3a43499b6f7019400ead0a203c9e23). The guard is unchanged from independently reviewed `b30a45c4538786d7b75b0f26623bb55a289c00c7`; the latest commit adds the repository gates and documentation.
Completed [Linux CI 48810159029](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48810159029) ran all 105 controls and 38 archived observations. The job intentionally exits nonzero for four misses of the current 70% floor. It is not an incomplete semantic run or an infrastructure failure.

This record supplements the [admission protocol](W05-GRAPHQL-ADMISSION.md), [native feasibility record](W05-GRAPHQL-NATIVE-RESULT.md) and [frozen V3 utility result](W05-GRAPHQL-TASKCYCLE-RESULT.md). Historical failures and historical 40% protocols remain intact. The new qualification explicitly requires 70% in each of the six predeclared eligible layout cohorts.

## Measured result

| Measure | Result |
| --- | --- |
| Semantic controls | 105/105 passed; zero errors |
| Exact archived semantic counterexamples | All 32 refused; included within the 105 controls |
| Archived observations | 38 unique corpus/ID pairs |
| Historical eligible denominator | 24, unchanged |
| Native controls | 14, unchanged |
| Eligible observations reduced | 22/24 |
| Admitted display | Exact previous body and actual archived recovery footer |
| Refused observations | Full original token cost counted |
| New provider calls | 0 |
| Tracked production changes | 0 |

The two eligible refusals are `laboratory-compact` and `laboratory-pretty`, both `CUSTOM_SCALAR_DEFAULT`. The guard cannot infer a custom scalar's coercion rules from introspection. These observations remain in their original cohorts with 8,269 and 13,327 native tokens, respectively. They are not removed or reclassified as ineligible to improve the score.

### Current floor: 70%

| Eligible cohort | Observations reduced / total | Native tokens | Effective tokens | Reduction | Gate |
| --- | ---: | ---: | ---: | ---: | --- |
| Development compact | 4/4 | 31,854 | 9,731 | 69.4512% | FAIL |
| Development pretty | 4/4 | 51,480 | 9,723 | 81.1131% | PASS |
| Holdout compact | 3/4 | 33,154 | 15,858 | 52.1687% | FAIL |
| Holdout pretty | 3/4 | 53,548 | 20,904 | 60.9621% | FAIL |
| V3 compact | 4/4 | 26,646 | 9,276 | 65.1880% | FAIL |
| V3 pretty | 4/4 | 42,568 | 9,267 | 78.2301% | PASS |

| Aggregate | Original tokens | Guarded effective tokens | Guarded reduction | Previous unguarded reduction |
| --- | ---: | ---: | ---: | ---: |
| All 24 eligible observations | 239,250 | 74,759 | 68.7528% | 75.6309% |
| All 38 observations, including native controls | 297,687 | 133,196 | 55.2564% | 60.7843% |

The 16,456-token difference from the previous display is the honest cost of the two laboratory fallbacks. All six cohorts clear the historical 40% comparison; that comparison cannot override the current requirement. Aggregate pretty output exceeding 70% cannot conceal failed compact or holdout cohorts.

The report records:

```text
semanticDisposition = BOUNDED_SEMANTIC_SUITE_PASS
disposition         = HOLD_CURRENT_70_PERCENT_FLOOR
requiredReductionPct = 70
historicalReductionPct = 40
```

## Independently reviewed findings and fixes

A separate AI reviewer examined the guard, frozen renderer/inverse, and pinned GraphQL.js implementation. This is independently authored review, not external human approval or a formal completeness proof.

### Canonical String and ID defaults

The old guard used `JSON.stringify` as the canonical GraphQL string representation. The [GraphQL.js 16.11.0 printer](https://github.com/graphql/graphql-js/blob/v16.11.0/src/language/printString.ts) uses uppercase hexadecimal escapes for some C0 controls and escapes DEL/C1 controls that JSON may emit literally. A JSON-canonical default could therefore pass the frozen fact inverse but fail the stronger exact GraphQL reintrospection requirement.

The fix explicitly refuses decoded U+000B, U+000E–U+001F and U+007F–U+009F in this bounded default subset. No printer code was copied into production. Ordinary newline, tab, NUL and nonbreaking-space defaults remain tested positives. The study adds 12 negative String/ID witnesses and eight positive controls. Each negative must first pass the old frozen proof and be independently disqualified by the source oracle before the new guard's refusal counts as a regression pass.

### Reserved references through union membership

Application field/input references to introspection types were refused, but a union's `possibleTypes` could still include `__Schema`. The guard now applies the same no-introspection-reference subset policy to application abstract membership. The 105th control requires refusal with `RESERVED_TYPE_REFERENCE`. This is policy consistency for the supported subset, not a claim that every such union violates GraphQL.

### Separate reproductions

At the repaired code, the reviewer executed 22 focused cases against the actual guard, frozen renderer/inverse and JSON parser: one admitted baseline, 12 negative text defaults, eight positive text defaults and the union-membership refusal. All 22 passed. A separate U+0000–U+00FF sweep for String and ID covered 512 cases and found zero admitted spellings that differed from the pinned printer. These focused results are not added to the CI's 105-control count.

The reviewer found no additional concrete false acceptance in the examined numeric/default, OneOf, interface or input-cycle paths. The explicit research manifest remains a limitation: production constants have not been independently frozen, and arbitrary custom scalar execution is not implemented.

A second reviewer independently recomputed the first complete guarded run, verified archive digests, all 38 observation identities, the 24 original source/receipt hashes and byte counts, real recovery IDs, body hashes, all cohort sums and the failed-cohort set. The final run retains exactly those observation totals and footers. Root separately checked the final artifact digest and recomputed every final cohort.

## Timing and validation boundary

The final CI recorded 64 in-process guarded-proof samples over all eight V3 observations:

| Statistic | Milliseconds |
| --- | ---: |
| p50 | 2.2862 |
| p95 | 3.9041 |
| Maximum | 4.5306 |

These timings exclude filesystem persistence, producer/network time, installed activation and the independent GraphQL semantic oracle. They do not repair the historical 14.37–19.38 ms post-capture/storage p95 target miss or qualify native incremental overhead.

The latest run passed syntax checks, locked dependency installation, TypeScript checking, package build and the frozen-source diff check. It also passed the repository's existing structure, architecture and documentation checks, plus 14/14 architecture/ledger/documentation regression tests, as required by PLAN.md and docs/ARCHITECTURE.md. Structure inspected 602 code files across five production modules. The job failed only at the declared 70% reduction gate. This does not imply that unrelated product-wide CI or historical red runs became green.

## Immutable evidence

| Run / candidate | Outcome | Artifact | ZIP SHA-256 |
| --- | --- | ---: | --- |
| [48694594048](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48694594048), `95f31e4` | Stopped before semantic suite: older report lacks `candidate` | 16478034846 | `36b303223bc5891e82d831b4df50e84b8308844f9dea3d24072427037d357885` |
| [48808750023](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48808750023), `71bfef5` | 104/104 semantic controls; current 70% floor HOLD | 16536005362 | `532986c199669271657e44980dadb3f38cecd02f10e2c1e008528b29ca087f9d` |
| [48809293427](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48809293427), `b30a45c` | 105/105 semantic controls; current 70% floor HOLD | 16536220828 | `b69027ca76a2f3eb1dfd2e445aa5f69a8e62601619da4db1e9c01f182834ee4a` |
| [48810159029](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48810159029), `8e15d12` | Repository gates and 14/14 regressions PASS; 105/105 semantic controls; current 70% floor HOLD | 16536790973 | `db69c010670dd0a4c79b08ed40c815b40c0c39efe7cbc4fc34f14c633774f970` |

Latest report JSON SHA-256: `3d31a5317f8a8af3eb16191c63128304b0a37e23da65c9ec2a8f6aee2aaaffd5`. The latest artifact digest was verified after download, and its complete cohort results, failed-cohort set and archived facts match the reviewed guard run exactly (elapsed timings excluded).

The inverse-artifact wiring correction binds the exact existing report digest rather than asserting a field that report never contained. Artifact 16463308801, run 48664969921 and its real workflow head `b5c42148750b17d6fff9f5e8bd099e5be3d375f7` were verified. No archived evidence or model response was regenerated.

## Remaining work and disposition

The admission repair closes the two identified review findings for the bounded research subset. It does not qualify the feature for production.

1. The current representation still misses the 70% floor in four fixed cohorts. Improving this needs a distinct representation/coverage candidate with exact reconstruction evidence, while preserving the frozen renderer, original corpora and failed measurements.
2. Custom scalar defaults require an explicitly justified support contract; otherwise their complete original output must remain counted.
3. The reviewed standard manifest must become immutable and independently checked before any installed composition.
4. The new guard has not been composed with the installed overlay. Previous native/recall/lifecycle evidence qualifies the previous overlay only.
5. The historical first-screen utility regression, unmeasured installed-footer utility, persistence latency and actual tracked runtime integration/product regression gates remain open. No repeated model trial is authorized by this result.

The PR remains draft and production stays on HOLD. Per AGENTS.md, this completed review package is left for lead disposition; no merge or release is performed.
