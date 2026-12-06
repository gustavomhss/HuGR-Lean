# Local Kafka groups: bounded offline feasibility

## Authorization and boundary

The user authorized continuation after the completed protocol-8 HOLD. This is
one new **offline engineering investigation**, based on commit
`262990886dfb76af0cd98271ba06fdf685835ba1`, not another utility campaign or a
revision of the earlier answers, criteria or results. Protocols 6–8 stay closed.

The prototype lives in `scripts/observed-output/`, with a new independent test
oracle. It is not registered, exported, built into the package, or installed in
the native host. Production `src/` must retain tree
`78ee9ba04ac329c27ca20937eb1373f949d84be1`. No provider requests, credential use,
native Kafka calls, model substitutions, new dependencies, merge or release
belong to this phase. Passing these checks cannot qualify production behavior
or model comprehension.

## Hypothesis fixed before measurement

Protocol 8 exposed incorrect address-reference resolution and asymmetric header
equality. A single level of local groups removes lookup of another occurrence,
while still requiring the reader to apply a shared literal to each occurrence.
The independent House and Lamport agents recommended a bounded offline check
before committing to further inference. They did not establish that local scope
will be understood by the model.

Replace only the `matches` array with an object containing, in this order:

1. `groupEncoding`, with the fixed literal below;
2. `recordFields`, containing the original record-key string lexemes in order;
3. `items`, in original returned order, each a complete singleton object or a
   group with `shared` and `records` members.

```text
Expand items in order. A shared group gives the same payload fields to every listed record; other items are complete records. Restore each record in recordFields order.
```

The grouping tuple is exactly `value`, `headers`, `value_bytes`, `format`,
`encoding`, and `truncated`. Equality means identical original value lexemes and
identical presence for every member. A different header therefore ends a run,
even if the body matches. The conservative existing search reducer supplies the
admission gate; the prototype must not widen its supported input contract.

Only maximal **contiguous** equal-tuple runs are candidates. A group stores the
tuple's present fields, using source-backed key/value lexemes in original member
order. Every occurrence retains its named, literal `partition`, `offset`,
`timestamp`, and `key`. The field-order descriptor restores original interleaving.
Shared fields and occurrence fields are disjoint; there are no overrides,
references, chains, global regrouping, count-only occurrences or sorted output.
For `A,A,B,A`, only the first two records may share a group. The final A is a
complete singleton.

Emit a group only if its complete serialization is smaller than the original
contiguous object block. Emit a replacement only if the **whole result** is
smaller in UTF-8 bytes, including the explanation, field-order list, containers,
and all unchanged root facts. Otherwise return the original result unchanged.
Do not shorten the grammar, change the grouping tuple, alter inputs or select
cases in response to the measurements.

## Frozen diagnostic inventory

`fixtures/observed-output/local-groups/inputs.json` records the eight inputs,
their source files/selection rules and exact SHA-256 digests. Freeze it before
executing the measurement driver. Retain both strata separately:

| Stratum | Complete retained inventory | Interpretation |
| --- | --- | --- |
| Native captures | `difference`, `identities`, `limited`, `no-gain` | Previously captured native Kafka results; no new native execution. |
| Seen protocol-8 diagnostics | `named-addresses`, `limited-empty`, `literal-no-gain`, `empty-no-gain` | Synthetic, schema-constrained cases already used with the model; not a fresh holdout. |

Measure original text, the unchanged protocol-8 implementation's view, and the
new prototype's view. Keep every case, including unchanged controls and declines.
Preserve all emitted strings with byte counts and hashes. Do not infer a workload
distribution from these eight examples. Test-only adversarial fixtures exercise
preservation; they are not additional economic observations.

## Evidence and verification

The new oracle must not import the encoder, its constants, or the production
parser/renderer. It independently reconstructs original scalar/key lexemes,
member order, array order, occurrence multiplicity, and every root scope/count
fact, normalizing only insignificant JSON whitespace. Unchanged views require
byte-for-byte identity. Do not describe lexical reconstruction as preservation
of arbitrary original formatting whitespace.

Cover separated repetitions, different body/header tuples, empty and absent
fields, literal syntax-looking strings, Unicode/escape spelling, wide integer
lexemes, member layouts, limited results, unsupported/failure paths and no gain.
Deliberately corrupt grouping/multiplicity, require the protecting tests to fail,
restore the exact implementation and rerun the focused checks.

Run focused tests, typecheck, structure and build. Linux CI must verify its exact
commit/workflow SHA, the unchanged production source tree and historical files,
frozen input hashes, independent reconstruction, and deterministic reproduction
of all published outputs/report. Capture identity, logs and the replay evidence.
House reviews the economic conclusions; Lamport reviews representation and
preservation. Keep their scope and any disagreements explicit.

The first compiling implementation is published on an isolated draft PR based
on the protocol-8 branch. This offline-only phase does not require another native
integration or resource campaign, because no installed path changes; those would
be required before any future production qualification.

## Economic interpretation and stopping rule

Bytes are a triage metric, **not tokens, qualified SDK cost or a utility pass**.
No tokenizer approximation is needed to report what this fixed representation
does to these exact retained strings. Explain the grammar overhead and compare
the complete views, not merely removed payload fragments.

Protocol 8 consumed 5,896 input plus 3,068 output tokens in the original
condition, for 8,964 total. A 20% reduction allows at most 7,171 integer tokens.
Holding original output length fixed as a planning assumption would require
candidate input at most 4,103: 1,793 fewer input tokens, about 30.41% of all input
or 42.77% of input in the two changed cases (the controls contribute 1,704).
These are conditional planning calculations, not a byte/token conversion or a
necessary bound when answer lengths change. Prior candidate savings included
396 fewer output tokens, some from incorrect or incomplete answers; do not rely
on that favorable change to justify another campaign.

Stop this hypothesis before inference if reconstruction fails, if useful savings
require nonlocal sharing or a more complex grammar, or if complete-view savings
on the retained cases offer no credible economic case for a fresh campaign.
In particular, do not manufacture longer payloads, select a favorable submatrix,
alter earlier gates, or rerun the model hoping for shorter answers. A successful
lossless prototype with insufficient economic opportunity is a completed
investigation and a valid no-go result.

If a materially promising opportunity remains, record it as conditional and
unqualified. A new independently constructed holdout, frozen questions/criteria,
native qualification, input-budget analysis and explicit campaign boundary would
be separate future work. They are not automatic consequences of this phase.
