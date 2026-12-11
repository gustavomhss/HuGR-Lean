# W05 GraphQL — compact-v1 presentation protocol

Completed measurement: [compact-v1 result](W05-GRAPHQL-COMPACT-RESULT.md). Exact-fact controls pass; four of six current 70% cohorts pass and both holdout cohorts remain HOLD.

## Goal and frozen boundary

Measure a distinct, self-contained presentation for the 22 observations admitted by the [reviewed semantic guard](W05-GRAPHQL-ADMISSION-RESULT.md). Keep the original 24 eligible observations and 14 native controls, all six layout cohorts, and the current 70% floor.

The original renderer, inverse, admission/default guard, query identity, native overlay, historical reports, production source, dependencies and RawStore remain frozen at `34d9fddeb7dc2ff8368c127681baa0b8ca9b9a6b`. This candidate adds only a research presentation codec, its offline study and a Linux workflow. No provider requests or new native route.

## Candidate format

The new header identifies `compact v1`. Both complete application SDL and complete standard introspection SDL remain inline. Every description, deprecation reason, URL, field/argument order, union/interface fact and default string must survive.

Metadata becomes a three-entry tuple:

| Entry | Encoding | Exact reconstruction |
| --- | --- | --- |
| Type order | Original names joined by one ASCII space | Split into the same ordered unique names |
| Directive order | Original names joined by one ASCII space | Split into the same ordered unique names |
| Standard scalars | Ordered `[name, description]` pairs | Restore `kind: SCALAR` and all seven fixed null attributes |

The frozen grammar and fingerprints already establish those scalar shapes. The new decoder additionally checks tuple arity, names, uniqueness, allowed scalar names, description types and size bounds. It never recovers omitted descriptions from a library version or external cache.

The whitespace lexer removes only ignored syntax whitespace. It preserves quoted string lexemes and **complete default literal spans after `=` verbatim**, including their internal commas and spaces. A union's `=` followed by a member name is harmlessly treated as one protected name. Top-level line boundaries remain; word/number and quoted-token separators prevent token merging or block-string ambiguity.

The reviewed pre-CI lexer had an unnecessary fallback for a numeric default immediately followed by the next argument's description. The fix preserves that separator; dedicated argument and input-field controls must pass through the full guard and compact inverse.

## Admission and inversion

1. Call unchanged `guardedProjection(source, query, manifest)`. A refusal stays native.
2. Encode only the admitted direct body using the new metadata and whitespace representation.
3. Decode the new envelope into the original metadata shape and section markers.
4. Delegate semantic fact reconstruction to the frozen `inverseDirect`.
5. Require complete deep equality with the original introspection object.
6. Retain the actual archived recovery footer. Require the complete visible output to be smaller; otherwise retain the complete native output.

Only `verifiedCompactProjection` applies semantic and exact-query admission. Low-level codec helpers do not independently qualify an arbitrary schema or producer.

Limits remain explicit: 1,048,576 UTF-16 code units per body, bounded names/order entries, at most five standard scalar tuples, at most 100,000 lexer tokens and literal nesting depth 16. New bounds may conservatively refuse an input; they cannot bypass the frozen proof.

## Immutable inputs

| Input | Workflow run | Candidate |
| --- | ---: | --- |
| Development | 48644884752 | `4d36bb0ca85b0cc1b3478938c15a780f3b160de5` |
| Holdout | 48645641107 | `75aedb1eff6606aff9e9b6396d92ed5c40c29947` |
| V3 task-cycle preparation | 48673919235 | `2a8211e164370660ceffe39e41b073684e22f094` |
| Frozen inverse displays and genuine footers | 48664969921 | `b5c42148750b17d6fff9f5e8bd099e5be3d375f7` |
| Reviewed guarded baseline | 48810159029 | `8e15d127ba3a43499b6f7019400ead0a203c9e23` |

The latest baseline report SHA-256 is `3d31a5317f8a8af3eb16191c63128304b0a37e23da65c9ec2a8f6aee2aaaffd5`; the inverse report SHA-256 is `b34f2316883ca335c0db684a16fae958ecccb09370ff9eb7942dbee990efb115`. Check source/view/receipt digests and original native token totals before measurement. Generate the reference fingerprints independently using GraphQL.js 16.11.0 and compare them to the frozen reviewed manifest. This remains an explicit research manifest, not installed production constants.

The previous 105 semantic controls remain retained evidence for the unchanged guard. New codec controls are counted separately; do not claim those 105 were rerun when only their immutable report was checked.

## Acceptance and measurement

Use pinned GraphQL.js 16.11.0 as an independent oracle: compare complete application and standard ASTs, validate the rebuilt application schema, compare complete standard definitions, and reintrospect all facts. Only top-level type/directive ordering may be restored from the original order before exact comparison.

The new CI suite contains 39 controls, including a reconciliation of all 24 genuine archived footers. Exercise the new risks: literal spelling, quoted delimiters/escapes/empty strings, word/number boundaries, nested defaults, the numeric-default/description regression, metadata shape/order/duplicate/missing entries, scalar facts, malformed version/section boundaries and factual mutation detection. The independently reviewed codec had 46 focused checks; this is separate reviewer evidence, not an addition to the CI control count.

Tokenize each **complete body plus actual footer** with `o200k_base` from `@dqbd/tiktoken@1.0.22`. Section token counts are diagnostic and need not add to the total because tokenization crosses boundaries. Keep every original row and full native cost on every refusal. Report eligible/global counts, old/new totals and all six cohort results.

The numeric gate is 70% for each development/holdout/V3 compact and pretty eligible cohort. Semantic/codec errors fail separately. If semantics pass but a cohort misses 70%, the job must report `HOLD_CURRENT_70_PERCENT_FLOOR` and exit nonzero. Do not reinterpret a failed cohort as success because the aggregate passes.

Measure 64 guarded compact proofs over all eight V3 observations, excluding tokenizer and independent-oracle time. These are in-process measurements, not installed/native or persistence qualification. Run syntax, structure, typecheck, build, architecture/documentation checks and the existing architecture/ledger/documentation tests.

## Known feasibility constraint

Both laboratory layouts contain non-null custom scalar defaults. Their names and URLs cannot prove arbitrary server-side coercion, and the client-schema placeholder is not that server implementation. Keep both native.

| Holdout layout | Native cohort tokens | Native laboratory cost | Total allowed at 70% | Remaining budget for three compact views |
| --- | ---: | ---: | ---: | ---: |
| Compact | 33,154 | 8,269 | 9,946 | 1,677 |
| Pretty | 53,548 | 13,327 | 16,064 | 2,737 |

These budgets are mathematical consequences of the fixed denominator and native fallback. They are not a proof that every possible representation is incapable of reaching 70%. Measure how much the retained standard block costs with the pinned tokenizer; do not assume whitespace cleanup alone can meet these budgets.

No standard descriptions are dropped, no opaque compressed blob or external standard-schema reference substitutes for inline facts, and custom scalar admission is not widened to improve the grade. Utility of the changed display remains unqualified. Historical model regressions, persistence latency, installed composition and production integration remain separate open gates. No merge or release.
