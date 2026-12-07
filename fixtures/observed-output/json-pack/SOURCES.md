# JSON-pack study sources

All twelve development inputs are the existing captures enumerated in
`../named-fields/corpus.json` at repository commit
`e67de6d67e331b7f9381620e001c31297f9483ca`. The new `corpus.json` pins that manifest
by path, byte count and SHA-256; its constituent native captures, requests and
historical evidence retain their original pins. No rows or repetitions were
added to make compression look better.

Code donors are this MIT repository at the same commit:

- `src/core/structured-json.ts`: unchanged bounded parser and UTF-16 source spans.
- `src/profiles/json-reference-layout.ts`: exact literal-prefix factoring idea.
- `scripts/observed-output/named-fields/{codec.ts,syntax.ts,benchmark.mjs,tokens.py}`:
  lexical preservation, pinned corpus, complete framing and tokenizer calibration.
- `tests/helpers/named-fields-oracle.ts`: independent lexical-reader approach.
- `scripts/observed-output/named-fields/mutation.mjs`: disposable mutation runner.
- `.github/workflows/named-fields-candidate.yml`: exact-source Linux qualification.
- `scripts/observed-output/contract-p13/gateway.mjs`: unchanged bounded one-dispatch
  transport, reused only as transport in the new separately identified API study.
- `scripts/observed-output/contract-v11/{plan,qualification-checks}.mjs` and
  `scripts/observed-output/utility-client.mjs`: fixed model/route and message
  contracts plus public zero-price endpoint checks, without their old host verdicts.
- `scripts/observed-output/contract-p13/native-run.mjs` and
  `scripts/observed-output/contract-v11/qualification-smoke.mjs`: owned loopback
  fixture approach, adapted to exact API bodies with no native-host claim.

The integrated format adds nominal templates, guarded JSON-string opening,
lexical joins, string-array factoring, equal-vector slot sharing, all eight
feature ablations and a separate call-display diagnostic. The independent
oracle and semantic-corruption controls do not use the encoder's parser or
constants. Production files and old studies remain unchanged.

Tokenizer model/revision, hashes, sizes, download URLs and license are retained
in `scripts/observed-output/named-fields/tokenizer.json`. The official assets are
local measurement tools, not added package dependencies or evidence of new
provider usage. New direct-API preparation retains historical Native transport
bodies exactly and creates Pack bodies with only the result replaced. New live
SSE, if executed on the dedicated branch, is retained separately from all old
receipts and synthetic loopback controls. See the candidate plan for complete
workflow and generalization limitations.

## Retained fresh comparison and post-execution analysis

`results-20261207/qualification-record.json` and `live-record.json` pin the
original Actions archives, run/job/artifact IDs, exact commit and tree. The
executed source is `7c53ae0d4d6ae74faba9a646c2ab896208026cf8`. Both archives
remain complete; extracted plans, ledgers and summaries are copies of their
manifest-bound entries. The independent accounting review preserves its first
qualification review and adds the live audit separately.

Later analysis is explicitly outside that execution closure:

- `review.py` adapts the MIT repository's
  `scripts/observed-output/contract_v11_grading_{packets,review}.py` at the
  immutable baseline to an administratively blinded direct-API packet and
  independently sealed judgments. Its common questions, original evidence,
  rubrics and oracle facts are pinned to the unchanged P13 reviewer packet.
- `reconcile-review.py` validates those seals and reconciles explicit reviewer
  judgments and explicit adjudication. It does not infer semantic correctness.
- `budget.py` reuses the pinned official tokenizer and immutable
  `scripts/observed-output/named-fields/tokens.py`; it independently recalibrates
  all historical and fresh inputs and recomputes each fresh condition's usage
  before emitting deliberately invalid empty-result budget diagnostics.
- `key-prefix-probe.mjs` adapts the frozen JSON-pack codec/oracle at `7c53ae0`
  for a canonical-input-only key-prefix experiment. The new key decoder has the
  same author as its encoder; the existing independent oracle checks the
  reconstructed old representation afterward. This is a scoped diagnostic,
  not a newly qualified general codec. All twelve proposals and declines are
  retained under `results-20261207/key-prefix-probe`, including full rule costs.

No later analysis rewrites the raw provider evidence, frozen live branch,
historical data, existing production files or baseline dependency identities.
