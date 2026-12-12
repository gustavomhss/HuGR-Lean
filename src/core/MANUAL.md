# Core manual

Use `hugr-lean/core` at the point where your integration turns a tool result into model context.
Pass the recorded execution facts and the captured output, then give the model the replacement
when the filter returns one. Keep the original when filtering declines the observation.

Requires Node 22+, not OpenCode. Install `hugr-lean` and import from `hugr-lean/core`;
the package root exports the OpenCode plugin instead. All functions below are pure and
synchronous. `RawStore` is a separate I/O API.

## Conservative filtering

```ts
import { filter, type Observation } from "hugr-lean/core";
const observation: Observation = {
  source: "shell", command: "cargo test", output: capturedText,
  termination: { kind: "exited", code: 0 },
  completeness: "complete", presentation: "unknown",
};
const result = filter(observation);
const text = "replacement" in result ? result.replacement : observation.output;
```
- `filter(observation, options = {})` is synchronous; supply actual execution facts, never infer success from text.
- `maxInputBytes` defaults to 4 MiB; safe integers from 1–16 MiB inclusive are valid. Larger input passes through; invalid options fail open.
- `profiles` defaults to the internal registry; callers may supply a readonly `Profile[]`. Overlapping matches fail open before reduction.
- `getProfiles()` returns a fresh frozen array of detached frozen built-in records; their `match` and `reduce` functions are the actual registry functions. Hosts may select records without mutating defaults.
- `tokenizeCommand(command)` exposes the existing narrow literal invocation grammar: frozen argv or `undefined`. It neither parses general shell syntax nor rewrites commands. Check uniqueness against all built-ins before applying host enable/disable settings.
- `reduced` returns `replacement`, `profile`, byte metrics, and reason; `normalized` returns a smaller admitted SGR baseline without a profile field.
- `passthrough` and `failed_open` return metrics/reason without replacement. Core catches malformed input and parser errors; the caller keeps its original.
- `Observation` also permits source `other`, termination `unknown`/`timed_out`, completeness `unknown`/`truncated`, and presentation `terminal-rendered`; only complete shell exit 0 qualifies.
- A `Profile` supplies `id`, `match(argv)`, and `reduce(output, observation)`: return `undefined` to decline, or ordered `pieces` and nonempty ordered `required` spans.
- Spans are nonempty half-open UTF-16 indices, without split surrogate pairs, overlap, or reordered evidence; required spans must be emitted intact.
- Fixed text vocabulary is only `""`, `" "`, `"\t"`, `"\n"`, `":\n"`, `"- "`, `"+ "`. Tabs separate validated table cells; all other content is source-backed. Final acceptance uses UTF-8 bytes.
- `filterAutomatic(observation, options = {})` takes `AutomaticObservation` `{ source: "native"|"mcp", tool, output, args, metadata, status, completeness }`; only `status: "success"` with `completeness: "complete"` is eligible. Options: `maxInputBytes` (same bounds), `reducers` (default automatic registry), `legacyFilter` (default `filter`).
- Observation fields are read once into frozen copies; reducers see only that snapshot. Metadata with `truncated` present and not `false`, or `exit` present and not `0`, returns `contradictory_tool_facts`. Native `bash` also needs `exit === 0`, `truncated === false` and a string `args.command` (`missing_shell_facts`); any legacy result other than `no_profile`/`unsupported_command` passthrough is returned, and a legacy-matched argv is never re-admitted.
- Automatic results are `reduced` with `profile` set to the reducer ID and reason `automatic_native_view`; otherwise `unsupported_or_not_smaller`, `incomplete_or_failed_tool`, `input_limit`, or `failed_open` `invalid_automatic_input_or_reduction`. The shared renderer reads `pieces`/`required`/`text` once and adds fixed tokens such as `\t`, `,`, brackets, `"columns":`, `"rows":`, `"cellEncoding":"optional"` and `text` to the vocabulary.
- The retained observed-output experiments support fixed notation for named Kafka records and explicit local `sameAs` references, plus the copy-receipt instruction. They are absent from the default automatic registry after the utility HOLD; normal Kafka results keep the existing generic JSON fallback. Research tests select these implementations through the existing `reducers` option. Reference partition/offset values and every original field name/value remain source-backed; generated text is restricted to the declared wrapper/reference syntax. Independent reconstruction tests supplement renderer coverage; required-span checks and global admission limits are unchanged. There is no new public API or cross-call dictionary.
- Reasons include `input_limit`, `incomplete_observation`, `nonzero_exit`, `unsupported_command`, `no_profile`, `unsupported_output`, `not_smaller`, and validation/profile failures; see [engine](engine.ts) and [tests](../../tests/core.test.ts).

## `summarize(observation, options?)`

The contract below describes the current package. The historical 0.4.0 release differs in the
cleanup, continuation, read-cap and recovery-footer cases noted below.

`observation` is `{ tool, output, args?, metadata?, automatic? }`. Unlike the conservative APIs above,
summarization does not require a complete successful shell observation. It can process compound
commands, unknown/nonzero exits and host-truncated output, but sees only the host-captured text.
It is pattern-based, not a semantic proof that every important diagnostic survives.

Returns `{ status, reason, inputBytes, outputBytes }` and a `replacement` unless `unchanged`:

- `unchanged`: retain the original text. Invalid input/options, exceptions or a result that is
  not strictly smaller fall back without replacement.
- `rewritten`: presentation/content compaction without a recovery suffix. Normalization is not
  byte-exact preservation. Current source uses this for ANSI/CRLF normalization, repeated-line
  marking and other non-summary views. Destructive CR overwrite collapse instead requires
  `summarized`. Published 0.4.0 misclassified that collapse; see
  [published-artifact limitations](../../docs/DELIVERY.md).
- `summarized`: lossy. `replacement` does not include a recovery suffix; `outputBytes` already
  reserves `recoveryLine(id)` using a 32-hex ID. Store the complete original first, append the
  suffix exactly once and provide a recovery path. Current `recoveryLine(id)` yields
  `\n[full output: hugr-lean recall <id>]`. The core does none of this I/O.

Options default to `shellThresholdBytes: 4096`, `headBytes: 1536`, `tailBytes: 1536`,
`errorBytes: 4096`, `readCapBytes: 8192`, `webfetchCapBytes: 8192`, `readLineNumbers: false`.
These are UTF-8 bytes, not tokens. They are not a global input/memory limit. Direct `summarize()`
has no `maxInputBytes` option: the caller must enforce an input limit before calling it. The
OpenCode adapter's input ceiling does not automatically apply to standalone core imports.

- Shell: head/tail plus failure-pattern and continuation lines, with markers for omitted runs.
  Exit other than numeric `0` is treated as failed/unknown; recognized failure blocks then bypass
  the error budget. Scanning covers the whole output, including head/tail boundaries, with no
  continuation length cap. For failed/unknown exits, every contiguous recognized indented/stack
  continuation is retained, even if it resembles test-success output. This may leave larger summaries or no reduction.
  Exit 0 still budgets failure blocks and remaining warnings. Unrecognized diagnostic text is
  not guaranteed to survive, and this is not byte-exact output preservation.
- Node TAP failures: before generic shell cleanup, a complete flat report with
  numeric `exit: 1` and `truncated: false` can omit fully recognized silent passing
  blocks. It keeps every failed block and the final counts as literal original
  spans, adds a passing-progress omission notice, and returns `summarized`. The
  caller must store the original and append recovery, as for other lossy views.
  Generic head/tail/error budgets never cut this accepted view. Unknown forms,
  nested failures, skips/TODOs, bailouts, inconsistent counts or incomplete facts
  retain the exact TAP through the conservative guard. A report containing only
  failures has no removable success progress. This is not a new conservative
  profile or a guarantee for arbitrary non-TAP diagnostics.
- Shell cleanup: after ANSI normalization, failed/unknown commands or recognized failure terms
  anywhere in the output prevent CR frame collapse. Other exit-0 overwrite collapse requires
  recovery even below `shellThresholdBytes`; that threshold controls head/tail shortening only.
  The published 0.4.0 algorithm had destructive cleanup, a 40-line continuation limit and
  boundary bugs; its absolute failure-preservation claim is not reliable.
- Read: recognizes the host `<path>…<type>file</type><content>` wrapper, positive safe consecutive
  `N: ` rows and a supported host footer. Replacements fit `readCapBytes` including the wrapper,
  complete rows, continuation footer and mandatory trailing suffix, but excluding the recovery
  line. A complete view that fits the cap stays complete. If it already exceeds the cap, the
  partial preview targets half that budget. For JavaScript/TypeScript paths, the preview can
  combine a prefix with literal source lines that match declaration-like forms. These are
  navigation aids, not a syntax tree, complete declarations, inferred scope ranges, or method
  bodies. Their first column gives the physical original-observation line for `recall --lines`;
  the second gives the source line. A host's read `offset` instead addresses source lines.
  The renderer prefers showing every matching line beyond the prefix and shortens the prefix
  to make room. If even a one-row prefix cannot coexist with the index, it shows an explicitly
  counted sample spread across the captured observation. Huge individual lines are omitted,
  never cut into invented signatures. No question or model configuration enters this choice.
  Unknown extensions or observations without enough matching lines keep the ordinary prefix
  view. One complete row may exceed the preview target, up to the configured cap. Any omitted
  body can require recovery; this is a presentation budget, not a guarantee of lower total
  model usage. A capture that was already partial cannot provide missing file content.
  If no complete row fits, or no smaller valid view exists, return `unchanged` (including
  `read_cap_unsatisfiable`); an unchanged original may exceed the cap. Summaries give the next
  host `offset`; `readLineNumbers: true` retains prefixes in the main excerpt. Navigation
  always labels both coordinate systems. Published 0.4.0 lacked this exact sizing.
- Webfetch: takes a prefix within the content budget, then adds a cap marker and recovery suffix.
  The complete returned text can therefore exceed `webfetchCapBytes`.
- `grep`, `glob` and directory `read` views use the automatic pipeline when applicable unless
  the **observation** has `automatic: false`. This flag is not a `SummarizeOptions` field and
  does not disable shell/read/webfetch summarization itself. The adapter sets it after running
  its own conservative pipeline so fallback cannot bypass its automatic settings/limits.

### Host-independent storage/recovery integration

This example adds recovery to `summarize()`; it is not an integration with a specific agent.
It retains the original on storage failure, but cannot fix published 0.4.0's misclassified
`rewritten` results. Use the conservative filters when that release's preservation limits are
unacceptable.

```ts
import { summarize, recoveryLine, type SummarizeObservation } from "hugr-lean/core";
import { RawStore } from "hugr-lean/raw";

const store = new RawStore(); // Dedicated local store; no eviction unless requested.

async function modelText(observation: SummarizeObservation): Promise<string> {
  if (Buffer.byteLength(observation.output, "utf8") > 4 * 1024 * 1024) {
    return observation.output; // Caller-owned bound, before parsing or storage.
  }
  const result = summarize(observation);
  if (result.status === "unchanged") return observation.output;
  if (result.status === "rewritten") return result.replacement;
  try {
    const id = await store.put(observation.output);
    return result.replacement + recoveryLine(id);
  } catch {
    return observation.output;
  }
}
```

Your host must implement recall with `store.get(id)` (and optionally `recallLines`) or make the
CLI available against the same directory. The plugin's `lean_recall` tool is not registered by
importing the core. IDs can expire or be evicted; no persistent archive is promised. Recalled
text reaches whichever model/program receives it, so apply the host's access and privacy policy.
