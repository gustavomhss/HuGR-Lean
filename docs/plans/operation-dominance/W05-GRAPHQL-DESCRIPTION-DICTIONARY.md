# W05 GraphQL — local description dictionary diagnostic

## Disposition

**The generic inline dictionary saves 56–63 tokens per complete admitted output, but both original holdout cohorts still fail 70%. Preserve this prototype as research evidence; do not promote it.** The measured local optimizer took 1,476–2,470 ms per unique body, which also provides no viable native latency result.

This diagnostic follows the [literal-description bound](W05-GRAPHQL-SIZED-RESULT.md) and the rejected [name-derived template experiment](W05-GRAPHQL-ROLLING-RESULT.md). It implements a different candidate: phrase definitions are derived from each description collection and selected by measured token cost, including the complete legend and dictionary. No new model call or production overlay was made.

## Representation and exact inverse

The encoder receives the existing body and independently located canonical description-string spans. It extracts repeated lexical substrings, ranks them deterministically, and evaluates at most 96 proposed rules per step using actual `o200k_base` counts. A rule is retained only when the entire rendered body becomes smaller. At most 16 rules are allowed; these inputs select seven or eight.

Each definition is a visible quoted phrase. A Greek symbol inside a description refers to that phrase; definitions may refer only to earlier definitions. For example, a rule derived from the data is `α="Location adjacent to a"`. The descriptions, default values, names and field relations outside selected description spans remain unchanged. Exact body reconstruction includes quote and newline escaping, metadata, ordering, and all standard facts.

The decoder validates the finite definition list, rejects duplicate/forward/cyclic references and references outside quoted strings, and bounds both the encoded and expanded text. Symbols already present in the source body are excluded from encoder choices. There is no external dictionary, fixture-name mapping, compressed binary payload, or sharing across outputs.

The format requires interpreting references before treating the result as SDL. Substring factoring can produce a reference followed by a letter, such as `αn` for wording ending in “an”. Exact reconstruction passed; model interpretation and task utility remain unmeasured. These representation costs cannot be treated as qualified product behavior.

## Frozen evidence and measured scope

Inputs are the baseline arm of [run 48875948288](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48875948288), [artifact 16568264596](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48875948288/artifacts/16568264596). That run evaluated sized-read commit `1ebbb5aadb623570d3aee897a7d0600db1affe84`; this diagnostic uses its unchanged verified-publication control `2a0d1b6648cd1f349827177f2febccacbfe6e104`.

The local study reads original source bytes from retained CLI recalls, with source hashes, sizes and native token counts checked. It covers the original 38 observations, 24 eligible and 22 admitted, over both scenarios and all eight rounds:

- **608 complete views** independently re-tokenized and checked against their recorded hashes and token counts.
- **352 admitted complete views** transformed and decoded byte-for-byte to their original full bodies and actual recovery footers.
- **256 refused observations** preserved exactly, including all laboratory refusals and native controls.
- **11 unique bodies** independently encoded; identical body hashes share computation only. Every output still contains its own complete dictionary and legend.
- **96 original eligible cohort decisions** retain their members, native denominators and integer rule `after * 10 <= before * 3`.

The alternative local tokenizer is `js-tiktoken` 1.0.21 / `o200k_base`, with no allowed or disallowed special-token interpretation. Its counts agree on every compared input view with the retained CI's `@dqbd/tiktoken` 1.0.22. No new provider usage is measured.

## Complete-output results

All ranges include each actual archived recovery footer. There are 16 cohort decisions per row.

| Original eligible cohort | Native tokens | Current complete outputs | Dictionary complete outputs | Dictionary reduction | Passing decisions |
| --- | ---: | ---: | ---: | ---: | ---: |
| Development compact | 31,854 | 7,704–7,714 | 7,465–7,475 | 76.5336–76.5650% | 16/16 |
| Development pretty | 51,480 | 7,696–7,713 | 7,457–7,474 | 85.4817–85.5148% | 16/16 |
| Holdout compact | 33,154 | 14,262–14,274 | 14,079–14,091 | 57.4983–57.5345% | 0/16 |
| Holdout pretty | 53,548 | 19,324–19,335 | 19,141–19,152 | 64.2340–64.2545% | 0/16 |
| V3 compact | 26,646 | 7,295–7,305 | 7,049–7,059 | 73.5082–73.5457% | 16/16 |
| V3 pretty | 42,568 | 7,289–7,311 | 7,043–7,065 | 83.4030–83.4547% | 16/16 |

The three admitted holdout outputs save **183 tokens together**: library 60, telemetry 63 and finance 60. The laboratory outputs retain 8,269 compact / 13,327 pretty tokens. The complete compact budget remains 9,946 tokens and the pretty budget 16,064; both are still missed. The result remains **64 passing and 32 failing cohort decisions**.

The optimizer timings are local elapsed times for the bounded research search, including its token-price evaluations, on Node v24.24.0. They are not native reducer timings, comparable to neither the primary storage benchmark nor its stage diagnostic. No further tuning or provider trial was performed after this bounded result.

## Validation and limitations

Seven focused tests pass. They cover exact reconstruction, unchanged defaults, deterministic output, quote/newline/Unicode preservation, source-symbol collisions, explicit earlier-definition expansion, duplicate/forward/cyclic references, unquoted references, expansion bounds and invalid source ranges.

A mutation in a separate copy omitting earlier-definition expansion fails the independently authored nested-reference packet: one `ERR_ASSERTION`, exit 1. The actual source SHA-256 is unchanged. Typecheck, structure and all 14 architecture/documentation regression tests pass. This validates the local codec mechanisms; semantic admission, installed composition, process behavior and model utility have not been qualified for the encoded format.

This greedy search is bounded to substrings of at most 24 lexical pieces and 160 characters, with at most 96 ranked candidates evaluated per step. The negative gate result is about this candidate and corpus. It is not an optimal-grammar or all-format impossibility proof. The unchanged historical semantic guard continues to own laboratory refusal; this experiment does not modify that decision.

## Reproduction and receipts

Run from a checkout containing the two research scripts:

```sh
node scripts/dominance/w05-graphql-description-study.mjs \
  --baseline-dir /path/to/sized-artifact/paired/baseline \
  --tokenizer-module /path/to/js-tiktoken-1.0.21/dist/index.js \
  --output-dir /path/to/separate-diagnostic-output
node --test tests/w05-graphql-description-dictionary.test.mjs
```

The study persists every hypothetical complete view, the encoded bodies, full per-sample/cohort results and a summary. It checks input hashes again before completing. The [local summary](W05-GRAPHQL-DESCRIPTION-DICTIONARY-LOCAL.json) retains the prototype identities, case bindings, selected definitions and measured results. The full report and views remain reproducible intermediate evidence.

| Receipt | SHA-256 |
| --- | --- |
| Frozen baseline report | `d6f084f9f31b39da0fd7f6b99bff86667a663275abe8a186d25618ae2fa34671` |
| Dictionary codec | `f9b0be586b54f6fe25fcca5ebf08b885fdd2aabe7a6abe36e372bcaa6de50fc7` |
| Local study | `63c0a46cab25168ae0b95e6b6e646d3fb7be9921c8d2ca40e9c66fda40974a06` |
| Full local report | `617be030cfb7005cbaf2da7d94f92daa55f34ba363068d28b3737e4a24bffac5` |
| Local summary | `126803ebc66147920365728415b20770f987f991a73488c0ac338b53b1fd47d8` |

Production qualification remains HOLD. No runtime, admission, storage, release or native activation change is part of this diagnostic.
