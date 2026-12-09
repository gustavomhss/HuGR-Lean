# W03 — bounded inverse qualification packet (research)

Status: CONTRACT_FROZEN. Candidate policy: T3 plus optional T4 definition
factoring with exact T3 fallback. T5 is retained as a research arm, not the
selected candidate. See [third cohort](W03-TEST-REPORTS-THIRD-HOLDOUT.md).
No source code under src, package dependency, runner admission or existing
serialized grammar changes are authorized by this packet.

Implement a separate inverse with the same T3/T4 serialized syntax. Enforce
input/output byte caps, document-wide cumulative work budget, reference/
row/column/sequence count and depth limits. Reserve expansion budget before
materializing strings, arrays, object rows or repeated fields. Charge parsing,
string scanning and generated values; reject invalid definitions, incomplete
columns, altered digest and malformed source. Use existing bounded JSON parser
and exact layout helper. T4 expansion uses the same document budget as T3
recovery. A budget refusal returns no decoded output; no partial publication.
No new runtime dependency, I/O, model or network call.

Fixed qualification policy: at most 1 MiB input and output, 32 MiB cumulative
charged work, 200,000 structural steps; smaller test budgets may prove refusal.
These are explicit conservative logical work/allocation bounds, not a claim
of exact process RSS or native execution deadlines. The existing frozen codecs
and benchmark artifacts are not modified.

Replay every T3 and T4 representation retained in three exact runner cohorts
(including deterministic T4 fallback), with exact original source hashes and
view digests. Require output bytes equal to the original for every prior
reduced case. Preserve native failure/small/no-reduction dispositions; no
regeneration of original producer commands. Run independent budget controls,
wrong digest, truncation and malformed grammar controls. Record per-case
logical work, elapsed time and actual token counts if rescoring is needed.
No re-tuning of the chosen representation; zero token regression expected
because no view bytes change. Verify all results, including any refusals.

The initial packet is only inverse qualification. Encoder planning budget,
full production resource review, latency, tokenizer integration (ongoing
#237), independent model task utility and installed native route are separate
gates. Do not count this as a shipped feature or authorize a merge.


## Bounded inverse result

[Run 48214320240](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48214320240)
passed at `74cfd0dd0c5ae1383ce94cd2e00867e1ae11615a`. The original codecs and
production tree remained unchanged. [Artifact 16242473628](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48214320240/artifacts/16242473628),
ZIP SHA-256 independently verified:
`c9b7f5a70bc907e9941a03bef2e9ca79c6d6c0589a61215e3cf0d63381ce774a`.
A separate ZIP inspection confirmed 78 receipts and matching original/recovered
digests for all 48 recovered representations. No reencoding or new producer
invocation occurred; serialized views and prior token counts remain unchanged.

| Gate / diagnostic | Result |
| --- | ---: |
| Observations (39 original reports x two arms) | 78/78 |
| Exact reduced-view recoveries | 48/48 |
| Native unchanged observations | 30/30 |
| Errors | 0 |
| Maximum charged logical work | 3,546,212 bytes |
| Maximum charged structural steps | 54,589 |
| Exploratory median decode, frozen / bounded | 2.04 / 3.80 ms |
| Exploratory maximum decode, frozen / bounded | 30.28 / 47.46 ms |

Both lower-budget tests refused a valid view without returning source.
Modified digest, truncation and extra output were rejected. The fixed
32 MiB logical work and 200,000 step ceilings remain binding. These
measurements are logical accounting and single-run latency observations,
not exact RSS, a worst-case CPU proof, or a production deadline. The
bounded inverse still needs independent implementation review and a more
complete negative/control corpus; no production security guarantee follows.

Disposition: PASS for archived-view inverse parity and the five explicit
refusal controls. Encoder planning bounds, tokenizer decision, model
utility, representative project coverage, installed native transport and
integration review remain outstanding. No runtime registration, merge or
release. Do not inflate the effective-coverage ledger from this result.
