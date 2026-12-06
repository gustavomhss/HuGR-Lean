# Louis99 / HuGR-Lean integration map

Read-only GitHub MCP snapshot: 2026-12-06. No branch, PR, repository, credential, or provider mutation was performed. The user's current authorization supersedes the historical AGENTS.md/plan instructions to stop before merge; those instructions are not a new permission blocker.

## Outcome

The correct stable target is `delivery/github-ready` at `0639699d0db929d31ba139e3785dfdab2b0237bf`. The research stack can be consolidated and its evidence merged, but its current production delta must not be merged unchanged while the Kafka candidates remain HOLD: both experimental reducers are registered in the default automatic pipeline on the research branch. A draft PR and documentary HOLD are not runtime gates.

The research tip is 44 commits ahead and one behind delivery. Their merge base is `29b7d343b2a5c68e615390ca90186220becadd2c`. Delivery's additional commit is the already merged curl JSON feature, PR #191. Preserve that code; do not replace delivery with the research branch or restore the whole source tree from its older base.

Sources: [repository](https://github.com/gustavomhss/HuGR-Lean), [live delivery](https://github.com/gustavomhss/HuGR-Lean/tree/delivery/github-ready), [delivery curl commit](https://github.com/gustavomhss/HuGR-Lean/commit/0639699d0db929d31ba139e3785dfdab2b0237bf).

## Exact stack and existing CI

All seven PRs are open, draft, and currently reported mergeable. All seven have zero formal GitHub review submissions. #200 also has zero inline review threads. Documentary House/Lamport reviews are agent evidence, not formal GitHub approvals.

| PR | Head branch and exact SHA | Base branch | Latest exact-head run, all successful |
|---|---|---|---|
| [#200](https://github.com/gustavomhss/HuGR-Lean/pull/200) | `codex/lean-codemode-followup-20261206` — `3b7c46bc3e785dbf5f3c92fb23ed390a6f41cfe3` | `codex/lean-codemode-comparison-20261206` | [47703279180](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47703279180), Code Mode follow-up qualification |
| [#199](https://github.com/gustavomhss/HuGR-Lean/pull/199) | `codex/lean-codemode-comparison-20261206` — `18649abdc95f48699a93992ac6063afa7f4ac5b2` | `codex/lean-local-groups-feasibility-20261206` | [47681887835](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47681887835), official replay |
| [#198](https://github.com/gustavomhss/HuGR-Lean/pull/198) | `codex/lean-local-groups-feasibility-20261206` — `4d915bc60066dc8d6263b2a374050160d0b79b1c` | `codex/lean-readable-results-20261206` | [47668243361](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47668243361), offline groups |
| [#197](https://github.com/gustavomhss/HuGR-Lean/pull/197) | `codex/lean-readable-results-20261206` — `262990886dfb76af0cd98271ba06fdf685835ba1` | `codex/lean-openrouter-utility` | [47612895097](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47612895097), utility replay |
| [#196](https://github.com/gustavomhss/HuGR-Lean/pull/196) | `codex/lean-openrouter-utility` — `0a0b8ff45b1b54b6e97466b77575dacc79aa1ca3` | `codex/lean-utility-access-review` | [47575308497](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47575308497), utility replay |
| [#194](https://github.com/gustavomhss/HuGR-Lean/pull/194) | `codex/lean-utility-access-review` — `434653ed9cb47e69fd2fbac1f64bfd3525fa89cb` | `codex/lean-observed-output` | [47556862665](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47556862665), utility replay |
| [#192](https://github.com/gustavomhss/HuGR-Lean/pull/192) | `codex/lean-observed-output` — `3e9dc5ef99213efc9616e58ea1674d3b85b990d4` | `delivery/github-ready` | [47535084432](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47535084432), full verify CI155 |

GitHub PR metadata for #192 still records its original base SHA `29b7d343…`; the branch endpoint is the authority for delivery's current `0639699d…` tip.

## Product and research boundaries

1. #192 adds `src/profiles/auto-kafka-search.ts`, `auto-kafka-copy.ts`, and two imports/two entries in `src/core/automatic-registry.ts`. `filterAutomatic` defaults to this registry. Delivery's live registry has only auto-cli, auto-files, auto-snapshot, auto-cdp, and auto-json. There is no extra experimental gate for Kafka.
2. #192 also adds bounded nested MCP argument snapshots/revalidation in `src/opencode/automatic-mcp.ts`, and modifies shared rendering. These are real product changes even if the Kafka entries are subsequently removed.
3. #196 and #197 revise Kafka search notation and `src/core/structured-render.ts`; #197 establishes the experimental `src` tree `78ee9ba04ac329c27ca20937eb1373f949d84be1` used through #200.
4. #198 is an offline contiguous-group prototype under research scripts/fixtures. It did not add another production reducer. #199/#200 add research tooling, workflow changes and immutable evidence, not product source changes.
5. W1 Kafka search and W3 copy remain unpromoted. W2 bounded events is HOLD because the producer boundary is incomplete; no new event reducer was implemented. Existing auto-cdp on delivery must not be confused with that proposed bounded-events work.
6. Protocol 10 is closed at HOLD: Lean saves 29.108% total tokens but only 24/32 critical judgments pass. Its original prompts, decisions, results, seals and reviewed source remain historical facts. A new diagnostic must not silently revise those judgments or turn its evidence merge into feature promotion.

Primary source: [delivery registry](https://github.com/gustavomhss/HuGR-Lean/blob/0639699d0db929d31ba139e3785dfdab2b0237bf/src/core/automatic-registry.ts), [research registry](https://github.com/gustavomhss/HuGR-Lean/blob/3b7c46bc3e785dbf5f3c92fb23ed390a6f41cfe3/src/core/automatic-registry.ts), [frozen source plan](https://github.com/gustavomhss/HuGR-Lean/blob/3b7c46bc3e785dbf5f3c92fb23ed390a6f41cfe3/docs/plans/observed-output/CODEMODE-COMPARISON-PLAN.md).

## Recommended authorized integration

Finish the new diagnostic with a separate immutable protocol/budget/results package and its own review, keeping Protocol 10 closed. Then consolidate the stack from newest child toward oldest parent: #200 into #199's head, #199 into #198's head, #198 into #197's head, #197 into #196's head, #196 into #194's head, and #194 into #192's head. Use merge commits to preserve published SHA ancestry; re-read each moving head and pass an exact head lease. Mark ready only after its concrete integrated content is reviewed and qualified. Existing current SHA checks are historical after each merge.

Before the final #192-to-delivery merge, prepare an explicit integration delta. Preferred minimum-risk delivery is research/evidence integration with delivery behavior preserved and the experimental implementation retained only in a pinned research snapshot. If retaining experimental source files in the normal package instead, remove their default registry entries and give research-only tests an explicit reducer list; no new public option is needed because `filterAutomatic(..., {reducers})` and hook `automaticFilter` dependency injection already exist. Verify default public/core/plugin calls never select either experimental reducer. Keep all frozen bundles using their original candidate build; do not regenerate old bundles using the gated delivery build.

Removing registry entries alone will require prospective adjustment to current integration expectations: `tests/observed-output-corpus.test.ts` uses the default registry; the Kafka raw-save block in `tests/automatic-plugin.test.ts` expects native copy compaction. Most dedicated Kafka parser/oracle tests already inject explicit reducers. Historical native/resource qualification also assumes candidate activation, so execute that historical proof from its exact pinned research source, with a separately named current-delivery qualification. This preserves the old evidence rather than weakening its pins.

Do not merge unrelated open PRs #193 (Actions matrix logs, head `57b2bd49df60f4ca95a15bb154a2664c600462c3`), #195 (kubectl, `365a20b98fe5f394f4e025e73649f79ab3734789`), #188 (Omni Windows pilot, `659c97e3ec381a02ab66825e1763041080ada3c2`), or #168 (shell capture, `d35cea6f27f4cbd6327080c930bdb17a810bdc16`). Their activity is outside this stack.

## Actual gates and remaining blockers

- Repository defaults permit merge, squash and rebase; auto-merge is disabled. Delivery reports `protected: false`, protection disabled and no required status contexts. Every stack branch in the listing is unprotected. Repository rulesets response is `[]`. The detailed protection endpoint returned 403 because the integration lacks that administration scope; this is an observation limitation, not evidence of a hidden gate. No bypass is required or suggested.
- General `.github/workflows/ci.yml` runs only on `workflow_dispatch` with `candidate_sha`, and its identity script requires candidate, checkout, GitHub and workflow SHA to match. No automatic general PR/push check exists. A new final integration requires explicit exact-candidate full CI: Linux/macOS/Windows tests and applicable build/typecheck/structure/package/preservation/native delivery proofs. No exact-head run was returned for current delivery `0639699d…`; do not describe it as newly qualified merely because its source PR was merged.
- The four research workflows trigger only on their named research branches (or manual dispatch), and pin `HEAD:src` to `78ee9ba…`. Protocol 10 additionally requires every historical parent file to remain unchanged. They will not automatically validate a delivery merge, and their source-tree predicates intentionally fail against delivery's additional curl feature or any new gate. Do not rewrite historical assertions to create a misleading green check. Add prospective integration qualification and retain/replay the historical proof at its published commit as a distinct job if needed.
- The material blockers are runtime isolation of the HOLD reducers, preservation of delivery PR191, concrete review of the final integration delta, and successful exact-target CI. There is no user-permission blocker under the latest authorization. No tag/npm release is part of an evidence merge unless separately within the user's release scope.

Sources: [general candidate verifier](https://github.com/gustavomhss/HuGR-Lean/blob/3b7c46bc3e785dbf5f3c92fb23ed390a6f41cfe3/scripts/ci-candidate.mjs), [follow-up workflow](https://github.com/gustavomhss/HuGR-Lean/blob/3b7c46bc3e785dbf5f3c92fb23ed390a6f41cfe3/.github/workflows/codemode-followup.yml), [historical-source guard](https://github.com/gustavomhss/HuGR-Lean/blob/3b7c46bc3e785dbf5f3c92fb23ed390a6f41cfe3/scripts/observed-output/codemode-followup-qualification.mjs).
