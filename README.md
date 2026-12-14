# HuGR-Lean

**Make more room for the task in your coding agent's context window.**

Every search, build, and test sends tool output back to the language model. Repeated paths,
progress messages, and verbose reports accumulate alongside the code, instructions, and
decisions the agent needs to keep working. HuGR-Lean compacts supported output before it reaches
the model. Developers set it up once and keep using the same commands and tools.

Lean runs locally as a standalone tool. It applies rules for recognized formats and preserves the
evidence required by each format. The conservative filter passes through failed commands and
output it cannot validate, and uses a replacement only when it is smaller.
Native filtering operates at the process boundary: one Lean wrapper, unchanged commands,
no coding-agent hook, adapter or permission-policy changes. An unqualified output boundary
keeps the original bytes. See the [native process contract](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/NATIVE-PROCESS-CONTRACT.md).

## Install

The latest verified publication is [v0.11.0](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.11.0). The unversioned npm install
command selects the latest published registry version; later delivery-source
changes do not automatically change the installed artifact.
Check `hugr-lean --version` and the [distribution ledger](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/DISTRIBUTION.md)
for the exact artifact and its qualification status.

Version 0.10.2 consolidates routine test successes and repeated IaC event fields.
The [report reduction measurements](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/benchmark/READABLE-REPORTS-REDUCTION.md)
keep the original case set, include recovery footers and distinguish byte savings
from token or task-cost measurements.

Version 0.11.0 adds bounded exact Jest JSON, grouped Turbo and Docker
replica views plus the mixed-failure TAP admission guard. See the
[feature ledger](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/FEATURES.md) and
[performance evidence](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/PERFORMANCE-LEDGER.md).
The new Docker grouping is only on the qualified explicit shell route; existing
global behavior is unchanged. The [0.11.0 publication receipt](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/DISTRIBUTION.md#published-0110--artifact-identity)
binds these changes to the checked registry archive.

On macOS or Linux with Node.js 22.15 or newer, put the direct tools you want filtered on PATH.
The example below also requires `rg` on PATH.

### 1. Install and enable

```sh
npm install -g hugr-lean
hugr-lean --version
hugr-lean on
```

To select the last verified publication explicitly, use `npm install -g hugr-lean@0.11.0`.
Activation adds marked entries to your shell startup files. Open a new normal
terminal to load them.

### 2. Check that filtering works

In the new terminal, run the search directly:

```sh
hugr-lean status
lean_demo_dir=$(mktemp -d /tmp/hugr-lean-demo.XXXXXX)
printf '%s\n' 'lean-demo alpha' 'lean-demo beta' > "$lean_demo_dir/example.txt"
rg -n --no-heading --with-filename --color=never 'lean-demo' "$lean_demo_dir/example.txt"
```

Status prints `on`. Lean shows the file path once and keeps both numbered matches:

```text
…/example.txt:
1:lean-demo alpha
2:lean-demo beta
```

If the path repeats on each line, check that the terminal loaded the
[activation](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/src/cli/MANUAL.md#global-activation)
and that both output streams go to the terminal. An exported `RIPGREP_CONFIG_PATH`
keeps ripgrep native. If you installed `rg` after enabling Lean, run `hugr-lean on`
again to register it.

### 3. Turn it off

In the same terminal:

```sh
hugr-lean off
hugr-lean status
rg -n --no-heading --with-filename --color=never 'lean-demo' "$lean_demo_dir/example.txt"
```

Status prints `off`. The search prints the path on each match again. Use
`hugr-lean on` to re-enable filtering. To remove the shell setup and npm package, follow the
[uninstall steps](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/src/cli/MANUAL.md#uninstall).

For direct interactive Bun commands, use `hugr-lean on --terminal` to activate Lean and open a
managed shell. System Ruby is required. Run Bun normally inside that shell. The
[CLI manual](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/src/cli/MANUAL.md#global-activation) covers direct commands, progress, failure
passthrough, and complete setup and removal instructions.

## Where it works

| Setup | Supported route |
| --- | --- |
| macOS or Linux with Bash or Zsh | Native activation with Node.js 22.15+. Coverage depends on the command and capture route. |
| Kubernetes Pod JSON (native `kubectl`) | Linux only. During `hugr-lean on`, the system C compiler at `/usr/bin/cc` must build the static launchers. If the compiler is missing or the build fails, `kubectl` keeps its original output. |
| Standalone CLI or library on Linux, macOS or Windows | Use Node.js 22+ with `hugr-lean filter` or `hugr-lean/core` on captured output. Native shell activation is available on macOS and Linux. |
| Coding agent on macOS or Linux | A compatible shell integration can filter supported output. Check the shell, command and output streams for that route. For example, ordinary non-interactive GitHub CLI calls directly from Codex or OpenCode keep their original output. |
| OpenCode compatibility adapter | Explicit installation for the documented tool and MCP routes. Its summarize and lossless modes have separate behavior and storage settings. |

See the [exact command and platform coverage](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/COVERAGE.md)
and the [extension guide](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/EXTENSIONS.md).
Recovery-enabled routes may save tool output locally in plaintext. The
[storage guide](SECURITY.md#local-recovery-store) explains the defaults and controls.

## Use Lean with a coding agent

- **Through the agent's shell.** A harness that uses supported shell calls through the activated
  PATH or the exported `SHELL` can keep its existing command tool after `hugr-lean on`.
  Lean retains the original absolute shell executable. For a specific process tree, start a compatible harness
  with `hugr-lean launch -- <harness> [args...]` on macOS or Linux. If the harness exposes a shell
  setting, you can select `hugr-lean-shell` there. Setup and compatibility details are in the
  [shell guide](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/src/cli/MANUAL.md#native-shell-selection).
- **Through your own integration.** Call `hugr-lean/core` on captured tool output and send the
  returned replacement to the model when present. The [core manual](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/src/core/MANUAL.md) explains
  input facts, evidence preservation, and how to implement recovery.

The existing optional OpenCode adapter is a separate compatibility API, not a
native activation prerequisite or the strategy for new native support. It defaults to
summarize mode, which may shorten
captured failed or unknown results and stores originals for material lossy summaries.
It is distinct from conservative native/CLI filtering. Select lossless mode for the
conservative contract; see the
[OpenCode setup and recovery guide](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/src/opencode/MANUAL.md).
To disable the adapter, remove its entry from `opencode.json` and restart OpenCode.

For agent-specific usage and recovery instructions, see the
[operational skill](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/skills/hugr-lean/SKILL.md).
It is repository documentation, not automatically registered by npm installation.

## What the agent receives

A numbered ripgrep search can print the same file path on every matching line.

**Original output**

```text
src/search/index.ts:8:export const searchLimit = 20;
src/search/index.ts:24:export function search(query: string) {
```

**Filtered output**

```text
src/search/index.ts:
8:export const searchLimit = 20;
24:export function search(query: string) {
```

The model gets one path and every matching line with its line number. Overall token savings depend
on the workload, tokenizer, and follow-up tool calls. See the [measured extension results](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/benchmark/EXTENSION-RESULTS.md) and [historical benchmark notes](https://github.com/gustavomhss/HuGR-Lean/blob/v0.10.1/docs/BENCHMARK_REAL.md).

## What Lean covers

The filtering engine covers recognized outputs from tools such as Cargo, Go, pytest, Node's test
runner, Git status, ripgrep, and linters such as Biome and Ruff. It also supports selected JSON,
file listings, and browser accessibility snapshots through compatible CLI or host inputs. The
[coverage inventory](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/COVERAGE.md) lists formats and their requirements. Each integration
determines which tool results reach the engine.

[Version 0.7.0](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.7.0) expands interactive
coverage with supported Bun installs, builds and tests, verbose `tsc` and `tsgo` builds,
Vite builds, Vitest runs, and ESLint reports. It also covers supported scripts run through Bun,
npm, pnpm, and Yarn, including qualified React + TypeScript builds and tests. See the
[terminal coverage guide](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/src/cli/MANUAL.md#other-terminal-tools) for exact forms.

### Version 0.8.0

Version 0.8.0 adds the following route-specific integrations. Unsupported, failed,
redirected and ambiguous forms keep native output; the table is not a universal
host, workload or savings claim.

| Extension | Supported workflow | Measured result |
| --- | --- | --- |
| Docker | Default `docker ps`, `-a`, `--all` tables | 26–29% fewer stdout bytes in three fixed captures |
| Turborepo | Captured successful build/lint reports; warnings by package | 40.27% fewer bytes in one 32-task replay |
| HTTP JSON | Literal `curl -q -fsS` HTTPS foreground requests | 75.65% fewer local tokens across six fixed payloads |
| Kubernetes | Linux with a C compiler at activation. Explicit namespace, equality selector and Pod JSON | 67–76% fewer first-view tokens in four fixed cases; exact original-byte recovery |
| GitHub Actions | Foreground Bash/Zsh matrix logs; qualified Linux Bash generic captured shell (#233) | 5,079,389 → 8,703 bytes in the qualified OpenHands case; 2,034,193 → 3,290 local output tokens (99.84%) in the pinned global managed-shell case; exact recovery |

These measurements use different workloads, units and capture boundaries; they
are not a universal savings or speed claim. In particular, the Kubernetes
end-to-end timing gate did not pass both cases. The
[extension guide](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/EXTENSIONS.md)
gives the exact commands, compatible shells/hosts, real before-and-after evidence
and recovery limits. See the
[results and qualification index](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/benchmark/EXTENSION-RESULTS.md)
for denominators, source pins and negative controls.

Version 0.8.0 includes GitHub Actions matrix-log support. Its compact product
surface includes the foreground Bash/Zsh terminal route and the separately qualified
Linux Bash generic captured-shell route through the existing selected managed shell.
Ordinary non-TTY direct Codex/OpenCode and other unqualified routes stay native. See the
[supported scope](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/GH-ACTIONS-LOGS-SUPPORTED-SCOPE.md). Kafka/multi-hop,
complete-request and Git context compression, and continuous event-stream
reducers are not active product capabilities. The guarded Git matched study (#218)
passed 71.89% actual complete-token reduction with all 288 facts correct on its
controlled synthetic replay; it is not shipped functionality. The
[research ledger](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/RESEARCH.md)
records the individual dispositions without promoting experimental results.
Structural encoder work remains research-only and is not shipped in 0.8.0. See the
[complete feature ledger](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/FEATURES.md)
and [architecture map](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/ARCHITECTURE.md).

### Version 0.9.0

This version adds compact GraphQL introspection to the normal foreground curl
route, with verified storage and exact recall of the original. It supports the
frozen canonical GET and literal POST forms on the qualified Linux Bash route;
see [supported arguments, limits and evidence](https://github.com/gustavomhss/HuGR-Lean/blob/0a6865678e1b5d314089933b9a00f47ab4391d2f/docs/GRAPHQL.md).

The explicit summary API can omit silent passing blocks from complete supported
Node TAP reports while retaining every failure block and final counter as emitted.
Accepted profile views remain intact. Originals can be retrieved in full, by line
range or by literal search; looking up the original is normal use. Required storage
failure or an unhelpful final size keeps the original presentation. See the
[summary and recovery contract](https://github.com/gustavomhss/HuGR-Lean/blob/0a6865678e1b5d314089933b9a00f47ab4391d2f/src/core/MANUAL.md).

### Version 0.10.1

[v0.10.1](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.10.1) adds five bounded report families on the existing explicitly
selected Linux Bash captured-shell route, with verified original recall.
The views originated in PR #261 at merge `23329b9890beb21ecde10a4a35831fb016bfa965`.
PR #263 repairs the release probe for 0.10.1; the published release
binds its own source `9783beef56602a31e0baa075327457d492039c28`. The
[distribution ledger](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/DISTRIBUTION.md#published-0101--artifact-identity)
records the closed archive, release gates and npm/GitHub readback separately
from the [ordinary installed proof](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/plans/operation-dominance/CLOSEOUT-2026-12.md).

| Report | Readable view and retained evidence |
| --- | --- |
| [Vitest and Playwright JSON](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/TEST-REPORTS.md) | Abbreviate known passes without reported diagnostics; keep complete retry, flaky, skip, failure-message and unknown records with their source association. Missing attempt history is not inferred. Jest remains native in 0.10.2; 0.11.0 adds the separately qualified exact Jest JSON capture. |
| [Terraform and OpenTofu plan events](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/IAC-PLAN-EVENTS.md) | Keep each change's original timestamp, address, action, reason and provider; preserve all other event lines literally and reconcile native plan counts. This is completed plan output, not live streaming or apply/state support. |
| [Deployments](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/KUBECTL-DEPLOYMENTS.md) | Retain each resource's identity and complete original status, including condition messages. |
| [ReplicaSets](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/KUBECTL-REPLICASETS.md) | Show the declared Deployment controller reference and keep complete original owner-reference and status blocks. |
| [Nodes](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/KUBECTL-NODES.md) | Preserve labels/spec and every non-image status value; count known image-catalog entries with full details in raw. Make no health or scheduling inference. |

Each family has literal commands and bounded source grammar in its scope guide.
Only complete exit-zero stdout with empty process stderr can be summarized, and
the full original is saved and verified before the smaller view appears. Ordinary
recall retrieves it in full, by line range or by literal search. Direct native
commands, ordinary pipes/files, unsupported inputs and storage failures retain
their original behavior. These are captured-document selectors, not new global
activation programs or default registry entries.

## Standalone use

The [GitHub Actions matrix-log route](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/GH-ACTIONS-LOGS-SUPPORTED-SCOPE.md)
adds a bounded view of supported `gh run view --log` and `--log-failed` terminal
captures after one activation. The qualified generic Linux Bash route also supports
literal noninteractive calls through the explicitly selected managed shell, not arbitrary
producer pipes. Both routes put original failure evidence and corresponding job locations
first, and print a verified local receipt for the complete original.
The [historical acceptance report](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/GH-ACTIONS-LOGS-ACCEPTANCE.md) records the
qualified commands, recovery checks, platform coverage, first-view measurements and
negative harness evidence. Ordinary unqualified non-TTY hosts keep native output.

For captured output, supply the actual command, exit status, and completeness:

```sh
hugr-lean filter --command 'cargo test' --exit-code 0 --complete < captured-output.txt
```

This example describes a completed successful run. The filter reads the saved output and returns a
replacement or the original bytes. See the [CLI manual](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/src/cli/MANUAL.md) for structured input and
the [raw store manual](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/src/raw/MANUAL.md) for local storage, recall, and expiry.

Lean's filtering runs without network or model calls. Your agent still controls which results go
to its model provider. See [privacy and storage boundaries](SECURITY.md).

## Development

```sh
npm ci
npm run check   # structure, typecheck, product tests, build
npm run smoke   # pack, install and inspect the tarball
```

`npm test` runs the general product partition. The separately retained research
partition requires the exact pinned Linux x64 Node 24.22.3 executable and runs
with `npm run test:research` in that environment. Both partitions are required in
release CI; neither invokes a live model provider as part of retained validation.

See [CONTRIBUTING.md](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/CONTRIBUTING.md), [CHANGELOG.md](CHANGELOG.md), and [NOTICE](NOTICE)
for development, version history, and third-party fixture provenance.

## License

MIT. See [LICENSE](LICENSE).
