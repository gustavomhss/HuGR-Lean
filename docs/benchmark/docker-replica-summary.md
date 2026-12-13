# Unpublished readable Docker replica candidate

This narrow successor reuses the complete default-table parser from #189,
the contiguous name-run check from the MIT structural experiments #237/#247,
and the exact five workload/two control captures from #246. It is not a bulk
merge of the old structural candidates. The historical per-substitution token
floor and all model results remain unchanged.

A group is permitted only for consecutive native rows of at least three
containers, with an unbroken ascending or descending numeric name sequence,
consistent padding, and identical image, command, creation age, status and
empty ports. The literal full endpoint names, exact count and exact shared
fields are displayed. No state-time abbreviation or column/vector encoding
is used. Individual grouped IDs remain in raw. Exited, restarting, unhealthy,
paused, starting, dead, missing-image, nonempty-port and different rows retain
their original bytes. Unknown tables, aliases, failed exits, diagnostics,
ambiguous names and unavailable storage cannot authorize a new summary.

The new route is restricted to the existing explicit Linux Bash captured-shell
admission (separate sockets and `/dev/null` stdin). The internal document
selection flag is passed to the relay only, never to the producer. Existing
foreground, pure filter, and non-opted-in shell routes are unchanged. The new
route returns native bytes when the full view, including a verified raw receipt,
does not save at least 70% in bytes. The byte gate is not an arbitrary-input
70% token claim. On this fixed cohort the installed proof separately requires
70% local token savings for each admitted output and the weighted total,
counting refusals at zero savings. Uses the exact historical tokenizer for
measurement only; no new runtime tokenizer dependency.

## Reproduction

[Prior artifact 16461059418](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48659487376/artifacts/16461059418), ZIP SHA-256
`28ce9ebac69b44a66dbd46b66b2bdc4fc83d0eabf7042e1d4043552c4f3ffde3`.
The installed replay verifies its original stream hashes and exact packed
historical tokenizer. It executes one controlled replay producer per observation
through the candidate package, independently verifies every visible field and
native row, and checks the real recall. It does not rerun the daemon. The fixed
five-workload result includes two native refusals; the two original bypass
controls are reported separately. Additional failure, stderr, unknown output,
and storage refusal controls remain native. Two source mutants (field equality
and contiguous step) are killed and restored. The established legacy Docker
shell and terminal tests remain unchanged and run separately.

Local full-display replay: 9,290 -> 2,249 tokens (75.79% less), including native
refusals, and 25,385 -> 6,449 bytes (74.59% less). Actual recall IDs vary; exact
head CI reports its own measured counts. No live inference was conducted.
The real same-invocation native observer, cancellation/storage-owner audit,
independent promotion review and economic utility of this changed presentation
remain separate gates. This is a bounded draft, not release acceptance.
