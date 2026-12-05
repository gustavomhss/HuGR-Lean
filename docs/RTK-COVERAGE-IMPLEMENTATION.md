# First RTK coverage slice: native Docker container tables

This candidate adds `docker ps`, `docker ps -a`, and `docker ps --all` to the
conservative profile registry and the existing one-time global activation.
It is proposed in [PR #189](https://github.com/gustavomhss/HuGR-Lean/pull/189)
against `delivery/github-ready`. This document does not authorize a merge or
claim a published version.

## Behavior and preservation boundary

`src/profiles/docker-ps.ts` is an I/O-free TypeScript profile. It accepts a
successful, complete, default seven-column ASCII table, with at least one row
and consistent LF or CRLF. It uses the header positions, validates every cell
and the default minimum width 10 / padding 3 against the entire table, then
replaces only the column padding with tabs. Tabs cannot occur in admitted
source cells. Empty PORTS remains an empty sixth cell between separators.

Every header and nonempty cell is an emitted and required source span. ID,
full displayed image and command, creation age, status, all ports, names and
row order remain intact. The original line endings are source spans too.
The existing renderer validates these spans and accepts only a smaller UTF-8
result. Its closed formatting vocabulary gains one fixed token, a tab; span
indices remain UTF-16 and empty spans remain invalid.

Header-only tables, unfamiliar status/layout, additional or missing columns,
duplicate IDs, malformed quotes/ports, mixed endings, missing final LF,
unrecognized rows, controls, Unicode widths, failures and incomplete captures
decline without a replacement. Unicode is an explicit refusal in this first
slice because Docker uses display widths. Native ellipsis in a long displayed
command is Unicode and therefore also leaves that whole table untouched.

The profile does not admit paths, wrappers, global Docker options, `--format`,
`-q`, `--no-trunc`, `--filter`, redirections or compound shell expressions.
The shell collector reuses the registry. Docker shell capture requires distinct
stdout/stderr pipes or sockets; regular files and devices take the original
execution path, including redirection around the outer shell call.

The direct terminal route uses the existing foreground broker. Its three
descriptors must identify the same foreground terminal. The Docker-specific
startup context additionally requires a complete literal interactive command;
without reliable Bash/Zsh context, capture declines. The context is consumed
before the real program starts. The original argv is never rewritten and the
command is never rerun to obtain another format.

Bash must also preserve `PIPESTATUS` across DEBUG traps. A subshell capability
probe checks this before installing the Docker prompt or trap. GNU Bash 3.2
fails that check and retains native foreground behavior; qualified Bash 5 and
Zsh retain compaction. The [compatibility receipt](evidence/rtk-coverage/bash-compatibility.json)
records the native control, the observed regression and the guarded result.
The noninteractive shell path remains available independently of this check.

## Native source witness

The committed [corpus](../fixtures/profiles/docker-ps/cases.json) contains nine
real Docker captures, with separate stdout, stderr, status, argv, component
versions and SHA-256 bindings in its [receipt](../fixtures/profiles/docker-ps/receipt.json).
The successful default tables contain running and stopped rows, empty and
published ports, and commands containing spaces. Expected output comes from a
separate Python byte-offset oracle, not from the production parser.

| Observation | Original stdout bytes | Compact stdout bytes | Disposition |
| --- | ---: | ---: | --- |
| `docker ps` | 472 | 348 | All seven fields preserved |
| `docker ps -a` | 686 | 485 | Running and stopped order preserved |
| `docker ps --all` | 686 | 485 | Alias preserved in original argv |
| `docker ps -q` | 26 | 26 | Exact passthrough |
| `docker ps --format json` | 827 | 827 | Exact passthrough |
| `docker ps --no-trunc` | 628 | 628 | Exact passthrough |
| `docker ps --filter status=running` | 472 | 472 | Exact passthrough |
| Nonzero connection failure | 0 | 0 | stderr 254 bytes, exit 1 |
| Native Unicode command | 910 | 910 | Explicit exact refusal |

Producer: Docker client and daemon 29.4.2 on Linux/amd64. Capture run:
[47457789003](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47457789003),
collector source `102cd36d04103939823769a30d6b0f5b4a59b025`.
The [source notes](../fixtures/profiles/docker-ps/SOURCES.md) identify the
artifact, archive hash and disposable image. These fixed fixture measurements
are separate from the current candidate's installed-terminal measurements.

## Reproducible checks

```sh
npm ci
npm run structure
npm run typecheck
node --import tsx --test tests/profile-docker-ps.test.ts tests/global-docker-ps.test.ts
node scripts/docker-ps-mutation-probe.mjs /tmp/lean-docker-preservation
npm run build
npm run smoke
```

The preservation probe removes a closing COMMAND quote from both emitted and
required spans. This still passes span validation; the independent field golden
must fail. The probe restores the exact original file bytes in `finally`, checks
their SHA-256, and reruns the same test green. The committed
[receipt and red/green logs](evidence/rtk-coverage/preservation/mutation.json)
record that result; CI reruns it against the candidate source.

`scripts/docker-ps-native-smoke.py` additionally exercises the installed tarball
on a disposable real Docker fixture. Its terminal proof records original
producer bytes and terminal-visible bytes, one activation, the original argv,
the field oracle, off controls, native failure streams, redirection and signals.
The exact-head CI run and its artifacts are linked from PR #189 so the reviewed
source is not changed merely to record the run that verified it.

## Native harness qualification

The separate requirement to execute the same literal command through the
built-in shell tool of a normally started, already accessible model harness
is **not proven** by fixture replay or a terminal PTY. `ci.yml` has a separate
`native_harness_only` mode that runs the official pinned OpenCode 1.18.17 binary
with its real public `opencode/big-pickle` model and built-in `bash` tool. The
same single production activation serves an ordinary terminal and the harness;
there is no command prefix, shell setting in the harness, or Lean adapter.

The proof records original Docker writes, the native tool result and exported
session, all seven fields, before/after byte counts, exact argv, execution count,
and initial/final off controls. A subsequent real model response must reproduce
the random container IDs that it received only through that native tool result.
Provider failure or missing compaction fails this acceptance job. The ordinary
full CI matrix must separately pass at the same exact head SHA; PR #189 links
both runs and their artifacts without modifying verified source to add receipts.

The [qualification and availability report](evidence/rtk-coverage/HARNESS-AVAILABILITY.md)
records the harness pin, environment history, reproduction protocol and scope.
OpenCode v2.4.5's merged-descriptor process daemon remains outside this qualified
route. The Docker-only collector's pending harness field remains scoped to that
collector, rather than replacing the separate native-harness receipt.

## Donor record and later candidates

RTK v1.3.0 is pinned at `b3693b49c56ce2bf8d6529600a8a586345a6f226`.
Its [container filters](https://github.com/rtk-ai/rtk/blob/b3693b49c56ce2bf8d6529600a8a586345a6f226/src/cmds/cloud/container.rs)
and [Apache-2.0 license](https://github.com/rtk-ai/rtk/blob/b3693b49c56ce2bf8d6529600a8a586345a6f226/LICENSE)
were read as use-case references. No RTK code, comments, fixtures, engine or proxy
were copied or adapted. This implementation, its tests and collectors are
original. No RTK runtime dependency or code ships in the package. The RTK
re-execution with `--format`, omitted fields, truncation and regrouping are not
used. The source notes and package NOTICE retain this distinction.

All donor paths below refer to that same pinned RTK commit. They are inventory,
not additional implementations or support claims in this PR.

| Candidate | Donor path / functions | Existing Lean overlap | Native entry and preservation target |
| --- | --- | --- | --- |
| Git log | `src/cmds/git/git_cmd.rs`: `run_log`, `filter_log_output` | Git status only | `git log`; hashes, parents/refs, authors, dates, subject/body/trailers, order and errors. No injected pretty format or caps. |
| Git diff | `src/cmds/git/git_cmd.rs`: `run_diff`, `compact_diff` | No patch profile | `git diff`; full patch, paths/renames/modes/binary markers, hunk coordinates, context, whitespace and EOF. |
| Other Docker tables | `src/cmds/cloud/container.rs`: `docker_images`, `format_compose_ps`, `run_compose_ps` | Existing automatic JSON forms | `docker images`, `docker compose ps`; every native header, cell, empty position, row and order. No second `--format` execution. |
| Kubernetes tables | `src/cmds/cloud/container.rs`: `k8s_pods`, `k8s_services`, `run_kubectl_get` | Existing automatic JSON forms | `kubectl get pods/services`; namespace, name, readiness, status, restarts, age, IPs, ports and every emitted column. No JSON re-execution. |
