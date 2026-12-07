# Contiguous Kafka groups: offline feasibility result

**Offline investigation complete. No utility promotion and no new model
campaign on this evidence.** One fixed local-group prototype preserves the
retained inputs, but the economic opportunity depends on repeated tuple size,
run length and workload composition.
It reduces the four native captures by **32.54596% in complete result bytes**
and the four already-seen protocol-8 diagnostics by only **4.84319%**. The latter
views are larger than the previous candidate's views. These are byte results,
not tokens or evidence of model comprehension.

The prototype is outside production `src/`, exports and the automatic registry.
No new native call or model session occurred. Protocol 8 remains closed at
HOLD, with its original 16 sessions, answers, grades, 12.00357% SDK saving and
20% gate unchanged. This result does not reclassify any earlier phase.

## Fixed experiment and implementation

The user authorized continuation after protocol 8. House and Lamport independently
reviewed the proposed offline boundary before measurements. The
[plan](LOCAL-GROUPS-FEASIBILITY-PLAN.md) and
[eight-input inventory](../../../fixtures/observed-output/local-groups/inputs.json)
were published first, in commit
`73372771ad2eac5f4e577f6f2231176b1b88b92d` on [draft PR #198](https://github.com/gustavomhss/HuGR-Lean/pull/198).
The fixed compiling prototype, independent oracle, diagnostic runner and workflow
were then published as `a130d3366f76d6bad4304dbf7975075adfb1d13b`, before the
first economic measurement. No syntax or grouping-rule tuning followed it.

Only consecutive records with the same **complete lexical tuple** can share a
group: `value`, `headers`, `value_bytes`, `format`, `encoding`, `truncated`.
Different header presence or lexical spelling ends the run. Each occurrence
retains its literal named `partition`, `offset`, `timestamp` and `key`.
`recordFields` preserves the original key lexemes and member order, including
their interleaving. Singletons remain complete original objects.

For `A,A,B,A`, the representation is one two-occurrence A group, a complete B
record and a complete final A record. There is no address to resolve to another
record and no global regrouping. The reader still has to apply each group's
shared literal to its own occurrences; comprehension of that local rule has
not been measured.

Each group must independently be smaller than the original contiguous source
block, including separators. The complete replacement must also be smaller,
counting the fixed explanation, field-order list, containers and
root facts. Unsupported, failed and no-gain cases retain passthrough behavior.
Admission deliberately reuses the existing search reducer's conservative gate;
this is a narrower research opportunity check, not a new generic JSON codec.

## Complete measurements

The [generated report](../../../fixtures/observed-output/local-groups/observed/report.json)
retains all eight inputs, both computed views for every input, exact UTF-8 sizes,
SHA-256 digests, code/oracle identities and separate stratum totals. There are
no removed rows, selected favorable trials, or added economic fixtures.

| Retained input | Original bytes | Protocol-8 view | Local-group view | Local-group saving | Emitted group sizes |
| --- | ---: | ---: | ---: | ---: | --- |
| Native `difference` | 5,684 | 3,392 | 3,476 | 2,208 / 38.85% | 6 |
| Native `identities` | 1,976 | 1,584 | 1,307 | 669 / 33.86% | 4 |
| Native `limited` | 1,542 | 1,326 | 1,374 | 168 / 10.89% | 2 |
| Native `no-gain` | 154 | 154 | 154 | 0 | None; byte-exact |
| **All four native captures** | **9,356** | **6,456** | **6,311** | **3,045 / 32.54596%** | |
| Seen `named-addresses` | 2,627 | 1,885 | 2,463 | 164 / 6.24% | 2 |
| Seen `limited-empty` | 1,521 | 1,393 | 1,441 | 80 / 5.26% | 2 |
| Seen `literal-no-gain` | 718 | 718 | 718 | 0 | None; byte-exact |
| Seen `empty-no-gain` | 172 | 172 | 172 | 0 | None; byte-exact |
| **All four seen diagnostics** | **5,038** | **4,168** | **4,794** | **244 / 4.84319%** | |

The two strata have different provenance and repetition patterns. They are not
pooled into a new utility aggregate. The native inputs are previously captured
Kafka producer results, not new installed executions of this prototype. The
four protocol-8 inputs are synthetic and their model answers are already known;
they cannot serve as a fresh holdout.

### What the complete format costs

An ideal removal count that gives the new grammar zero cost would remove 4,071
bytes from the native stratum and 928 from the seen stratum. The implemented
format pays 1,026 and 684 bytes respectively for representing the grouping and
record layout. Each of the five rewritten inputs has one group and the same
layout; its complete structural cost is 342 bytes under that accounting:
317 bytes for the wrapper/explanation/schema and 25 for its one group.

This leaves a small advantage over the prior format on the native stratum:
**145 bytes fewer** in total. That gain is concentrated in `identities` (277
bytes fewer). `difference` and `limited` are respectively 84 and 48 bytes larger
than their protocol-8 views. In the seen stratum, local groups use **626 bytes
more** than the prior candidate. Locality trades away nonconsecutive sharing
and still has a grammar cost; short runs leave little margin.

These comparisons describe this fixed representation and these exact inputs.
They are neither a bound on all possible compression formats nor an estimate of
Kafka workload prevalence.

## Preservation and independent checks

All **five transformed inputs** passed the new independent expansion oracle.
All **three unchanged controls** remained byte-identical. The oracle preserves
scalar and key lexemes, member and array order, occurrence multiplicity,
identities, payload/header associations, counts, ranges and completion facts.
It normalizes only insignificant JSON whitespace; it does not claim reproduction
of arbitrary original outer whitespace.

Nine focused tests passed locally and in Linux CI: seven adversarial format/oracle
tests and two input-freeze rejection tests. The coverage includes separated
repetitions, unequal header/body tuples, Unicode, escape spelling, escaped field
names, int64 offsets beyond JavaScript's exact integer range, empty versus
absent headers, literal syntax-looking payloads, whole-view no-gain, unknown or
failed input, and corrupt multiplicity/order/schema/overlap/nesting.

A destructive preservation probe repeated the first occurrence identity for
every member of a group while retaining its row count. The independent oracle
failed with `Duplicate occurrence identity` (exit 1). Restoring the exact
prototype hash restored the seven-test pass (exit 0). The original probe record
and complete red/green stdout/stderr are retained under
[`preservation/`](../../../fixtures/observed-output/local-groups/preservation/).
The economic inputs and format were not adjusted in response to that probe.

The initial [Linux run 47667049201](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47667049201)
passed at exact commit `a130d3366f76d6bad4304dbf7975075adfb1d13b`, attempt 1.
It verifies source isolation, focused tests, typecheck, structure, build and all
eight diagnostics. Its 32-file artifact is retained in Git; its complete
26-file replay output matches the first local measurement byte for byte.
The PR's final head also runs the same checks and verifies exact reproduction of
the published evidence. These checks establish an offline investigation, not
installed native behavior or runtime resource qualification for this new format.

Production source tree remains
`78ee9ba04ac329c27ca20937eb1373f949d84be1`. Historical fixtures, model captures,
grades, harnesses and production files remain identical to the base.
The [independent review record](LOCAL-GROUPS-FEASIBILITY-REVIEW.md) documents the
House economic review and Lamport preservation review and their exact scope.

## Decision and economic limits

The smaller-only and lexical preservation hypotheses are supported for this
bounded offline prototype. The practical utility hypothesis remains unproved.
**Do not launch another model campaign merely to repeat the short-run cases or
to hope for shorter answers.** Close this investigation without installing or
promoting the format.

The prior study's original condition used 5,896 input plus 3,068 output tokens,
8,964 total. Holding that output length fixed as a planning assumption, a 20%
total saving would allow at most 7,171 total tokens and 4,103 input tokens.
That requires 1,793 input tokens saved: 30.41% of all original input, or 42.77%
of input in the two changed cases because control inputs remain unchanged.
The [unchanged historical accounting](../../../fixtures/observed-output/readable-kafka/review/accounting.json)
is the source of those conditional calculations.

The new 4.84% result-byte saving cannot be converted to an input-token percentage
or a formal impossibility proof. It provides no measured input-token budget or
credible reason to expect the earlier full-cost gate to pass. The baseline's
literal-control interpretation failures also remain unexplained by a formatter
change. The 32.55% native result-byte saving indicates a conditional opportunity
for naturally repeated payload tuples, but does not measure model interpretation, complete
prompt cost, answer cost or the frequency of those runs in a user's workload.
Run length alone does not establish an advantage over the prior format:
`difference` has a six-occurrence group and is still larger than its prior view.

A future investigation would need independently justified workload evidence,
a separately frozen holdout, a plausible complete-input budget and native
qualification before any inference. Padding payloads or selecting a favorable
subset would not provide that justification. No such campaign is part of this
completed phase. PR #198 remains a reviewable research draft; no merge or
release is performed.

## Reproduction and retained identities

```sh
npm ci
node --import tsx --test tests/observed-output-kafka-local-groups.test.ts tests/observed-output-local-groups-report.test.ts
npm run typecheck
npm run structure
npm run build
node --import tsx scripts/observed-output/local-groups-feasibility.mjs --verify fixtures/observed-output/local-groups/observed
```

| Artifact | SHA-256 |
| --- | --- |
| Frozen plan | `4d2634dc4e64e97f172eeebf13bb00c3d547363de4bbc05fee791333691b584b` |
| Frozen input inventory | `1f6ca6c885e35b31226d11cbdfc011f0dd3cfe6d87fc28946f9e6ac89117e92e` |
| Prototype | `3668646775e210614c2e9b16b162bb6715ece30e032bf7d73ffc63a5f6d57b56` |
| Independent oracle | `04c8d14e5471fc647af5c2b8679c9ae66255fb2e9ab7e46b006e87c122b49c49` |
| Diagnostic runner | `fc6b4adc05feeea70084c04740c4b6553baa8c1d4a6d560ffb38a130c5f30b1f` |
| Generated report | `f751e29788f729191cfcb4f49669c8f3db2aa6e350e1240deccdd3dda2f6167d` |
| Original Linux CI ZIP | `87c321409b0920e025a0b335f833c7d73deb859d30f16e87f039f27fb92587fe` |
