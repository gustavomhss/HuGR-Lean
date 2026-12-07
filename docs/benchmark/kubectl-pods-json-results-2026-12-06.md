# Native pod JSON: first-exposure results, 2026-12-06

**K3 did not pass. No inference or activation followed.** The explicit structured
input resolves the earlier source-boundary issue in the supported JSON grammar,
and all four originals were recovered byte for byte. The complete first views
still miss the 40% minimum token-reduction floor. The user clarified that the
product target is 70–90%; the floor is not the target. Byte savings do not
substitute for either token criterion.

The user approved switching to `kubectl get pods ... -o json` after reviewing the
limitations of describe text. `kubectl describe pods` remains native. No command
rewrite, implicit Event request, process hook or adapter was added.

## Frozen implementation and observation

- First published frozen JSON view/codec/CLI: `28c000efeb7c57dce44fe43e14ba00eca92c7fd2`.
- Frozen tree: `a12e74113fec560c428e8355622dd5ee27d9d652`.
- Capture candidate: `5686d4c543780e6c595ca31f6078f84d0b4c16ea`.
- [Native JSON capture CI](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47723487626): both clients passed.
- [Protocol](kubectl-pods-json-protocol.md) and [machine-readable measurements](kubectl-pods-json-first-exposure-2026-12-06.json).

The implementation agent first froze its pure modules in local commit
`3cf8775db87fb817aec1adc6963083ca254b58ae`, without opening the reserved workload
or captures. An independent review then found a generic instruction mismatch:
relative pointers need a pod prefix while `/items/...` pointers are already
absolute. That header was corrected before any reserved-case view evaluation
and before publication of `28c000e`. The pure implementation has not been tuned
after these measurements. The now-exposed case is regression data for any
future redesign, not an unseen holdout again.

The development case, cart, has 12 observed replicas, one ReplicaSet and two
regular containers per pod. The reserved fulfillment case has 14 observed pods
across two ReplicaSets, three regular containers and two init containers per
pod, an escaped multiline environment value, and an older warning on a now-ready
pod. Each case contains one current image-pull failure and one running-but-unready
container. Actual status comes from the very JSON snapshot being measured;
setup intent and later snapshots cannot override it.

## Complete first-view token counts

Every count includes the original-data reconstruction material and this actual
installed command:

```sh
hugr-lean recover kubectl-pods-json < view.txt
```

Tokenizer: `@dqbd/tiktoken` 1.0.22, `o200k_base`. These are reproducible benchmark
token counts, not provider-billed Nemotron token counts. No provider request was
made.

| kubectl | Case | Native tokens | Complete view | Reduction | At least 40% |
| --- | --- | ---: | ---: | ---: | --- |
| v1.32.2 | cart | 24,283 | 15,882 | 34.5962% | No |
| v1.32.2 | fulfillment | 50,141 | 35,982 | 28.2384% | No |
| v1.37.0 | cart | 27,389 | 16,777 | 38.7455% | No |
| v1.37.0 | fulfillment | 56,491 | 37,716 | 33.2354% | No |

The warning-only alternative was captured as `kubectl events -n CASE --types=Warning`.
It has its own bytes/tokens below. Its answer quality and timing were not tested
because the mandatory first-view token gate already failed. Warnings alone
cannot establish current pod readiness.

| kubectl | Case | Original bytes | View bytes | Byte reduction | Warning tokens |
| --- | --- | ---: | ---: | ---: | ---: |
| v1.32.2 | cart | 133,941 | 43,494 | 67.5275% | 278 |
| v1.32.2 | fulfillment | 265,783 | 101,442 | 61.8328% | 339 |
| v1.37.0 | cart | 156,711 | 46,809 | 70.1304% | 284 |
| v1.37.0 | fulfillment | 313,611 | 107,113 | 65.8453% | 304 |

### Where the remaining tokens go

These are diagnostic counts of the two contiguous sections; acceptance always
uses the complete serialized view above. In the 1.37.0 cart view, the index uses
5,996 tokens and reconstruction data 10,781. Fulfillment uses 16,888 and 20,828.
The index names source witnesses repeatedly, while the complete exact-recovery
representation also retains the source information. Removing indentation saves
many bytes but fewer tokens. This explains the observed miss without claiming
that a future, smaller index has already been measured.

## Literal source examples

The following examples are from the first 1.37.0 capture only. Different native
runs have different pod identities and clocks. Each value was checked against
the exact AST node selected by its JSON pointer, its UTF-16 span, its original
line and the pod/container name. An equal `false` from another pod cannot serve
as a witness.

| Pod | Container | Original line | Literal JSON source |
| --- | --- | ---: | --- |
| `cart-78d48cc486-4bknl` | `api` | 236 | `"reason": "ImagePullBackOff"` |
| `cart-78d48cc486-4bknl` | `api` | 222 | `"ready": false,` |
| `cart-78d48cc486-7c4hb` | `api` | 529 | `"ready": false,` |
| `fulfillment-7858cf8f7c-cg27b` | `coordinator` | 352 | `"reason": "ErrImagePull"` |
| `fulfillment-7858cf8f7c-lrdmr` | `coordinator` | 839 | `"ready": false,` |

The first image-pull reason is at
`/items/0/status/containerStatuses/0/state/waiting/reason` in cart. The fulfillment
reason is at `/items/0/status/containerStatuses/1/state/waiting/reason`: its
coordinator is spec container index 0 but status index 1. Matching by name,
instead of array position, preserves the actual owner. The readiness-failure
pods have current `running` state and readiness false; the view does not invent
a missing reason or obtain an Event to explain it.

As an equality example, cart's `api` imagePullPolicy is the exact literal
`"IfNotPresent"` in all 12 members of G1. Its first witness is line 39,
`/items/0/spec/containers/0/imagePullPolicy`, in `cart-78d48cc486-4bknl`. The
configuration appears once for that group, with all 12 source witnesses retained.
Fulfillment groups the new two-pod ReplicaSet separately from the 12 older pods;
its equality claims are checked within each group. The complete evidence files
record 573 witnesses/25 shared fields for cart and 1,381 witnesses/89 shared
fields across the two fulfillment groups.

**Events are unavailable in every pod-JSON view.** A separate warning listing
never supplies implicit event evidence to this view.

## Exact recovery and preservation

The readable reference format preserves JSON tokens, order, unknown fields,
escapes and numeric spelling. It factors only a layout whose reconstruction
matches every original byte: compact JSON or indentation of two/four spaces or
a tab; LF/CRLF and optional final newline. Unsupported layouts remain native.
Input/original size is bounded at 1 MiB, with a bounded 4 MiB total expansion
budget. The decoder checks size, SHA-256 and deterministic regeneration of the
whole visible index before publishing anything.

Each of the four measurement decoders was a separate process receiving only the
view on stdin. A second independent review built and packed the exact published
candidate in a clean detached worktree, installed it without development
dependencies, and repeated all four decodes for both LF and CRLF view transport:
eight independent processes, eight byte-exact results. The decoder restores the
original's line endings independently from the view's transport.

Local package SHA-256 for that independent proof:
`3d611e91b4ef217605987b4b5e2b34c4ea608499a33eb85ccf82c1886ff19315`.
This is a local proof artifact, not the final hosted package hash.

Codec v1 is tied to its deterministic presentation. Future display changes must
preserve decoding of this version or introduce a new format version.

## K1–K6 disposition

| Criterion | Outcome and limit |
| --- | --- |
| K1: identity/admission | NOT_RUN for activation. Real clients produced the recorded literal JSON commands; no kubectl hook or shim was enabled. |
| K2: replica evidence | PASS within the pure supported JSON prototype and four captured observations. Literal ownership, status/name association, source spans and all-member equality were checked. Installed route acceptance remains pending. |
| K3: measured value | FAIL: all four complete views miss 40%. Model correctness/time and practical-alternate answer trials are NOT_RUN. Model requests: zero. |
| K4: recoverability | PASS for pure codec and independently clean-installed recovery command. All four originals recover exactly; LF/CRLF transport gives eight independent installed decodes. Native capture/activation recovery remains pending. |
| K5: process safety | NOT_RUN for the new route: activation did not proceed, so no new pipes/redirection/signal/exit/SIGKILL claim. |
| K6: one activation, terminal/harness | NOT_RUN. Packed decoder proof is not native shell/harness activation proof. |

Pure build plus internal recovery was measured eleven times per observation.
The initial call is retained, as are all warm samples. Worst observed times were
72.40 ms and 133.23 ms for 1.32.2 cart/fulfillment, and 91.83 ms and 122.57 ms for
1.37.0. These timings exclude native command execution and module/process startup.
They do not establish a faster model answer.

## Validation and immutable inputs

Local integration passed 19 focused TypeScript tests, full typecheck and build.
The offline benchmark controls passed 18 judge tests, seven timing/request tests
and three exact-witness tests. Independent review found no remaining concrete
K2/K4 defect after the generic header correction. Preservation mutations removed
the codec digest check, the CLI decoder and the exact pointer-to-span guard in
separate worktrees; each was detected, then the original bytes and green tests
were restored.

The native JSON workflow now repeats evidence/size measurements and a clean
installed decoder check on its own exact SHA. Negative token outcomes remain
in artifacts: a green verification job does not change K3 to PASS. The PR records
the final implementation SHA, hosted run links, candidate identity and package
hashes after completion. The independent Actions expansion is unchanged. No
merge, tag or release is part of this delivery.

| kubectl | Case | Original SHA-256 | Complete-view SHA-256 |
| --- | --- | --- | --- |
| v1.32.2 | cart | `f9264b72364b3f5eb95a9629537cf782460552cfe71babe36d1410a1d7e93ab6` | `6148bf9bb24525afcebd4cfcb7d7e56c1d200890468a8c7c52f1d5822ac27a57` |
| v1.32.2 | fulfillment | `c5ca8f7cc69b309aa781a94c1ee5c10b3e4f016dfa6c8e6170703ef6023237bc` | `4552a918e4499d9e00f4e3a33811ff81f195ac1fc028a9e655704e49420f2119` |
| v1.37.0 | cart | `f9b880bcf6a0e1588a7f3d751802565cf8601992bf00f7117a7460429bfdb7a6` | `a76b4ff05715e73428b69896c3b7aeaadaf39924db7b098ef96e34c3f31ffcd8` |
| v1.37.0 | fulfillment | `c23dcfe5c4281069fb4473cabfcc62e684522e0959c575d488bf38865bf85c9f` | `17dee789f3bdba0f5e6254c93d8aa4d586380ca3dc961fe3a989d35dd8fedf82` |

First capture artifacts, independently downloaded and rehashed:

- [1.32.2 artifact 16019280332](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47723487626/artifacts/16019280332): 90,989 bytes; SHA-256 `e3a2d38db032acde73c2b12d2a92ac43b22630312499ca23c34e713487b2b993`.
- [1.37.0 artifact 16018775657](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47723487626/artifacts/16018775657): 92,775 bytes; SHA-256 `ec44b79de7f9274f3f6933520cf6abe278372b45fe606d18eb5f4bf92e8976cb`.

The original [describe benchmark](kubectl-pod-describe.md), including omitted,
explicit-true and explicit-false Events modes on both clients, remains historical
research and regression coverage. It does not qualify this new JSON first view.

## Product target: 70–90%, with 40% as the floor

The user's target clarification does not change any measured input or result.
The complete first view still includes evidence, the real recovery instruction
and all original-data reconstruction material. The current prototype reaches
neither the 40% admission floor nor the 70–90% product target.

The following is arithmetic on the already observed first-exposure counts,
not a redesigned view or a new experiment. Token ceilings use integer floors
of native tokens multiplied by 30/100 and 10/100.

| kubectl | Case | Complete view | Ceiling for 70% | Ceiling for 90% | Current reconstruction alone | Maximum reduction with reconstruction unchanged and no index |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| v1.32.2 | cart | 15,882 | 7,284 | 2,428 | 9,978 | 58.9095% |
| v1.32.2 | fulfillment | 35,982 | 15,042 | 5,014 | 19,109 | 61.8895% |
| v1.37.0 | cart | 16,777 | 8,216 | 2,738 | 10,781 | 60.6375% |
| v1.37.0 | fulfillment | 37,716 | 16,947 | 5,649 | 20,828 | 63.1304% |

Even removing the entire evidence index would not reach 70% in any case while
keeping the current reconstruction representation. An index-free output would
also fail the required comparison experience. Therefore, reducing repeated
witness text alone cannot meet the product target: a future design must also
reduce the reversible representation, while retaining exact source ownership
and byte recovery. The [machine-readable budget](kubectl-pods-json-target-budget-2026-12-06.json)
records the original/view hashes, the measured section counts and the integer
ceilings. These inputs are now regression data. Any redesign needs its own
measurements, answer-quality/time proof and a new reserved workload before it
can support a new K3 claim. No activation or model call follows this arithmetic.
