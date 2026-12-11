# W05 GraphQL — bound for the current literal descriptions

## Finding and scope

**Changing surrounding layout while retaining the current complete description strings cannot close the compact holdout gate. Retaining those strings and each recorded recovery footer also cannot close the recorded pretty holdout gates.** A different description representation remains a research question; this diagnostic does not rule out arbitrary encodings or qualify a replacement format.

This is an offline analysis of the frozen verified-publication control measured in the previous [rolling experiment](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854328412). It is not a new reducer, model-utility result or prospective storage measurement. The reader experiment does not alter this representation. Admission, the laboratory refusal, original denominators and the 70% floor remain unchanged.

[Compact machine-readable evidence](W05-GRAPHQL-HOLDOUT-BOUND.json) includes source/tokenizer hashes, all 32 cohort bounds and reproduction instructions. The [diagnostic script](../../../scripts/dominance/w05-graphql-literal-description-bound.mjs) reproduces the full intermediate report and compact evidence from one retained artifact.

## Available token budget

The laboratory case remains native because its typed defaults contain nested custom-scalar values. Removing that refusal or treating its literal as a validated scalar would change the frozen semantic guarantee. The other three admitted outputs must fit into the remainder of the whole-cohort budget, including their complete visible bodies and recovery footers.

| Quantity | Compact | Pretty |
| --- | ---: | ---: |
| Native tokens, all four original cases | 33,154 | 53,548 |
| Unchanged laboratory output | 8,269 | 13,327 |
| Integer maximum total output at 70% reduction | 9,946 | 16,064 |
| Remaining budget for the three admitted outputs | **1,677** | **2,737** |
| Required reduction against the three admitted native inputs | 93.2610% | 93.1951% |

The exact gate remains `after * 10 <= before * 3`. The bounds below are compared to these remaining budgets, not to a new denominator.

## Bound from required descriptions

The script extracts every description from the actual retained CLI recalls. It uses the existing canonical JSON/GraphQL escaped literal content, verifies that content appears exactly once in each corresponding visible body, and checks that the required literal strings cannot overlap one another. Nine descriptions require escaping; measuring their decoded source text instead would not describe the representation under analysis.

| Admitted case | Description facts | Descriptions requiring escaping | Conservative tokens wholly inside their literal contents |
| --- | ---: | ---: | ---: |
| Library | 55 | 3 | 905 |
| Telemetry | 55 | 3 | 926 |
| Finance | 54 | 3 | 895 |
| **Total** | **164** | **9** | **2,726** |

The **2,726** lower bound omits names, types, relations, default values, order, labels, structural syntax and recovery footers. Descriptions alone already exceed the compact budget by **1,049 tokens**.

For pretty, descriptions leave only 11 tokens. The separately calculated bound on each actual unchanged footer eliminates that remaining allowance in every retained decision:

| Layout | Description and recorded-footer lower bound | Available budget | Decisions above budget |
| --- | ---: | ---: | ---: |
| Compact | 2,945–2,955 | 1,677 | 16/16 |
| Pretty | 2,943–2,952 | 2,737 | 16/16 |

The combined result specifically preserves the recorded footer bytes, including their IDs; it does not treat these IDs as universal future outputs. The compact result does not require any footer assumption.

## Why the bound is conservative

For each required ASCII literal, a dynamic program finds the minimum number of tokens from the complete `o200k_base` vocabulary that can cover it. It permits arbitrary token fragments outside both boundaries and ignores tokenizer regex boundaries and BPE merge order. Those relaxations admit extra segmentations and can only lower the minimum relative to an actual tokenization.

The algorithm then subtracts both possible boundary tokens. The remaining tokens must lie wholly inside the literal. Required literal strings have no duplicates, containment or suffix/prefix overlap; each actual footer is checked against the same conditions. Thus their internal-token bounds can be added without counting a shared token twice. All actual body spans are checked independently as well.

This rules out changing whitespace, surrounding SDL syntax or metadata while preserving the same canonical literal contents. It does **not** rule out rewritten escape styles, dictionaries, phrase references, templates, compressed descriptions, executable decoders or other representations. Each such proposal would need complete fact preservation, self-contained interpretation and fresh model-utility evidence. No candidate of that kind is supplied here.

## Evidence and reproduction

Source artifact **16558959132**, run **48854328412**, belongs to evaluated rolling commit `0da699a448bb08c6b4030ee9b938e5435b5b6f10`; this diagnostic uses its **baseline** arm, the restored control `2a0d1b6648cd1f349827177f2febccacbfe6e104`. The ZIP SHA-256 is `4cc0b15eeaf5211663442b2e236708004839a3b9cde9c3e72964c2b87563b3c0`. Baseline report SHA-256 is `b988e876551cd9cea3d271f7ee979fbd7499952ad93ef479622da64e58d178bf`.

Checks completed locally:

- **128/128** retained full-view hashes and token counts reproduced.
- **96/96** accepted body and footer identities verified.
- **5,248** exact canonical description occurrences verified, with disjoint spans.
- Three actual CLI recall source files matched both their sample receipts and `sourceCaseAudit`.
- All **32** frozen cohort decisions were compared against their original integer budgets.

Local execution used Node v24.24.0 and `js-tiktoken` **1.0.21**, with 199,998 vocabulary tokens. The original CI tokenizer was `@dqbd/tiktoken` **1.0.22**. These are different implementations: matching all 128 actual outputs is an observed cross-check, not a claim that the implementations are identical for all strings. The report records the exact vocabulary, package and module hashes that define this conditional bound.

With the artifact extracted and the pinned tokenizer installed, create an output directory and run:

```bash
node scripts/dominance/w05-graphql-literal-description-bound.mjs \
  --baseline-dir /absolute/path/to/rolling-artifact/paired/baseline \
  --tokenizer-module /absolute/path/to/js-tiktoken/dist/index.js \
  --output-dir /absolute/path/to/existing-output-directory
```

The three source files come from the same artifact's `growing-store/recalls` directory; no separate producer-capture archive is required. The compact report is retained in this repository. Its recorded full-report digest identifies the larger reproducible intermediate report; that full report is not stored here.

There were zero external model calls. Production qualification remains HOLD. This evidence supplies a reason to stop pursuing small layout changes for these particular gates while the required description representation remains fixed.
