# Independent review of the readable Kafka continuation

Date: 2026-12-06. Reviewers are agents using the requested Dr. House and Leslie
Lamport review lenses, not the named people or formal GitHub approvals.

## Engineering decisions before the study

| Review agent | Independent scope | Decision |
| --- | --- | --- |
| `dr_house_continuation_review` | Named fields, typed references, source spans, independent oracle, mutation evidence, module documentation | APPROVE engineering qualification; no utility verdict |
| `leslie_lamport_continuation_review` | Process termination, idempotent grace, late evidence, historical accounting and archive identity | APPROVE engineering qualification; no utility verdict |

House independently ran 37 Kafka/copy/core tests, with no failures or skips.
The author also recorded a destructive reference-address swap: reconstruction
failed before exact restoration and passed afterward. Root's integrated Kafka,
copy, lifecycle, observation and historical-protocol suite passed 78 tests.

Lamport independently reproduced the old 1,500 ms cutoff killing a child whose
normal termination required 2,000 ms. Against the correction, an abort followed
by a separate deadline sent exactly one SIGTERM, did not extend an explicit
700 ms test grace, retained `timedOut: true` and forced at approximately 704 ms.
The actual owned backend uses 5,000 ms; other children keep 1,500 ms.

Lamport also replayed the original protocol-7 final failure from the retained
archive: identical problems/accounting problems, structural failure, unknown
qualified cost and 507 diagnostic tokens. No historical verdict changed.

Reviewed code identities:

| File | SHA-256 |
| --- | --- |
| Kafka formatter | `f246604c335b962e1d952dbb814d7e222c9b4f251a460804d086a230561680a9` |
| Structured renderer | `1daa7f7383fe686240bf32a9663ef685fb3729bfac31f0fd9de50f272bd08368` |
| Independent Kafka oracle | `4642dfe9fe21002d534c28f95d4bf1542e2ec6153ca70a0ade2e49171fb2927a` |
| Native client observer | `d63e307a0b6b93e330e35337f34bf7a18bf6f7a9d247cff0534cefdb10fdf68f` |

## Corpus and protocol review before any model answer

House supplied four new synthetic cases independently of the formatter author.
Two concrete review findings were corrected before freezing: root-added fixture
descriptions that coached expected conclusions were replaced with neutral domain
data; H1/H2 questions were made explicit about counts/headers that the rubric
graded. These were pre-model method corrections, not answer-driven tuning.

House approved the final exact corpus
`527fd817cb46738f4b201e9ff245146d550407ebc2c5b7eded211eae46d90d92`
and protocol
`f0432d5eb96ca8ce940d85740d760a0381e6a26b5a16328daa77cf81e1edc42f`.
Expectations, UTF-8 lengths, member order, compact serialization, reconstruction
and two no-gain controls independently agree with the actual stimuli.

The 16-session study remains separately bounded. Complete critical correctness,
overall comparison and 20% inclusive token saving remain required. The initial
native CI proves integration and resources, not model comprehension. Runner and
final frozen-bundle review remain separate gates before inference.

## Runner and final bundle

Lamport independently approved the corrected source and final frozen bundle.
The review found and closed a concrete pre-execution accounting defect: a
known-cost structural failure could previously produce a qualified condition
total and reduction. All eight observations in a condition must now be
structurally valid, without a policy violation or recorded error, and have
positive known primary usage. Diagnostic known costs remain inclusive; semantic
failures with valid observation still count in the comparison.

Independent last-cell structural, policy and error probes all preserve the
known diagnostic subtotal while making the failed condition and reduction
unknown. The author's destructive old-guard mutation failed the corresponding
test and was exactly restored. All six focused runner tests passed after
restoration and again in root integration. A separate counterfeit-build mutation
also failed before candidate import, confirming the raw receipt trust boundary.

The reviewed runner hash is
`d984a5fd35091b4a1282a579f39a3ef40ce9b1b17dd1839b7d2aa00839627dda`;
the focused test hash is
`d559659e5a803cb38de2220a86820fd37f679dc71b274f9fd0ec55bb4b22cbde`.

Final manifest:
`9081d7fdcbbd24576509cc0570c80bc4948bf971b968af2d08120a8389a0f646`.
Bundle archive:
`590133d85b8189b238bb768d778daea55e8a51f474ec6c1936b9af0bf585764e`.
Trusted pins:
`2a3f069e5dfd939b2e2b738584412b986dad43cf5f8fb21be2e1158370aba2c5`.

Lamport verified all 140 regular archive members, all 97 compiled files, all 16
sessions, prompt isolation and byte-identical no-gain controls. The frozen input
views total 5,038 original bytes and 4,168 candidate bytes (17.27% fewer bytes).
This is not a token result and does not relax the 20% full-cost gate.

House separately approved the final bundle for method, isolation and retention.
All 16 prompts match only question, declared call and completed result;
expectations and critical criteria do not enter the model prompt. House checked
all 138 indexed files and the grading template's 16 answers and 60 initially
ungraded criteria. The template supports two independently sealed review copies.

House independently verified durable raw CI retention against both original
downloaded ZIPs: 1,510 files indexed, 881 retained byte-for-byte, and exactly 24
operational database plus 605 compile-cache files excluded. Every exported
native proof and all 20 tooling files remain. The curated archive and its
inventory are pinned separately; neither is described as the original ZIP.

At this review checkpoint no real-model call has occurred. Execution requires
the exact published tooling/bundle revision to pass Linux CI. Semantic grades
and promotion remain undecided until that bounded study is complete.

## Post-execution independent seals

The exact published tooling/bundle revision `8627c9f` passed Linux CI run
47611037961 before the single fixed execution. All 16 observations qualified.
Lamport independently reconciled raw SSE, parsed events, SDK attempts, native
exports, prompt identities and inclusive provider-crosschecked usage. There were
no retries, forced cleanups or unknown primary costs. Provider HTTP request count
remains unknown.

House and Lamport each sealed all 16 semantic grades before peer comparison.
Both counted 5/8 original and 2/8 candidate answers satisfying every critical
criterion, and 4/8 original versus 2/8 candidate whole answers correct. House
counted 19/30 candidate criteria answered correctly and Lamport 20/30: their
single difference concerns whether one answer semantically expresses incomplete
completion without explicitly stating `complete=false`. Both originals and
that disagreement are preserved. The complete 12.00357% token reduction also
fails the fixed 20% gate. Both reviewers conclude HOLD.

The [results](NEMOTRON-READABLE-KAFKA-RESULTS.md) link the independently sealed
grades, raw accounting audit, exact captures and separately derived decision.
The generated native report remains unchanged. This phase is closed for lead
review; engineering approval does not promote model utility.
