# Turborepo warnings by package

The replay uses `turbo build` output from the public [Hexclave Lint & build run](https://github.com/hexclave/hexclave/actions/runs/47321529831) at commit `8eb0b78ac871a7950e22c6b95b1578e0dbcfdeec`. Turborepo 2.8.21 scoped 39 packages and completed all 32 scheduled tasks. The original already grouped the output by task.

| Measurement | Original | Lean |
| --- | ---: | ---: |
| UTF-8 bytes | 1,995,501 | 1,191,536 |
| Lines | 12,096 | 7,409 |
| Median position of the first indexed example per package | 10,148 | 33 |
| Line of the first `SOURCEMAP_BROKEN` example for `@hexclave/next` | 9,165 | 53 |

Lean saved 803,965 bytes (40.29%). It copied 77 examples from 28 packages into the index, keeping the original diagnostics in their tasks. The verifier compared each task in order and found that every omission belonged to a generated-file inventory. It counted 4,767 omissions and 522 retained lines containing warning signals. Repeated diagnostic lines, continuations, cache markers, inventory totals, and build results stayed in the original order with their bytes intact. A simulated nonzero exit returned the entire input verbatim.

The size reduction comes from inventory rows in successful tsdown reports. The index improves navigation and uses some of those savings. It displays representative examples while the task sections retain complete diagnostics. The line positions measure how far a reader has to scan. Human lookup time and model performance were outside this experiment.

## Reproducing the result

```sh
npm run build
gh run view 47321529831 --repo hexclave/hexclave --log > /tmp/hexclave-47321529831.log
node scripts/real-world/turbo-warnings.mjs /tmp/hexclave-47321529831.log
```

The script selects the Turbo build report in job `lint_and_build (24)`, from the package scope through the successful totals. It removes GitHub's job/step/timestamp metadata and reconstructs the native `::group::` / `::endgroup::` delimiters from the exported log. It passes the same complete UTF-8 report and literal command to the compiled CLI. The replay input SHA-256 is `8cc77211cc6236aff31bc8f24c44bb2579f2b027f44bf64e86bd8c4852d89c5a`. The rest of the workflow log is outside the measurement.

The shell integration test separately checks that the collector passes the original `turbo build` arguments to the executable, keeps the version banner on stderr, and shows the index and diagnostic context on stdout. The large measurement is a replay of the hosted build report.
