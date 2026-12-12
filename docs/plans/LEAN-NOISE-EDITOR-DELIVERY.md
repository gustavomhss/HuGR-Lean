# Readable-output corrections for the delivery branch

## Completed and published — 12 December 2026

[PR #255](https://github.com/gustavomhss/HuGR-Lean/pull/255) integrated the
reviewed corrections at `0a6865678e1b5d314089933b9a00f47ab4391d2f`.
The merge preserved tree `125a9ff2d4a2e58d7bd8d474179915dfda099048`, exactly
the tree of qualified candidate `e27719dc352e56bd78217698eecbbbf113b13c65`.

That candidate passed [Linux verify](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48997861263)
and [GraphQL package integration](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48998009117).
The corrections were subsequently included in the published
[v0.9.0](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.9.0).
[PR #256](https://github.com/gustavomhss/HuGR-Lean/pull/256) and the
[delivery record](../DELIVERY.md) retain the separate versioned archive and
publication receipts. The integration tarball and historical results retain
their original identities.

Source drafts #250, #251 and #252 are closed as history. The criteria below
record the completed integration's acceptance; they do not reopen collection,
integration or publication. Independent research and subsequent deliveries
retain their separate scope.

## Objective and boundary

The owner's 12 December 2026 clarification governs this integration: consolidate
routine successes and repetition, preserve failure messages and their details as
produced, and keep the original available for ordinary investigation. A model may
need a source excerpt or the whole log immediately. Recovery is normal use, and
70–90% reduction is a goal only when enough routine noise exists.

This finite product integration initially used `delivery/github-ready` at
`624da70d48e601b9e602790db987ecf7e57284d3`. It was reconciled with the delivery update at
`81995cfec5d834f6c752f3d977c7949ccc12aa83`, which already integrated GraphQL and
verified original storage. Both sets of behavior are retained; the corrected
recall CLI itself is unchanged by that base update. The previous corrective work lived in
stacked drafts that also contained separate experiments. The changes below are
extracted by their reviewed corrective hunks. The historical branches, raw
records, model outcomes and unpromoted experiments remain intact.

## Included corrections

| Problem | Corrected behavior | Original corrective source |
| --- | --- | --- |
| Repeated event markers were easy to misread as fewer occurrences | Emit every occurrence as one complete readable row, in original order | [`5364aa31`](https://github.com/gustavomhss/HuGR-Lean/commit/5364aa31ce0e8c52f0d0954b01f58408fc327458) |
| A literal JSON value could collide with an emitted reference | Preserve the ambiguous original | Same corrective source |
| Foreground ESLint removed only its closing newline | Preserve the exact native transcript; the explicit profile stays separate | Same corrective source |
| Investigating a retained original required full or line-range recall | Add bounded literal search with exact original coordinates and explicit incomplete results | Same corrective source |
| Generic summarization could cut an already accepted profile presentation | Keep the whole accepted presentation; preserve its original-recovery trigger and size/storage fallback | [`061d7c0a`](https://github.com/gustavomhss/HuGR-Lean/commit/061d7c0a7706a4b53157707a07e4126fd6c0f2f2) |
| Generic shell cuts could omit TAP failure names | Preserve unsupported or uncertain failed TAP before cleanup | [`0a55bbfc`](https://github.com/gustavomhss/HuGR-Lean/commit/0a55bbfca02122e9d6c37c6048bb74bbc496b19b) |
| A recognized mixed report kept all silent passing progress | Omit only complete silent passing blocks, retain failed blocks and totals verbatim, and require original storage plus recall | [`ec87ed8b`](https://github.com/gustavomhss/HuGR-Lean/commit/ec87ed8b9418d63dfebc65ba379e3149038aef30) |

The TAP change belongs to the explicit summary API. It does not broaden the
conservative profiles' successful-exit admission, native process activation,
command matching, executable/argv, descriptors, permissions or exit semantics.
Raw-store schema and persistence mechanics remain unchanged; the search helper
operates on text already obtained through the existing store.

The base reconciliation preserves GraphQL's `putVerified()` path alongside the
existing `put()` API used by summaries. Its codecs, admission and recovery remain
the delivery implementation; the candidate adds only the reviewed recall export
to that store file. Source continuity and a former green run do not qualify the
combined tree: the final integrated package has its own Linux gate.

Read preview budgets/navigation, additional JSON factoring/selectors and model
executors are outside this integration. No dictionary or decoding recipe is
introduced. No new provider calls, research matrix or release version is needed
to verify these corrections.

## Acceptance criteria for the completed integration

1. Reuse the focused source tests for each correction and the real TAP capture.
   Keep source-provenance hashes and compare complete failure blocks literally.
2. Run the installed public package smoke. It must extract the ID emitted by the
   product itself from an initially empty store, recover the exact original and
   locate an omitted success by range and literal search. Disabled/unavailable
   storage must preserve the original.
3. Run the existing Linux CI against this integration's exact commit. The older
   201 product and 13 installed checks qualify `ec87ed8b`, not this new tree.
   Structure, typecheck, architecture, general regressions, public API, package
   smoke and the existing Linux terminal checks apply to the new candidate.
4. Review the extraction independently and verify that experimental runtime
   changes were not transported. Stop at the repository's lead-review gate;
   `AGENTS.md` prohibits an automatic merge. Publication is a separate action.

No new workflow, model harness or compression target is part of this step.

The CI integration also registers the TAP capture in the existing closed corpus
as an exact conservative-route case. Prospective kubectl admission recognizes
the independently reviewed literal-search CLI delta and pins its raw helper
dependencies. The historical 17-entry freeze is retained: its 14 non-manifest,
non-entry files remain exact, and the previous manifest and GH-recall modes stay
supported. Negative controls reject changes outside the reviewed delta. This
admission still requires fresh installed process and recovery proofs for the
candidate; it does not transfer historical model qualification.

The GraphQL reconciliation admits exactly two reviewed raw entry identities:
the original recall-search entry and the delivery GraphQL entry with that same
recall export. The receipt identifies which composition was checked. It does
not accept arbitrary raw-store edits; both helper pins, the complete CLI
comparison and all 14 other frozen sources remain mandatory.

## Existing evidence

- [Original four corrective behaviors and complete historical evidence](https://github.com/gustavomhss/HuGR-Lean/pull/250).
- [Composition and real TAP before/after, including public original recovery](https://github.com/gustavomhss/HuGR-Lean/tree/ec87ed8b9418d63dfebc65ba379e3149038aef30/docs/evidence/noise-editor-tap).
- [Retained real TAP fixture and producer facts](../../fixtures/summarize/SOURCES.md).
- [Focused TAP tests](../../tests/tap-summary.test.ts), [composition tests](../../tests/plugin-summary-composition.test.ts), and [installed smoke](../../scripts/package-smoke.mjs).

The 173-pass example's 80.23% presentation reduction predates the TAP correction.
The three-failure/two-pass example removes only 398 bytes of silent progress;
its notice and receipt leave 280 net bytes saved. These examples describe captured
output presentation, without a new claim about model-task cost or native hosts.
