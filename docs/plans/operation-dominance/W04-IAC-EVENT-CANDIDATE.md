# W04 — consolidated typed IaC event candidate

Status: CONTRACT_FROZEN. The E3 independent holdout passed the target. This
packet consolidates E1/E2/E3 only, not saved plan or state. Source donors:
internal MIT-licensed research modules at
- b8cd177c7a1f543d282f62579e307f2fe1078535, scripts/dominance/w04-iac-event-codec.mjs
- c700b18d8f48f38ea9d08677586afceb9c88c573, scripts/dominance/w04-e2-iac-event-codec.mjs
- 487f5c5873d7d3d3e82d186fa9f2ff1d69bfa9dd, scripts/dominance/w04-e3-iac-event-codec.mjs

Port a single typed pure codec to src/profiles/iac-plan-events.ts. Share
canonical parsing, exact row construction, version-specific admission,
literal metadata tails, rendering and recovery. Preserve the existing
version markers and first-profitable E1/E2/E3 policy. No semantic grammar
expansion. Bounds: 1 MiB source/view, 4096 records, 256 groups, prior field
bounds, incremental expanded bytes, reject invalid UTF-8 text/invalid
counter. No I/O, dependency or extra provider/model call. The tokenizer
is an injected local count function, not a new dependency. On any refusal
return no proposal; caller retains native output. Do not register this
module, CLI recover route or command admission yet.

Qualification: replay all 32 archived event observations (18 in E2 replay,
6 lifecycle correction, 8 independent E3) using original input hashes,
native exit/status and exact archived view/disposition receipts. Require
18 byte-identical reduced views, 14 unchanged native observations, exact
recovery, unchanged token counts, and no new reduction for controls.
Six saved-plan and four earlier saved-plan oracle documents remain
outside compression scoring. Count actual local o200k_base in CI only.
Run focused tests for version-specific tails, literal unknown canonical
middle events, noncanonical/duplicate-key source, corruption, truncated
output, resource keys and sensitivity/noop, bounds, invalid counters.
Use a mutation probe to verify the recovery digest assertion catches an
altered candidate and restore it before the final checks. Structure,
typecheck, focused tests, build and architecture/ledger checks. This is a
typed offline candidate, not installed/native proof.

Ownership: only the new named candidate file, tests, research replay,
workflow and this packet. No shared registry, dependencies, CLI, wrapper
or existing codec changes. #237 continues to own the shared tokenizer and
native process integration. Existing historical research remains frozen.
Lead review required before native wiring or merge.

## First CI setup correction

Run [48225756613](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48225756613)
stopped at an invalid E3 commit reference (one missing d3 pair); no
compile, contract test or parity result was obtained. The corrected SHA
is the exact donor commit above. Two archived workflows 48225704520 and
48225704546 were triggered by their broad research globs and refused the
new isolated source as designed. Narrow those push paths to their named
frozen capture/study/codec files; retain workflow_dispatch, unchanged
source guards and all archived results. No numeric or preservation gate
changed. The typed candidate and test bytes remain unchanged.


## Completed consolidation

[Run 48225979215](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48225979215)
passed at `250be8f44c0a07568051a03e242237faa2ca494f`. The single typed
candidate is `src/profiles/iac-plan-events.ts`, unregistered. Frozen source
and isolation guards, structure, typecheck, ten focused/architecture-ledger
tests, digest mutation probe (expected failure with digest removed), restored
four focused tests, and build all passed. The original research source and
all shared runtime files/dependencies remain unchanged.

[Artifact 16248195910](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48225979215/artifacts/16248195910),
ZIP SHA-256 independently checked:
`be098fcea5082ec71ae7dc2a2c9fbee1bf438a56f4c96ca7a2148d3845637cd5`.
Local receipt inspection verified 32 distinct observations, exact
original/recovered SHA-256 pairs for the 18 reduced representations and
unchanged token counts for the 14 native observations. The CI executed the
actual original byte recovery, archived-view equality and token parity.

| Gate | Result |
| --- | ---: |
| Archive observations | 32/32 |
| Byte-identical accepted views | 18/18 |
| Unchanged native observations | 14/14 |
| E1 / E2 / E3 views | 10 / 2 / 6 |
| Errors | 0 |
| Focused + architecture-ledger tests | 10/10 |

Disposition: PASS for consolidated typed offline candidate parity. The
independent E3 holdout and earlier source/stream results are preserved;
no new compression claim is made from replay. Runtime admission,
installed process/descriptor/exit behavior, independent model utility,
and shared tokenizer/worker qualification remain outstanding. No CLI
dispatch or registry change, merge, release or published coverage claim.
