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
