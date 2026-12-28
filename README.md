# HuGR-Lean

**Read the summary. Search the full log.**

HuGR Lean is a standalone CLI that gives your coding agent a summary of
supported tool output and keeps the original log intact on your machine.
It uses deterministic rules and makes no model calls.

Did all 62 tests pass? The summary tells you. Did the test for old bookmarks
run? Use [selective recall](#inspect-a-saved-report) to get just that result.
You can also search for text, read the lines around an error, rank the slowest
tests or retrieve the entire log byte for byte.

With Lean 0.16.2, set `id` to the ID from `filter --receipt`. Use it to
query the same saved report until it expires. The first command below returns
just the result for test 41 in the [example log](https://humangr.com/reference/engineering/lean-site-example/original.log).

```sh
hugr-lean recall "$id" --test "legacy bookmarks" --context 0
hugr-lean recall "$id" --slowest 5
hugr-lean recall "$id"
```

[Try the full workflow](#try-lean) with a small test suite, including a failure.

### Demo (35 seconds)

![Side-by-side: left, the raw 382-line / 14,156-byte Node test report the agent ingests; right, the 10-line summary Lean serves instead, selective recall of one test, and byte-for-byte recovery of the original](docs/images/demo.gif)

**90%+ fewer tokens in this example.** In the Lean 0.11.0 replay of that
Node.js report, the initial tool output went from **3,406 tokens to 54**
(98.41% fewer). The [summary](https://humangr.com/reference/engineering/lean-site-example/lean.log)
shows the pass count and total duration. The original lists every test name
and timing.

**These numbers measure tool output only.** Receipts, recall results, model
reasoning, replies and follow-up calls are outside that measurement.

[Try Lean](#try-lean) · [MCP recall](#mcp-recall) · [Run with Lean](#run-with-lean) · [Enable Lean](#enable-lean) · [Check your agent](#check-your-agent) · [Compare the outputs](https://humangr.com/orchestra/lean#showcase) · [Tool output benchmarks](#tool-output-benchmarks)

The conservative filter keeps failed commands and unrecognized output intact.
It only replaces output when the result is smaller and preserves the evidence
required by each supported format.
Native filtering operates at the process boundary: one Lean wrapper, unchanged commands,
no coding-agent hook, adapter or permission-policy changes. An unqualified output boundary
keeps the original bytes. See the [native process contract](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/NATIVE-PROCESS-CONTRACT.md).

**Lean 0.16.2 · local storage.** Before showing a shorter view, Lean must
be able to recover the original. The CLI saves changed reports in plaintext by
default, including output piped into `filter`. The default retention period is
**72 hours**. Set `HUGR_LEAN_RAW_TTL_HOURS=24` for one day, `168` for a week
or `never` to retain new records until explicit cleanup. If storage or verification fails,
the complete output passes through. Logs can contain secrets. Review
[retention and cleanup](SECURITY.md#local-recovery-store) before enabling Lean.
If you’re upgrading from 0.13.0, standalone `filter` now saves the original when it shortens a report.

## Try Lean

The examples pin the published package [hugr-lean@0.16.2](https://www.npmjs.com/package/hugr-lean/v/0.16.2).
To look up individual tests later, see [Inspect a saved report](#inspect-a-saved-report).
Deleting the demo directory leaves the originals in Lean’s local recovery store
until they expire or you explicitly remove them.

**Run six passing tests, add a failure and look up one test.** Lean keeps
the failure intact. Use the ID from `filter --receipt` to find `checkout 3`
without loading the full report. The last step verifies the entire original.
The demo keeps the optional JSON receipt on stderr separate from the summary.
An agent can keep the ID locally and send only the requested rows to the model.

**Why TAP?** Since Node 23, captured test output defaults to [`spec`](https://nodejs.org/docs/latest-v24.x/api/test.html#test-reporters).
Lean 0.16.2 supports both formats. This example requests TAP so Node 22
and newer print the same markers. To use the default format on Node 24
or 26, expand the spec example below.

Paste this into Bash or Zsh with Node.js 22.15+ and npm. `npx` downloads and
caches Lean if needed. The demo uses a temporary directory, requires no global
install and leaves your shell startup files unchanged.

```sh
(
  set -e
  work=$(mktemp -d) && cd "$work" || exit 1
  printf '%s\n' 'const test = require("node:test")' \
    'for (let i=1; i<=6; i++) test("checkout " + i, () => {})' > demo.cjs
  lean() { npx --yes hugr-lean@0.16.2 "$@"; }
  for run in pass fail; do
    code=0
    node --test --test-reporter=tap demo.cjs > "$run.log" || code=$?
    lean filter --receipt --command 'node --test --test-reporter=tap demo.cjs' \
      --complete --exit-code "$code" < "$run.log" > "$run.out" 2> "$run.json"
    if [ "$run" = pass ]; then
      echo 'test("refund", () => { throw Error("refund declined") })' >> demo.cjs
    fi
  done
  cat pass.out
  [ "$code" -eq 1 ] || exit 1
  cmp fail.log fail.out && echo 'Failure unchanged' || exit 1
  if [ ! -s pass.json ]; then
    echo "No receipt. Full report in $work/pass.out"
    exit 1
  fi
  id=$(node -p "require('./pass.json').id")
  lean recall "$id" --test 'checkout 3' --context 0
  echo
  lean recall "$id" > recovered.log
  cmp pass.log recovered.log && echo 'Original verified' || exit 1
  echo "Originals in $work"
)
```

- **Reduced.** Look for `# pass 6` without the six test names.
- **Preserved.** The second run adds a failing test. `Failure unchanged` means
  the runner exited with code 1 and the two reports matched byte for byte.
- **Recovered.** `recall --test` returns the row `ok 3 - checkout 3`.
  `Original verified` means full recall matched the saved report byte for byte.
  The demo saves plain text in the printed temporary directory. Open `fail.log` there
  to see the full error. Keep the directory for the optional
  [agent check](#two-minute-agent-check) or delete it when done.

<details>
<summary>Try the default Node spec reporter · Node 24 or 26</summary>

Run this block in Bash or Zsh with Node 24 or 26 and npm.
It uses the default reporter without a global install.
Look for `ℹ pass 6`, `Failure unchanged`, the third test and `Original verified`.

```sh
(
  set -e
  work=$(mktemp -d) && cd "$work" || exit 1
  printf '%s\n' 'const test = require("node:test")' \
    'for (let i=1; i<=6; i++) test("checkout " + i, () => {})' > demo.cjs
  lean() { npx --yes hugr-lean@0.16.2 "$@"; }
  for run in pass fail; do
    code=0
    node --test demo.cjs > "$run.log" || code=$?
    lean filter --receipt --command 'node --test demo.cjs' \
      --complete --exit-code "$code" < "$run.log" > "$run.out" 2> "$run.json"
    if [ "$run" = pass ]; then
      echo 'test("refund", () => { throw Error("refund declined") })' >> demo.cjs
    fi
  done
  cat pass.out
  [ "$code" -eq 1 ] || exit 1
  cmp fail.log fail.out && echo 'Failure unchanged' || exit 1
  if [ ! -s pass.json ]; then
    echo "No receipt. Full report in $work/pass.out"
    exit 1
  fi
  id=$(node -p "require('./pass.json').id")
  lean recall "$id" --test 'checkout 3' --context 0
  echo
  lean recall "$id" > recovered.log
  cmp pass.log recovered.log && echo 'Original verified' || exit 1
  echo "Originals in $work"
)
```

Lean 0.16.2 also accepts `node --test --test-reporter=spec`. It keeps
all eight summary lines for complete, flat runs of silent passes. Failures,
diagnostics, nested suites, skipped tests and TODOs keep the whole report.

</details>

<details>
<summary>Try a two-line search instead · Bash, Zsh or PowerShell</summary>

In Bash or Zsh, filter these two sample lines without running ripgrep.
For Windows, use the [PowerShell example](https://humangr.com/orchestra/lean#try-lean).

```sh
printf '%s\n' 'example.txt:1:lean-demo alpha' 'example.txt:2:lean-demo beta' |
  npx --yes hugr-lean@0.16.2 filter \
    --command 'rg -n --with-filename lean-demo example.txt' --exit-code 0 --complete
```

Lean prints the shared path once and keeps both line numbers and matches.

```text
example.txt:
1:lean-demo alpha
2:lean-demo beta
```

</details>

## Install

For automatic filtering, use Bash or Zsh on macOS or Linux with Node.js 22.15+
and the tools you want filtered on PATH. The search check needs `rg`.

### Run with Lean

Lean works on its own. Filtering, activation, diagnostics and interactive
sessions need no extra executor.

**Start an interactive agent.** Use `hugr-lean launch -- <program> [args...]`.
Only that process tree receives Lean's shell entries. This leaves your shell startup files
alone. Supported commands can still save original output locally in plaintext.
Close the launched process and its children to finish.

**Check the agent's actual output.** Run `hugr-lean doctor --agent` in its shell tool,
then run the suggested search as a separate tool call. The diagnostic tests a child
shell. If the tool repeats the path four times, the search passed through unchanged.

In the [macOS process checks](https://github.com/gustavomhss/HuGR-Lean/blob/884e8c9e3d622133e1c8c5fd24021583ee73f568/docs/plans/LEAN-PROCESS-COVERAGE.md#results),
OpenCode grouped matches when it inherited `SHELL`. OpenCode pinned to `/bin/sh`
and Codex CLI's default `exec_command` both kept the full output. Launching an
agent with Lean cannot force it to select Lean's shell.

**Scoped activation.** The new `on --process --` spelling uses the same launcher.
To persist activation for one Git repository, run `hugr-lean on --repo` there.
For just the current branch use `hugr-lean on --repo --branch`. Both install shell
startup blocks for your user. Eligibility follows the working directory and branch
at command entry, including linked worktrees. Check `hugr-lean status --json`.
Use `hugr-lean off --repo` to remove that rule or `hugr-lean off` to clear all rules.
See [scope and cleanup](https://github.com/gustavomhss/HuGR-Lean/blob/884e8c9e3d622133e1c8c5fd24021583ee73f568/src/cli/MANUAL.md#git-scopes) before switching builds.

**Optional Omni integration (0.15.0).** To supervise one finite command,
install Omni separately alongside Lean. For a global Lean installation, use the
same npm prefix for both packages. For a project, install both in that project
and use its local Lean executable.

```sh
npm install -g hugr-omni@0.1.0
hugr-lean omni -- node --test --test-reporter=tap demo.cjs
```

Only `hugr-lean omni` loads Omni. Without it, this command reports how to install
it and leaves the requested program untouched. There is no automatic download or
fallback. The example runs with closed stdin and separate output streams. Lean
verifies recovery before shortening a successful report. Failures, diagnostics,
unrecognized formats and streams above 4 MiB retain their original bytes.

### Enable Lean

The following steps enable filtering across repositories. Choose this option only
if you want persistent activation for your login shell.

**What changes when you enable Lean?** `hugr-lean on` adds marked blocks
to your shell startup files. Some commands save original output locally in plaintext for
[recovery](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/SECURITY.md#local-recovery-store).
`hugr-lean off` disables filtering. Uninstalling the npm package alone leaves
the shell setup and saved data in place. On builds with scoped activation, preview cleanup with
`hugr-lean uninstall --dry-run`. Run `hugr-lean uninstall` to remove verified shell setup.
Add `--purge` only if you also want to delete saved originals in both default stores.
Then open a fresh terminal and remove the global package with `npm uninstall -g hugr-lean`.
See the
[removal steps](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/src/cli/MANUAL.md#uninstall).

**1. Install and activate.** This installs the latest published registry version.
Compare `hugr-lean --version`
with the [verified releases](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/DISTRIBUTION.md).

```sh
npm install -g hugr-lean
hugr-lean --version
hugr-lean on
```

### 2. Check that filtering works

Open a new terminal to load the startup files. Run the search directly.

```sh
hugr-lean status
lean_demo_dir=$(mktemp -d /tmp/hugr-lean-demo.XXXXXX)
printf '%s\n' 'lean-demo alpha' 'lean-demo beta' > "$lean_demo_dir/example.txt"
rg -n --no-heading --with-filename --color=never 'lean-demo' "$lean_demo_dir/example.txt"
```

`on` means Lean is enabled. To confirm that this search was filtered, look for
one file path followed by both numbered matches.

```text
…/example.txt:
1:lean-demo alpha
2:lean-demo beta
```

If the path repeats, run `command -v rg` in the same terminal. After
[activation](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/src/cli/MANUAL.md#global-activation)
the path should end in `hugr-lean/global/bin/rg`. If you installed `rg` later,
run `hugr-lean on` again and open a new terminal.

- A nonempty `NODE_OPTIONS` makes Lean pass direct commands such as `rg` through
  unchanged. Try the demo in a shell without that variable. You can leave your
  project settings intact.
- A nonempty `RIPGREP_CONFIG_PATH` also keeps the original search output.
- Run the search directly with input and both output streams connected to the
  terminal.

[Check your agent](#check-your-agent) before turning Lean off.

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

## Check your agent

Requires **HuGR-Lean 0.12.1 or later**. For older versions, try the
[two-minute demo](#two-minute-agent-check) below.

Ask your agent to run this in its usual shell tool.

```sh
hugr-lean doctor --agent
```

The report separates global activation from an actual search through a detected
Lean shell. It prints a ready-to-run ripgrep command against Lean’s own license.
Run that line by itself in a second call to the **same agent tool**. Check the
tool output before the agent summarizes it.

| What the tool shows | What it means |
| --- | --- |
| One path, then matches on lines 6, 7, 9 and 13 | This search was grouped. |
| The path on every match | The original search reached the tool unchanged. |
| Missing matches, errors or unexpected output | Inconclusive. Check the diagnostic’s next step. |

A child shell can group a search even if the agent bypasses it. Coverage also
varies by command. Direct non-interactive `gh` calls keep the original log.
See the [diagnostic details](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/src/cli/MANUAL.md#agent-activation-check)
for machine-readable output and limitations.

## Two-minute agent check

Run the [six-test demo](#try-lean) in your agent’s shell and inspect the tool
output before reading the agent’s reply. The demo calls Lean explicitly, so
it also works with automatic filtering off.

**Check automatic filtering separately.** After you [enable Lean](#enable-lean), replace
`/path/from/above` with the directory printed by the demo. Ask your agent to run
just this command using its usual shell tool, with ripgrep installed.

```sh
rg -n --no-heading --with-filename --color=never 'test' /path/from/above/demo.cjs
```

One path followed by three numbered matches shows grouping. A path on each line
means this call reached the agent unchanged. A working terminal demo alone
cannot confirm agent coverage. Check [where it works](#where-it-works) for
shell and stream requirements. The optional OpenCode adapter defaults to
`lossless` in 0.15.0 and keeps failed commands intact. Explicit `summarize`
mode can shorten captured failures. With `raw: false`, output stays unchanged.

## Tool output benchmarks

These five examples compare the complete tool output before and after
filtering. Savings vary with the format, repetition and tokenizer.

| Workload | Lean version | Original tokens | With Lean | Fewer tokens |
| --- | --- | ---: | ---: | ---: |
| Node.js · 62 passing tests · [original](https://humangr.com/reference/engineering/lean-site-example/original.log) and [summary](https://humangr.com/reference/engineering/lean-site-example/lean.log) | 0.11.0 | 3,406 | 54 | 98.41% |
| [Docker replicas](https://github.com/gustavomhss/HuGR-Lean/blob/4c1558e93c9f50858676545c84636342a61fa7fa/docs/benchmark/docker-replica-summary.md) · five explicit Linux Bash captures, two unchanged | 0.11.0 | 9,290 | 2,246 | 75.82% |
| [Go tests](https://github.com/gustavomhss/HuGR-Lean/tree/v0.11.0/fixtures/utility/go/captures/cold) · verbose run with a skip | 0.11.0 | 746 | 185 | 75.20% |
| [HTTP JSON](https://github.com/gustavomhss/HuGR-Lean/blob/v0.8.0/docs/benchmark/EXTENSION-RESULTS.md#http-json) · six historical responses | 0.7.0 dev · [PR #191](https://github.com/gustavomhss/HuGR-Lean/pull/191) | 67,281 | 16,381 | 75.65% |
| [Kubernetes Pods](https://github.com/gustavomhss/HuGR-Lean/blob/v0.8.0/docs/benchmark/EXTENSION-RESULTS.md#kubernetes-pod-json) · cart, kubectl 1.37.0, historical | 0.7.0 dev · [a79d7560](https://github.com/gustavomhss/HuGR-Lean/blob/4c1558e93c9f50858676545c84636342a61fa7fa/docs/benchmark/kubectl-pods-json-v2-k3-r2-results-2026-12-07.md) | 39,161 | 9,269 | 76.33% |

<details>
<summary>View all benchmarks</summary>

The four additional results below include a single large CI log, a second
Kubernetes capture, a short search that kept every matching line and a failed
Go test that Lean passed through unchanged.

| Workload | Lean version | Original tokens | With Lean | Fewer tokens |
| --- | --- | ---: | ---: | ---: |
| [GitHub Actions](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49301811342/job/151712112551) · one jq matrix log, managed Linux Bash | 0.11.0 | 2,034,193 | 3,291 | 99.84% |
| Kubernetes Pods · dispatch, kubectl 1.32.2, historical | 0.7.0 dev · a79d7560 | 35,987 | 11,833 | 67.12% |
| [ripgrep](https://humangr.com/orchestra/lean#showcase) · four matches in one file | 0.11.0 | 63 | 45 | 28.57% |
| [Go test failure](https://github.com/gustavomhss/HuGR-Lean/tree/v0.11.0/fixtures/utility/go/captures/failure) · original preserved | 0.11.0 | 83 | 83 | 0.00% |

**Failure preservation.** The [Lean 0.11.0 core replay](https://humangr.com/assets/lean-core-0.11.0.json)
preserved all 249 failed outputs in 856 cases. Each failure had matching
input and output hashes. The replay exercised `hugr-lean/core`. The
[CLI handles failed commands separately](https://github.com/gustavomhss/HuGR-Lean/blob/74a58cfb9ffc93a8e83f9c90c4cfed3492a41c57/src/cli/index.ts#L57-L89)
by forwarding the original stream.

**GitHub Actions scope.** The 99.84% result came from one matrix log captured
in a managed Linux Bash shell. Direct non-interactive `gh` calls outside that
setup keep the full log, including those made by coding agents.
[Check supported captures](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/GH-ACTIONS-LOGS-SUPPORTED-SCOPE.md).

The Node.js, Go and ripgrep examples replay saved output with the published 0.11.0
CLI and count tokens locally with `o200k_base`. GitHub Actions and Docker use the
[0.11.0 release checks](https://github.com/gustavomhss/HuGR-Lean/blob/4c1558e93c9f50858676545c84636342a61fa7fa/docs/DISTRIBUTION.md#published-0110--artifact-identity).
The HTTP and Kubernetes measurements used development builds with 0.7.0 in
their package metadata. The Kubernetes rows show the high and low results
across four historical captures.

**Measured in bytes with Lean 0.11.0.** A [32-task grouped Turbo build](https://github.com/gustavomhss/HuGR-Lean/blob/4c1558e93c9f50858676545c84636342a61fa7fa/docs/PERFORMANCE-LEDGER.md#measured-records)
went from 50,772 to 9,911 bytes of output, an 80.48% reduction.

</details>

<details>
<summary><strong>Supporting study · Complete task benchmarks</strong></summary>

**Lean 0.15.0 · Nvidia Nemotron 3 Ultra.** We asked four questions twice
per workload using the same saved reports. Each cell shows total model
tokens and correct answers. Both summary groups could reopen the full
report. The last group could also search by test name or literal text.

| Workload | Full reports | Summary | Summary + queries |
| --- | ---: | ---: | ---: |
| Repository | 10,958 (8/8) | 8,337 (8/8) | 7,281 (6/8) |
| Generated CI | 33,530 (8/8) | 12,251 (8/8) | 12,261 (7/8) |
| Known name | 6,074 (8/8) | 9,649 (8/8) | 8,049 (8/8) |

With full recall alone, the model got all eight answers right using **23.92%
fewer tokens** on repository decisions and **63.46% fewer** on generated CI.
With queries available, it submitted two empty test names and hit the read
limit once while checking currency coverage. In a separate lookup of known test
names, the model used all eight queries successfully. That took **16.58%
fewer tokens** than reopening the original after a summary and **32.52%
more** than starting with the full report.

Totals include repeated context, reasoning and replies. The harness kept
receipts out of the prompt. In one short report the summary took 52 tokens
and the receipt another 59, exceeding the 79-token original if sent together.
[See the questions, mistakes, receipts and replay](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/benchmark/agent-tasks/selective/README.md).

**Earlier studies with Meta Muse Ember 1.1**

**Node spec in this repository · source build.** Four [actual test reports](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/benchmark/agent-tasks/repository/README.md)
went from 1,028 to 444 tool output tokens (56.81% fewer). The failed report
kept all 981 bytes. Meta Muse Ember 1.1 scored **8/8** in each arm. Across
the decisions, total usage went from **13,111 to 13,005 tokens** (0.81% fewer).
Reviewing a merge took 34.52% fewer tokens. Checking coverage by name took
59.76% more. The model requested the original on both attempts. Calls rose from 12 to
14 and summed request time from 24.829 to 34.419 seconds. These four
questions ran twice each on saved reports from one repository.

**Earlier generated CI jobs · Lean 0.11.0.** This separate [CI study](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/benchmark/agent-tasks/README.md)
counts every model call, including repeated context, reads of original reports,
reasoning and replies. We gave Meta Muse Ember 1.1 four decisions twice each
using two generated Node.js test suites. It saw either full reports or saved
output from Lean 0.11.0.

With an 8,192-token response limit, both groups scored **8/8**. Total usage
went from 67,115 to 39,559 tokens (41.06% fewer) across the eight attempts.
In the two-job release decision, usage rose **18.80%**. The model reopened
the original checkout report on both attempts with Lean. Input fell from
10,398 to 7,506 tokens, while generation rose from 1,690 to 6,855.

In a separate pilot with a 2,048-token limit, both groups scored **4/8**.
These results depend on the model, the tasks and the response limit.

**When the model knew which reports were complete**, both groups again
scored **8/8**. In this [separate control](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/benchmark/agent-tasks/protocol.md#labeled-reports),
full reports used 27,768 tokens and Lean used 29,890 (**7.64% more**).
Neither group requested a report it already had in full. The model requested
the original after all six summaries. Lean reduced input by 1,546 tokens,
but the model generated 3,668 more. These small studies show why a smaller
tool response alone cannot predict total task usage.

[Labeled results and calls](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/benchmark/agent-tasks/README.md#labeled-report-control) · [Original calls](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/benchmark/agent-tasks/receipts-8192.json).

</details>

### Engineering-task economy (exploratory)

Lean reduces context noise; the objective is a correctly completed task, not
the smallest individual output. In [two matched historical engineering tasks](https://github.com/gustavomhss/HuGR-Lean/blob/3d54afe06f101d6a9d34025d79c89d50856373c3/docs/benchmark/dot-initial-context/report.md)
(TAP failure-summary admission and repeated structured-event rows), independent
native Dot solvers and reviewers used the same task, action budgets and external
test/typecheck criteria. Only public test-output presentation was treated.

| Approach | Verified fixes | Reconstructed context bytes per verified fix |
| --- | ---: | ---: |
| Raw | 2/2 | 46,020.5 |
| RTK 1.4.0 | 2/2 | 29,791 |
| Lean CLI 0.16.2 | 2/2 | 39,672.5 |
| Lean MCP 0.16.2 | 2/2 | 21,505.5 |

All eight task attempts are counted; the CLI's intermediate failed public-test
output is included in the traffic totals.
These are reconstructed incoming broker bytes, including independent review,
not actual model tokens or billing. RTK had lower solver-only traffic than Lean
MCP (17,226 vs. 23,918 bytes); reviewer and source-read choices explain part of
the observed total difference. Both Lean interfaces received the same initial
body content. The text broker used real adapter implementations, not distinct
native Dot tool integrations; these are not inherent CLI/MCP overhead measurements.

**Same-output comparison.** Across [13 identical real TAP captures](https://github.com/gustavomhss/HuGR-Lean/blob/9fe3a25e3937ab764c3bc3f83a459571acc1dded/docs/benchmark/dot-output-token-replay/report.md),
RTK emitted the smallest full bodies: 601 proxy tokens, compared with 3,476 for
each Lean interface and 17,406 for Raw (pinned `o200k_base` tokenizer).
This measures displayed output only.

**Recovery-aware replay.** Across [17 captures and fixed historical task sequences](https://github.com/gustavomhss/HuGR-Lean/blob/a6483dace6dcd035615463592871358f1587a145/docs/benchmark/dot-fixed-task-replay/report.md),
RTK omitted the four literal failed-test names and 117 selected diagnostic-line
fragments across four failing captures; Lean and Raw kept those literals on the
first page. All four RTK failure receipts and all 13 Lean transformed captures
per interface recovered the original exactly. The common broker also retained
the original. Conditional recovery of missing failure diagnostics sometimes
erased or reversed RTK's initial proxy-token advantage. If every original was
required, Raw had the lowest aggregate proxy cost within each of the three
completed-trace groups; Raw tied with both Lean views on the interrupted prefix.
These are conditional costs, not new agent behavior or evidence of irreversible loss.

The [earlier one-task experiment](https://github.com/gustavomhss/HuGR-Lean/blob/b1010713f544f20f604f9d89fa6f314967b79c71/docs/benchmark/dot-native-matched/report.md)
recorded three fixes and one Raw runtime interruption before the Raw/Lean
presentations differed. [Partial traffic reconstruction](https://github.com/gustavomhss/HuGR-Lean/blob/0242e6420896d0b8fa3ecb9f48f7156eeb211f8e/docs/benchmark/dot-task-traffic-reconstruction/report.md)
could not recover complete task-level token usage. The small, format-selected
sample, variable agent decisions and manual relay constrain interpretation.

**Smaller outputs alone do not establish lower end-to-end task cost.** These
exploratory studies demonstrate a workload-dependent signal/recovery trade-off,
not general accuracy, token-cost or product superiority.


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

## Inspect a saved report

Use the ID in the recovery footer. For a standalone pipeline, add `--receipt`
to `hugr-lean filter`. When Lean shortens a report it prints the verified ID
and recall command as one JSON line on stderr, leaving stdout unchanged.
If there is no receipt, `hugr-lean raw list` lists IDs by time and size.
Concurrent commands can save different reports, so check the ID before use.

Selective recall and receipts are available from 0.15.0. Check
`hugr-lean recall --help` or `hugr-lean doctor --agent` for available options.
The older 0.14.0 CLI supports `--find TEXT` and `--lines`.

```sh
hugr-lean recall ID --test "checkout"
hugr-lean recall ID --errors
hugr-lean recall ID --slowest 5
hugr-lean recall ID --around 249
hugr-lean recall ID --find "checkout 42" --context 0
hugr-lean recall ID --lines 240-244
hugr-lean raw get ID > original.log
```

Search returns up to ten ranges and 8,192 bytes of JSON. Use `--context 0`
for just the matching rows. The default is two lines on each side. Check
`truncated` before relying on the results. Error markers can miss failures.
The slowest-test view ranks reported times from Node TAP, Node spec and Go
in milliseconds. It returns just the ranked rows. [Query details](https://github.com/gustavomhss/HuGR-Lean/blob/v0.15.0/src/raw/MANUAL.md#recall-and-privacy).

All selectors leave the complete original intact. Self-contained reversible
views such as a grouped path with every match need no separate file. The
[storage guide](SECURITY.md#local-recovery-store) explains the defaults and controls.

## MCP recall

Lean exposes saved logs to a trusted local MCP client. Find
`io.github.gustavomhss/hugr-lean` in the [official MCP Registry](https://registry.modelcontextprotocol.io/v0.1/servers/io.github.gustavomhss%2Fhugr-lean/versions/0.16.2).
You can also find [HuGR Lean on Glama](https://glama.ai/mcp/servers/gustavomhss/HuGR-Lean).

Run the server on the same machine and under the same user account as the CLI
to query your saved logs. A hosted container has its own storage and cannot
read logs on your computer.

For local setup without a global install, add this stdio server to a client
that supports `mcpServers`. Keep any other servers in your configuration.

```json
{
  "mcpServers": {
    "lean": {
      "command": "npx",
      "args": ["--yes", "hugr-lean@0.16.2", "mcp"]
    }
  }
}
```

With Lean 0.16.2 installed, use `hugr-lean` as the command and `["mcp"]` as
the arguments. The server waits for requests on stdin.
The server exposes one tool, **`lean_recall`**. It starts only when invoked.
Shell activation, the standalone CLI and the OpenCode plugin work independently.
Use a single provider of `lean_recall` if your client already has one.

Run [Try Lean](#try-lean) under the same OS account. Pass the ID from
`filter --receipt` on stderr or a recovery footer to the tool. For example,
replace the sample ID below with the ID of the six-test run.

```json
{"id":"0123456789abcdef0123456789abcdef","test":"checkout 3","context":0}
```

The result contains the matching test line from that run. Use one selector
per call. The same literal search, test names, errors, timings and source
coordinates as [CLI recall](#inspect-a-saved-report) are available.

| Arguments beside `id` | Returned text |
| --- | --- |
| `"find":"timeout"`, `"test":"checkout"`, `"errors":true` or `"around":12` | JSON matches with original line numbers. Optional `context` from 0 to 100, default 2. |
| `"slowest":5` | JSON with up to 5 timed test rows. Accepts 1 to 10. |
| `"lines":"5-8"` | CLI line selection. A closed range or single line excludes the final LF. An open range like `"5-"` retains the entire suffix. |
| `"tail":20` | Last 20 lines, paged in source order. |
| `"offset":1,"limit":40` | Page starting at line 1. Default limit 100. Limit and tail accept 1 to 2,000. |
| `"ref":"…"` | Continue by passing the entire `next` object from a page as the tool arguments. |
| No selector | Complete original, potentially large. A client can impose its own output limit. |

Search JSON can report `no_match`, `truncated` or `oversized`. For a large
match, switch to pages. Each page returns JSON with `offset`, `content`,
`truncated` and, when more remains, `next`. Follow `next` even if a long
line spans pages. Concatenate `content` without separators. The page JSON
fits in 8,192 UTF-8 bytes before MCP framing. Lean reads the stored report
locally for each call. Only the requested result goes to the client.

The server can read original logs across projects under the same account by
ID, including `gh-actions:` receipts. Logs may contain secrets or untrusted
instructions. Check [storage and access](SECURITY.md#local-recovery-store)
before enabling the server. Remove the client entry and stop the server to
disconnect. Existing records keep their original retention deadlines.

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
native activation prerequisite or the strategy for new native support. The 0.15.0 adapter defaults to
`lossless` and verifies local recovery before changing text. With `raw: false` the
0.15.0 adapter keeps the original. In published 0.13.0, use
`["hugr-lean@0.13.0", {"mode":"lossless","raw":false}]` for conservative filtering
without storage. Explicit `summarize` mode (the 0.13.0 default) may shorten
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

[Version 0.11.0](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/DISTRIBUTION.md#published-0110--artifact-identity)
added support for specific Jest JSON and grouped Turbo reports. Docker replica
grouping requires an explicit Linux Bash `hugr-lean-shell` invocation. Lean keeps
mixed-failure TAP output intact when the summary would save too little space.
See the [feature list](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/FEATURES.md)
and [measurements by workload](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/PERFORMANCE-LEDGER.md).

Version 0.10.2 consolidated routine test successes and repeated IaC event fields.
The [report measurements](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/benchmark/READABLE-REPORTS-REDUCTION.md)
count displayed bytes including recovery instructions. Total task costs depend
on the model and any follow-up calls.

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
