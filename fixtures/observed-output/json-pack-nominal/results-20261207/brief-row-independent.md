# Independent brief/row lexical qualification

## Decision

**PASS for the retained syntax and deterministic reconstruction of every supplied view.** The new independent reader restored all **288/288** candidates to the exact qualified old-view bytes. The unchanged older independent oracle then reconstructed **204/204** packed views to byte-exact Native text. The remaining **84/84** cases are byte-exact Native passthroughs, not decoder tests.

All **75 adversarial controls** passed. This closes the previously missing independence of the *new-notation reversal for these retained fixtures*. It does not qualify the original encoder on arbitrary inputs, model understanding, performance, installation, activation or complete input-plus-output savings. The new notation remains separate from the nominal-contract campaign.

## Coverage

All 12 original captures, all eight fixed modes and all three retained variants were checked, including losing proposals, failures, literal/no-gain cases and fallbacks. No winner-only selection was used.

| Variant | New brief syntax | New row syntax | New row+brief syntax | Old Pack passthrough | Native passthrough | Total |
|---|---:|---:|---:|---:|---:|---:|
| Brief proposal | 68 | 0 | 0 | 0 | 28 | 96 |
| Row proposal | 0 | 28 | 0 | 40 | 28 | 96 |
| Composed proposal | 40 | 0 | 28 | 0 | 28 | 96 |
| **Total** | **108** | **28** | **28** | **40** | **84** | **288** |

The reader independently reverted **164 new-syntax views**. Across the 56 row-bearing views, it reversed **96 row-operator occurrences** and restored **784 individual record fields**. These counts overlap the same 12 captures and eight modes; they are not independent real-world cases.

The retained row-bearing old views also satisfy the recorded canonical JSON roundtrip check under Node. This eligibility observation is separate from the lexical oracle and does not establish how an arbitrary encoder would behave.

## What was independently implemented

`lexical.py` provides a separate bounded character-driven JSON parser, a tree retaining exact scalar/key lexemes and an output emitter. `reverse.py` validates envelope order, typed/disjoint paths, operator arity, exact legends, alias order and collisions, row placement, minimum record count and safe integer bounds. It restores field aliases in DFS order and resets integer positions separately in each segment.

Opaque records, literal operands, literal segments and unselected data are not interpreted as instructions. Number/string distinctions, null versus absence, empty collections, member/array order and repeated occurrences survive the Native comparison. Historical header coordinates are not converted to numbers, and equal values never authorize occurrence consolidation.

The source supplied to the old oracle is the independently restored `lean-json-pack/1` view. The original encoder/reversor and its restored files never participate in this chain. Exact old-view equality and the old Native oracle are separate checks: one binds the qualified intermediate representation, while the other binds the full original evidence.

## Adversarial controls

| Class | Count | Observed result |
|---|---:|---|
| Positive lexical/grammar fixtures | 11 | Expected old bytes and Native lexical text match exactly. |
| Malformed grammar and targeted limits | 48 | All refused by the new parser/reversor. |
| Valid encodings of changed evidence | 13 | Accepted as syntax; both old-view and Native comparisons detect changed evidence. |
| Valid alternate representations | 3 | Old-view identity changes while Native remains equal; correctly distinguished from corruption. |

Positive fixtures cover segment-local index reset, multiple selected arrays, literal segments between groups, DFS alias insertion, both safe-integer boundaries, four empty record objects, one JSON-string layer, all inherited operators, opaque row-looking arrays, missing/null/type distinctions, repeated equal occurrences and typed paths. Noncanonical scalar/key lexemes are exercised in brief views, including large unrelated integer literals, exponent/fraction spellings, negative zero and escape spellings.

Refusals cover duplicate decoded keys, alias collisions/reuse, a row inside a join, starts encoded as strings/booleans/null/fractions/exponents/negative zero, unsafe starts/final values, too few records, mismatched metadata/record order, incorrect legends, unknown formats/operators, invalid paths and malformed JSON. The exact-error and complete-value properties are checked as lexical evidence, not approximated by parsed object equality.

Two targeted resource controls passed:

- A **3 MiB original key**, four empty records and a **3,146,315-byte input** was refused with `Restored byte bound` because the old representation would repeat the alias beyond the output budget. The cached alias token is reused while the emitter checks repeated byte costs before the final joined output is allocated.
- **128 row fields × 1,000 records**, a **5,738-byte input**, was refused with `Restored row-node budget before allocation` before generating the excessive record-member product.

These two controls provide specific evidence about the exercised guards. They are not a benchmark, exhaustive allocation analysis or proof for arbitrary hostile inputs.

## Scope of independence and limits

The new reader and the original probe encoder/reversor have different authors. The new reader's author did not inspect the original implementation or same-author restored outputs. A second agent designed the control fixtures, reviewed the new code and recorded its own results. The previous independent old-format oracle is reused unchanged and explicitly identified; this is not presented as a wholly new Native oracle.

The audit uses the supplied new grammar/specification and the known development views. It establishes retained-syntax reconstruction, with additional synthetic controls, rather than general encoder correctness or generalization. A syntactically valid changed start or reordered record is not inherently malformed: only the pinned reference comparisons reveal that it changed this input's evidence. Three controls deliberately demonstrate the converse, where representation identity changes without changing Native.

No inference, retries, endpoint access, credentials, producer execution, repository edits or activation occurred. No model answers or judgments were read. Complete reduction and semantic acceptance remain **null**. The earlier input-only saving cannot become a complete-cost result merely because a new reverse path now passes independent offline checks.

## Reproduction and receipts

The package contains the final sources, unchanged legacy oracle/license, all 288 allowlisted candidate views, all 108 distinct original result references, all 75 controls, and full per-view/control receipts. It does not require the original forbidden implementations.

From an extracted package, using Python 3.12 and Node 24 with native TypeScript support:

```sh
PYTHONDONTWRITEBYTECODE=1 python audit.py \
  --inputs qualified/input-bundle/probe \
  --benchmark qualified/input-bundle/benchmark \
  --controls mutation-review/manifest.json \
  --out /tmp/lean-brief-row-reproduction
```

The output directory must not already exist. This exact bundled-input path was exercised successfully: **288/288 views and 75/75 controls reproduced**. That reproduction does not rehash the original external ZIP; its receipt says so explicitly. The initial qualification did verify the supplied ZIP SHA-256 before reading allowlisted members.

Primary evidence:

- `qualified/receipt.json`: aggregate qualification and limits.
- `qualified/views-receipt.json`: every input, restored view and Native result binding.
- `qualified/controls-receipt.json`: every expected refusal or comparison outcome.
- `qualified/oracle-receipt.json`: unchanged legacy oracle results.
- `qualified/sources.json`: source/input identities and read scope.
- `mutation-review/validation.json` and `checklist.md`: separate control author/reviewer evidence.
- `reproduction/receipt.json`: independent invocation using only the retained input bundle.
- `SPEC.md`, `SOURCES.md`: exact retained grammar and provenance boundaries.
