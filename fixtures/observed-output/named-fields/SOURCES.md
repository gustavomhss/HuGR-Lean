# Fixed corpus for the named-field experiment

This directory adds an offline experiment after P13. Its input baseline is
`gustavomhss/HuGR-Lean@aba5fee051248bf19d2fa72e22bdbf65e5d25888`, under this
repository's MIT license. Original captures, historical prompts, provider receipts,
judgments and decisions remain in their existing directories.

`corpus.json` pins twelve existing native captures, their request files and the
retained experimental representations by UTF-8 size and SHA-256. The three families
remain separate in every aggregate:

| Family | Existing inputs | Cases |
|---|---|---:|
| P13 copy | `fixtures/observed-output/contract-v11/corpus/native/`; exact view identities from `contract-p12/admission/source-3ca6ca31/manifest.json` | 4 |
| Earlier multi-hop copy | `fixtures/observed-output/multihop/native/`, with `multihop/oracle.json` | 4 |
| Earlier search | `fixtures/observed-output/kafka/native/`, with `kafka/corpus.json` | 4 |

The inputs were captured through the native Kafka producer on controlled disposable
clusters. Their original `SOURCES.md` files document producer revision, license,
capture conditions, failed preparation and evidence limits. This experiment does
not rerun a producer, model, host or capture. It adds no new rows, enlarged payloads,
synthetic cases or repetitions. Both singleton copy controls and the empty search
control remain in the corresponding totals, along with failures and partial scope.

## Comparison and reconstruction

`current` means the retained experimental Kafka copy/search reducers, explicitly
injected into the offline filter. The production default still leaves those Kafka
results unchanged. Its status is checked separately, and the benchmark does not
claim installed-host qualification or activate the new codec.

The current profiles and independent historical oracles come from
`src/profiles/auto-kafka-copy.ts`, `src/profiles/auto-kafka-search.ts`,
`tests/helpers/kafka-copy-oracle.ts` and `tests/helpers/kafka-search-oracle.ts` at the
baseline revision above. They are imported unchanged. Every P13 current view is
checked against the original admitted view hash; all twelve current views were
frozen before measuring the new representation.

The new encoder and its independent oracle are identified by exact source hashes
in each generated report. The oracle checks all field lexemes, value types, member
order and occurrence order. Any original byte-for-byte reconstruction is reported
separately from lexical equivalence that permits presentation whitespace changes.
Complete format instructions and envelopes count toward view size.

## Reproduction

From the repository root, with the existing development dependencies installed:

```sh
node --import tsx scripts/observed-output/named-fields/benchmark.mjs --out /tmp/named-fields-new-report
node scripts/observed-output/named-fields/budget.mjs
```

The output directory must be new. It contains `report.json`, `budget.json` and
`views/{family}/{caseID}/{native,current,named-fields}.txt`. The benchmark refuses
historical input drift and refuses writes into other historical evidence
directories. Running it again in a new directory reproduces the byte comparison
from the recorded sources and runtime.

The byte report does not estimate tokens. Any separately calibrated official
tokenizer measurement must retain its own pinned assets, baseline calibration and
scope. New provider input/output totals and model comprehension remain unknown
until measured prospectively.

`budget.json` independently reconciles all 32 retained P13 ledger rows with the
published accounting. It computes the user's **40% minimum** and **70–90% target**
against complete historical Native input-plus-output totals, including each
singleton. It preserves P13's historical 20% gate as historical and never treats
new view bytes as a passing token result. A changed future contract, task or answer
schema needs a comparable Native baseline. Semantic preservation remains a separate
requirement.

## New implementation and tokenizer provenance

The new codec imports `src/core/structured-json.ts` unchanged from input base
`aba5fee051248bf19d2fa72e22bdbf65e5d25888` (this repository, MIT). The constant-field
factoring idea is adapted from `src/profiles/json-reference-rows.ts` at that same
revision, with named differences and a separate explicit lexical schema instead
of positional rows. The independent oracle is newly written and imports neither.

The official tokenizer assets come from
[`nvidia/NVIDIA-Nemotron-3-Ultra-550B-A55B-NVFP4`](https://huggingface.co/nvidia/NVIDIA-Nemotron-3-Ultra-550B-A55B-NVFP4/tree/02462641f13d3af838b904f48195b9bb8a1e4ebc),
revision `02462641f13d3af838b904f48195b9bb8a1e4ebc`, under the model's OpenMDW-1.1
license. They are not bundled or relicensed here. Exact URLs, lengths and SHA-256
digests are in `scripts/observed-output/named-fields/tokenizer.json`; the downloader
does not modify them. The original P13 gateway requests and input receipts supply
the independent 32-request calibration. No model inference is performed.

`results-20261207/` retains the original qualified Linux artifact and a separately
labeled, rejected typed-pool feasibility probe. Its README distinguishes the
qualified candidate, the temporary diagnostic, local token counts and unknown
complete provider usage. The temporary probe is preserved as originally executed;
its absolute paths describe that execution, not a portable production API.
