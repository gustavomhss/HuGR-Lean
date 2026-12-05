# Turborepo warnings by package

The replay uses `turbo build` output from the public [Hexclave Lint & build run](https://github.com/hexclave/hexclave/actions/runs/47321529831) at checkout `0b0af3a5e3bca612994195e6af8da94853e1ece0` (PR head `8eb0b78ac871a7950e22c6b95b1578e0dbcfdeec`). Turborepo 2.8.21 scoped 39 packages and completed all 32 scheduled tasks. The original already grouped the output by task.

| Measurement | Original | Lean |
| --- | ---: | ---: |
| UTF-8 bytes | 1,996,476 | 1,192,511 |
| Lines | 12,113 | 7,426 |
| Median position of the first indexed example per package | 9,301 | 49 |
| Line of the first `SOURCEMAP_BROKEN` example for `@hexclave/next` | 9,182 | 70 |

Lean saved 803,965 bytes (40.27%). It copied 77 examples from 28 packages into the index, keeping the original diagnostics in their tasks. The verifier compared each task in order and found that every omission belonged to a generated-file inventory. It counted 4,767 omissions and 522 retained lines containing warning signals. The startup lockfile warning and its continuation lines match byte for byte. Repeated task diagnostics, continuations, cache markers, inventory totals, and build results also stay in their original order with their bytes intact. A simulated nonzero exit returned the entire input verbatim.

The size reduction comes from complete inventory tables in successful tsdown reports. The filter checks that the file count and summed sizes agree with the reported total, accounting for the decimal rounding used by tsdown [0.22.3](https://github.com/rolldown/tsdown/blob/v0.22.3/src/utils/format.ts) and [0.22.14](https://github.com/rolldown/tsdown/blob/v0.22.14/src/utils/format.ts). It retains tables that interleave diagnostics with inventory rows. An incomplete or inconsistent inventory leaves the entire report intact. The index improves navigation and uses some of those savings. It displays representative examples while the task sections retain complete diagnostics. The line positions measure how far a reader has to scan. Human lookup time and model performance were outside this experiment.

## Reproducing the result

```sh
npm run build
gh run view 47321529831 --repo hexclave/hexclave --log > /tmp/hexclave-47321529831.log
node scripts/real-world/turbo-warnings.mjs /tmp/hexclave-47321529831.log
```

The script selects the Turbo build report in job `lint_and_build (24)`, from the first Turbo startup notice through the successful totals. The preceding `pnpm pre` command is outside the measurement. It removes GitHub's job/step/timestamp metadata and reconstructs the native `::group::` / `::endgroup::` delimiters from the exported log. It passes the same complete UTF-8 report and literal command to the compiled CLI. The replay input SHA-256 is `12cabdea2a9cc0de21c7cc6c204bcaa835ea1814e918a87f7c7d93f87b675cee`. The rest of the workflow log is outside the measurement.

The shell integration test separately checks the original `turbo build` arguments, the stderr version banner, and the warning index with diagnostic context on stdout. A smaller three-package workspace also exercised native Turbo 2.9.6 through Bash and the OpenCode 1.19.4 Bash tool. That local test selected Lean's activated Bash as OpenCode's shell, disabled plugins, and checked the result delivered to a local test model endpoint. Direct interactive terminal execution uses the native Turbo process. The large measurement is a replay of the hosted build report.
