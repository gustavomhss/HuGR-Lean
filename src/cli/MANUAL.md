# CLI manual

Use the standalone CLI to reduce the output a coding agent receives from its shell. Enable Lean
once for the shells that use your activation, then keep running the same commands. Start an agent
from that environment if it uses shell lookup through PATH, or use the explicit process or shell
setup below. Use `filter` when your integration already captures the output and execution facts.
The [native process contract](../../docs/NATIVE-PROCESS-CONTRACT.md) governs activation:
no per-harness tool hook, command rewrite or policy workaround. If the actual process
and stream boundary is not qualified, keep native execution and output.

Requires Node 22+. Install the published CLI with `npm install -g hugr-lean`, or build the
checkout and run `node dist/cli/index.js`. `tests/cli.test.ts` exercises the compiled entry;
clean-installed package/bin smoke is separate. Version 0.9.0 includes the GraphQL view,
literal original-output search and preservation corrections. Docker, Turborepo,
generic HTTP JSON, Kubernetes pod JSON and GitHub Actions matrix logs were introduced
in v0.8.0. See the [extension guide](../../docs/EXTENSIONS.md) for an isolated
preview setup and [delivery status](../../docs/DELIVERY.md) for the release boundary.

```text
hugr-lean filter --command 'cargo build' [--exit-code 0] [--complete] [--terminal-rendered] [--receipt]
hugr-lean filter --format json --exit-code 0 --complete
hugr-lean filter --format accessibility-scope --scope-ref REF --exit-code 0 --complete
hugr-lean recall --help
hugr-lean recall ID [--lines A-B | --find TEXT | --test NAME | --errors | --slowest N | --around LINE] [--context N] [--directory PATH]
hugr-lean raw list [--directory PATH]
hugr-lean raw get ID [--directory PATH]
hugr-lean raw purge [--directory PATH]
hugr-lean doctor
hugr-lean doctor --agent [--json]
hugr-lean omni -- PROGRAM [ARGS...]
hugr-lean launch -- PROGRAM [ARGS...]
hugr-lean on --process -- PROGRAM [ARGS...]
hugr-lean on [--repo [--branch [NAME]]]
hugr-lean status [--json]
hugr-lean off [--repo]
hugr-lean uninstall [--dry-run] [--purge]
hugr-lean --version
```
- For a source checkout, run `npm run build`, then `node dist/cli/index.js` with these arguments. The manifest declares bin `hugr-lean` at that compiled path; brackets above mark optional arguments.
- `omni --` is optional. Install `hugr-omni` alongside Lean to enable it.
  For global installations use `npm install -g hugr-omni@0.1.0` in the same prefix.
  Without Omni the command fails before starting a child. Other Lean commands
  do not import Omni. This command starts one noninteractive program with
  the supplied arguments, closed stdin and separate stdout and stderr. For example,
  `hugr-lean omni -- node --test --test-reporter=tap demo.cjs` runs a test file.
  Only a complete, supported success with empty stderr and at most 4 MiB of output
  can be shortened. Lean must verify recovery first. Other output passes through.
  After the main program exits, Lean allows one second for inherited pipes
  to close, excluding time spent writing to the consumer. It then stops remaining descendants. If the deadline
  expires, Lean forwards the collected bytes without reducing the report.
  Keep optional packages enabled for the native binaries. No separate service
  setup is needed. Interactive sessions, native shell execution and `launch`
  keep their existing contracts.
- `filter` uses conservative core/automatic/structured filtering, never `summarize()`. Changed text goes to
  the local raw store before replacement. Readback must match exactly or the
  CLI returns the input unchanged. There is no size-savings threshold for storage.
  Use `hugr-lean raw list` and `hugr-lean raw get ID`. Standard output carries
  only the view or original. Published 0.13.0 has no standalone filter storage.
- Shell `filter` requires nonempty `--command COMMAND` and never executes it. Structured mode uses explicit `--format` instead; mixing command/presentation flags refuses. `--scope-ref` is required only for `accessibility-scope`. See [formats and producer contracts](../../docs/STRUCTURED-TOOLS.md). Unknown, duplicate, missing-value, or extra arguments fail; `--exit-code N` accepts decimal nonnegative safe integers only.
- Exit status and completeness default to `unknown`; supply actual `--exit-code N` and `--complete` facts. Only complete exit 0 attempts [core filtering](../core/MANUAL.md); failed/unknown facts pass through.
- `--command` mode without `--terminal-rendered` uses [`filterAutomatic`](../core/automatic.ts) as a native `bash` observation: the legacy registry runs first, then automatic `auto-cli` (ps/ls/ffmpeg), `auto-cdp` and `auto-json` (listed JSON producers) views. Other input streams through unchanged. `--format` remains the advanced explicit structured path; see [automatic native views](../../docs/COVERAGE.md#automatic-native-views).
- Presentation defaults to `unknown`; `--terminal-rendered` explicitly enables conditional SGR handling for admitted grammar. Any CR prevents normalization; there is no redraw collapse.
- stdin is raw bytes. stdout is only the UTF-8 replacement or byte-exact original, without a result envelope or added newline; unsupported grammar, fatal UTF-8 decoding failure, or filtering exceptions retain original bytes. BOMs are not stripped.
- Admission cap is fixed at 4 MiB inclusive. Missing success/completeness streams immediately; exceeding the cap flushes buffered bytes and streams before EOF, preserving all bytes. No limit-override flag exists.
- All raw actions accept optional `--directory PATH`, defaulting to `~/.cache/hugr-lean/raw`; this flag is not accepted by filter, doctor, or version.
- `raw list` writes a JSON array plus LF; entries contain `id`, `createdAt`, and serialized `bytes`. Successful `raw purge` writes nothing and removes validated records, including unexpired ones; unrelated files survive.
- `raw get ID` writes stored text as UTF-8 with no added newline; an empty stored string succeeds. Missing/expired records produce empty stdout, `unavailable\n` on stderr, and exit 2.
- `--version` or `version` writes package version plus LF. `doctor` writes JSON plus LF with `version`, `node`, registry `profiles` IDs, `defaultRawDirectory` and installed `pluginURL`; use that URL in OpenCode config. It performs no host checks or raw-directory creation.
- `run` reports the program’s exit status. For the other commands, process exit 0 means
  success, including filter passthrough for a nonzero observed exit. Exit 1 means an
  argument, I/O, storage or version failure with an error message plus LF on stderr.
  Exit 2 means an unavailable raw get/recall. Doctor and version reject unsupported arguments.
- Raw defaults are 64 MiB serialized records and 72-hour lazy TTL. Callers must restrict ACLs on every OS; see [raw manual](../raw/MANUAL.md) and [coverage](../../docs/COVERAGE.md) for the implemented-versus-installed evidence boundary.

- In this build, `filter --receipt` writes a JSON line with `id`, `recall` and `help` on stderr after a verified save. It leaves stdout unchanged and emits no receipt on passthrough. Keep the streams separate. The ID belongs to this operation, even with concurrent writers. `doctor --agent` and its JSON `recovery` field describe discovery without reading any saved report.
- `recall --help` lists selectors. Pick one. `--test NAME` matches literal parts of recognized test names. `--errors` shows diagnostic markers. `--around LINE` centers on a 1-based row. These and `--find` take `--context 0-100` (default 2). `--slowest 1-10` ranks reported times without surrounding lines. The [raw search contract](../raw/MANUAL.md#recall-and-privacy) lists supported formats and limits.
- `recall ID` prints the stored original, or a 1-based inclusive `A-B`, `A-` or `A` line range.
- In v0.9.0, `recall ID --find TEXT` searches a case-sensitive literal and returns a bounded JSON view with original line numbers and two context lines on either side. It is mutually exclusive with `--lines`; no regex or shell interpretation is used. See the [raw search contract](../raw/MANUAL.md#recall-and-privacy). A valid search with zero matches is different from an unavailable record; it does not establish that semantically related content is absent.
  A `gh-actions:ID` receipt selects `~/.cache/hugr-lean/gh-actions` automatically;
  ordinary IDs retain the default raw directory. An explicit `--directory` overrides
  the directory for either form.
  The 0.4.0 footer says `lean recall`. Since 0.4.1, the footer names the executable
  `hugr-lean`. Use the
  same custom `--directory` as the writer. Missing, expired or evicted IDs exit 2 with `unavailable`.
  A line slice joins selected LF-delimited lines and is not a byte-range download. Recalling to
  another program or model exposes the returned text there.

## Agent activation check

Run `hugr-lean doctor --agent` inside the agent’s shell tool. This diagnostic
is available from 0.12.1. It does not activate Lean,
edit startup files, install components or use the network. It may start a
registered shell and ripgrep, so normal shell initialization still applies.

The diagnostic reads the global flag separately from shell selection. A
process started by `hugr-lean launch` can be active with the global flag off.
An existing agent may still use its old PATH after global activation.
The probe prefers a known Lean SHELL entry, then a managed Bash or sh on PATH.
It runs one fixed search of the installed LICENSE with separate output streams.
It compares the full output with the expected four rows. Failed, noisy or
unexpected output is inconclusive. The child’s stderr and environment values
are never copied to the report. The printed command includes the local
installation path.

With `--json`, read `activation` (on, off, unknown), `route` (SHELL, PATH bash,
PATH sh or null), `direct` (terminal or non-interactive), `probe` (grouped,
unchanged, unavailable or inconclusive), `reason`, `next` and `verify`.
The development build labels the diagnostic target `probeTarget: "child-shell"`.
Exit zero means the diagnostic completed. It does not guarantee filtering.
The probe’s child has its own streams. The calling agent might use an absolute
shell, merge outputs or call a producer directly. When `verify` is present,
run it as a separate ordinary agent tool call and inspect that tool’s output.
One path followed by four numbered rows means grouping. Four repeated paths
mean passthrough. Any other response is inconclusive. This tests only ripgrep.
Direct non-interactive GitHub CLI invocations remain unfiltered.

## Native shell selection

### Readable test reports

The 0.10.1 `test-report-summary.ts` route selects these literal commands
through `captured-document.ts`:

```text
vitest run --reporter=json --config vitest.config.mjs
playwright test --reporter=json --config playwright.config.cjs
```

The existing configured Linux Bash capture requires one non-login `-c`
command, `/dev/null` stdin and distinct stdout/stderr sockets. `runner.ts`
asks `captured-shell.ts` to authorize that boundary; a report selection alone
does not authorize capture. The relay requires complete exit-0 stdout and
empty stderr, with a 1 MiB input limit and 2-second idle/reply budgets for
these reports. Unknown commands, failed or incomplete output, unsupported
destinations and interrupted recovery keep native output and status.

The JSON view abbreviates known passed records without reported diagnostics.
Skips, todo records, earlier failures, flaky results, logs, annotations,
attachments and unknown record fields retain the complete original test
object and its suite/test source pointer. Report and suite fields retain
their original quoted keys and value spans. Vitest's final `passed` status
does not establish that there was only one attempt; populated
`failureMessages` always prevent abbreviation. The
[retained sources](../../fixtures/test-reports/SOURCES.md) record Vitest
3.2.4 and Playwright 1.56.1; the archived Jest commands remain native in
0.10.2. The published 0.11.0 exact Jest JSON addition inherits native stderr and
requires complete successful stdout and verified raw recovery; other routes
retain their empty-stderr gate.

The CLI publishes a view only after `RawStore.putVerified` saves and reads
back the complete original and the view including its normal `hugr-lean
recall ID` footer is smaller. Full, line-range and literal-search recall
use the existing default raw store. The separate legacy plain Jest/Vitest
profiles and `filter` command retain their existing contracts.

### Readable IaC plan events

The 0.10.1 `iac-event-summary.ts` route selects only these existing
literal command spellings, without adding or rewriting any producer argument:

```text
terraform plan -input=false -refresh=false -lock=false -json -out=change.plan
tofu plan -input=false -refresh=false -lock=false -json -out=change.plan
```

It uses the same successful complete captured-document boundary, limits and
verified default raw publication as the test-report route. The
[retained sources](../../fixtures/iac-events/SOURCES.md) pin Terraform
1.11.4 or OpenTofu 1.9.1 with UI 1.2. Recognized `planned_change` records
become readable lines containing their original timestamp, address, action,
reason and provider lexemes. Version, summary, diagnostics, unknown events
and output tails remain literal and in source order. The profile validates
the declared plan totals against every recognized change.

Apply/destroy, `show -json`, alternate argv, other version envelopes,
nonzero outcomes, stderr, incomplete events and ambiguous planned changes
remain native. The summary describes the observed plan; it does not execute
or approve an infrastructure change. These selectors are outside the core
profile and automatic reducer registries. Publication receipts are tracked in
[distribution status](../../docs/DISTRIBUTION.md); integrated qualification
remains in [delivery status](../../docs/DELIVERY.md).

### Readable Node inventories

The 0.10.1 [Node summary](../../docs/KUBECTL-NODES.md) accepts only
`kubectl get nodes --chunk-size=0 -o json` on the existing configured Linux
Bash capture. It keeps complete original labels/spec and every non-image
status value, with image catalog counts and verified full JSON recall. It
does not infer readiness, schedulability or free capacity. Selectors, namespace
flags, single-item inventories and unsupported sources remain native.

### Readable ReplicaSet inventories

The 0.10.1 [ReplicaSet summary](../../docs/KUBECTL-REPLICASETS.md) accepts
one literal `kubectl get replicasets -n <namespace> --chunk-size=0 -o json`
command through the existing explicitly selected Linux Bash capture. It shows
every ReplicaSet, its declared Deployment controller reference and the complete
original owner-reference array and status. The normal default raw receipt
recovers the exact full JSON. No health or live-controller lookup is inferred.

### Readable Deployment inventories

The 0.10.1 [Deployment summary](../../docs/KUBECTL-DEPLOYMENTS.md) accepts
one literal `kubectl get deployments -n <namespace> --chunk-size=0 -o json`
command through the existing explicitly selected Linux Bash capture. It shows
every Deployment and its complete original status, then a normal default-store
recall receipt. Failed/unsupported commands and pipe/file destinations retain
native behavior. This is separate from the Pod route below and adds no decoder.

### Candidate pod JSON recovery

The v2 format published in v0.8.0 uses `hugr-lean recover kubectl-pods-json-v2 < view.txt`.
It receives only the serialized view and verifies the original plus the entire
visible index before stdout. Existing v1 views retain the command below. Both
format modules remain pure and are not registered as legacy profiles. Decoder
installation alone is not evidence of native terminal/harness behavior. The
v2 route is described below.

The pod-JSON research candidate includes a self-contained decoder:

```sh
hugr-lean recover kubectl-pods-json < view.txt > original.json
```

It reads only the serialized view from stdin. It does not open a source file or
RawStore record. Original JSON tokens, order, whitespace and line endings are
restored and verified before stdout receives any original bytes. Valid output
has no added newline. Invalid UTF-8, incomplete data, inconsistent references,
an altered display/hash or input beyond 1 MiB fails with nonzero status and no
partial original. The decoder also accepts uniform CRLF transport of the view,
while restoring the independently recorded original line endings.

Both decoders are included in v0.8.0; neither is asserted for the older v0.7.0
npm artifact. Decoder installation alone does not activate
kubectl comparison. Only the separate v2 native route below is integrated; v1 remains research.

### Candidate pod JSON integration

Version 0.8.0 adds a finite native route after the existing global
activation. [Extension guide](../../docs/EXTENSIONS.md#kubernetes-compare-observed-pod-replicas) and [final integrated evidence](../../docs/benchmark/EXTENSION-RESULTS.md#kubernetes-pod-json). Open a new compatible terminal after running `hugr-lean on`, then
use the original command:

```sh
kubectl get pods -n checkout -l app=checkout -o json
```

The command runs once with its original executable, arguments and kubeconfig.
The CLI uses the complete successful output to show observed replica groups,
pod/container differences and exact source references. The same display includes
the data and instruction needed to restore every original byte. It makes no
extra Kubernetes request and does not infer Events, desired replicas or a cause
that is not present in the observation.

Admission requires `get`, one of `pod`, `pods` or `po`, one explicit namespace,
an explicit supported equality selector and explicit JSON output. The source
owns the finite short/long flag grammar; unsupported values or spellings remain
native. Empty and one-pod results, a namespace mismatch, malformed/ambiguous
JSON, unknown fields that prevent safe interpretation, unsuccessful or incomplete
output, and a view that is not smaller keep the original output.

On Linux, activation builds the optional preserving entry with the system C
compiler. If that compiler is unavailable or compilation fails, kubectl stays
native and the configured shell keeps its native route. This entry checks the
inherited environment, descriptors and signal state before starting Node;
exported shell functions and startup options require native execution.

Foreground Bash/Zsh use the existing terminal broker and a compatible complete
command context. The additive Kubernetes block extends only Lean's recognized
Docker hooks. Alias/function calls, compounds, ordinary pipelines, redirections,
foreign hooks and missing context remain native. Existing Docker startup bytes
are preserved; running `on` again stages the candidate's additional shim/block.

For normal noninteractive tools, the initial route is Linux with the configured
Bash shell entry, a literal `-c` command, separate captured stdout/stderr and the
resolved real OpenCode binary as its direct parent. Generic Node/Python callers,
login shells, noninteractive Zsh, wrapper layouts, custom or unknown shell/parent
identities, startup files, inherited shell functions and ambiguous descriptors
remain native. A Bash command nested inside an ordinary pipeline does not gain
admission merely because both outputs are pipes. The installed host proof covers
complete normal delivery; arbitrary consumer closure during capture is outside
that qualified behavior.

`kubectl describe`, watch, mutating commands, resource names, mixed kinds,
all-namespace and manifest inputs remain native. The existing generic `filter`,
profile registry and OpenCode plugin do not acquire a new pod-JSON reducer.
The native process route is separate from those APIs.

The user accepted the measured 67–76% token reduction with correct answers.
Historical K3 timing remains unchanged: it did not improve in both measured
cases. The [installed qualification protocol](../../docs/benchmark/kubectl-native-protocol-2026-12-07.md)
defines the exact client, shell and harness evidence; release preparation does
not expand support beyond those recorded tests.

### Git scopes

The scope flags, process alias, status JSON and automated removal describe this development
tree. The published 0.13.0 CLI already supports `launch --`. Use the same development
build for activation and removal. Older global launchers interpret marker presence as
unrestricted activation. Close old sessions and avoid mixing versions.

For a single process, use [explicit process launch](#explicit-process-launch).
It requires no persistent setup. For persistent shell setup, choose one of the following
commands from a working tree, then open a new terminal.

| Command | Filtering is eligible in |
| --- | --- |
| `hugr-lean on --repo` | This repository, including linked worktrees and detached checkouts |
| `hugr-lean on --repo --branch` | This repository on the current named branch only |
| `hugr-lean on --branch feature/cart` | This repository on exactly `feature/cart` |
| `hugr-lean on` | All directories, including outside Git |

Git scopes install the same user-level shell blocks and wrappers as global activation.
They limit filtering, not installation. A scoped command replaces unrestricted activation.
One rule per repository is saved in the user configuration. Repeating setup replaces that
repository's rule and retains rules for other repositories. `off --repo` removes the current
repository's rule. `off` clears all rules and leaves setup and stored logs in place.
Run `off` before switching from scoped to unrestricted activation.

At each global wrapper invocation Lean checks the physical common Git directory and its
filesystem identity, then compares HEAD for a branch rule. This costs one or two local
`/usr/bin/git` queries for scoped commands. Separate clones and submodules have their own
identity. A detached HEAD cannot match a branch. Ambiguous Git context, a missing Git
executable, repository overrides and failed lookups keep native output. No project files
are written. Scope uses the command's initial working directory. It does not inspect
the files the tool later opens, follow changes inside a running command or constrain an
explicit launch, direct filter call or plugin. The managed Bun terminal requires unrestricted
activation because its parent cannot verify the interactive shell's current directory.

`status` prints the effective persistent state here. `status --json` reports `active`,
`scope` and the selected branch when applicable. `doctor --agent` also distinguishes
process and explicit-shell routes. Test the suggested search in the actual agent.

### Global activation

Install Lean and enable filtering for your user:

```sh
npm install -g hugr-lean
hugr-lean on
```

On Linux and macOS with Node.js 22.15 or newer, `hugr-lean on` installs executable
entry points under `~/.config/hugr-lean/global/bin` (or under absolute `XDG_CONFIG_HOME`)
and appends marked PATH and shell-selection blocks to the configured login shell's startup files.
Zsh uses `.zshrc` and `.zlogin` under exported `ZDOTDIR` or HOME. Bash uses `.bashrc` and its
first existing login profile, creating `.bash_profile` only when none exists.
Open a new normal terminal after the first setup. Subsequent `on` and `off` changes
are observed by each command in all processes that already use this PATH. Run `hugr-lean on`
again after installing a covered direct command so Lean can stage its entry point.

`hugr-lean status` reports the saved setting. When it is `on` and the current
environment exports a nonempty `NODE_OPTIONS`, plain `hugr-lean on` and
`hugr-lean status` print a notice on stderr. Standard output stays `on`.
Lean leaves the variable intact and never prints its value in the notice.
Direct commands such as `rg` then keep their original output. To check the
[demo](../../README.md#2-check-that-filtering-works), use a terminal without
that setting. You can check for it without displaying its contents.

```sh
if [ -n "${NODE_OPTIONS:-}" ]; then echo "NODE_OPTIONS is set"; fi
```

The `hugr-lean SHELL` block also covers applications that select their shell from
an exported `SHELL` instead of searching PATH. It advertises a separate managed
entry only when the exported, mutable value matches the registered native shell.
That entry retains the original absolute executable even when PATH contains a
different executable with the same name. It restores the native `SHELL` value
before execution and reuses the existing collector, without a harness-specific
adapter or command prefix. Missing, unexported, readonly or independently changed
shell selections remain untouched. `on` is idempotent from an activated session.

After `off`, existing processes can still point at the managed entry, which
delegates to the native shell without capturing. The next startup restores the
original exported `SHELL`. This does not change the account's login shell or
override an application's hardcoded absolute shell path.

Through `bash` and `sh` lookup, Lean reuses the shell collector for supported literal
calls. The direct terminal path initially admits `rg` with `-n` or `--line-number`,
`--no-heading`, `--with-filename`, and `--color=never` as the first four arguments,
followed by the pattern and a file or directory. It requires a shared stdout/stderr terminal
and no `RIPGREP_CONFIG_PATH`. Terminal session leaders, redirections, other direct commands,
and missing or extra standard descriptors take the native path. Failures and unknown output
are passed through. Terminal filtering requires `ps` to verify the terminal session.

Since v0.8.0, the same activation admits the literal commands `docker ps`, `docker ps -a`,
and `docker ps --all`. The original Docker command runs once with its original
arguments. Successful default ASCII tables keep all seven headers and fields,
empty ports and row order; Lean replaces only alignment padding with tabs.
Unknown layouts, Unicode, failures, incomplete output and other flags retain
their native output. Captured shell calls require separate stdout/stderr pipes
or sockets; files, devices and shell redirections use native execution.

In a normal foreground Bash or Zsh terminal, the Docker route also requires
system Ruby and the complete literal command entered at the prompt. The marked
`hugr-lean Docker context` startup block records that context. Bash needs prompt
expansion, a fresh history entry and compatible prompt hooks; an existing DEBUG
trap, suppressed history entry or unsupported hook makes Docker use native
execution. Zsh requires compatible preexec/precmd hooks. Compounds, aliases,
functions, missing context and redirected descriptors retain native behavior.
Before installing a Bash prompt or DEBUG hook, Lean checks in a subshell that
DEBUG traps preserve `PIPESTATUS`. Bash 3.2 fails this check and keeps native
foreground execution with its prompt and trap unchanged. Qualified Bash 5 and
Zsh sessions can compact the three commands. Noninteractive shell capture is
unaffected by this terminal check.
The context is tied to the parent shell and removed before Docker starts.
See the [Docker implementation and evidence](../../docs/RTK-COVERAGE-IMPLEMENTATION.md),
[installed native smoke](../../scripts/docker-ps-native-smoke.py), and
[native OpenCode proof](../../scripts/docker-ps-opencode-smoke.py). The latter
qualifies the pinned OpenCode 1.18.17 host through its built-in `bash` tool and a
real model. Hosts with merged output descriptors, including the OpenCode 2.4.5
process daemon, retain native output; the separate-stream requirement is unchanged.

The same activation exposes the native `bun` command through PATH. With separate
non-interactive output pipes, Lean recognizes the following complete successful results:

| Command | Qualified output | Reduction |
| --- | --- | --- |
| `bun install` or `bun install --frozen-lockfile` | Pinned Bun 1.3.14/1.4.5 package rows or checked-install summaries, with optional `Saved lockfile` stderr | Remove structural blank lines, keeping all package, summary and stderr text |
| `bun build <entries> --outdir <dir>` | A plain successful bundle summary with one entry row per literal JS/TS entry and empty stderr | Remove table padding and structural blanks, keeping paths, sizes, roles and duration |
| `bun test` or `bun test <file>` | Pinned default console reporter with a matching stdout banner, consistent passing totals and no unrelated logs | Shorten each `(pass) ` marker to `+ ` on stderr, keeping every name, timing and summary |

Status and both streams stay native on failures, truncation, unrecognized reports
or user logs. When any standard descriptor is a terminal, the launcher replaces
itself with Bun and keeps the original file descriptors and foreground process
group. That keeps direct signals, terminal ioctls, resizes and output ordering
native. Background jobs with terminal descriptors, mixed descriptors, merged
pipes, file output, unsupported arguments and extra inherited descriptors also
use native execution.
Bun reduction buffers a
bounded aggregate of at most 4 MiB of stdout and stderr, and needs a complete exit 0.
Unexpected report rows cause immediate passthrough. A capture that holds output and
is quiet for 500 ms also switches to passthrough so a stalled writer cannot hold
a prompt indefinitely. Captured descendants of an already observed Bun invocation
are left to that invocation. After an upgrade, `hugr-lean on` stages the Bun entry point
for an existing activation.

The [native session smoke](../../scripts/bun-session-smoke.mjs) compares a native
control with one installed activation, all three commands, real failures and
unexpected logs, unchanged build and install artifacts, and disabling in place.
The [foreground terminal smoke](../../scripts/bun-terminal-smoke.py) compares
native and activated commands in the same shell. It checks terminal descriptors,
the shell-visible Bun PID, SIGKILL, one signal per resize, direct terminal output
ordering, and separate-pipe reduction under that activation.
See the [pipe capture notes](../../fixtures/bun-session/SOURCES.md) for producer pins.

### Turborepo task reports

Since v0.8.0, with global activation, Turbo runs directly on its inherited terminal with its
original arguments and shell-visible process ID. Output goes straight to the
terminal, so bytes already written remain visible even if Turbo receives
SIGKILL.

The Bash and sh collector recognizes complete successful stdout reports for
admitted commands such as `turbo run lint build`, `turbo run lint` and
`turbo run build`. It requires separate output pipes and gives Turbo the
caller's original stderr descriptor, including when the reader closes.
Streamed and grouped stdout reports retain their order. Each consecutive
block keeps its first task prefix and indents subsequent payloads. Warning
paths, positions, messages, counts and task/cache totals remain intact. Failed
runs, unknown stdout layouts, redirected files, and unsupported options keep
native output.

### HTTP JSON terminal view

Since v0.8.0, after normal activation, a compatible foreground terminal admits
the generic JSON invocation below. The v0.9.0
GraphQL route described afterward adds its separately qualified literal POST:

```sh
curl -q -fsS 'https://api.github.com/orgs/denoland/repos?per_page=20'
```

The first arguments must be literally `-q` and `-fsS`, followed by one HTTPS URL.
URL credentials, curl glob/escape syntax, additional arguments and unsupported
descriptors are not admitted. A recognized complete successful JSON document may
use shared lexical values, row schemas, string prefixes and exact URL recipes
when the result is smaller. This is a display notation, not valid ordinary JSON.
Failures, malformed/unsupported responses and unhelpful views remain native.
Version 0.9.0 also preserves the original when a decoded JSON string
(including an object key) equals an `@N` reference actually emitted in the
selected view. This prevents literal/reference collisions; no model-specific
configuration is required.

If exact original bytes are needed, use native redirection or a pipe at capture
time. The display itself is not a byte-exact whitespace archive, and there is no
installed curl-specific recovery command. Re-running a request is not recovery
of its earlier observation. See [guide](../../docs/EXTENSIONS.md#http-json-compact-repeated-values-and-row-structure)
and [same-payload evidence](../../docs/benchmark/EXTENSION-RESULTS.md#http-json).

### GraphQL introspection terminal view

Version 0.9.0 composes a GraphQL report into this same foreground
curl boundary. It recognizes the exact frozen full-introspection query in a
canonical GET URL or a canonical literal JSON POST body. Read the [supported
arguments and scope](../../docs/GRAPHQL.md) before relying on the view.

Complete admitted responses use the qualified compact schema presentation with
a SHA-256, original byte count and `hugr-lean recall <id>` footer. Exact original
storage and readback finish before the view is shown. GraphQL errors, partial
responses and unsupported schemas in that recognized route remain original;
storage failure also preserves the original. Pipes, redirected files, stdin
POST and other unsupported routes continue through their existing paths.
Generic GET JSON presentation and its recovery limitations above are unchanged.

### Managed terminal session

`hugr-lean on --terminal` enables Lean and opens a managed login shell using
`SHELL` on Linux or macOS with system Ruby. Run admitted Bun commands normally
inside it. For another managed session after activation, run `hugr-lean terminal`
or set it as the terminal profile command. `exit` closes the managed shell.
`hugr-lean off` stops filtering inside the current session immediately.

The shell starts the real Bun foreground job on its controlling terminal. Lean
observes the terminal output outside the shell and compacts the expected
colored report after a matching successful exit. Unknown, interrupted,
incomplete, oversized and failed reports stay intact. Existing Bun aliases or
functions, redirected descriptors and jobs outside the foreground session use
their normal execution path. Bash capture requires a fresh history entry and
prompt expansion. The standard systemd OSC 3008 prompt hook is supported.
Shells with other prompt hooks or an existing DEBUG trap use native output for
direct Bun commands. The smoke's `--require-filter` mode checks the
installed session in addition to all of the native behavior controls.

### Other terminal tools

The same activation exposes installed `tsc` and `tsgo` through PATH. In a foreground
terminal with system Ruby, `tsc -b --verbose` and `tsgo -b --verbose` can compact
complete successful reference builds from the classic tsc, native tsc and native
preview tsgo compilers. Lean accepts the default terminal presentation and the
qualified `--pretty false` form. Cold, up-to-date and forced builds retain project
names, build actions, reasons, line endings and each changed timestamp. The filter
recognizes 12- and 24-hour clock prefixes and removes consecutive repeats, including
their ANSI styling.
Ordinary typechecks, non-verbose commands, watch, redirections and unsupported reports
follow native execution or passthrough. Errors keep their original text, color and
exit status. After an upgrade, `hugr-lean on` stages the compiler entries for the
existing activation. The [installed terminal smoke](../../scripts/typescript-terminal-smoke.py)
compares native output and build artifacts against the activated commands.

In that same foreground terminal, `bun run <script>` can compact a recognized
report produced by a literal `tsc`, `tsgo`, `bun build` or `bun test` command in the
current directory's `package.json`. Bun chooses the executable and runs the original
script. Lean retains Bun's command header and applies the existing filter only
after a complete successful report. Scripts with pre/post hooks, shell compounds,
extra CLI arguments or workspace flags run with their original output. The
interactive compiler and Bun filters also defer to the package script when its
children resolve those commands through the managed PATH. The
[installed script smoke](../../scripts/bun-run-terminal-smoke.py) compares local tool
selection, artifacts, failures and hook output with Bun's native behavior.

The same foreground path supports `npm run <script>` for the same literal script
bodies. Lean requires npm's package and command banner and keeps that banner and
recognized progress controls in their original positions. npm chooses the local
executable and runs the script itself. Additional CLI arguments and configuration
that changes package selection or script shell use the native path. The
[npm script smoke](../../scripts/npm-run-terminal-smoke.py) checks local resolution,
run artifacts, pre/post failures, and package and workspace overrides with npm
10.9.2 and 11.21.3. On upgrade, run `hugr-lean on` to stage the npm entry point.

`pnpm run <script>` also works from the package directory, including a workspace
root or member. pnpm resolves the local executables, including its usual workspace
root fallback. Lean keeps the native script banner and filters the complete
report on success. Options such as `--filter`, `--recursive` and `--dir`, script
hooks and unrecognized project or global configuration use native output.
Lean covers direct pnpm installations. Launchers that select a pnpm installation
at runtime, including Corepack, keep native output. The [installed pnpm smoke](../../scripts/pnpm-run-terminal-smoke.py) compares
package resolution, reports, generated artifacts and failures on pnpm 10, 11
and 12. On upgrade, run `hugr-lean on` to stage the pnpm entry point.

`yarn run <script>` covers the same literal commands in Yarn Classic and Yarn 4
from the directory containing the script, including a workspace root or member.
Yarn resolves dependency binaries and runs its own scripts. Lean keeps the
Classic banner and success footer and filters recognized reports only on
success. Yarn 4 emits the child report directly. Explicit workspace selection,
cross-workspace script lookup, extra arguments, lifecycle hooks and unrecognized
configuration keep native output. This includes custom launchers, `yarnPath`
and plugin configuration. The [Yarn terminal smoke](../../scripts/yarn-run-terminal-smoke.py)
covers direct Yarn 1.22.22 and 4.19.0, Corepack 0.33 with those versions, and both
Yarn 4 linkers. For Yarn 4 through Corepack, the project must pin Yarn in
`packageManager`. After an upgrade, run `hugr-lean on` to stage the Yarn entry.

`vite build` and `vitest run` use the same activation, both as direct commands and as
literal script bodies under `bun run`, `npm run`, `pnpm run`, and `yarn run`. A
quiet `tsc -b && vite build` script also uses this build report. Lean compacts
alignment in Vite 8.4's artifact table and in Vitest 5.1's final summary for
unconfigured runs and for literal React configurations. The supported Vite
configuration uses `defineConfig` with `plugins: [react()]` from
`@vitejs/plugin-react` 6.3. Vitest can share that configuration or use a
separate literal `vitest.config` with the React plugin and Node or jsdom,
optional `globals`, and the default reporter. All paths, sizes, test rows, counts, timings and
progress frames stay in their original order. Lean forwards recognized live
progress before the final report. A simple Vite `--outDir` path, literal Vitest
file selectors, and `--reporter=default` are supported. Settings outside the
recognized literal configuration, other plugins and reporters, development/watch
commands, warnings, and failures keep native output. Yarn's `node-modules` linker supports compaction when the declared
dependency supplies the binary. Plug'n'Play runs keep their native transcript,
including Vite's warning. The [direct terminal smoke](../../scripts/vite-vitest-terminal-smoke.py)
and [package-script smoke](../../scripts/vite-vitest-scripts-smoke.py) compare
native reports and build artifacts and verify progress before exit.

ESLint 9.37.0 uses the same foreground activation for direct `eslint` commands
and literal lint scripts under Bun, npm, pnpm, Yarn Classic, and Yarn 4 with the
`node-modules` linker. The foreground report retains the exact native transcript,
including its closing newline; removing that newline showed no input-token gain
in the model-utility audit. The separate explicit ESLint profile is unchanged. Colors,
warning paths, messages, rule names, and fix counts stay in their original
order. Failures, custom output, other formatters, and ambiguous launchers keep
their native transcript. The direct `eslint` shim is staged when `hugr-lean on`
can resolve the executable on PATH. Package scripts resolve their ESLint binary
at invocation time. [Installed terminal smoke](../../scripts/eslint-terminal-smoke.py)

`hugr-lean status` reports the current shared setting. `hugr-lean off` stops filtering
in sessions that have the PATH entry. Its entry points keep delegating to native tools.

### Uninstall

For this development build, close sessions running Lean and use the original HOME and
XDG_CONFIG_HOME. Preview with `hugr-lean uninstall --dry-run`. Run `hugr-lean uninstall`
to clear activation, remove generated launchers and restore startup files. Include `--purge`
in the preview and actual command to also delete validated records in the default raw and
GitHub Actions stores. Keep this flag off to retain originals. Use `raw purge --directory PATH`
only for a separate custom store you explicitly want to clear.

Setup records launcher hashes and startup paths, including resolved symlink targets.
Removal checks ownership and exact generated bytes before editing. Review any reported
conflict instead of deleting a whole directory. User additions and unrelated files stay
in place. Run cleanup again to verify there are no remaining actions. The package manager
owns the package and its executable links. Finish with the fresh-terminal step below.

For older releases, use the manual steps below. Legacy installations without receipts
need the original shell settings, including ZDOTDIR. Only identifiable blocks and launchers
can be removed automatically. Inspect unverifiable files and any custom integrations.

Run `hugr-lean off` and confirm that `hugr-lean status` prints `off`.
If you also want to delete stored originals, review the [recovery store controls](../../SECURITY.md#local-recovery-store)
before uninstalling. Removing the npm package leaves those records in place.

Check both [startup files](#global-activation) for each shell you activated.
For Bash, check `~/.bashrc` and the login file Lean updated (`~/.bash_profile`,
`~/.bash_login` or `~/.profile`). For Zsh, check `.zshrc` and `.zlogin` in
the exported `ZDOTDIR` or your home directory.

Remove each of these blocks where present, from its opening `# >>>` line through
its matching `# <<<` line, inclusive. Keep the surrounding shell configuration intact.

- `hugr-lean PATH`
- `hugr-lean SHELL`
- `hugr-lean terminal session`
- `hugr-lean Docker context`
- `hugr-lean Kubernetes context` (also installed on macOS)
- `hugr-lean preserving SHELL` (Linux only)

Restore any harness or terminal profile configured to launch through Lean and remove
its `HUGR_LEAN_REAL_SHELL` setting. If you enabled the separate OpenCode adapter,
remove its entry from `opencode.json` and restart OpenCode.

Open a fresh terminal and run `npm uninstall -g hugr-lean`. Check that `command -v rg`
points to your original ripgrep installation if you used the quickstart. After
closing sessions that use Lean, you can remove the generated launchers and shell
record by deleting only the dedicated `hugr-lean/global` directory under the
absolute `XDG_CONFIG_HOME` used at activation (default `~/.config`).

Apps that start with a separate environment or hardcode absolute shell and command
paths use their original paths. An application that honors the exported `SHELL`
inherits the managed selection after normal shell startup.
If setup was interrupted and left an `install.lock` directory under the global configuration
path, remove the empty directory after verifying that the installer has exited.

### GitHub Actions matrix logs (unreleased candidate)

**Current status: published in v0.8.0; absent from the older v0.7.0 package.**

After installing v0.8.0 or a later qualified package, run `hugr-lean on` once and open a normal new
Bash or Zsh terminal. Keep the original command:

```sh
gh run view 47482515888 --log -R cli/cli
gh run view 47482515888 --log-failed --repo cli/cli
gh run view --job=145556516920 --log --repo=cli/cli
gh run view --attempt=1 --log 47482515888 -R cli/cli
```

The foreground-terminal route requires the same live terminal on stdin, stdout
and stderr, Node.js 22.15+ and `/usr/bin/ruby`. It captures the merged native PTY
stream, retaining the actual argv and running `gh` once. The collector must not
be the terminal session leader. A persistent interactive shell provides that
separate session owner; a one-shot tool can instead exec the command as the
session leader, in which case the output stays native. This preserves the
native session lifetime and signals received by descendants.
When a native handler catches a forwarded signal and exits successfully, the
collector preserves that native result. A signal received after acknowledgement
of native exit can still interrupt pending output processing or receipt readback.
Every received signal prevents publication of a compact replacement.

The separately qualified, merged #233 delivery-source extension also supports the
existing generic captured-shell entry on Linux Bash, without a TTY. After
`hugr-lean on`, a caller that uses the advertised configured `SHELL` can
capture the same command. The existing explicit `hugr-lean-shell` and
`hugr-lean launch` inherited shell entry share this path. It requires a
literal non-login `-c` command, null stdin, distinct output sockets, no
startup overrides, and successful complete stdout with empty stderr. The
global preserving entry must pass its existing native preflight (including
no extra inherited descriptors). No extra per-host installation is needed.

Ordinary non-TTY producer-shim calls, unmanaged shells, PATH shell aliases,
FIFO pipes, redirections, interactive selection without an ID, summaries,
JSON, help and unsupported argument forms retain the native path. Giving both run ID and
job ID also stays native, including `gh`'s warning that it ignores the run ID.
Numeric `--job`/`-j`, `--attempt`/`-a`, and `--repo`/`-R` are accepted after
`run view`; long options also accept `--name=value`. Duplicate or ambiguous
options decline compaction. Actual tested versions and routes are recorded in
the [acceptance report](../../docs/GH-ACTIONS-LOGS-ACCEPTANCE.md).

The first view identifies observed job blocks, original line numbers, native
step labels, timestamps and exact failure evidence. Explicit test failures
precede generic diagnostic markers. Shared payloads require literal equality.
`UNKNOWN STEP` remains literal; an exact and unambiguous observed command anchor
is required to compare results across those blocks. A validated native `Run`
header can retain its complete reported script through internal command output.
That comparison requires every echoed command to match and shows the Run plus
all echoes on both sides. Different later commands, repeated anchors, malformed
headers, a new group/Run, step or job boundary, and process completion prevent
borrowing results from another execution. Exact Automake test subjects and Go
package subjects are kept separate. Labels do not establish job identity or
job conclusions. A failed-only capture states that successful sibling jobs or
steps may be absent. Controls in reordered excerpts are displayed as visible escapes.

Every compact view ends with `hugr-lean recall gh-actions:ID` and the original byte count
and SHA-256. The entire original is saved and read back byte-for-byte before
the collector is allowed to publish the view. Recall without a range reproduces
the complete original, including BOM, tabs, Unicode, control bytes and line
endings. `hugr-lean recall gh-actions:ID --lines A-B` selects inclusive original lines.
The dedicated owner-only store at `~/.cache/hugr-lean/gh-actions` has a 64 MiB
serialized capacity, 72-hour TTL, and no eviction. Its namespace isolates these
receipts from eviction or shorter TTL in the ordinary summary store.
Storage failure, capacity exhaustion, invalid
encoding or unrecognized framing releases the native original.

Both routes have a 16 MiB capture limit, a two-second output inactivity limit,
and a twelve-second reduction deadline. Beyond a limit the collector releases
the original. The foreground document broker and generic shell relay own their
captured bytes independently of the wrapper. The foreground broker requires a
complete replacement frame; the shell relay requires successful EOF, a
noncancelled status and exact verified readback before replacement. Pending
recovery interrupted after native exit returns original output and preserves
the signal. Existing RawStore dead-owner recovery handles interrupted local
saves.

The pure view is internal and is not registered in the conservative
`hugr-lean filter` profile registry. The generic captured-shell contract is a
display opt-in, not a native stdout protocol or evidence of a particular host.
Consumers that require exact native stdout should select the unmanaged native
shell or disable the managed capture. Ordinary non-PTY Codex, OpenCode and
other unqualified host tools remain native unless their actual route meets a
separately qualified contract. Shell text, host identity and socket shape by
themselves do not prove consumer authority. See the
[supported scope](../../docs/GH-ACTIONS-LOGS-SUPPORTED-SCOPE.md) and
[generic Linux qualification](../../docs/plans/GH-GENERIC-CAPTURE-CANDIDATE.md).

### Explicit process launch

`hugr-lean on --process -- PROGRAM [ARGS...]` is an alias for `hugr-lean launch -- PROGRAM [ARGS...]`
in this development tree. Neither command calls persistent setup. Child processes inherit
the environment until they exit. Commands qualified for recovery may still write local data.

On Linux and macOS with Node.js 22.15 or newer, `hugr-lean launch -- <program> [args...]`
activates the collector through the launched process's environment. The launcher replaces
itself with the executable and retains its PID, open standard descriptors, working directory and
arguments. The process tree receives a collector through `SHELL` and package-local `bash` and `sh`
entries ahead of the original PATH when the corresponding shell is available.
The `SHELL` entry delegates to the original absolute `SHELL` or the account's default shell.
Each PATH entry delegates to the corresponding executable resolved from the absolute portion of
the caller's PATH before any relative entries. Relative entries keep their normal resolution at tool runtime.
Shell paths passed directly by a harness continue through the harness's existing execution path.
Launch leaves the original shell selection in place if the parent exports `SHELLOPTS` or
`BASHOPTS`. On Linux, the package-local entries use a static native bootstrap built with the
existing optional compiler during package build. It checks inherited shell functions, startup
options, runtime options, descriptors and signal state before any shell or Node bridge runs.
For nested invocations, the native bridge admits only uniquely named, UTF-8-roundtrippable
environment values and its existing literal argv subset. Malformed POSIX byte values or
duplicate environment names retain native execution. The exact conventional
`NODE_ENV=production` data setting remains eligible; other unqualified Node startup settings
keep native execution. Custom explicit SHELL argv0 (including login markers) is retained.
With launch metadata absent, the bridge removes only its own PATH directories and skips
individual file aliases to its own native helpers during lookup, retaining unrelated directories.
The Linux GNU-compatible libc search uses only a temporary lookup PATH for those file aliases, passing
an unchanged copy of the actual post-strip environment to the native child. This delegates permission,
empty/long component and executable-text behavior to libc; the tested platform is Linux x64 glibc.
This retains native platform lookup quirks (including glibc 2.39 long-component behavior); it is not
an additional PATH security policy or a claim about other libc builds.
This is an unprivileged package entry; secure-execution or mismatched real/effective identity
is unsupported and refused. Local helper hashes are consistency checks, not authentication.
Unqualified child invocations execute the native shell with its original environment and output;
no reduction or receipt is claimed for that path. If a matching, integrity-checked Linux helper
is absent, launch retains the native process environment rather than install an unsafe shell
interposition. The canonical distribution stages separately built x64 and arm64 helpers in one archive. Linux
activation additionally requires the exact qualified glibc runtime header/manifest version (2.39);
unknown, nonmatching or musl runtime selects original execution. Both known package-owned architecture
routes are excluded when restoring prior PATH/SHELL; unrelated directories are retained. This does not
repair arbitrary user-created aliases outside package-owned directories. Build/install qualification
requires evidence for each shipped architecture and the same archive on each consumer. On macOS the existing shell entries remain unchanged;
select the original shell by absolute path for per-call Bash startup options on non-Dash hosts.
Standard Node startup signal handling applies to the launcher. A missing
executable is reported before launch. On Node versions that abort
when `execve` fails, an executable with an invalid interpreter can terminate the launcher.

### Explicit shell selection

`hugr-lean-shell` is a separate executable for harnesses that let the operator select the
shell used by their built-in command tool. Use its absolute path in the harness's shell
setting, and set `HUGR_LEAN_REAL_SHELL` to the absolute path of the shell the harness would
ordinarily run (`/bin/sh` by default on POSIX). From this checkout, run `npm run build` and
make `dist/cli/shell.js` executable. Version 0.5.0 installs the `hugr-lean-shell` bin.

- OpenCode uses its `shell` setting and falls back to `SHELL`. An absolute `/bin/sh`
  there bypasses process activation. Selecting the absolute `hugr-lean-shell` entry
  explicitly delegates to `/bin/sh` by default. Lean never edits the host setting.
- The tested Codex CLI chose the account shell for its default `exec_command`
  despite the exported `SHELL`. See the [process checks](../../docs/plans/LEAN-PROCESS-COVERAGE.md#results)
  for versions, commands, controls and the limits of these observations.
- Pi uses `shellPath` in its settings. Set it to the collector path and keep the real Bash
  path in `HUGR_LEAN_REAL_SHELL`.
- The real shell receives the original command and arguments on the three standard descriptors.
  Use this entry with harnesses that use standard input and output descriptors. Interactive,
  compound, unknown, and already-merged invocations pass directly to the real shell. Profiles
  receive complete UTF-8 stdout from recognized commands that exit 0 with empty stderr.
- The command remains in the harness's process group. A short-lived relay reads its pipes from
  a separate session. When the group receives SIGKILL, the relay drains and forwards the original
  bytes to the harness. Delivery requires the harness to keep its result pipes open through EOF.
- Stderr or stdout over 4 MiB makes the relay forward buffered stdout and stream the remainder.
  Exit failures, interrupted runs and invalid UTF-8 keep the original. Before changing a stream, the relay
  verifies local readback or an exact inverse. A single grouped ripgrep path can
  be expanded by prefixing each numbered row with the first line, including its
  colon. For other ordinary reports use `raw list` and `raw get ID`.
- A background writer beyond the drain window keeps the original output while the shell exits
  and the relay continues streaming.
- Process-group protection uses POSIX semantics. On Windows the executable delegates the
  invocation to `HUGR_LEAN_REAL_SHELL` or `ComSpec`.

### Published exact grouped Turbo (0.11.0)

For the explicit Linux Bash document capture, the exact command
`turbo build --log-order=grouped --log-prefix=task` may remove redundant
plain prefixes only inside a matching open task group. The first prefix,
all literal payloads, task order and native stderr remain intact; malformed,
failed or unsupported captures stay native. The raw stdout is saved and
verified before replacement and receives a recall footer. The original
published Turbo routes and their fallback behavior remain unchanged.

### Published Docker replica view (0.11.0)

The explicitly invoked `hugr-lean-shell` Linux Bash capture of literal `docker ps`,
`docker ps -a`, or `docker ps --all` can summarize exact contiguous runs of
otherwise identical routine containers. Full endpoint names and all shared
fields stay literal; individual grouped IDs remain available through verified
stdout recall. Exceptional or differing rows stay verbatim. The full view must
save at least 70% in bytes or stdout stays native. Existing terminal, pure
filter, global `lean on` configured SHELL and ordinary shell capture routes
remain unchanged. See the bounded
[replay qualification](../../docs/benchmark/docker-replica-summary.md); no
arbitrary-input token or provider economy claim.

## MCP recall

See [setup and selectors](../../README.md#mcp-recall). The explicit
`mcp` subcommand accepts no flags. It reads one UTF-8 JSON-RPC message per line
(up to 64 KiB before LF) and writes one line per response. Closing stdin stops it.
It supports per-request 2026-07-28 metadata and discovery, and the 2025-11-25,
2025-06-18, 2025-03-26 and 2024-11-05 initialization handshake. A tool result
is one text block. Failed calls set `isError`. Invalid selectors never widen a read.
Modern completed results include `resultType: "complete"`; discovery and tool
listing include private, zero-TTL cache hints. Legacy handshakes and result shapes
are unchanged. Modern requests carry client capabilities; the modern protocol
does not define ping. See the [2026-07-28 specification](https://modelcontextprotocol.io/specification/2026-07-28/changelog).

The server accepts the standard local 32-character lowercase hex ID, optionally
prefixed with `gh-actions:` for that separate store. There is no arbitrary directory
selection or host activation. If a reference expires, start a new page from a
known line. The CLI and its recovery format remain independent of MCP.

Design reference only (no code copied): HuGR Orchestra, MIT, revision
`0bd38d75de14573af074d1fa05457e7341f1c5ea`, under `packages/core/src/tool/`:
`read.ts`, `read-select.ts`, `read-format-select.ts` and `read-references.ts`.
Lean adapts the single-selector, log-tail and revision-bound continuation ideas
to existing saved IDs. It uses session-local coordinates, no file paths,
and lossless fragments for long rows.
