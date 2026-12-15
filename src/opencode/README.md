# OpenCode adapter

The package root and `hugr-lean/server` expose the default OpenCode plugin.
[index.ts](index.ts) maps the legacy post-execution hook into the pure core. The CLI and
`hugr-lean/core`/`hugr-lean/raw` remain usable without this adapter or OpenCode.

## Scope

- `tool.execute.after` may change model-visible native `output.output` or eligible MCP
  `output.content` text blocks. Native command, title, attachments, metadata and raw preview
  remain host-owned; commands are never executed or rewritten by the plugin.
- [config.ts](config.ts) validates options. `enabled`, `automatic` and conservative filtering are on by
  default; invalid plugin options yield no hooks.
- `mode: "lossless"` uses conservative profile/automatic/structured filtering. Failed, unknown,
  timed-out or incomplete native shell observations retain the original. All changed text requires
  verified original storage, enabled by default. `raw: false` leaves text intact.
- Explicit `mode: "summarize"` runs that pipeline first. An accepted `reduced` profile result stays
  intact, including above generic summarizer budgets. Normalization alone or a declined result
  leaves eligible `bash`, `read` and `webfetch` text on the existing summary path. That fallback
  can process failed/unknown and host-truncated shell observations; this is not the conservative
  filter contract. Explicit structured-tool bindings are not summarized.
- Current delivery source checks `maxInputBytes` before every native string path, including
  summarization and raw saves. Oversized text stays exact; MCP retains its aggregate text cap.
  Summarizer automatic fallback is disabled after the adapter's own pipeline.
- Summarize mode stores originals before emitting lossy summaries and registers `lean_recall`.
  An accepted profile keeps its full presentation with a receipt when summary
  analysis calls for one. Other changes save the same exact source with no suffix.
  Use `hugr-lean raw list` to discover the corresponding records.
- Automatic native/MCP views and explicit `structuredTools` bindings have their own producer and
  metadata requirements. See [manual](MANUAL.md) and [structured schemas](../../docs/STRUCTURED-TOOLS.md).

The original generic adapter real-host proof is OpenCode 1.18.17 on macOS. Subsequent
Linux installed-host proofs are route-specific (including Docker, Kubernetes and
experimental MCP boundaries); they do not establish universal adapter compatibility.
See [coverage](../../docs/COVERAGE.md) and [extension evidence](../../docs/benchmark/EXTENSION-RESULTS.md).
Ordinary package CI is separate from actual installed-host qualification. See
[boundary proof](../../docs/OPENCODE.md), [plugin tests](../../tests/plugin.test.ts) and
[boundary tests](../../tests/opencode-boundary.test.ts).

Read [ownership](OWNERSHIP.md), [maintenance](MAINTENANCE.md), [blast radius](BLAST_RADIUS.md)
and [privacy/storage boundaries](../../SECURITY.md).
