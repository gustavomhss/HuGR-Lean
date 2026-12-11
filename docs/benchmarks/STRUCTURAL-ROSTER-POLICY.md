# Literal roster preference with discovery tasks

This is a research selection policy in draft #247, using the already qualified
package from `8b477d76130a5133f2d2ac4048c51c448c237747`. It adds no grammar and
does not change the native product's strict → operations → roster preference.
The preceding [operation-sections diagnostic](STRUCTURAL-OPERATIONS-SECTIONS.md)
was closed without promotion. This experiment changes which information is
initially displayed, not just how the same fields are formatted.

## Fixed hypothesis and selection rule

A literal roster may make counts, names and recovery targets easier to use
than a richer encoded view. The tradeoff is that image, ports and other details
must be recovered more often. The complete-task comparison must include that
cost and tasks that discover names using omitted fields.

The preparer uses only the six native observations and qualified package:

1. Generate the installed `Name|State` roster with its canonical global
   `State counts:` prefix, and the installed contiguous-block roster.
2. Admit blocks for this policy only when each exact state category occupies
   a single block. Otherwise its block counts are not global counts.
3. Verify every candidate with the installed independent reader and original
   observation, recover its actual raw record, and compare the exact bytes.
4. Among candidates with global counts, smaller bytes and the complete-view
   integer 70% token floor, prefer the lowest token count, then byte count.
5. If no candidate qualifies, retain the original selection. An actual
   integrity, reader, storage or recovery error stops the experiment; it is
   not treated as permission to choose a lower information tier.

The rule receives no questions, truths or model answers. No locator is searched
or replaced to obtain a cheaper count. Four existing raw records are copied
unchanged into private working stores. Each of the two original strict cases
publishes raw at most once. The rejected a14 raw candidate remains in the
evidence; its selected view still uses the original strict binding. Both old
strict bindings are retained and checked. The 28 original package/prepared
files remain byte-identical.

The canonical prefix counts exact operational categories, including separate
exit codes and health qualifiers. It prints Total but does not add a separate
Exited/Restarting family subtotal above their individual codes. The installed
block reader rejects an extra prefix, so the preparer never combines them.

## Offline feasibility

Source: [artifact 16550873829](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48834849118/artifacts/16550873829).
Prepared manifest SHA-256:
`b146874edaf786ea3c6916efaf694e0b31eb4d2f45ca9aa28fe70d6e1a260481`.
Package SHA-256:
`4339ed7324e764c9711e638fe16d0de723cb38deb77187643faa6c400c5d1201`.
Distributed tokenizer SHA-256:
`e9e4dbd9f7c2a9c82cb1dc9369d319db3f96c28489337a0ea2c0c28979f2ccff`.

| Snapshot | Native | 70% ceiling | Qualified current | Row roster + summary | Blocks | Selected local probe |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| a14 | 904 | 271 | 271 | 424 | 371 | 271, original strict |
| new-2 | 303 | 90 | 85 | 108 | 85 | 85, original blocks |
| holdout-2 | 442 | 132 | 87 | 110 | 87 | 87, original blocks |
| holdout-3 | 993 | 297 | 200 | 223 | 232 | 223, row roster |
| holdout-4 | 2,096 | 628 | 529 | 330 | 335 | 330, row roster |
| holdout-5 | 3,872 | 1,161 | 1,091 | 621 | 684 | 621, row roster |
| **Total** | **8,610** | Per observation | **2,263** | | | **1,617** |

All selected views pass the floor. The local probe reduces output by 81.22%,
646 tokens below the qualified current views. The blocks qualify as direct
global counts only in new-2 and holdout-2. Every candidate, including those
rejected for count presentation or floor, is retained. Independent parsing,
installed reader checks and actual store reads verified all candidates and
the six selected recoveries. This is installed-function research, not a new
native process qualification.

Only h3/h4/h5 change tier. H3 and h4 lose the initially displayed image and
port fields. H5 loses the initial strict representation of ID, image, command,
creation time, ports and status duration. All remain available in the exact
original. A14 and the two existing rosters stay byte-identical. H3 actually
grows from 200 to 223 display tokens; this is not a universal input reduction.

CI generates its own two raw IDs once and measures the entire actual text.
The local 1,617-token total is not imposed as a fixed CI result.

## Matched model comparison and discovery controls

The model remains `meta/muse-ember-1.1:free`, with the existing zero-price
Meta-only route and provider defaults. The direct-table/immediate-lookup
wrapper, transport, strict grading, exact-name selector and usage accounting
are unchanged. Both arms run afresh; no historical answer is substituted.

All eight original pairs and their 16 alternating slots remain unchanged and
in their existing order. Four original compact tasks change observation:
h3-details, h4-details, h5-details and h3-visible. The other four retain the
same view. After those slots, two added discovery pairs ask:

- **H4:** list every name whose PORTS cell is not the empty string, in native
  order. PORTS is absent from the roster, so the task may require examining
  the whole original.
- **H5:** list every name whose IMAGE is exactly `alpine:3.22` and whose STATUS
  is exactly `Created`, in native order. The roster can identify Created
  candidates, but their images still require evidence.

Both use exactly `names` (an array of exact names) and `missing`, checking the
same absent name as the original questions. Questions include neither target
names nor match counts. Truth is computed from the unchanged native cells;
the renderer never receives it. The extension has its own `additional-plan.json`
and SHA, separate from the frozen original plan. The added pair order is
native/compact for H4 and compact/native for H5.

There are **20 initial slots and the same global 32-call cap**, with at most
one lookup per slot, no retries and only workflow attempt 1. The cap does not
guarantee completion of the theoretical 40-call worst case. If reached, the
campaign remains incomplete and lists undispatched slots; the budget is not
reset and unfinished pairs are not removed.

The model chooses its own requested names or `[]` for the original. The
selection helper is unchanged and returns exact original lines in native
order. Available full recovery and this research-only name filtering are
different capabilities: the product CLI is not being given a name filter.
Results must count all input, completion/reasoning, recovery and attempted
calls, with separate totals for the original eight pairs, two discovery pairs,
and all ten. Lookup count, actual returned row count, full-original retrieval,
and quality must accompany those totals. A correct guess about an absent field
without retrieving evidence is not proof that the field was preserved.

All snapshots are reused development data. The added questions examine the
visibility tradeoff; they are not an unseen evaluation or proof of general
task utility. A reduction in displayed tokens alone cannot promote the policy.

## Outcome

The offline policy is eligible for one matched diagnostic. Inference results
and independent artifact/response audits will be recorded after the run.
The product selection policy remains unchanged.
