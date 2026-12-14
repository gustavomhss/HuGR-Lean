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

## Published shared-inventory successor to #274 (0.11.0)

The retained #246 grouped 32-package stdout replay contains an identical
contiguous 20-row artifact listing in all 32 task groups. Rather than
encoding rows as vectors and ranges, the candidate displays the literal
listing once, with explicit membership and a short in-task marker at the
original position. Each other payload, including all original warnings,
cache markers, build outcomes and unique inventory rows, stays in its task.
The complete original stdout is stored and verified before publication.
The supported artifact-list grammar is limited to the controlled historical
producer's `artifact dist/... bytes=N` or `artifact build/... bytes=N`
records. It is not a claim that arbitrary Turbo output is an artifact list.
The existing complete-report parser supplies the admission gate; only exact
contiguous identical lists may be shared. Unknown/different lists remain
literal. The candidate changes only #274's exact grouped captured-shell
route; default `turbo build` remains an offline comparison, not new native
admission. The existing shipped routes are unchanged.

The independent installed replay on the archived source (SHA-256
`8c9955113b9d84f1a37b78b4ea4a8da42c10af2c60b18ad768b094594e0d286d`)
checks every task's original payload, order, shared membership, footer,
original stderr and byte-exact recall. It also changes one task's inventory
and verifies that task keeps its distinct list. Five negative controls keep
native stdout; a targeted mutation that incorrectly shares distinct lists
is detected and restored. Source output size is separate from task tokens.
No model inference or release qualification is implied.

The closed [0.11.0 archive proof](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49301811342/artifacts/16763006028) replays the same exact grouped input: 50,772 → 9,911 UTF-8 displayed bytes (80.48%), two exact recalls, five native controls. [Publication identity](../DISTRIBUTION.md#published-0110--artifact-identity). No default-build or end-to-end task savings claim follows.
