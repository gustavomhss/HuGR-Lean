# OpenCode manual

The optional OpenCode adapter filters captured tool results before OpenCode sends them to the
model. This gives the agent more room for its task as shell logs, file reads, searches, and other
tool results accumulate. For shell-only use, see [standalone shell setup](../cli/MANUAL.md#native-shell-selection).

Add `hugr-lean` to the existing `plugin` list in `opencode.json` and restart OpenCode. The default
mode in this source tree is `lossless` with storage off. No recall tool is registered by default.
Published 0.13.0 still defaults to `summarize`. Pin both settings explicitly when using that release:

```json
{
  "$schema": "https://opencode.ai/config.json",
  "plugin": [["hugr-lean@0.13.0", {
    "mode": "lossless", "raw": false
  }]]
}
```

For an offline install, verify the `.tgz` against its `.sha256` from the
[release assets](https://github.com/gustavomhss/HuGR-Lean/releases), install it with
`npm install -g ./hugr-lean-0.13.0.tgz`, and use the `pluginURL` printed by `hugr-lean doctor`
in place of the package specifier. A local build can use the absolute `file:` URL of `dist/index.js`.

- Build locally with `npm ci && npm run build`; [package.json](../../package.json) requires Node >=22. The root exports only the default plugin; libraries use `hugr-lean/core` and `hugr-lean/raw`.
- `default plugin(context, options?)` resolves to hook records; valid defaults register `tool.execute.after`, invalid options/setup failures resolve to `{}`.
- Internal `createAfterHook(options = {}, dependencies = {})` returns `(input, output) => Promise<void>`; dependency injection is for tests, not a root named export.
- `enabled` defaults true. `excludeCommands` defaults empty; leading whitespace is ignored for matching, then an exact literal or prefix followed by ASCII space/tab excludes the call. Matching does not change the executed command; it is not a glob, regex, or path resolver.
- `maxInputBytes` defaults to 4 MiB and accepts safe integers from 1–16 MiB inclusive. In the
  current package, every native string is measured in UTF-8 before any filtering,
  summarization or storage. Input above the limit remains exact, including supported structured
  bindings; equality is admitted. MCP retains the aggregate text cap described below. This is
  an adapter boundary, not a memory guarantee for the host or standalone `summarize()`.
  Invalid option keys/types disable plugin hook creation.
- `raw` is off by default in lossless mode. Summarize mode enables a store by default.
  Use `false` or `{ directory?, maxBytes?, ttlMs?, evict? }`, not `true`. `evict` defaults to true
  in summarize mode and false for direct/lossless stores. See [raw manual](../raw/MANUAL.md).
- In the conservative pipeline, an explicitly configured raw save occurs before replacement only
  when both saved UTF-8 bytes `>= 1024` and saved fraction `>= 0.10`; smaller changes can reduce
  without saving. That save alone does not append an ID. Lossy summaries always require a save
  and recovery suffix, regardless of these material-change thresholds.
- Command is `input.args.command` for `input.tool === "bash"`; safe-integer nonnegative `metadata.exit` is an exit fact, and only `metadata.truncated === false` means complete.
- The conservative pipeline keeps presentation `unknown`; invalid/missing facts and nonzero exits preserve text through its filters. Do not use `metadata.output` preview or saved truncation paths to infer completeness.
- Replacement must be nonempty, strictly smaller, and have matching UTF-8 metrics; reduced results need a profile ID. Exceptions, including required raw-save failure, retain original text; concurrent text changes are not overwritten.
- In the conservative pipeline, `automatic` defaults true; non-boolean values disable hook creation. Only native `glob`/`grep`/`read` (other native tools are not routed) need `metadata.truncated === false`; a `structuredTools` binding for the same tool takes precedence. `bash` tries automatic views only after the legacy result is `no_profile`/`unsupported_command` passthrough with `exit === 0` and `truncated === false`; `excludeCommands` still applies.
- Hook inputs (`output.output`, `tool`, `args`, `metadata`) are read once into frozen copies before any decision. Native replacement is written only if `output.output` is still the original string.
- MCP: when `output.output` is not a string, `content[]` is validated whole before parsing: `isError` absent or `false`, metadata/`_meta` without truncation or nonzero exit, 1–64 well-formed blocks, no `resource.blob`, total text plus `resource.text` (joined with two LF) at most `maxInputBytes`; error/clipping text refuses the packet. Each text block is filtered independently; the raw save captures the host-joined text. After the save the live packet is revalidated (same array, block identities, texts, tool and arguments) and `output.content` is replaced in one assignment; `structuredContent`, non-text blocks and annotations stay.
- MCP arguments are copied into an independently owned, frozen JSON tree before admission and
  again for the commit check. Nested values, own keys and array order must match; the caller's
  objects remain mutable. Snapshots allow depth 64, 25,000 keys/values and at most
  `maxInputBytes` UTF-8 bytes of keys/strings, separately from the output-text budget. An
  initial snapshot with cycles, shared object references, non-JSON properties or an
  over-limit tree bypasses processing and persistence. A changed or unsupported live
  snapshot after saving suppresses replacement. Each property value is read once per
  snapshot. These limits bound the copied tree; they are not a host-memory or RSS guarantee.
- Disable with `enabled: false` or remove the plugin entry, then restart. Upgrade by replacing the compiled build and restarting; remove the entry before removing installed files.
- Host compatibility evidence is [OpenCode 1.18.17 legacy CLI/macOS x86_64](../../docs/OPENCODE.md); the separate V2 route and broad package-install compatibility are not established by these module docs.

## Summarize mode

Existing installations that relied on the old implicit mode must choose `"mode": "summarize"`
to keep that behavior. Supplying tuning options alone does not enable it. Existing raw records
remain until explicitly purged or cleaned up on access.

- Set `"mode": "summarize"` to opt into summaries and plaintext recovery. The conservative admission rules above do not
  gate summarization: failed/unknown and host-truncated shell output can also be summarized.
  Recovery contains only what the host captured. Failure detection is text-pattern based.
- In summarize mode the conservative pipeline above runs first. An accepted `reduced` result
  keeps its complete profile presentation: the adapter does not shorten it again, even above a generic
  summarizer budget. Acceptance still requires a profile ID, nonempty smaller text and exact
  UTF-8 metrics, plus any required raw save. This preserves the evidence selected by the profile.
  A `normalized` result alone, a refused/invalid replacement or passthrough remains eligible for
  the existing `bash`, `read` or `webfetch` fallback through `summarize()`. Its options reject
  unknown keys and negative numbers. Current source passes observation `automatic: false`
  because its automatic pipeline has already run. Structured-tool bindings are never summarized.
- The adapter still analyzes an accepted profile presentation with the existing summarizer. If
  that analysis would have emitted a lossy summary and storage is enabled, it instead keeps the
  full profile presentation and appends a recovery suffix for the complete original. It reuses
  any ID saved by the opt-in material-save path. If presentation plus suffix is not strictly
  smaller in UTF-8 bytes, or the required save fails, the original stays visible. `raw: false`
  keeps the profile presentation without storage or suffix. Profiles that would not need a lossy
  summary retain only the previous opt-in raw behavior, with no additional save or suffix.
  This ordering applies only to the explicit legacy adapter API; it does not change native
  process activation or standalone core calls.
- A result classified as a lossy summary first stores the complete original (before any rewrite)
  in a `RawStore` (`evict: true` unless overridden), then appends `recoveryLine(id)`. If storage
  fails, the previous text stays on the ordinary fallback path; accepted profile presentations
  use the original-preserving rule above. `raw: false` disables storage and lossy summaries. Published
  0.4.0 incorrectly classifies destructive CR cleanup as `rewritten`, with no required recovery.
  Its footer names `lean recall`; the current package emits
  `[full output: hugr-lean recall <id>]` and requires recovery for overwrite collapse. The actual
  model tool remains `lean_recall`.
- When summaries can be recovered, the plugin also returns `tool: { lean_recall }`. Its args are legacy JSON-schema properties `id`, `lines` (`""` for the whole output, or `A-B`, `A-`, `A`) and optional `find` (literal text). `find` and `lines` are mutually exclusive, including an empty `lines` value. Default and line-range calls return the exact stored text or a line slice; `find` returns the bounded search JSON documented in the [raw manual](../raw/MANUAL.md#recall-and-privacy). An expired/evicted ID returns `unavailable: ...`. The host may truncate a very large full recall; use a range or a discriminating literal when one is known from the task.

- The default store is plaintext local storage. It can expire/evict earlier IDs, and `lean_recall`
  exposes retrieved text to OpenCode's normal model flow. No network I/O in this package is not
  a promise that the host sends nothing. See [security guidance](../../SECURITY.md).
- Published 0.4.0's automatic fallback from `summarize()` can bypass `automatic: false` or
  automatic input admission limits for file views. Do not rely on that release's option as a
  complete summarize-mode control; the conservative lossless mode is separate. The current package
  disables that fallback and checks the native input ceiling before either pipeline.
- Current-source read budgets include the host wrapper and mandatory suffix, exclude recall, and
  preserve the original if no complete row fits. Webfetch uses a content budget plus marker/recall
  overhead. Neither is a strict final model-message cap; see [core manual](../core/MANUAL.md).
