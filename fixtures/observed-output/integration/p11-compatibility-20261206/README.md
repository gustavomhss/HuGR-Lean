# Local P11 integration compatibility

The published P11 freeze `b14d22136d3a8bd9761a622dbc81345a06217a6c`
was merged locally into integration candidate
`91c2128f22e212081171eee88cad6e1180645b0b`, preserving both parents.
The merge completed without conflicts or a compatibility patch.

The candidate checked here is `2bde0ef48615a68581359ac8b57bd68307c49da8`,
tree `7a9fa3ee2019879fb2883aa997bba4e3b7a1b445`. Its `src` tree is
`af7d9732e7d5cc8890c848cff57591f463bd7b37`, identical to the integration
parent. Delivery CLI, package metadata and dependencies remain byte-identical
to `0639699d0db929d31ba139e3785dfdab2b0237bf`.

## Verification

| Check | Result |
|---|---|
| P11 TypeScript tests | 36 passed, zero failures or skips |
| Independent-grading invariants | Five Python tests passed |
| Typecheck | Passed with the official Node executable |
| Production source against integration parent | No difference |
| Frozen P11 source, tests, corpus, admission and workflows | No difference |
| Default Kafka search/copy activation | Still inactive |
| CLI/package/lockfile against delivery | No difference |

The native-corpus tests already select the experimental reducer explicitly.
They therefore remain valid with the delivery registry gated. The full source,
corpus and frozen study machinery required no adjustment.

[report.json](report.json) records the exact parents, trees, runtime, test counts
and log hashes. The tests used synthetic controls and retained captures; this
verification did not run a new real Kafka/OpenCode/model campaign, inspect real
P11 responses, modify sources or publish anything remotely.

This is a local compatibility checkpoint. The terminal P11 study outcome is
still to be consolidated, and the final integrated SHA requires independent
review and new Linux CI. No semantic correctness, deployment acceptance or
final merge result follows from this checkpoint.
