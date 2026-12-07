# Local validation record

Recorded 2026-12-05. The initial local full suite was **not green**: 2,098 passed,
three failed and one skipped, out of 2,102 tests. The new corpus inventory failure
was fixed and the focused integration check passed all 81 tests. Both remaining
CLI symptoms reproduced on the unchanged delivery base. The separate synthetic
resource check passed all ten cases. None of these results establishes a passing
full-suite rerun, an exact-head CI result or the model utility promotion gate.

## Full suite and corpus repair

| Local check | Observed result | Classification |
| --- | --- | --- |
| Initial full suite | 2,102 total; 2,098 pass; 3 fail; 1 skip; 372,471.683 ms | Failed; retain all three failures in the record. |
| `tests/combined.test.ts` | `Fixture has no declared golden: observed-output/events/fork-78148ee/connections-3-interrupted.text-0.txt` | New integration issue: the shell `.txt` golden inventory included the MCP capture namespace. |
| Focused integration after repair | 81 total; 81 pass; 0 fail; 0 skip; 2,123.240 ms | Passed; this is a focused check, not a full-suite rerun. |

The repair excludes `observed-output` from the existing shell golden inventory.
The dedicated [corpus tests](../../../tests/observed-output-corpus.test.ts) verify
the frozen inventories and hashes (32 Kafka, 46 multi-hop and 24 event files),
the held event outcome, and the default registry routes with independent search
and copy reconstruction. Both dedicated checks are present and passing in the
81-test log. Native captures were not replaced with shell goldens.

## Unchanged-base CLI classification

The [classification receipt](../../../fixtures/observed-output/validation/cli-baseline-classification.json)
is copied unchanged from the independent baseline investigation. Its worktree
was clean at `29b7d343b2a5c68e615390ca90186220becadd2c` after offline installation
and build. `src/cli`, both affected test files and `package-lock.json` had no diff
against the compared integration commit
`7f88e74b1367f75a2f784fd522b397ff6da2f679`. A second read-only comparison against
published `8d0f2c2b50352db3aa0fb166cf1854cbf5ebd8c6` also found no changes to those paths.

The two single-file commands ran concurrently in separate execution namespaces:

```sh
node --import tsx --test --test-reporter=tap tests/cli-bun-session.test.ts
node --import tsx --test --test-reporter=tap tests/cli-global.test.ts
```

| Test | Initial full-suite symptom | Independent unchanged-base result |
| --- | --- | --- |
| `cli-bun-session.test.ts` | File-level failure after 24,273.295 ms | File-level `SIGKILL`, runner exit 1; test duration 22,429.624 ms, runner duration 22,444.405 ms. The kill's cause is not established. |
| `cli-global.test.ts` | Bad-interpreter stderr assertion: shim Bash `line 1`, native Bash `line 7` | Same assertion at test line 147; runner exit 1; test duration 8,771.071 ms, runner duration 9,105.724 ms. |

The reproduction environment was Linux x64, Node `v24.22.3` and GNU Bash
`5.2.37(1)-release`. Ruby was unavailable; this observation does not establish a
cause for either failure. The evidence shows that neither symptom requires the
observed-output changes. It does not establish the underlying cause, waive the
tests or replace CI on its pinned Node `22.17.1` environment.

## Paired resource results

[local-resources.json](../../../fixtures/observed-output/validation/local-resources.json)
is the complete 38,362-byte report copied unchanged from `resources-v1/report.json`.
It retains **`candidateSHA: null`**. The integrator identified the measured local
source as `01be876f234c6dfbeafebdad4b3db83c2a214abd`; an independent Git comparison
confirmed that this commit and published
`8d0f2c2b50352db3aa0fb166cf1854cbf5ebd8c6` have the same tree,
`beb3d3054bf00e5e0188e6e137aaff275de74067`. Tree equality does not supply the missing
run-time SHA attestation, so this remains local working-tree measurement evidence.

The [resource runner](../../../scripts/observed-output/resources.mjs) used synthetic
64-row inputs on Linux `6.18.64`, x64, Intel Xeon Platinum 8573C, Node `v24.22.3`.
Each shape used separate enabled and disabled processes with the same built runner
and input. Disabled means removing the two new Kafka reducers while retaining the
existing automatic registry and generic JSON fallback. Each process recorded one
cold filtering call, five warmups and 30 timed calls. The p95 increment is the
95th percentile of the 30 ordinal enabled-minus-disabled time pairs. Peak RSS is
the difference between absolute process peaks, including input loading and the
cold call in both conditions. This does not measure host or service startup.

The frozen budgets are at most 250 ms incremental p95 and 64 MiB incremental peak
RSS at 4 MiB input; at 16 MiB they are 1,000 ms and 256 MiB. Values below are
rounded to three decimals; the JSON retains every sample and cold measurement.

| Shape | New reducer | p95 increment (ms) | Peak RSS increment (MiB) | Budget |
| --- | --- | ---: | ---: | --- |
| Search, 4 MiB, repetitive | Accepted | 6.454 | 9.016 | PASS |
| Search, 4 MiB, high cardinality | Accepted | 19.916 | 42.848 | PASS |
| Search, 4 MiB, deep JSON | Declined | 6.482 | 8.457 | PASS |
| Search, 16 MiB, repetitive | Accepted | 20.602 | 32.633 | PASS |
| Search, 16 MiB, high cardinality | Accepted | 69.988 | 130.746 | PASS |
| Search, 16 MiB, deep JSON | Declined | 68.562 | 15.367 | PASS |
| Copy, 4 MiB, repetitive | Accepted | 6.553 | 15.199 | PASS |
| Copy, 4 MiB, high cardinality | Declined | 11.620 | 19.293 | PASS |
| Copy, 16 MiB, repetitive | Accepted | 22.565 | 21.059 | PASS |
| Copy, 16 MiB, high cardinality | Declined | 65.030 | 24.301 | PASS |

The deep-JSON controls confirm bounded admission after the embedded-body parser
fix. Declined cases are resource evidence only; generic JSON fallback remains
eligible, so decline is not a claim of unchanged bytes or successful Kafka
compression. The separate 16,777,217-byte over-limit control returned
`input_limit` with the original unchanged. These generated load shapes do not
establish native producer support or model utility.

## Source artifacts

The small JSON evidence copies are tracked; raw logs remain outside Git under
`observed-output-runtime/`. These SHA-256 values were computed from the actual
files read for this record. The CLI classification receipt also retains the
hashes of both independent TAP logs.

| Original artifact | SHA-256 |
| --- | --- |
| `full-tests.log` | `5d537279ffa624c363fb5a3f1daa4ae7dc280dac99b035b39157405fc64f67a6` |
| `integration-tests.log` | `7ba5613e006d637b6f7f3e9e46cf6539e0a01895d63f9de2ee32e05fdc1b3088` |
| `resources-v1/report.json` | `d0fa1585f3c009831f461f0908103a3ae22f9a15a75e870ee2d73b04b8458199` |
| `cli-baseline/classification.json` | `2817399ce3e32424899bae991fba7d81d73e802a0a64cea11d6b857c1707ce25` |

See [evaluation-pins.json](evaluation-pins.json) for the frozen resource method
and the separately blocked hosted utility gate. Exact-head CI and native host
proof are separate receipts; this document makes no pass claim for either.
