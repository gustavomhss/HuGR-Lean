# Profile manual

## Separate captured-document summaries

The following pure helpers have separate CLI selection and original-output
recovery. Their presence does not add a `Profile` or an automatic reducer to
the default registries. The CLI owns native capture authority and accepts the
complete view, including its verified raw footer, only when it is smaller.
Publication receipts are tracked in [distribution status](../../docs/DISTRIBUTION.md).

`test-report-summary.ts` supports the 0.10.1
[Vitest/Playwright JSON route](../cli/MANUAL.md#readable-test-reports). It admits
bounded complete report objects, reconciles test counts and abbreviates only
known passed records without populated diagnostic fields. Skips, todo records,
prior failure messages, flaky results, logs, annotations, attachments and
unknown record fields retain the whole original assertion/spec span with its
suite/test pointer. Report and suite fields use their original quoted keys
and complete value spans. Vitest does not expose every possible retry history;
an abbreviated pass does not assert a single attempt. Its suite counters
remain reporter-owned and are not replaced with the number of result files.

The test-report bounds are 1 MiB of UTF-8, the existing duplicate-key-rejecting
JSON parser's depth/node limits, at most 256 suites and 4,096 reported tests.
Here the suite bound counts Vitest file-result objects or Playwright suite
objects, not Vitest's reported nested-suite total. Playwright traversal
additionally limits suite depth and tests per spec.
Unknown envelopes, inconsistent totals and unsafe text refuse the summary;
unknown material in retained records stays literal. The
[source manifest](../../fixtures/test-reports/SOURCES.md) records the observed
Vitest 3.2.4/Playwright 1.56.1 captures and the native Jest controls.

`iac-event-summary.ts` supports the 0.10.1
[Terraform/OpenTofu plan-event route](../cli/MANUAL.md#readable-iac-plan-events).
It requires complete LF-delimited JSON events, at most 1 MiB and 4,096 records,
the pinned Terraform 1.11.4/OpenTofu 1.9.1 UI 1.2 version envelope, and one
consistent plan summary. At least two recognized `planned_change` records
must precede that summary. Each supported create/delete/update/replace row
keeps original timestamp, resource address, action, reason and provider
lexemes, and its original line ordinal. Missing reason remains visibly absent.
The full address, redundant resource fields and plan totals must agree.

Every other event, including version, diagnostics, unknown event types,
summary and output tail, remains byte-exact in source order. Extra or ambiguous
planned-change fields refuse the whole summary. These
[retained sources](../../fixtures/iac-events/SOURCES.md) do not admit apply,
destroy, import, `show -json` or a different command/version envelope. Both
new helpers keep I/O, raw storage and process completion in the CLI layer.

`kubectl-nodes.ts` supports the separate 0.10.1
[Node capture route](../../docs/KUBECTL-NODES.md). It preserves complete original
labels/spec and every non-image status value, using original quoted keys and
source paths. Only a validated image catalog is replaced with an entry count;
its full original remains in CLI-verified raw. Missing fields remain absent,
with no health, scheduling or quantity inference. No core registry is changed.

`kubectl-replicasets.ts` supports the separate 0.10.1
[ReplicaSet capture route](../../docs/KUBECTL-REPLICASETS.md). It preserves every
identity, full original owner-reference array and status object. A displayed
Deployment controller reference requires an explicit, unique `controller: true`
entry in the supported owner grammar; absent/false flags never imply control.
The profile performs no resource lookup and remains outside the default registry.

`kubectl-deployments.ts` supports the 0.10.1
[Deployment capture route](../../docs/KUBECTL-DEPLOYMENTS.md). It validates a
complete bounded inventory, emits every identity in source order and copies
each complete status object from its original source span. Desired replicas,
generation and deletion timestamps distinguish missing values from explicit
values. Other metadata/spec are omitted only behind CLI-verified raw recovery;
this helper is outside the default profile and automatic registries.

The pure `graphql/` modules support the [qualified introspection route](../../docs/GRAPHQL.md)
after v0.8.0. They validate the frozen query, bounded schema and complete source
facts, then produce the archived compact schema view. Unsupported input returns
no replacement. This helper is composed by the foreground curl CLI, outside the
core profile and automatic registries; the CLI owns exact original persistence.
See [provenance](../../docs/GRAPHQL-PROVENANCE.md) and `tests/graphql-projection.test.ts`.

The internal `gh-actions*` parser/view is separate from the conservative registry
below. Its bounded first view omits bytes and is eligible only behind the CLI's
verified whole-output receipt. It exposes exact UTF-16 source spans and original
line locations; it performs no filesystem, network or model I/O. See the
[native terminal contract](../cli/MANUAL.md#github-actions-matrix-logs-unreleased-candidate).
Its `gh-actions-scope.ts` helper validates complete native Run headers and retains
all original command echoes as the script identity. Expanded comparisons require
both full script excerpts and an exact result subject; they preserve `UNKNOWN
STEP`. Headers, steps, observed job occurrences and process completion bound the
scope. The independent proof scripts reconstruct native frames without importing
production parsers or spans, and the public jq gate requires all six expected jobs.
Verified Run headers are script source: their echoed literals cannot become
execution failures, result subjects or sibling results, including when the first
command is unsupported. Unverified headers retain their evidence. Native nested
TAP failures keep their original indentation, assertion body and exact diagnostic
continuation range instead of showing only the later parent-suite failure.

## Registered profiles

`profiles`, `runnerProfiles`, and `formatProfiles` are internal readonly arrays, not package subpath exports. Consumers use `filter` from `hugr-lean/core`.
Each entry implements `match(argv): boolean` and `reduce(output, observation): Reduction | undefined`; core resolves identity and validates/renders the result. Docker and Turbo were published in 0.8.0; see the [extension guide](../../docs/EXTENSIONS.md).

| ID | Bounded invocation / success grammar (source owns exact closed flags) | Retained evidence / permitted change |
| --- | --- | --- |
| `docker-ps` | Only literal docker ps, docker ps -a, docker ps --all; complete ASCII default seven-column table, uniform LF or CRLF, native minwidth 10/padding 3 | All headers and nonempty cells are required source spans; adjacent tabs retain empty PORTS; original row order and line endings stay. Only column padding becomes tabs. Unknown/ambiguous/malformed/Unicode/header-only/incomplete output, failures and unsupported invocations decline |
| `turbo` | Literal `turbo [run] lint`, `build` or both distinct tasks; at most eight argv elements; distinct `--log-order=stream` or `--log-order=grouped`, `--log-prefix=task`, `--no-color` only. Pinned 2.9.6/2.8.21 banner grammar, complete successful streamed or grouped report with consistent task/cache totals; source owns full admission | The direct registered reducer folds repeated task prefixes and summarizes validated generated inventory rows. The built-in core filter and captured-shell route use the report renderer, which can also prepend source-backed warning examples, leaving original diagnostic lines in their task blocks. Direct interactive Turbo stays native. [Source](turbo.ts), [CLI route](../cli/MANUAL.md#turborepo-task-reports), [evidence](../../docs/benchmark/turbo-warnings.md) |
| `cargo-test` | Direct Cargo; existing default/--lib multisuite/doctest grammar delegated to cargo.ts; 1.98 captured delta workspace/packages/excludes/features/target/profile/selectors and bounded libtest flags; POSIX and Windows path spellings (backslashes, drive/UNC/verbatim roots, `.exe`); headers and doc-test rows never mix hosts in one output | Finish, every executable/doctest header/summary, ignored names/reasons and doctest metrics; validated passing/compile progress removable |
| `cargo-build`, `cargo-check` | Direct build/check; 1.98 captures, closed workspace/package/exclude/features/profile/target/lib/bin/example flags in cargo-build.ts; legacy build delegated | Finish/locking/warnings/context retained; only leading compile/check progress removable; later progress protected |
| `pytest` | Direct pytest or python/python3 -m pytest; 9.0.3/pluggy 1.6.0; existing default/quiet/literal paths/doctest grammar in pytest.ts | Wrapped passing progress removable; skips/reasons/warnings/root/config/summary protected; R01 xdist/plugin delta exact |
| `go-test-verbose` | Direct Go; existing serial ./.../cache/no-test/log grammar delegated to go.ts; 1.27.1 text delta -v/-race/-cover/literal -run/-count/-parallel with final . | Logs/skips/summary/coverage and whole nested/parallel trees retained; unrelated quiet flat roots removable |
| `jest` | Direct or explicit `npx` Jest; plain human PASS suites, uniformly verbose/nonverbose, valid describe depth and successful consistent totals | Every complete source row, including PASS/check markers, headings, blanks, timings and trailers; config-only reporters can emit identical user evidence. Plain output stays exact (`not_smaller`) |
| `vitest` | Direct or explicit `npx` Vitest; existing plain passing grammar validates, but does not reduce | Every source row, including per-file timings, blanks, banner and summaries; configured reporters can emit identical user evidence. Plain output stays exact (`not_smaller`); core-owned safe presentation normalization remains possible |
| `git-status` | English human long `git status`; ordered known sections/state, unquoted restricted paths and native labels | Branch/tracking/merge/conflicts, entries/renames/submodules/blank lines; delete only enumerated context-valid advice |
| `rg` | Explicit `-n`/`--line-number` with known options; only unambiguous `file:positive-line:content` records | Exact match order/multiplicity and line/content/endings; group only consecutive equal full paths under a source-backed header |
| `tsc` | Direct tsc/tsgo or npx/npx --no-install tsc; -b/--build, one project, --verbose --pretty false, optional --force; classic 5.9.3 and native forced-build witnesses. tsgo requires --force. Direct --force may omit the solution path for tsconfig.json. | Only repeated identical consecutive timestamp prefixes removed; first/group, bodies, paths, reasons, ordering, mixed line endings and terminal blanks retained |
| `node-test` | node/tsx --test with optional --test-reporter=tap and --test-concurrency=N before literal paths. Node also accepts default or explicit --test-reporter=spec | Silent passing leaf TAP blocks, including YAML duration_ms, removable; retained parent/critical blocks and footer retain native durations; envelopes/plans, comments/skips/todo retained; depth <=32. Flat plain Node spec with only passes keeps the eight original summary lines. Diagnostics, nested suites, skips, todo, missing final newline and inconsistent counts remain exact. |
| `go-test-json` | Direct go test; go-mode.ts final JSON booleans win over bench; Go 1.27.1 event subset | Redundant test run/pause/cont and exact-zero pass removable; every Output, package/skip event, nonzero elapsed and association retained; benchmark-bearing output streams refused, but -bench alone does not forbid ordinary test-stream reductions |
| `pnpm-install` | Direct pnpm install; original --ignore-scripts AND --ignore-pnpmfile; optional --offline/--frozen-lockfile/--store-dir PATH; footer 10.18.3 | Validated progress only; warnings/peer tree/dependencies/blanks/timing retained; no lifecycle inference |
| `cargo-clippy` | Direct cargo clippy; Cargo/rustc 1.98, Clippy 0.1.98 captures; closed workspace/package/features/target/profile flags, optional -- -D warnings | Leading compile/check only; entire warning/snippet/caret/help/summary/later-progress suffix exact |
| `eslint` | Direct/absolute/npx/npx --no-install; literal targets, optional --config PATH/--fix; 9.37.0 stylish warning-only exit-zero subset | Remove one outer LF at each end (two bytes), never interior evidence; LF-only, <=1,048,576 UTF-16 units, <=4,096 files/16,384 warnings/256 continuations per record |
| `biome` | Direct/absolute check/lint; 2.2.6 plain LF captured grammar; format/write/unsafe/JSON/forced color exact | Decorative header bars only; all diagnostics/source/fix prose/footer and exact padded-blank + empty-line terminal pair retained |
| `ruff` | Direct/absolute check; explicit --output-format=json (or split form) AND --exit-zero; optional --isolated/--no-cache, literal paths; 0.14.0 captures | Canonical JSON layout only; all tokens/edits/ranges/messages preserved; raw no-LF EOF stays no-LF |
| `go-mod` | Direct get/mod download/mod tidy identity; only default get reduces; Go 1.27.1 captures, no version-selector rewriting | Download deleted only with unique later same-version added/upgraded row; SemVer ordering/path-major constraints; requested -v/-x/-json exact |
| `pyright` | Direct/absolute --outputjson followed by ASCII literal paths; schema version exactly 1.1.408, no error diagnostics | Canonical layout only; all warning/info/version/time/count/metric tokens and native two-LF EOF retained |
| `pylint` | Direct/absolute or python/python3 -m pylint; explicit --output-format=json/json2, flags before ASCII .py operands; 4.0.4 captures | Separate diagnostic-array vs messages/statistics schema; canonical layout only; every token and whole terminal whitespace retained; clean JSON2 score 10.0 refused |

Launchers are per-row, never inferred from npm scripts or rewritten Node commands. In this registered profile table, explicit Jest/Vitest reporter flags decline; config-only reporters cannot be authenticated from argv/grammar, so whole-row retention protects admitted shapes. The separate captured-document JSON selector above does not change those profiles. Core-owned safe presentation normalization remains distinct from plaintext reduction.
All reductions require complete shell exit 0. Controls, unknown rows, inconsistent summaries and unsupported layouts refuse; supported warnings/logs survive. [Core](../core/MANUAL.md) owns conditional SGR handling. T01/pnpm/ESLint/Biome/Go JSON/Pyright/Pylint require unknown presentation; layout bounds differ, so LF/CRLF support is not universal.
Closed limits include Cargo-test <=64 argv, <=8 packages/excludes/skips, <=16 features/1024 characters, <=128-character target; Go text count <=100, parallel <=256, name depth <=128; T01 <=128 unique projects, final root binding and exact EOF. pnpm <=1,048,576 UTF-16 units/10,000 rows, counters <=1,000,000 and package count <=10,000. These local caps supplement core UTF-8 input limits; source spans remain UTF-16.
Ruff/Pyright/Pylint share [json-layout.ts](json-layout.ts): parse/schema first, compact only outside-string whitespace, require canonical token round-trip. Duplicate keys/alternate escapes/noncanonical numbers refuse; no JSON reserialization. Pyright requires exactly native two-LF ending; Pylint requires LF-ending full terminal whitespace. Optional Pylint flags: --persistent=no, --jobs=1, --exit-zero, --reports=yes, --rcfile=PATH, each once. Actual exit 0 is always required, even without --exit-zero.
Default automatic reducers (`auto-cli`, `auto-files`, `auto-snapshot`, `auto-cdp`, `auto-json`) take one frozen `AutomaticObservation` and return a source-backed `Reduction` or `undefined`; [automatic.ts](../core/automatic.ts) runs them in that order after the legacy registry. `auto-cli`: exact `ps -axo|-eo pid,ppid,stat,comm`, `ls -l|-la|-al [--] [path]`, ffmpeg with mandatory progress flags; cells become tab-separated, ffmpeg keeps only the final `progress=end` block; numeric cells stay within kernel/int64/uint64 bounds or refuse. `auto-files`: glob/grep common-prefix factoring with counts equal to metadata; grep suffix ambiguity refuses; directory read drops only `<entries>` tags. `auto-snapshot`: ref-leading Playwright/DevTools rows under the frozen hierarchy/container grammar. `auto-cdp`: nodes as optional-cell columns/rows within 25,000 cells, consistent field order and no key aliases. `auto-json`: whitespace-only compaction within 25,000 nodes/records. Full table: [coverage](../../docs/COVERAGE.md#automatic-native-views).

The retained Kafka candidates are absent from the default registry after the utility HOLD. They are exercised only through explicit research injection; normal public core and plugin calls retain generic JSON fallback. They recognize the method/schema contracts tested with `kafka-mcp` 0.2.8. Search retains named fields in each occurrence, including partition/offset/timestamp and the original member order. Only exact lexical repeats of `value` or `headers` can become `{"sameAs":{"partition":0,"offset":2}}`, referring to that same field of an earlier inline record in this result. The address is taken from source lexemes; references have no chains and are used only when shorter than the original field. Native payload strings and string-valued header objects cannot collide with this nested reference object. The surrounding `referenceEncoding`/`records` wrapper declares the notation; it does not add a native observation. Copy emits a text view whose `=N` references an earlier inline value at the same field path in `results[index=N]`. Every occurrence, producer fact, partial failure, old provenance header and current receipt remains reconstructible. Tool names may have the documented alphanumeric/underscore/hyphen host namespace. Binary versions and physical cluster identity are not authenticated by this recognition. Unknown variants retain existing fallback. Qualification status and narrow argument sets are in [the execution evidence](../../docs/plans/observed-output/EVIDENCE.md); no live CDP/WS/SSE reducer is added. Reconstruction and smaller bytes do not establish model comprehension or token savings; those need a separately frozen utility evaluation.
Git requires a native footer for ordinary unstaged/untracked-only output; complete staged or explicit merge variants may end after entries. Quoting/escapes/localization/porcelain/rebase advice decline.
Ripgrep numeric-only/colon-bearing/Windows-drive paths, columns, context/headings, or ambiguous numeric content delimiters decline; ordinary content colons remain valid.
Version pins are capture bounds, not authenticated runtime binaries; identical text from another producer can be indistinguishable. Exact argv/source/provenance and named tests live in the per-family CASES/SOURCES links in [coverage](../../docs/COVERAGE.md); Cargo-test/Go JSON/T01 pins live in CASES. Legacy [runners](../../fixtures/runners/SOURCES.md)/[formats](../../fixtures/formats/SOURCES.md) and utility evidence are reused. Exact-ledger families have no new parsers or support promise.
