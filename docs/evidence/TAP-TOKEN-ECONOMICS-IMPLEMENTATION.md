# TAP token economics: product qualification

This candidate implements the [frozen investigation brief](https://github.com/gustavomhss/HuGR-Lean/blob/11915286f30f4043f609a5238d962a17cd5568c2/docs/plans/TAP-TOKEN-ECONOMICS.md).
This section preserves the original proposed-source investigation on the 0.10.2 baseline. The bounded guard subsequently shipped in [0.11.0](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.11.0); [publication identity](../DISTRIBUTION.md#published-0110--artifact-identity). The research harness, packages and model receipts are maintained on a
separate research branch; no inference code is included in the shipped package.

## Reconciliation before implementation

The product base is `9cf600113cab9a8693077e5eb8a35202c3bd0716`.
The census examined open and closed PRs, their research branches, the later
delivery history, and CI evidence. Across 375 remote refs, every copy of
`src/core/tap-summary.ts` has blob `45a801cb501a78cd89f05e7f54d6a244934590f9`.
There is no diff from the historically studied `fc5f8ef87497d207f5458a29c9f3e93afc1b9744`
to this base in `src/core`, `src/raw`, `fixtures/summarize` or `src/types.ts`.
No already-validated economic fix was found.

| Existing evidence | Disposition |
| --- | --- |
| [#252](https://github.com/gustavomhss/HuGR-Lean/pull/252), [#255](https://github.com/gustavomhss/HuGR-Lean/pull/255) | Reuse functional TAP repair, literal failure spans and installed recovery contracts. |
| [#253](https://github.com/gustavomhss/HuGR-Lean/pull/253) | Retain large-suite byte-reduction evidence as a separate prototype; it contains no model-token validation. |
| [#262](https://github.com/gustavomhss/HuGR-Lean/pull/262) | Recompute the negative model result from the original archive at `20f1208968cfc09f96b6bf7db2b072ff1b1cf26d`. |
| [#264](https://github.com/gustavomhss/HuGR-Lean/pull/264) | Preserve the closed census; other presentations need no new inference. |
| [#268](https://github.com/gustavomhss/HuGR-Lean/pull/268), [#269](https://github.com/gustavomhss/HuGR-Lean/pull/269) | Later test-report/IaC byte reductions do not change TAP or settle this task's token cost. |
| [#270](https://github.com/gustavomhss/HuGR-Lean/pull/270) | Documentation-only investigation and acceptance protocol. |

The historical [CI run](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49034517783)
and [archived receipts](https://github.com/gustavomhss/HuGR-Lean/blob/20f1208968cfc09f96b6bf7db2b072ff1b1cf26d/docs/evidence/model-utility-residual/ci-49034517783-1.zip)
are unchanged. Archive SHA-256 is
`ef1ee65b70a3bdeee6713a54f0f96ec5099a127712e5c7932034a4b0a552c789`.
The real npm 0.10.2 archive has SHA-256
`d1303a0dbcc0c19de2b0f468387de41d1025c5dc3af6f908fb9341c7cdde54ec`;
its 18 core and two raw JavaScript files match the historical study byte for byte.

## Root cause and bounded correction

The old explicit TAP summary accepted any positive displayed byte reduction.
For the five-test capture this removes two silent passing identities for only
280 bytes of net savings: 10,895 original bytes versus 10,615 displayed bytes,
including recovery. Keeping compact pass identities would save only 189 bytes.

In the historical three pairs, the initial input fell by 168 tokens in total,
but Lean requested three generations per task instead of two. Those third
generations alone consumed 26,064 tokens, including 21,924 input tokens.
The extra investigation included the omitted passing tests. Every later request
resends the original task context and accumulated messages/tool results.
The net historical difference is +21,778 tokens (+48.60%): +21,179 input and
+599 output. This accounting supports the mechanism; three pairs do not prove
that omitted names alone caused the extra investigation.

The candidate accepts a complete mixed-failure TAP presentation only when the
net displayed savings are **at least 1,024 UTF-8 bytes and at least 10%**.
Both terms include the real recovery footer. These values already define a
material change for opt-in persistence in `src/opencode/index.ts`; applying them
to TAP admission is a new conservative heuristic, not a measured token bound.
Below either threshold, return the complete original immediately, with
`shell_tap_low_benefit`. There is no storage, invented receipt or generic
head/tail fallback on that path.

The parser and its UTF-16 spans are unchanged. The decision does not depend on
fixture names, test count, failure position, benchmark question or expected
answer. Existing supported noisy suites retain their original presentation.
Native admission, command/process behavior, CLI semantics, other formats and
all-pass processing are unchanged.

## Qualification and reproduction

The original parser tests remain controls. The five-test preservation assertion
now correctly expects an unchanged result. Its former omission/storage checks
remain active on an eligible extension with 100 additional silent successes:
all three original failure blocks and the first passing-test source coordinates
remain literal. The packed smoke also proves full, range and literal recovery
on this actual stored summary, including unavailable/disabled storage fallback.

New qualification covers independent names and failure positions, sparse and
dense failures, 1,000-test mixed output, all-pass/all-fail, nested, skip/TODO,
appended diagnostics, malformed/truncated input, CRLF/Unicode and threshold
boundaries. It records the actual displayed UTF-8 bytes, including recovery.
The installed profile composition is recorded separately from the pure summary
API, because an all-pass report can be reduced by its existing lossless profile.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run structure
npm run typecheck
node --import tsx --test tests/tap-summary.test.ts tests/tap-economics.test.ts tests/summarize-preservation.test.ts tests/json-references.test.ts tests/plugin-summary-composition.test.ts tests/recall-find.test.ts tests/cli-recall-find.test.ts
node scripts/tap-economics-mutation.mjs /tmp/tap-mutation-evidence
npm run build
CANDIDATE_SHA="$(git rev-parse HEAD)" node scripts/tap-economics-package.mjs /tmp/tap-package-evidence /absolute/path/hugr-lean-0.10.2.tgz
```

Use fresh output directories. The package command records its source SHA,
tree, archive digest and npm integrity, then uses that same archive for the
existing installed smoke and new qualification. The Linux product workflow
also runs both complete repository test partitions, with the historical pinned
Node distribution for retained research tests. It makes no model calls.

Mutation probes deliberately drop a failed block, truncate a stored original,
shift a recovered range, normalize CRLF during literal search and bypass the
material-benefit gate. Every probe must fail an assertion; original bytes are
restored in `finally`, then the same tests must pass. Both negative and restored
receipts are retained.

## Model comparison and limits

The separate research evidence must freeze one candidate and compare A original,
B installed npm 0.10.2 and C installed candidate, in ABC/BCA/CAB order, before
any inference. The pinned capture is expected to be byte-identical in A/C;
any observed difference between those arms is model/run variation, not
compression savings. Quality review is blinded before joining usage.

The decision rule remains the briefing's rule, including negative and
inconclusive outcomes. No retries for favorable answers, no universal reduction
target and no causal/population claim follow from three repetitions. The
threshold may retain medium-benefit logs; its purpose is avoiding marginal
information loss. Live accounting, the frozen protocol and the final recommendation
are maintained in the separate [research evidence](https://github.com/gustavomhss/HuGR-Lean/tree/research/tap-token-economics-20261213/docs/evidence/tap-token-economics).

The original implementation stopped for lead review. #271 later merged; #272 remains a partial economic improvement (23,796 candidate vs 23,771 native, 65,872 published control tokens). The 0.11.0 publication is a separate verified record. No new model run or website change accompanies this documentation update.
