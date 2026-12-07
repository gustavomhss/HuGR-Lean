# Native access preflight provenance

Observed on 2026-12-05 by executing the unmodified official Linux OpenCode
`opencode-linux-x64@1.18.17` package. Source pin:
[`02546dfc2e4515a4f90aaf9ceb3890df2ac2b479`](https://github.com/anomalyco/opencode/tree/02546dfc2e4515a4f90aaf9ceb3890df2ac2b479),
[MIT license](https://github.com/anomalyco/opencode/blob/02546dfc2e4515a4f90aaf9ceb3890df2ac2b479/LICENSE).
Binary SHA-256: `2fee0aef0b324aee38da52198a39bc344737996a4f0a9fc7926daafe9a0a28c2`.
No donor implementation was copied.

`prompt.txt` is a synthetic access question, outside all frozen corpus cases.
`requested-config.json` is the supplied configuration; `config.stdout` and
`agent.stdout` are the actual read-only debug results. The resolved agent has
all executable tools disabled and no MCP configuration.

`receipt.json` records the single access-run invocation, exact arguments, binary,
elapsed time and original stdout/stderr hashes. `client.log` is the original
client log copied before the later read-only export. `session.json` and
`export.stderr` are the actual session export and its diagnostic output.
`access-report.json` records interpretation; `manifest.json` hashes all retained
capture files. Originals are unchanged, including empty stdout/stderr files.

The builtin client selected its ordinary free-model route without a supplied
credential, browser login, header impersonation or alternate endpoint. The log
contains the service's free-usage-limit error. The CLI remained alive with empty
stdout/stderr and was terminated by the five-minute parent watchdog. The first
preflight inherited a stale `PWD`; its exported session directory therefore
differs from its spawn cwd. The revised runner explicitly fixes both `PWD` and
`--dir` and verifies the exported directory.

This is a blocked access check, **not a utility trial**. The number of actual
provider HTTP requests is unknown. Normalized zero token counts in the exported
session are not zero-cost evidence. No frozen question, Kafka command or copy
operation was executed in this check.
