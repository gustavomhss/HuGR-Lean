# Independent review of the offline local-group investigation

House and Lamport are independent AI-agent review lenses, not endorsements by
the real people. Neither reviewer made a model/provider request or edited the
implementation or historical results. Their final JSON reports were written
separately and copied into this evidence without changes.

**Both accept the bounded offline evidence. Neither qualifies production use,
model comprehension, token savings or an automatic next model campaign.**
The [root decision](../../../fixtures/observed-output/local-groups/review/decision.json)
closes this investigation without integration, inference, merge or release.

## Reviewed boundary and exact artifacts

The plan and eight-input manifest were reviewed before the measurement. Both
reviewers checked the original source hashes, the separate native/seen strata
and the prohibition on adapting the grammar or corpus after measuring.
The public freeze commit is `73372771ad2eac5f4e577f6f2231176b1b88b92d`.

The implementation reviewed is commit
`a130d3366f76d6bad4304dbf7975075adfb1d13b`. Its prototype and oracle are outside
production, with no registry/public API change. Source tree `src/` is still
`78ee9ba04ac329c27ca20937eb1373f949d84be1`.

| Artifact | SHA-256 |
| --- | --- |
| Frozen plan | `4d2634dc4e64e97f172eeebf13bb00c3d547363de4bbc05fee791333691b584b` |
| Frozen inputs | `1f6ca6c885e35b31226d11cbdfc011f0dd3cfe6d87fc28946f9e6ac89117e92e` |
| Prototype | `3668646775e210614c2e9b16b162bb6715ece30e032bf7d73ffc63a5f6d57b56` |
| Independent oracle | `04c8d14e5471fc647af5c2b8679c9ae66255fb2e9ab7e46b006e87c122b49c49` |
| Measured report | `f751e29788f729191cfcb4f49669c8f3db2aa6e350e1240deccdd3dda2f6167d` |
| House report | `b4a6dcd712acc73876ca2e333ce97359daf8f9a3f1b6c2cc1fe4448e6a4f30c1` |
| Lamport report | `bab988edc13492484e1fc0919ff19a003ee9610c437914b4b5144c9acd37ef07` |

Both reviewers independently verified the success/identity of Linux CI run
[47667049201](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47667049201)
and confirmed that all 26 replay files in its retained ZIP match the first
local measurement byte for byte. The original ZIP SHA-256 is
`87c321409b0920e025a0b335f833c7d73deb859d30f16e87f039f27fb92587fe`.

## House: economics and limits

The [full House report](../../../fixtures/observed-output/local-groups/review/house-review.json)
recomputes the actual bytes and structural overhead instead of accepting the
runner's sums. House checked the four native texts against retained producer
responses/stdout and the four synthetic texts against the frozen old corpus.
Using a separate lexical tokenizer and AST, without importing either project
oracle or encoder, House reconstructed both representations for all eight
inputs and recovered the original compact source bytes.

The independent economic totals agree exactly:

| Stratum | Original bytes | Prior view bytes | Local groups bytes | Local groups minus prior |
| --- | ---: | ---: | ---: | ---: |
| Native captures | 9,356 | 6,456 | 6,311 | −145 |
| Seen diagnostics | 5,038 | 4,168 | 4,794 | +626 |

Each of the five reduced cases pays 317 bytes of document wrapper, explanation
and field-order schema plus 25 bytes of group syntax: 342 total. In the seen
stratum, 684 of the ideal 928 removable bytes are consumed by the grammar.
The native improvement over the prior representation is concentrated in
`identities`; `difference` and `limited` produce larger views than before.

**House recommends closing without another campaign or production integration.**
A retained architectural opportunity depends on sufficiently large repeated
tuples and their prevalence in real work. Long runs alone do not establish
superiority: the native six-record group still emits more bytes than its prior
view. These are not token measurements or a proof that the 20% SDK gate is
mathematically impossible. Combining the strata or fabricating longer repeated
payloads would not justify a new campaign.

## Lamport: preservation and admission

The [full Lamport report](../../../fixtures/observed-output/local-groups/review/lamport-review.json)
accepts the offline preservation work with no blocking finding. It verifies:

- The unchanged search-reducer admission gate and complete six-field lexical tuple.
- Consecutive grouping only, explicit singleton boundaries and no lookup of another occurrence.
- Source-backed key/value tokens and `recordFields` order, including escaped key spellings and wide integer lexemes.
- Disjoint complete shared/occurrence projections, with no overrides, nested groups or hidden occurrence identities.
- A separate size guard for each exact original block and for the complete replacement.
- An independent reconstruction oracle that rejects altered identities, content, multiplicity, order and schema.
- Exact passthrough controls and isolation from production, historical protocols and native execution.

Lamport reran the nine focused tests and reproduced all 26 report/view files.
The report additionally records 141 in-memory pattern/layout/admission probes
and 12 effective corruption rejections. These are reviewer checks, separate
from the nine-test Linux suite and from the eight economic observations.
The author's distinct destructive identity-repetition probe and exact
restoration are preserved with their original red/green logs.

**Lamport's approval is `APPROVE_OFFLINE_PRESERVATION`.** It does not claim that
the representation is installed, resource-qualified or understood by a model.
The lexical proof normalizes insignificant JSON whitespace; passthrough is
byte-exact. The report preserves that distinction.

## Integration decision and retained uncertainty

There is no disagreement about the observed totals, reconstruction or the
offline boundary. House's economic no-go and Lamport's offline preservation
approval answer different questions and both stand. The root adopts both:
the implementation is a valid bounded research result, and there is insufficient
evidence to launch another utility campaign from it.

The result removes arbitrary address lookup in the representation but still
requires interpreting shared fields within a group. No new model response tests
that operation. The historical literal control remains unchanged, and the
earlier model failure on it cannot be attributed to or solved by this formatter
without new evidence. Prior studies, costs, reviewer disagreements and HOLDs
remain intact.
