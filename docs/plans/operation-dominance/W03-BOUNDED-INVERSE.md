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
