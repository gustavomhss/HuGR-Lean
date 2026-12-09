# W00 — Foundation: source-pinned competitive inventory and first capture pilot

Status: INVENTORIED (partial operation matrix); W00 is not PASS.
Roadmap: [Operation Dominance v1.0](../OPERATION-DOMINANCE.md).
Delivery baseline: `624da70d48e601b9e602790db987ecf7e57284d3` / v0.8.0.
Roadmap prerequisite: [#238](https://github.com/gustavomhss/HuGR-Lean/pull/238).

## 1. Fixed comparison sources

| Product | Release | Commit | Evidence |
| --- | --- | --- | --- |
| HuGR Lean | 0.8.0 | `624da70d48e601b9e602790db987ecf7e57284d3` | [release](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.8.0), [feature ledger](../../FEATURES.md), [coverage](../../COVERAGE.md), [native contract](../../NATIVE-PROCESS-CONTRACT.md) |
| RTK | 1.3.0 | `b3693b49c56ce2bf8d6529600a8a586345a6f226` | [feature reference](https://github.com/rtk-ai/rtk/blob/b3693b49c56ce2bf8d6529600a8a586345a6f226/docs/usage/FEATURES.md), [filters](https://github.com/rtk-ai/rtk/tree/b3693b49c56ce2bf8d6529600a8a586345a6f226/src/filters), [command modules](https://github.com/rtk-ai/rtk/tree/b3693b49c56ce2bf8d6529600a8a586345a6f226/src/cmds) |
| LeanCTX | 3.12.16 | `2255088a9c2663d51b2febad9f664b54a19e6718` | [dispatch table](https://github.com/yvgude/lean-ctx/blob/2255088a9c2663d51b2febad9f664b54a19e6718/rust/crates/lean-ctx-patterns/src/lib.rs), [Git dispatch](https://github.com/yvgude/lean-ctx/blob/2255088a9c2663d51b2febad9f664b54a19e6718/rust/crates/lean-ctx-patterns/src/git/mod.rs), [daily use](https://github.com/yvgude/lean-ctx/blob/2255088a9c2663d51b2febad9f664b54a19e6718/docs/reference/02-daily-use.md) |

Source inspection is not installed-package qualification. A documented filter or
dispatch entry is only a candidate for empirical comparison. A missing entry in
this inventory does not prove absence; inspect subcommands and custom filters.
No donor code is copied. No competitor setup is installed in a user's environment.

Machine-readable seed: [W00-OPERATIONS.json](W00-OPERATIONS.json).
Rows are meaningful operation IDs; variants and routes remain separate.
The first seed deliberately prioritizes W02/W03/W04. Expand the matrix to all
waves using source evidence and actual reachable routes before W00 closes.

## 2. Preliminary gaps

| Packet | Owner slot (not yet assigned to a person/agent) | Primary gap | Ordering |
| --- | --- | --- | --- |
| W02-A | vcs-patch | Git diff/show patch records, hunk and path factoring | P0 candidate |
| W02-B | vcs-history | Git log, show metadata, blame, branch/worktree/stash listings | P0 candidate |
| W02-C | search | rg variants, grep/git grep, file-find results | P0 candidate |
| W02-D | filesystem | ls/tree/find/stat and file inventory reports | P0 candidate |
| W02-E | github | PR/issue/run/API views beyond the existing matrix-log lane | P0 candidate |
| W03-A | build-test | Jest/Vitest/Playwright and existing identity-only families | P0 candidate |
| W03-B | ecosystems | .NET/JVM, C/C++, dependency graphs and package reports | P0 candidate |
| W04-A | containers | Docker/Turbo promotion (#237), Kubernetes non-Pod-JSON routes | P0 candidate |
| W04-B | infra | CI beyond GH, Terraform/OpenTofu, Helm, cloud read reports | P0 candidate |
| W05/W06 | data-observation | SQL/JSON/tabular reports and structured logs | P1 candidate |
| W07 | native-boundary | Generic capture and actual model-visible route proof | Transversal |
| W08 | streams-browser | Existing bounded snapshots; streaming contract before implementation | P2 candidate |

Priority is provisional until measured. No claim that any listed operation is
high volume across real sessions is made from documentation alone. Do not
change the roadmap ordering; reprioritize within its waves using receipts.

## 3. First pilot: observed volume, not compression

Capture exact native stdout/stderr once for a frozen, read-only command corpus in
four public, pinned repositories. The initial pilot is a lower-cost selection
study for Git and search, not a matched competitor test or a real-session trace.

| Repo | Pin |
| --- | --- |
| gustavomhss/HuGR-Lean | 624da70d48e601b9e602790db987ecf7e57284d3 |
| BurntSushi/ripgrep | 3e85c6c148fdce38a99ceeb9d2780dc7b03b4a4f |
| pallets/flask | 49943b5a94413a530761350f04e896f76e8d620e |
| vitejs/vite | e6dcf986d63006cf31fdaa3dc31fdfa4237f11b6 |

No repository code executes. Git only, literal argv, clean detached checkouts,
no external credentials. Disable external diff, textconv, pager and color where
applicable by explicit test invocation/configuration. Those are corpus choices,
not production command rewrites. Preserve nonzero observations and empty output
as measured data; execution errors/truncation must be explicit failures.
Record original bytes SHA-256, stdout/stderr token counts, native exit/signal,
runtime versions and invocation identities. UTF-8 decoding must be exact before
tokenization. Include every planned case, not just large ones. Use the same
o200k_base version as the performance-ledger campaign. Do not call any provider.

The capture script and a scoped Linux workflow are development evidence tooling,
not runtime code. Retain metadata and hashes, not arbitrary raw source text in
the public artifact. This pilot does not establish frequency weights: every
command is sampled deliberately, not according to user session prevalence.
Its measured output-volume order is a triage signal only.

## 4. W02 first packet contract (candidate; not implementation authorization until lead review)

W02-A: Git patch representation.

- Scope: complete successful, bounded text observations from explicitly
  qualified Git diff/show forms. No new native activation mechanism; actual
  route proof is independent of pure reducer tests.
- Preserve patch record identities, paths, modes, renames/copies, hunk header
  offsets and counts, prefix/line signs, exact added/deleted/context content,
  missing-newline markers, commit association and ordering. Native bytes must
  be retrievable for every qualified native replacement.
- Unknown external-diff/textconv, binary, color/control-sequence ambiguity,
  incomplete/failed captures and machine-consumer destinations remain native.
  Do not treat research request/context packing as evidence for a patch reducer.
- Reuse existing pure span/codec seams and raw recovery. Reconcile with
  existing Git research before assigning new source paths. Freeze grammar,
  independent oracle, captures, variants and negative controls before code.
- Test large multi-file patches, repeated metadata, same-looking source lines,
  mode-only changes, renames/copies, literal unusual path characters,
  empty output and malformed/truncated observations. No stripping source
  content simply to satisfy the token budget.
- Floor 40%, target 70–90% for predeclared compressible cohorts. All refusals
  count in the broader metric. If a cohort cannot meet the floor without
  compromising source evidence, HOLD and record the blocker.

This candidate is intentionally narrow. W02-B through W02-E need their own
contracts and exclusive path ownership. Shared codec changes require lead
review before parallel code packets. Continue consuming #236 performance
ledger and #237 structural promotion instead of duplicating them.

## 5. Remaining W00 gates

| Gate | Status |
| --- | --- |
| Pin product and competitor source versions | PASS |
| Seed source-inspected operation matrix | INVENTORIED |
| Complete operation/route and variant matrix across all waves | NOT_STARTED |
| Freeze first native-volume pilot corpus | CONTRACT_FROZEN |
| Run pilot and review receipts | VALIDATING only after CI actually starts |
| Representative session-frequency corpus / weighting | NOT_STARTED |
| Matched installed competitor runs and independent correctness oracles | NOT_STARTED |
| Assign disjoint implementation owners and freeze shared seams | NOT_STARTED |
| W00 overall | INVENTORIED, not PASS |

Keep this as a living execution record. Do not edit the frozen roadmap gates.
