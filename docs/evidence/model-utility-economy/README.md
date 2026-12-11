# Read and JSON economy evidence

These artifacts measure the frozen reconstruction/recovery probes. Their
negative costs remain valid for those tasks; they do not establish ordinary
workload or whole-session economy. See the [scope correction](../../benchmark/MODEL-UTILITY-ECONOMY-RESULTS.md#scope-correction-after-collection)
and the separate [contextual protocol](../../benchmark/MODEL-UTILITY-CONTEXT-PROTOCOL.md).

This candidate follows the completed [#250 experiment](../model-utility-fixes/README.md).
Its [protocol](../../benchmark/MODEL-UTILITY-ECONOMY-PROTOCOL.md) freezes five
cases and a new 30-task Muse collection. Previous results and costs remain
in their original evidence directory.

## Completed collection: economic HOLD

[Full results](../../benchmark/MODEL-UTILITY-ECONOMY-RESULTS.md) ·
[Collection CI](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48893293253) ·
[PR #251](https://github.com/gustavomhss/HuGR-Lean/pull/251).

Candidate `215750db5e37893fa8c94079f6ced98116991acc`: **30/30 correct tasks**,
15 valid pairs, 39 unique generations and **126,986 total tokens**. The frozen
economic criterion produces two PASS, two FAIL and one inconclusive case.
All five complete observations pass the separately measured 70% token floor.
CI passes 158 product tests without failures/skips and three harness tests.
The proposed changes remain in draft because the economic criterion is not met.

- `raw/index.json`: source, run/job/artifact identity and archive/log hashes.
- `raw/run-48893293253.zip`: all 269 original artifact members, including the
  package, frozen fixtures/records, provider requests/responses and CLI receipts.
  SHA-256 `f964d3e31a20fe73199c4b00629ea568b63bd9c17d350c49e2b364b41b633497`
  matches GitHub's artifact digest.
- `raw/job-150365199935.log`: unedited decoded job log, including product gates.
- `final/`: the seven CI result files, copied without normalization or edits.
- `independent/`: raw-response/oracle audit, package/observation audit and
  seven-file reconciliation comparison, with executable reproduction sources.

The [independent reproduction guide](independent/README.md) distinguishes raw
offline verification from installed CLI replay subject to the records' TTL.
No request, failed economic pair or inconclusive result was discarded.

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
This does not establish total model-token savings. The completed CI collection
above supplies the complete-task results, including its negative outcomes.
