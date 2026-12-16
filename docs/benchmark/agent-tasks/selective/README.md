# Selective recall in Lean 0.15.0

We used Nvidia Nemotron 3 Ultra on saved public reports. The original two
workloads test **discovery**, where the model has to decide what to look for.
A separate follow-up asks about a known test. Each condition received the
same four questions twice, with the order of the three conditions reversed
on the second pass. The [protocol](protocol.md) records the switch from the unavailable Muse
endpoint before any scored calls and the separate follow-up. Earlier Muse
results use a different model and cannot measure a version change.

## All attempts

- **Full** gives the model the complete report.
- **Summary** uses Lean with the option to read the full original.
- **Queries** also allows a literal search by test name or line content with
  zero context. The model chooses the action and can still read the original.

| Workload | Condition | Correct | Input | Generated | Total | Calls | Full requests | Queries | Request ms |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Repository | Full | 8/8 | 9,112 | 1,846 | 10,958 | 12 | 0 | 0 | 80,431 |
| Repository | Summary | 8/8 | 6,102 | 2,235 | 8,337 | 14 | 2 | 0 | 103,087 |
| Repository | Queries | 6/8 | 5,898 | 1,383 | 7,281 | 12 | 0 | 0 | 58,002 |
| Generated CI | Full | 8/8 | 31,464 | 2,066 | 33,530 | 12 | 0 | 0 | 64,265 |
| Generated CI | Summary | 8/8 | 10,118 | 2,133 | 12,251 | 12 | 2 | 0 | 71,024 |
| Generated CI | Queries | 7/8 | 10,198 | 2,063 | 12,261 | 14 | 1 | 2 | 82,495 |
| Known name | Full | 8/8 | 5,114 | 960 | 6,074 | 8 | 0 | 0 | 30,078 |
| Known name | Summary | 8/8 | 8,080 | 1,569 | 9,649 | 16 | 8 | 0 | 54,786 |
| Known name | Queries | 8/8 | 6,544 | 1,505 | 8,049 | 16 | 0 | 8 | 72,841 |

The summary condition used **23.92% fewer total tokens** on repository decisions
and **63.46% fewer** on generated CI decisions than full reports. Compare
conditions within a workload. A lower total
with fewer correct answers does not establish a saving at equal quality.

In the discovery tasks the model missed three attempts when queries were available.

- **Repository coverage.** The model requested `{"query":"boundaries","test":""}`
  twice. The evaluator rejected both empty names before calling Lean. The
  prompt asked for literal text without explicitly requiring a nonempty
  string. The [CLI also requires a nonempty search](../../../../src/raw/recall-find.ts).
  Neither trial reached a final answer.
- **Generated currency coverage.** On its first attempt the model reread the
  checkout summary, searched for GBP and EUR, then requested JPY as a fourth
  follow-up. The three-read cap stopped that request. On the second attempt
  it requested the whole report and answered correctly.

## Decisions correct in all three conditions

| Workload | Condition | Correct | Input | Generated | Total | Calls | Full requests | Queries | Request ms |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Repository | Full | 6/6 | 8,166 | 1,046 | 9,212 | 10 | 0 | 0 | 58,428 |
| Repository | Summary | 6/6 | 4,346 | 1,173 | 5,519 | 10 | 0 | 0 | 69,201 |
| Repository | Queries | 6/6 | 5,136 | 1,145 | 6,281 | 10 | 0 | 0 | 49,063 |
| Generated CI | Full | 7/7 | 25,326 | 1,715 | 27,041 | 10 | 0 | 0 | 54,531 |
| Generated CI | Summary | 7/7 | 6,907 | 1,901 | 8,808 | 10 | 1 | 0 | 58,054 |
| Generated CI | Queries | 7/7 | 7,697 | 1,782 | 9,479 | 10 | 1 | 0 | 71,751 |
| Known name | Full | 8/8 | 5,114 | 960 | 6,074 | 8 | 0 | 0 | 30,078 |
| Known name | Summary | 8/8 | 8,080 | 1,569 | 9,649 | 16 | 8 | 0 | 54,786 |
| Known name | Queries | 8/8 | 6,544 | 1,505 | 8,049 | 16 | 0 | 8 | 72,841 |

None of the jointly correct discovery attempts used a selective query. The
extra query instructions and variation in generation are included in the totals.
Offering the option cost 13.81% more than summary plus full recovery on the
six shared repository decisions and 7.62% more on the seven shared generated
decisions. This comparison cannot isolate the cost of an executed query.

## Known-name diagnostic

We added this diagnostic after seeing the discovery results. Each question
gave the model a unique fragment of a test name and asked for its exact
duration. All three groups scored 8/8. Starting with a summary, the model
used one test query every time it could, otherwise it reopened every report.

Selective lookup used **16.58% fewer tokens than reopening the whole report**
after a summary (8,049 versus 9,649). It used **32.52% more than starting
with the full report** (6,074). The full report needed one model call per
answer. Both summary groups needed two, including the repeated prompt.

Results differed between reports. On the 21-test core suite, the four
lookups used 3,969 tokens versus 5,594 with full recovery. On the seven-test
boundaries suite, they used 4,080 versus 4,055. These short reports cannot
establish a general size threshold.

## Tokens per question

Each cell sums both attempts and shows how many were correct.
See the exact questions and scoring keys for the
[repository](../../../../scripts/agent-tasks/repository.mjs),
[generated CI](../../../../scripts/agent-tasks/trials.mjs) and
[known names](../../../../scripts/agent-tasks/selective.mjs).

### Repository

| Task | Full | Summary | Queries |
| --- | ---: | ---: | ---: |
| gate | 1,943 (2/2) | 827 (2/2) | 971 (2/2) |
| merge | 4,230 (2/2) | 1,730 (2/2) | 2,015 (2/2) |
| coverage | 1,746 (2/2) | 2,818 (2/2) | 1,000 (0/2) |
| regression | 3,039 (2/2) | 2,962 (2/2) | 3,295 (2/2) |

### Generated CI

| Task | Full | Summary | Queries |
| --- | ---: | ---: | ---: |
| health | 6,017 (2/2) | 930 (2/2) | 1,040 (2/2) |
| release | 13,111 (2/2) | 2,858 (2/2) | 3,165 (2/2) |
| coverage | 12,901 (2/2) | 6,894 (2/2) | 6,416 (1/2) |
| failure | 1,501 (2/2) | 1,569 (2/2) | 1,640 (2/2) |

### Known name

| Task | Full | Summary | Queries |
| --- | ---: | ---: | ---: |
| firstcore | 1,920 (2/2) | 2,780 (2/2) | 1,938 (2/2) |
| lastcore | 1,891 (2/2) | 2,814 (2/2) | 2,031 (2/2) |
| firstboundaries | 1,130 (2/2) | 1,989 (2/2) | 1,997 (2/2) |
| lastboundaries | 1,133 (2/2) | 2,066 (2/2) | 2,083 (2/2) |

## Local tool output and receipts

These are separate, scripted single-test lookups. They count each string
with `o200k_base`. The harness keeps the optional receipt in stderr and maps
job names to IDs locally. The model receives the selected JSON, never the ID
or the receipt. The fourth column counts the requested row and its JSON
metadata. The last column uses the actual saved receipt from the repository and
generated CI collections. IDs vary between invocations.

| Capture | Full | Summary | Query result | Receipt |
| --- | ---: | ---: | ---: | ---: |
| Core | 480 | 52 | 77 | 60 |
| Boundaries | 181 | 52 | 78 | 60 |
| Regression candidate | 79 | 52 | 67 | 59 |
| Checkout | 2,248 | 54 | 64 | 62 |

The regression failure and refund failure remained intact at 288 and 344
tokens, respectively, without receipts. A 52-token summary plus a 59-token
receipt already exceeds a 79-token original if both streams are forwarded.
In the checkout example the 54-token summary and the 64-token lookup
returned one test for 118 tokens of tool output, compared with 2,248 for
the entire report. Full retrieval still matched the source bytes after the queries.

## Evidence and replay

The provider counted every call, including repeated history and reasoning.
Full requests count explicit original requests, excluding the initial
observation. Queries count completed lookups. Request time sums provider
round trips through JSON parsing, excluding pacing and local CLI work.
Timing varies with the service. The free endpoint reported zero cost.
This small experiment measures report decisions with one model. It cannot
predict a bill, editing throughput or automatic shell coverage.

| Collection | Frozen inputs | Provider records | Workflow |
| --- | --- | --- | --- |
| Repository | [Node spec](../repository/captures.json) | [Requests by hash and replies](repository.json) | [Run](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49879925034) |
| Generated CI | [TAP](../captures.json) | [Requests by hash and replies](generated.json) | [Run](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49881118221) |
| Known name | [Node spec](../repository/captures.json) | [Requests by hash and replies](named.json) | [Run](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49882103800) |

Use Node 22.17.1 or 24.24.0. From the repository root, verify and unpack
the CLI, then replay the saved model responses locally. Counting tool strings
also requires Python with tiktoken 0.13.0. Replay generates no model calls.

```sh
(
  set -e
  work=$(mktemp -d)
  curl -fsSL https://registry.npmjs.org/hugr-lean/-/hugr-lean-0.15.0.tgz -o "$work/lean.tgz"
  echo "65f2dc8049ad99bd7b3186a8da726a69fc65b97e8093744005df2c8a77355781  $work/lean.tgz" | shasum -a 256 -c -
  tar -xzf "$work/lean.tgz" -C "$work"
  cli="$work/package/dist/cli/index.js"
  node scripts/agent-tasks/check-selective.mjs "$cli"
  for cohort in repository generated named; do
    node scripts/agent-tasks/replay-selective.mjs "$cli" "$cohort"
  done
  python3 scripts/agent-tasks/count-selective.py "$cli"
)
```
