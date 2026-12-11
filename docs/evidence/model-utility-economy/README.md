# Read and JSON economy evidence

This candidate follows the completed [#250 experiment](../model-utility-fixes/README.md).
Its [protocol](../../benchmark/MODEL-UTILITY-ECONOMY-PROTOCOL.md) freezes five
cases and a new 30-task Muse collection. Previous results and costs remain
in their original evidence directory.

## Before provider execution

`local/` contains implementation checks, not new model results:

- `read-comparison.json`, `read-tests.json`, `read-mutation.json`: exact original,
  old/new partial prefixes, 65 passing focused tests and detection of the
  restored old read budget. The source was restored after the mutation.
- `json-comparison.json`, `json-mutations.json`: lexical reconstruction of
  both JSON cases, a remaining real collision, local observation token counts,
  and detection of nonuniform-field promotion and numeric/string normalization.
- `installed-observations.json`: the installed candidate's five observations,
  sizes and `@dqbd/tiktoken@1.0.22` / `o200k_base` counts. The locally generated
  recovery IDs are genuine, so their hashes differ from future CI IDs.

Read tests passed 65/65 without skips. JSON tests passed 17/17 locally; one
native terminal test awaits Ruby in Linux CI. Structure, typecheck, build,
the installed public API, genuine full recall and the complete no-provider
plan check passed. The three harness tests use explicitly synthetic responses;
they test fresh accounting, negative outcomes and receipt/probe mutations.

Cross-review found no product-preservation blocker. It identified an incomplete
probe validator before execution; the validator now reconstructs the exact two
declarations, questions and oracles, and rejects six distinct probe mutations.

The measured observation reductions are over 81% in these five local fixtures.
This does not establish total model-token savings. Raw provider receipts and
the complete-task results belong to the later CI collection and will be linked
here after execution.
