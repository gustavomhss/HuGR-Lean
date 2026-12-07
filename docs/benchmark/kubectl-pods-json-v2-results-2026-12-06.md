# V2 feasibility: the complete view reaches the 70–90% target

**The complete v2 views measured 74.7951–77.2707% fewer tokens on the four
previously exposed native observations, with exact recovery.** This establishes
feasibility for these workloads. It is not a new unseen-workload or model
correctness/time qualification; K3 remains NOT_QUALIFIED and activation is off.

The first compiling v2 implementation was published as
`595ace51791d928cd7a85b20c7593ccfdb11e715`, tree
`cdc99881816668912177d2948a3bdef153cd27b6`. The measurements below used that exact
clean checkout and the original capture artifacts from the earlier campaign.
Those workload designs are development/regression data now, including the
previously reserved fulfillment case. No model request was made.

## Full-view tokens, including self-contained recovery

Tokenizer: `@dqbd/tiktoken` 1.0.22 / `o200k_base`. The counted view includes all
printed evidence, source maps, literal definitions, shared structures, deltas,
reconstruction data and the real installed recovery instruction.

| kubectl | Case | Native | V1 view | V2 complete view | V2 reduction |
| --- | --- | ---: | ---: | ---: | ---: |
| 1.32.2 | cart | 24,283 | 15,882 | 6,100 | 74.8795% |
| 1.32.2 | fulfillment | 50,141 | 35,982 | 12,638 | 74.7951% |
| 1.37.0 | cart | 27,389 | 16,777 | 6,265 | 77.1259% |
| 1.37.0 | fulfillment | 56,491 | 37,716 | 12,840 | 77.2707% |

V1's negative results are retained in the [original report](kubectl-pods-json-results-2026-12-06.md).
The 40% floor has not been redefined as the target. These v2 observations exceed
70%; they do not establish 90% on every input or arbitrary pod outputs.

## Why the new representation helps

V1 shared only exactly equal subtrees. V2 also shares a structural base and
records explicit replacement values for each instance. Repeated replacement
positions can share a column definition. All literals remain readable; there
is no opaque compressed blob and no external receipt.

The comparison declares pod identities and source paths once, then uses source
line bases, explicit offsets and ordered value vectors. Long literal values
can reference the same readable definition in the recovery data. This avoids
duplicating them in the comparison and reconstruction sections. No required
reason, readiness, restart, state, termination, timestamp or digest leaf was
removed to achieve the counts.

Container identity is still matched by name, with independent spec/status paths.
The initial fulfillment image-pull witness remains the coordinator's original
`"ErrImagePull"` at line 352 under status container index 1, even though its spec
container index is 0. The other failing coordinator remains running with
`ready: false` at line 839. Events remain unavailable. Configurations are called
shared only when every observed group member has the same original literal.

## Recovery and validation

The separate decoder received only the serialized complete view via stdin for
each original, with both LF and CRLF view transport: eight exact recoveries.
The wrapper validates the full original SHA/size and regenerates the visible
index before publishing any stdout.

Local integration passed 46 focused TypeScript tests, full typecheck, build,
structure and three independent inventory/grouping controls. The index tests
also interpret the printed view to check every required status leaf, source
line, path, vector and declared equality, rather than accepting sideband
evidence alone.

Adversarial review found a real mixed-object/array pointer bug: object key
`"01"` could be treated as array index 1 for an absence check. The index now
requires canonical safe array indices. Preservation mutations removed the
SHA guard, a displayed restart field and the canonical-index guard; each was
detected and the exact source was restored.

## Initial CI provenance failure retained

The first v2 JSON CI run
[47736169212](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47736169212)
measured all four fresh regression captures above 70%, but both jobs failed
the subsequent clean-working-tree assertion. The recorded candidate SHA was
correct and `workingTreeDirty` was true. Clean-installed recovery was skipped
after that assertion, so this run is not an accepted installed proof.

The offline Python judge controls reproducibly created an untracked
`scripts/__pycache__/...pyc` file in an otherwise clean checkout. Running the
same controls with `PYTHONDONTWRITEBYTECODE=1` left it clean. The follow-up sets
that environment value for the JSON job and keeps the strict provenance
assertion. It also includes changes to the JSON workflow in the existing
exact-candidate verification dispatcher's path filter. No guard is relaxed,
no failed run is erased, and the v2 codec/index are unchanged by that fix.

The PR records the final exact-SHA CI, clean-installed package hash and native
capture artifacts after completion. Follow the [v2 protocol](kubectl-pods-json-v2-feasibility.md)
before any new reserved-workload disclosure or model campaign. One-activation
terminal/harness proof and collector-SIGKILL preservation remain pending.
No activation, merge, tag or release is part of this feasibility delivery.
