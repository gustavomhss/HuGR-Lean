# W04 J2 — structural factoring of the exact J1 view

Status: frozen development experiment. Use the original archived state/saved
plan captures and J1 representations from artifacts 16243473369 and 16244846549.
20 planned observations (12 initial, 8 former holdout). Former holdout is now
development data. E1 is frozen and out of scope. Preserve all previous results.

J2 is a readable reversible wrapper over the exact complete J1 representation,
including its visible resource-address/action index. Do not modify the original
J1 encoder/decoder or native output. Parse only the finite J1 expression grammar
(JSON literals, ordered objects, arrays, @N references and explicit ordinal
delta prefixes). Canonical object keys may share ordered schemas. Exact constant
fields and equal earlier sibling expressions may be declared in a schema only
when true for every source member. Retain each field, its presence, exact lexical
value and order. Add exact common string-prefix references for canonical literal
strings, especially repeated module/address prefixes, not shortened IDs.
Do not derive values from Terraform semantics. Unrecognized grammar stays native.

Include the entire outer header, legend, schema/prefix definitions, and body
in tokenizer counts. Verify the SHA-256 and exact byte size of the reconstructed
complete J1 view, then run the unchanged J1 inverse to verify source bytes.
Reject malformed schema/prefix references, incorrect column counts, duplicate
keys, truncated or changed hashes and expansion outside 1 MiB. Bound expression
depth, row/definition count and planning candidates. If J2 does not improve
both token and byte size against its J1 input, keep the exact J1 view.
If prior J1 remained native, keep native. No re-running producers.

Compare J1 vs fixed optional J2 policy per engine, operation, scenario,
eligible/global cohort; preserve all 20 observations. 40% floor and 70–90%
target, especially indexed state. A successful improvement requires a new
independent holdout plus utility, resource-bound and installed native route
review. No runtime, shared tokenizer, dependency, merge or release change.


## Completed J2 replay

[Run 48219081602](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48219081602)
passed at `a895b928b767980b1286a3eb9e2a3b1c120288ef`. All 20 observations,
16 further-reduced representations, two exact J1 fallbacks and two native
controls; zero errors. Five explicit corruption/reference/truncation controls
passed. Product and E1 source gates unchanged. No producer reruns.
[Artifact 16244472244](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48219081602/artifacts/16244472244),
ZIP SHA-256 independently verified:
`f6e479691f152f09a764e7f27e97e3e9bf954ac409888eb3c676c61c2f5f6fc3`.
Separate local ZIP inspection verified all 16 reduced-view SHA-256 values,
matching original/recovered hashes and all 20 dispositions. The CI performed
actual J1 view expansion and original byte reconstruction.

| Cohort | Original tokens | J1 | J2 effective | J1 reduction | J2 reduction |
| --- | ---: | ---: | ---: | ---: | ---: |
| Initial eligible state | 47,141 | 14,629 | 12,189 | 68.97% | 74.14% |
| Initial eligible saved plan | 187,768 | 36,017 | 24,698 | 80.82% | 86.85% |
| Indexed state | 13,207 | 9,189 | 6,008 | 30.42% | 54.51% |
| Nested state | 15,798 | 7,500 | 5,579 | 52.53% | 64.69% |
| Indexed saved plan | 46,293 | 16,718 | 11,771 | 63.89% | 74.57% |
| Nested saved plan | 60,519 | 21,897 | 13,900 | 63.82% | 77.03% |
| Former holdout state/plan total | 135,817 | 55,304 | 37,258 | 59.28% | 72.57% |

Initial state/plan eligible total 234,909 -> 36,887 (84.30%);
global including small observations 239,498 -> 39,232 (83.62%).
Former holdout state aggregate 60.05%, saved plan 75.97%. Both engines
pass the minimum for all state/plan eligible shapes. State still misses
70% on indexed and nested shapes. The previous E1 independent stream
result remains 77.03% and is not part of this J2 replay. The former
holdout is now development data; another unseen corpus is necessary
for J2 generalization. Do not claim a new independent pass.
J2 introduces a second exact representation, whose runtime cost, bounds,
model readability and native admission need review before promotion.
No production registration, merge or release.
