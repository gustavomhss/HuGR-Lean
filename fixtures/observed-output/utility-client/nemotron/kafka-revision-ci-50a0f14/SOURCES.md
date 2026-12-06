# Published protocol 7 gate: native CI captures

[Run 47572017622, attempt 1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47572017622)
completed successfully on `50a0f1459644ac783e4db239701c57b03656d268` before the
first revised real model session. Checkout and workflow SHA agree, and production
source tree remains `cc96242d24a44fc9551daf9163ad0c600f330541`. The actual event
was push. `launch-gate.json` was saved before starting the native model runner.

Both jobs passed. Tooling recorded 46 tests, zero failures and zero skips, plus
structure, typecheck, build, three original frozen bundle gates and the final
protocol 7 hash/inventory gate. The installed native observer fixture also passed.
The revised native job completed all eight operation-count/preservation proofs
and all ten original paired resource limits. No real provider inference occurred
in this CI; real model captures are retained separately.

## Original bytes retained

`native.zip` retains 1,490 original artifact files and `tooling.zip` retains 20.
Their exact archive bytes and all member lengths/hashes are indexed by
`capture-manifest.json` and `archives.sha256`. Readable reports and eight case
directories are copies of the original members. `ci-run.json` is the raw success
response; `ci-jobs.json` and `CI-RECEIPT.json` retain the job and API identities.
No capture was regenerated, trimmed or normalized.

| Native case | Before bytes | After = next model request bytes |
| --- | ---: | ---: |
| search-difference | 5684 | 2089 |
| search-limited | 1542 | 1256 |
| search-no-gain | 154 | 154 |
| search-disabled | 5684 | 5684 |
| copy-versions | 31215 | 15917 |
| copy-partial | 5449 | 3348 |
| copy-no-gain | 1410 | 1410 |
| copy-disabled | 31215 | 31215 |

All eight record one producer execution, one native call/completion and unchanged
argv/arguments. Output equals the content in the next model request. Four reduced
cases have independent exact reconstruction; the four controls remain identical.
This is the existing MCP plugin boundary in OpenCode 1.18.17, not global shell
activation for Kafka and not proof of real-model interpretation.

## Why the real native byte count differs from the earlier CI

The independent `native-byte-delta-audit.json` compares original captures and
installed packages. All 97 compiled JavaScript files are byte-identical between
this CI and the qualified FDC build. In search-difference, only nine timestamps
and nine produced-at strings changed. The native input grew three bytes. In FDC,
the last row crossed a second boundary; this run produced all rows in the same
second, so the last repeated header object occupies `[]` (2 bytes) instead of
193 bytes. The exact arithmetic is `2277 + 3 - 191 = 2089`. Both inverse
reconstructions succeed. This variation belongs to real producer data, not to a
formatter change. The separately frozen semantic case remains 5684 -> 2280 bytes.

The delta audit SHA-256 is
`0f549172672b687e40c90ffbbd732390458aaaf65a9a42e492d412b287f1b69e`.
No native process, model or CI was rerun by that auditor. Original producer and
license records remain in the Kafka/multi-hop source directories.

At 4 MiB, the largest reported incremental p95 was 5.143 ms and RSS increase
26.633 MiB, below 250 ms / 64 MiB. At 16 MiB the maxima were 22.145 ms and
200.988 MiB, below 1,000 ms / 256 MiB. All ten cases passed; 16 MiB + 1 byte was
preserved with `input_limit`. Large synthetic inputs themselves are not uploaded;
these measurements and their input hashes are the retained CI reports.
