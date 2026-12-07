# Named fields: offline candidate and calibrated input measurement

## Objective and acceptance

The user set a **40% minimum** and **70–90% target** on 2026-12-07. The metric is
complete workflow input plus output tokens, including system text, questions,
original call arguments, all representation instructions, evidence, answers and
any allowed recovery calls. Native and candidate must perform equivalent work.
Every occurrence, field, value type, failure, partial result and no-gain control
remains in scope. Passing a byte or input-only threshold does not pass this gate.

This work follows P13's retained HOLD. Its input base is
`aba5fee051248bf19d2fa72e22bdbf65e5d25888` on `delivery/github-ready`, after PR #205.
P13's protocol, executions, 32-slot ledger, semantic grades and original archive
remain unchanged. Its original 20% gate is historical, not future acceptance.
The live branch at `42484dabc7c7411603714bc763e97bf464e21bbf` stays frozen.

This candidate is a separate offline experiment. It adds no production reducer,
registry entry, host installation, CLI behavior or runtime dependency. It makes
zero model or native producer calls. Independent reconstruction establishes
preservation; model comprehension and new complete provider usage are unknown.

## Hypothesis and grammar

Historical copy output often repeats most header fields while a few offsets or
timestamps differ. Sharing only whole header objects leaves that repetition.
The candidate factors common literal leaves from consecutive objects with the
same complete lexical schema. Differences remain explicitly named per record.

`scripts/observed-output/named-fields/syntax.ts` specifies the frozen version-1
grammar. The whole visible envelope contains `format`, `rule`, `arrays` and
`data`. Declared array locations contain ordered segments. A segment is either
unchanged literal items or `fields` / `common` / `records`:

- `fields` retains original member order and nested object shape.
- `common` contains literal leaves identical in every record in that segment.
- Each record supplies every remaining named leaf. Overriding common is invalid.
- Segments concatenate in returned order. Equal payloads do not merge occurrences.
- Arrays, empty objects and JSON-looking strings remain literal leaves.
- Encoded locations are disjoint. There are no reference chains or implicit
  sentinels for missing, null or empty values.

Source keys and values are emitted from their original lexical spans. Only
administrative location paths are serialized. Whitespace outside JSON tokens may
change; scalar and key lexemes, order, field presence and multiplicity must
reconstruct exactly. The current native corpus also recovers byte-identically.
The byte gate includes all grammar and envelope overhead, but is deliberately
not called a token, semantic or native-admission gate. A decline preserves the
original bytes unchanged.

The codec reuses the bounded parser and constant-field idea already present in
this MIT repository at the pinned input base. It does not reinterpret source,
destination or historical header meanings. Donor paths and licenses are recorded
in `fixtures/observed-output/named-fields/SOURCES.md`.

## Fixed corpus and independent verification

`fixtures/observed-output/named-fields/corpus.json` freezes 12 existing captures
and requests by path, byte size and SHA-256. The three four-case families are
reported separately: P13 copy, earlier multi-hop copy and Kafka search. These
previously inspected controlled cases are not a holdout or production sample.
No repetitions or cases are manufactured to improve compression.

The independent oracle has its own lexical parser and reconstruction algorithm;
it imports neither the encoder nor the production parser. It compares the entire
JSON token stream. Its adversarial tests cover null versus absence, escaping,
large numeric lexemes, mixed schemas, opaque marker-looking data, provenance,
order, multiplicity, invalid grammar and bounded nesting/expansion.

Two meaningful mutations operate on a disposable copy of the encoder: corrupt a
shared leaf, and attribute a varying leaf to a different occurrence. The runner
requires baseline success, independent preservation failures from both mutants,
exact restoration, restored success and the original file hash unchanged.
Synthetic test data is never included in economic results.

The benchmark checks current experimental views against historical hashes,
retains default-registry passthrough, preserves call arguments and records source
identities. A reduced view must pass independent reconstruction. Passthrough is
verified by byte identity and identified as such, without claiming an oracle call.

## Official local tokenizer and calibration

`scripts/observed-output/named-fields/tokenizer.json` pins the public NVIDIA
Nemotron 3 Ultra NVFP4 tokenizer and chat template to revision
`02462641f13d3af838b904f48195b9bb8a1e4ebc`, with file sizes and SHA-256 digests.
The model assets retain their OpenMDW-1.1 license and are downloaded separately;
they are not copied into or relicensed by this repository. Research-only Python
packages are pinned in `requirements.txt`, outside the package runtime.

`tokens.py` verifies the original P13 archive and ledger, all 32 gateway request
hashes, the model/route and the exact historical message shape. It uses the
official chat template with thinking disabled, no tools and a generation prompt.
All 32 local input counts must equal their recorded provider input counts, with
an aggregate of 86,928. A mismatch stops the measurement.

For the new P13 inputs, it replaces only the completed result in each original
Native prompt. System text, question, original call arguments and response
contract remain unchanged. Every original evidence string must occur exactly
once. The representation rule and envelope therefore enter every candidate count.

Candidate local input counts remain distinct from new provider receipts, output
tokens, complete workflow savings and semantic grades. Those fields remain null.
Historical-output projections are explicitly counterfactual. Budgets of 40%,
70% and 90% use integer floors of each fixed historical Native total and include
all eight workflows per contract, including singleton. A changed task, question,
answer schema or call count would require an equivalent fresh Native baseline.

## Reproduce without inference

Use Node 24.22.3 and Python 3.12 on Linux. `$OUT` is a new writable evidence
directory outside historical fixtures. The two result directories must not exist.

```bash
npm ci --ignore-scripts --no-audit --no-fund
npm run structure
npm run typecheck
node --import tsx --test tests/observed-named-fields.test.ts
node scripts/observed-output/named-fields/mutation.mjs "$OUT/mutations"
node --import tsx scripts/observed-output/named-fields/benchmark.mjs --out "$OUT/benchmark"
python3 -m venv "$OUT/runtime"
"$OUT/runtime/bin/pip" install --no-deps --only-binary=:all: -r scripts/observed-output/named-fields/requirements.txt
"$OUT/runtime/bin/python" scripts/observed-output/named-fields/tokens.py --prepare --tokenizer-dir "$OUT/tokenizer" --report "$OUT/benchmark/report.json" --out "$OUT/tokens.json"
```

Tokenizer preparation downloads only immutable public assets and verifies their
digests. None of these commands invokes OpenRouter, NVIDIA inference or a native
producer. The focused Linux workflow retains reports, all evidence views, source
identity, test/mutation logs and calibrated counts, without secret access.

## Decision record

Version 1 is eligible for offline measurement only. Passing code review, CI and
exact reconstruction does not promote it to production or satisfy the user's
40% complete-workflow minimum. Results and any subsequent variant must be
identified separately; historical evidence and earlier variant receipts are kept.

### Completed offline qualification, 2026-12-07

The Linux qualification of `003d0027f8e21cebae7301b4dde92398a0a20e70` passed in
[run 47815185647](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47815185647).
The original archive, exact reports and closure decision are retained under
`fixtures/observed-output/named-fields/results-20261207/`.

V1 local complete-prompt input is **15,554 / 16,434 tokens** for current/explicit,
reductions of **38.05% / 36.76%** versus the retained Native inputs. The unchanged
historical-output counterfactual is only **29.64% / 28.31% complete reduction**.
Actual new output and semantic acceptance remain unknown. The candidate therefore
stays **HOLD**, with no production promotion and no claim of meeting 40%.

The same receipts show that 70% and 90% cannot fit these candidate inputs against
the fixed Native references even with zero output. A separate fixed typed-pool
diagnostic improves input but leaves the historical-output counterfactual at
**32.97% / 31.51%**. It is retained as a rejected direction for reaching 40% on its
own, not implemented as a generic extension. Another campaign should follow a
different representation hypothesis with sufficient preflight margin; it should
not repeat this candidate expecting an unsupported 46–50% output reduction.
