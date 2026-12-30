# Changelog

See the [distribution ledger](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/DISTRIBUTION.md)
for verified archive identities. Dated sections describe each release.

## Unreleased

- Correct modern MCP stdio result envelopes and discovery/catalog cache hints for 2026-07-28 clients; retain legacy recall and initialization behavior.

- Publish the exploratory engineering-task economy article, distinguishing context-transfer measurements, deterministic recovery replay and Evidence Atlas results from actual model billing.

## 0.16.3 — 2026-12-27 (candidate, unpublished)

- Qualify one native-launch archive for Linux x64 and arm64 with an explicit glibc 2.39 boundary; unsupported libc/architecture retains native execution. Preserve existing macOS and standalone routes.
- Preserve exported Bash functions, opaque inherited environment bytes and custom shell identity in the Linux process launcher; avoid recursive helper file aliases during native PATH fallback; unqualified or unavailable preserving entries keep native execution instead of losing state. The installed matching helper retains existing qualified capture.

- Provide the exact version-specific native corresponding source and relink
  materials separately from the small npm archive, including the linked
  component notices and electronic fulfillment offer in NOTICE. Keep the
  original project source under MIT and preserve applicable third-party terms.

## 0.16.2 — 2026-12-24

- Add the npm ownership marker and stdio manifest for the MCP Registry.
- Use the same macOS release suite on Intel after a verified ARM64 capacity
  cancellation. The CLI, recovery and runtime dependencies are unchanged.

## 0.16.1 — 2026-12-17

- Add the npm ownership marker and versioned stdio configuration for the
  official MCP Registry. The CLI and `lean_recall` behavior are unchanged.

## 0.16.0 — 2026-12-17

- Expose saved reports to a trusted local MCP client with `hugr-lean mcp`.
  The stdio server offers one tool, `lean_recall`. No shell activation
  or extra runtime dependency is required.
- Search with CLI selectors or read a log tail and bounded pages. Continuing
  a page rechecks the receipt and original. Passing only the ID returns the
  complete log. CLI recall and the existing storage policy are unchanged.

## 0.15.0 — 2026-12-16

- Inspect a saved report by test name, diagnostic marker, duration or nearby
  lines with `--test`, `--errors`, `--slowest` and `--around`. Set `--context`
  for surrounding lines. The original remains available for exact recall.
- Get the verified record ID on stderr with `filter --receipt`. Discover
  selectors in `recall --help`, `doctor --agent` and the existing `lean_recall` tool.
- Add an optional `hugr-lean omni -- PROGRAM [ARGS...]` command for users who
  separately install Omni alongside Lean. Lean still installs with zero runtime
  dependencies. Existing activation, diagnostics, shell and filtering work on
  their own.

## 0.14.0 — 2026-12-15

- **Local storage changes.** Before showing a shorter view, Lean requires an exact
  inverse or a verified local copy of the captured original. This includes the
  standalone `filter` command. If storage or verification fails, the original passes through.
- New records are plaintext and expire after 72 hours by default. Set
  `HUGR_LEAN_RAW_TTL_HOURS` to a positive whole number of hours or `never`.
  Search with `recall ID --find TEXT` or read a range with `recall ID --lines A-B`.
- The optional OpenCode adapter defaults to conservative `lossless` mode with
  verified local storage. Setting `raw: false` leaves the output unchanged.
  Select `mode: "summarize"` explicitly to opt into broader summaries.
- Expose `on --process --` through the existing launcher. Add Git repository and exact
  branch scopes to persistent activation and report the selected scope in agent diagnostics.
- Preview and remove generated shell setup with `uninstall`. Explicit `--purge` also removes
  validated originals in both default stores. npm package removal stays a separate step.

## 0.13.0 — 2026-12-15

### Node spec test output

- Summarize complete, flat Node spec reports containing only silent passes.
  Keep all eight original footer lines, including totals and duration.
- Support the default reporter on modern Node and explicit
  `--test-reporter=spec`. Failures, unexpected output, nested suites,
  skips, TODOs and mismatched counters keep the entire report.
- Include TAP and spec examples and publish the [repository workflow measurements](https://github.com/gustavomhss/HuGR-Lean/blob/38a6b7d338cf0d88f20099ed7d1acf91a6f419da/docs/benchmark/agent-tasks/repository/README.md).

## 0.12.1 — 2026-12-15

### Check Lean inside your agent

- Run `hugr-lean doctor --agent` in your agent’s shell tool. The report separates
  global activation from a live search through a detected Lean shell. Run the
  printed verification command in a separate call to check what the agent sees.
  Add `--json` for structured output. Plain `doctor` keeps its existing format.
- `on` and `status` flag a possible conflict with `NODE_OPTIONS` without
  printing its value.
- [Complete-task measurements](https://github.com/gustavomhss/HuGR-Lean/blob/12f39ba5fddaaacdf1f43b2fac2fa71c5c7f197d/docs/benchmark/agent-tasks/README.md)
  use 0.11.0 reports. With an 8,192-token response budget, both conditions
  scored 8/8. Total tokens fell from 67,115 to 39,559 across those trials.
  One investigation used 18.80% more tokens. The smaller-budget pilot scored
  4/8 in each condition.

### Unpublished candidate

The [0.12.0 run](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49466968613)
stopped before npm publication. The native kubectl proof rejected the CLI
entry change. Version 0.12.1 pins the diagnostic and its dependencies for
that proof and retains the original codec checks.

## 0.11.0 — 2026-12-13

### Readable noise reduction

- Count only validated silent passes in the exact retained Jest 30.2.0 JSON
  command; preserve native stderr, diagnostics, retries, unknown records and
  exact original stdout recovery.
- Share literal identical artifact inventories across the exact grouped Turbo
  command, preserving task identities, distinct lists, warnings and native
  stderr. Default and interactive routes are not newly admitted.
- Group consecutive Docker replicas with identical routine fields on the
  explicitly invoked Linux Bash `hugr-lean-shell` route. Exceptional rows stay
  literal; return native stdout unless the complete view saves at least 70%
  in bytes with verified raw recall. Global activation remains unchanged.
- Require at least 1 KiB and 10% displayed-byte reduction for mixed-failure
  TAP summaries, including the full recovery receipt; otherwise retain the
  original. Historical task economics remain partial improvement, not
  demonstrated savings versus native.

Integrated Linux evidence: Docker 75.36% live and 75.90% frozen local display
tokens; Turbo 80.48% grouped displayed bytes; 3,242 general tests pass with no
failures and five existing skips. These are bounded observations, not total
task-token savings or release-archive certification.

## 0.10.2 — 2026-12-12

### Reduce routine report repetition

- Count silent passed tests by suite. Keep complete failure, retry/flaky and
  unknown test records with source associations. Known Playwright skips retain
  every original value and complete annotation arrays in a compact wrapper.
- Present reconciled Vitest counts once and leave validated routine timing and
  runner settings in the recoverable original. Unknown or diagnostic metadata
  remains visible with original JSON value spans.
- Present IaC changes as a named table. Share the provider only when every
  original provider lexeme is identical; otherwise retain a provider column.
  Keep timestamps, resource addresses, actions, reasons, original line numbers
  and all other events, including diagnostics, in source order.
- Require at least 70% weighted byte reduction and a strict majority of cases
  at or above 70% in each of the original five-test/eighteen-IaC cohorts. The
  installed proof counts the full displayed stdout, including recall footers,
  and binds every source ID, byte count and SHA-256. A missing or refused case
  cannot silently improve the denominator. These measurements are not tokens.
- Retry exact-version npm readback up to twelve times after publication, without
  repeating publication. Available bytes still require the same identity,
  integrity and byte-for-byte checks; a mismatch fails immediately.

## 0.10.1 — 2026-12-12

### Release qualification repair

- Target the existing outer-FIFO preservation mutation at the shared
  `captured-shell` module, where its unchanged admission guard now lives.
  Keep both mutation assertions, expected failures, exact source restoration
  and the final restored-green replay unchanged.
- Retain the failed, unpublished `v0.10.0` tag and its release evidence. Its
  native GH lane stopped before publication because the mutation probe still
  targeted the former module; this version does not move that tag or reuse
  its archive as a published 0.10.1 package.
- Carry the five bounded report families documented in the 0.10.0 candidate
  notes below: Deployment, ReplicaSet and Node inventories; readable
  Vitest/Playwright JSON; and completed Terraform/OpenTofu plan events.
  Original diagnostics and verified full raw recall keep the same contract.
- Qualify the new versioned archive through the unchanged canonical release
  matrix and exact npm byte readback. This repair adds no product route,
  producer campaign, external model call or new registry/activation ID.

## 0.10.0 — 2026-12-12

### Readable JSON test reports

- Add the exact captured commands `vitest run --reporter=json --config vitest.config.mjs`
  and `playwright test --reporter=json --config playwright.config.cjs`, using
  retained Vitest 3.2.4 and Playwright 1.56.1 sources.
- Abbreviate only known passes without reported diagnostics. Preserve complete
  retry/flaky/skip records, prior failure messages, logs, attachments and unknown
  fields with their source association; do not infer missing attempt history.
- Keep reporter counts and metadata as original JSON values. Jest, failed
  commands, process stderr and unsupported reports remain native. Publish a
  smaller view only after verified full-original storage and default recall.

### Readable IaC plan events

- Add two literal Terraform/OpenTofu plan commands with the archived
  `-input=false -refresh=false -lock=false -json -out=change.plan` arguments and
  matching Terraform 1.11.4 / OpenTofu 1.9.1 event identities.
- Preserve each known change's original timestamp, address, action, reason and
  provider lexemes. Keep all other events literal, including diagnostics,
  unknown events, output/sensitivity metadata and tails, in original order.
- Reconcile native plan counts, counting a replacement as one event that
  contributes to both add/remove totals. Unknown or contradictory changes
  preserve the whole source. State, saved-plan and apply routes remain outside
  this completed-event addition.
- Reuse the existing captured-document boundary and verified default raw
  recovery. No new producer collection, external model or codec dependency.

### Node inventory summaries

- Add one bounded `kubectl get nodes --chunk-size=0 -o json` summary on the
  existing explicitly selected Linux Bash capture route.
- Preserve every Node identity, full labels/spec and every original non-image
  status value, including unknown fields, conditions, quantities and timestamps.
  Make no health, scheduling or free-capacity inference.
- Show known image catalogs as entry counts with their full-JSON source paths;
  malformed or unknown catalog entries remain native. Reuse verified default
  raw recall and all existing capture, cancellation and fallback behavior.
- Extend one normal installed-package proof to all three resource reports,
  preserving historical corpus expectations and original-byte evidence.

### ReplicaSet inventory summaries

- Add one bounded `kubectl get replicasets -n <namespace> --chunk-size=0 -o json`
  summary on the existing explicitly selected Linux Bash capture route.
- Show only an explicitly declared Deployment controller reference and preserve
  the complete original owner-reference array and status object for every
  resource. Missing, empty and false controller fields remain distinct.
- Reuse verified default raw recall and existing document cancellation/fallback.
  Ambiguous controllers, unsupported ownership, namespace mismatches and failed
  native commands retain original output.
- Extend the normal installed proof to exercise both Deployment and ReplicaSet
  routes from one tarball and installation; retain original source measurements.

### Deployment inventory summaries

- Add one bounded `kubectl get deployments -n <namespace> --chunk-size=0 -o json`
  summary on the existing explicitly selected Linux Bash capture route.
- Retain each resource's identity, requested replicas, generation, deletion
  timestamp and complete original status object; preserve all condition
  messages and unknown status details without reserialization.
- Publish only after verified default RawStore recovery. Failed commands,
  stderr, incomplete/unsupported sources, pagination, cancellation, unavailable
  storage and nonprofitable views retain their original output.
- Reuse the existing GH capture guard and document lifecycle through shared
  CLI selectors. No new activation, foreground route, raw namespace or decoder.

### Qualification and research disposition

- Add a `readable-reports` native Linux release lane over the exact checked
  archive alongside the six existing lanes; retain the canonical general
  Linux/macOS/Windows matrix and registry byte-readback publication gate.
- Close the bounded W03/W04 delivery scope without importing historical codec
  scores. Archive SQL research #243 unmerged on its unchanged HOLD head;
  no SQL runtime route is activated.

## 0.9.0 — 2026-12-12

### Readable output and original recovery

- Summarize silent passing blocks in complete flat Node TAP reports with failures;
  retain every failed block and final count verbatim. Save the complete original
  before exposing the summary and its recall receipt. Unsupported or uncertain
  failed TAP remains unchanged.
- Keep accepted profile presentations intact instead of shortening them a second
  time. Preserve the existing original-recovery trigger and keep the original if
  required storage fails or the full presentation plus receipt is not smaller.
- Add bounded literal search to original-output recall, retaining original line
  coordinates and explicitly reporting incomplete results. Full and line-range
  recall keep their existing exact-text behavior.
- Show each structured event occurrence as a complete row, including repeats.
- Preserve ambiguous JSON originals when a literal collides with an emitted
  reference, and retain the exact ESLint foreground transcript including its
  closing newline.

The mixed TAP change belongs to the explicit summary API and does not broaden
native process activation. See the [integration scope](https://github.com/gustavomhss/HuGR-Lean/blob/0a6865678e1b5d314089933b9a00f47ab4391d2f/docs/plans/LEAN-NOISE-EDITOR-DELIVERY.md).

### GraphQL and verified original storage

- Integrate the qualified GraphQL introspection view into the normal package's
  foreground curl route: canonical GET and literal JSON POST, complete-schema
  checks, compact readable output and exact original recovery. Other POST forms
  and unsupported process boundaries remain native; see [scope](https://github.com/gustavomhss/HuGR-Lean/blob/0a6865678e1b5d314089933b9a00f47ab4391d2f/docs/GRAPHQL.md).
- Add `RawStore.putVerified()` to verify the published original under the same
  lock before returning its ID or evicting an older record. Existing `put()`,
  raw/2 format, serial scanning, capacity and TTL behavior remain unchanged.

## 0.8.0 — 2026-12-08

This release adds conservative native extensions, exact recovery where the route supports it,
and fail-closed release and process-boundary hardening.
See the [extension guide](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/EXTENSIONS.md)
and [evidence index](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/benchmark/EXTENSION-RESULTS.md).

### Added

- Native Docker default container-table compaction (`docker ps`, `-a`, `--all`):
  preserve all seven displayed fields and order; replace only alignment padding.
  Compatible shell and descriptor checks retain native fallback (PR #189).
- Turborepo captured reports: fold task prefixes, summarize validated generated
  inventories and surface representative warnings by package without removing
  their original diagnostics. Direct interactive Turbo stays native (PR #190).
- Native foreground HTTP JSON view for literal `curl -q -fsS` HTTPS requests:
  shared lexical values, row schemas and URL recipes. Pipe/file output stays
  native; the view is not ordinary JSON or a byte-exact whitespace archive (PR #191).
- Native Linux Pod JSON v2 comparison for explicit namespace, equality selector
  and JSON output. Retain exact pod/container evidence and self-contained original
  bytes using `hugr-lean recover kubectl-pods-json-v2`. Bash/Zsh foreground and
  bounded OpenCode/Bash host qualification; `describe` stays native (PR #195).
- Foreground Bash/Zsh GitHub Actions matrix-log compaction with evidence-first views,
  verified local storage and byte-exact recall (PR #217). PR #233 integrates the separately
  qualified Linux Bash generic captured-shell entry, including global on/off. Ordinary
  non-TTY direct producer calls and unqualified routes remain native.

### Preservation and validation

- Enforce the [native process contract](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/NATIVE-PROCESS-CONTRACT.md):
  one wrapper, no agent-specific interception or command rewrite; unqualified GH
  routes explicitly delegate natively. Preserve the legacy explicit API separately.
- Harden release delivery with closed package staging, general checks on Linux/macOS/Windows,
  pinned retained-research validation, native Linux lanes including the exact GH generic-shell
  proof, exact transfer admission and
  npm registry byte-readback before GitHub Release creation (PR #226).

- Preserve actual native shell/argv and refusal boundaries for the new routes.
  Correct the Docker installed-proof observer and retain frozen measurement
  sources and all prior failure evidence. The integrated Linux and kubectl
  matrix CI passed at c22a8a5; four general-suite skips and the optional
  OpenCode Docker skip remain documented.
- Integrate research evidence and conservative MCP argument-snapshot handling
  while keeping Kafka reducers absent from the default automatic registry (PR #202).
  Subsequent packing, request-boundary and Git research is retained without
  production activation. Guarded Git matched replay (#218) passed 18/18 real
  receipts, 71.89% complete-token reduction, 288/288 facts and nine identical
  answer pairs on its controlled workload. GitHub Actions matrix logs were integrated in
  #217 for the qualified foreground Bash/Zsh route and #233 for the qualified existing Linux
  Bash generic captured shell. Ordinary non-TTY direct producer calls remain native.
  The canonical [feature ledger](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/FEATURES.md)
  separates active routes, exact-only corpus and research decisions.
  See the [research ledger](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/RESEARCH.md).


## 0.7.0 — 2026-12-03

- Add `hugr-lean on --terminal` for a managed Bash or Zsh session. Run supported `bun install`, `bun build` and `bun test` commands normally and compact their recognized successful reports. Bun keeps its foreground PID, terminal descriptors, signals and exit status.
- Add automatic filtering for supported verbose `tsc` and `tsgo` reference builds, Vite builds, Vitest runs and ESLint reports. The package-script paths cover recognized commands through Bun, npm, pnpm and Yarn, including the qualified React and TypeScript configurations.
- Preserve unfamiliar output and failed reports in these paths. The managed session preserves terminal ordering, resize events and supported systemd OSC 3008 context sequences.

## 0.6.0 — 2026-12-03

- Add `hugr-lean on`, `off` and `status` for per-user activation in Bash and Zsh on Linux and macOS. Supported shell calls use native tools through the configured PATH. Direct terminal filtering starts with explicitly formatted, numbered ripgrep output.
- Add `hugr-lean launch -- <program> [args...]` for process-scoped activation through inherited `SHELL` and PATH.
- Reuse the process relay for managed shell and terminal output. Failed, interrupted and unrecognized output retains the original bytes.

## 0.5.0 — 2026-12-02

- Add `hugr-lean-shell` for native shell selection. On POSIX a relay outside the command group preserves captured bytes when that group receives SIGKILL and the harness keeps its result pipes open.
- Keep stdout and stderr independently writable. Successful executions with complete, recognized output can reduce. Failed or interrupted executions retain the original bytes.

## 0.4.1 — 2026-12-02

- Preserve carriage-return frames for failed/unknown shell commands and output containing recognized failure terms. Successful non-diagnostic overwrite collapse is classified as lossy and requires recovery, even below the head/tail threshold.
- Preserve recognized failure continuation blocks across head/tail boundaries without the old 40-line limit. Indented lines resembling test successes are still continuations; conservative retention can produce larger summaries or unchanged output.
- Size read replacements exactly within `readCapBytes`, including the host wrapper and mandatory suffix but excluding the recall line. If no complete source row fits, return unchanged with `read_cap_unsatisfiable`. Webfetch retains its content-budget-plus-overhead contract.
- Correct recovery footers to `hugr-lean recall`; keep the registered OpenCode tool named `lean_recall`.
- Add `automatic?: boolean` to `SummarizeObservation`. The plugin disables this fallback after its own conservative pipeline so `automatic: false` is respected.
- Apply plugin `maxInputBytes` to every native string path before filtering, summarization or storage. Oversized text stays unchanged; direct `summarize()` calls still need a caller-owned input limit.
- Publish complete raw records before evicting unexpired originals. Prepublication failures retain those originals; postpublication failures can leave an extra record above normal admission limits. This is fail-safe retention, not a strict disk quota.
- Clean failed owner/recovery initialization only after identity checks, retain ownership on persistent temporary-file cleanup failures, and preserve both operation and cleanup errors in `AggregateError` when both fail. Ambiguous artifacts are not removed automatically.
- Preserve raw record read/validation errors together with handle-close failures, including when outer lock cleanup also fails; record reads no longer mask the original diagnostic.
- Correct release/distribution status: 0.4.0 is published. Preserve earlier candidate ledgers as dated history.
- Separate standalone CLI filtering, pure summarization and raw-store contracts; document published 0.4.0 preservation/cap limitations and recovery requirements.
- Qualify the historical private-corpus byte benchmark and inconclusive 12-pair A/B; clarify plaintext storage, ACL limits, lazy expiry and recall entering the host/model flow.

The dated 0.4.0 notes below retain release-time claims. Later audit findings show that its
absolute failure-preservation, lossless-cleanup and strict-cap claims do not hold for all inputs;
see [current delivery status](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/DELIVERY.md).

## 0.4.0 — 2026-10-12

- New default `mode: "summarize"` (Lean 2.0). Large tool outputs are summarized instead of passed through exactly: shell output above 4 KiB keeps about 1.5 KiB of head, 1.5 KiB of tail and the failure lines with their continuation lines; file reads cap at 8 KiB with an `offset=` continuation; webfetch caps at 8 KiB. Thresholds are configurable under `summarize`.
- Failures stay whole. When the exit code is nonzero or unknown, every failure line and its continuation block is kept regardless of budget; exit 0 output keeps failure and warning lines within a 4 KiB budget.
- Every lossy summary stores the complete original in the RawStore and ends with `[full output: lean recall <id>]`. Recall is available as the OpenCode tool `lean_recall` (registered by the plugin, optional line range) and as `hugr-lean recall ID [--lines A-B]`. Summaries are dropped (the original is kept) if storage fails or `raw: false`.
- Compound commands, pipes, host-truncated output and nonzero exits are now summarized as well.
- Lossless rewrites without recall: ANSI and carriage-return overwrite stripping, run-length marking of repeated shell lines, and compaction of read `N: ` line-number prefixes into one header line (`summarize.readLineNumbers: true` keeps them).
- A summary is never larger than its input. `RawStore` gains opt-in `evict` (oldest first), which summarize mode enables so a full store keeps admitting new originals.
- Offline replay on the owner's recorded sessions: 41.3% total reduction with the defaults (upper bound before recovery re-reads; see `docs/BENCHMARK_REAL.md`).
- `mode: "lossless"` keeps the 0.3 exact-evidence contract unchanged.
- Packaging for npm: first publication as `hugr-lean`, with description, keywords, homepage/bugs links, `publishConfig` (public access, provenance) and a smaller `files` allowlist (dist, README, CHANGELOG, SECURITY, LICENSE, NOTICE, license and fixture source notes, `docs/BENCHMARK_REAL.md`); internal module docs and `docs/history` no longer ship. The tarball drops from 235 to 191 files (481.5 kB to about 205 kB packed).
- README rewritten for external users; CONTRIBUTING.md and SECURITY.md added.
- `.github/workflows/release.yml`: on a `vX.Y.Z` tag (or manual dispatch with the tag) it checks the tag against `package.json`, CHANGELOG and `docs/RELEASE.md`, runs the full check on Linux, macOS and Windows, packs with a SHA-256, publishes to npm with provenance (secret `NPM_TOKEN`) and creates the GitHub release with the tarball, checksum and the `docs/RELEASE.md` section as notes.
- The real-host smoke expects the summarize default: small unknown output reaches the model with CRLF normalized to LF; failed output and `mode: "lossless"` stay byte-exact.

## 0.3.0 — 2026-10-12

- Restore host selection via `getProfiles()` and `tokenizeCommand()` from `hugr-lean/core`, preserving automatic and structured APIs added on integration. Selection snapshots are fresh, detached frozen arrays and records retaining the built-in functions.
- Pin every public runtime export and package entrypoint in tests and installed-consumer checks; exercise legacy, automatic and structured filtering with successful, unknown, failed and incomplete output.
- Retain `lean-package-<sha>` CI artifacts with the actual tarball, candidate identity, commit/tree/run provenance, archive digests/integrity, and byte-verified shipped license/source notes, including all automatic fixture source notes.
- Same-repository MIT port from `465fb4c04773f1a40733c9f4c334b980e3195646` (sibling of integration from `db76748`): `src/core/profile-selection.ts` and `tests/profile-selection.test.ts` copied unchanged; `src/core/index.ts` and `src/core/MANUAL.md` additions retained alongside newer APIs. `.github/workflows/ci.yml` snapshot probe and retained-package steps adapted to check the full current API, all tracked source notes, integrity and run attempt. No external donor implementation added.

## 0.2.0 — 2026-09-30

- Greenfield rebuild as a single modular TypeScript package: core, profiles, raw, OpenCode, CLI.
- Deterministic source-backed reductions for narrow native Cargo, pytest, Go, Jest, Vitest, Git and ripgrep grammars.
- Exact passthrough for unknown, failed, incomplete and unsupported output; conditional SGR only after grammar admission.
- OpenCode post-execution plugin, actual model-boundary proof and tested package-name/file loading.
- Optional bounded local raw recovery; atomic publication, concurrency handling and expiry.
- Installed CLI, tarball smoke, combined corpus, mutation-tested preservation and reproducible benchmarks.
- Per-module ownership, maintenance, manual, blast radius and enforced file-size/documentation checks.
- Third-party fixture provenance and distribution notices.
