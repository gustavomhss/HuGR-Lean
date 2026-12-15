# Node spec workflows in HuGR Lean

[Collection](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49621465724) ·
[Measured revision](https://github.com/gustavomhss/HuGR-Lean/commit/4e84d1fdf2c4053a5b3ccb2dd49399e376c7950d) ·
[Protocol](../protocol.md#repository-workflows) · [Reports](captures.json) · [Calls](receipts.json)

The new filter reduced the four distinct test reports by **56.81%** in
aggregate. Across eight decisions per arm, the model used **0.81% fewer**
tokens with the candidate. Both arms answered **8/8** correctly. The
candidate arm made two extra calls and spent more time waiting for responses.

## What reached the model

We ran [core](../../../../tests/core.test.ts), [command](../../../../tests/command.test.ts)
and [line handling](../../../../tests/lines.test.ts) tests in this repository on
Ubuntu 24.04 with Node 24.24.0. The TypeScript loader ran via `NODE_OPTIONS`.
The default reporter emitted spec. A [consumer regression test](../../../../scripts/agent-tasks/spec-consumer.mjs)
also ran against both CLI builds. The published 0.12.1 correctly preserves
the output but fails the new requirement to summarize spec. The candidate
passes both checks. These last two rows are the before and after of one fix.

Every paired comparison starts with identical bytes and exit status. The
[capture script](../../../../scripts/agent-tasks/capture-repository.mjs)
checked that 0.12.1 returned the full text in all four cases. The candidate
retained only the original footer for clean passes and all 981 bytes for
the failure. Each row counts one distinct report once, regardless of how
often it appeared in the conversation.

| Report | Exit | Full bytes | Candidate bytes | Full tokens | Candidate tokens | Run ms | Filter ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Core, 21 tests | 0 | 2,134 | 117 | 480 | 52 | 457 | 65 |
| Boundaries, 7 tests | 0 | 663 | 115 | 181 | 52 | 238 | 75 |
| Regression on published CLI | 1 | 981 | 981 | 288 | 288 | 191 | 61 |
| Regression on candidate CLI | 0 | 218 | 115 | 79 | 52 | 193 | 60 |
| Four reports | | 3,996 | 1,328 | 1,028 | 444 | | |

Tokens here use `o200k_base` on each complete string. Run and filter times
are single observations, including process startup. Filter time is for a
separate invocation of the candidate CLI. The measurement uses explicit
filtering and does not certify automatic coverage in an agent.

## Decisions with optional original reads

[Questions and exact grading](../../../../scripts/agent-tasks/repository.mjs)
were fixed before the first call. Each row sums two attempts per arm.
The job labels distinguish summaries from complete originals. The judge
requires both jobs in the merge and regression decisions. All answers were
complete. Both arms got 2/2 on each row.

| Decision | Full tokens | Candidate tokens | Change | Calls full / candidate | Original requests full / candidate | Request ms full / candidate |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Check the core gate | 2,677 | 2,707 | +1.12% | 2 / 2 | 0 / 0 | 5,753 / 9,041 |
| Approve a merge across two suites | 4,250 | 2,783 | −34.52% | 4 / 4 | 0 / 0 | 5,664 / 8,330 |
| Identify coverage by test name | 2,274 | 3,633 | +59.76% | 2 / 4 | 0 / 2 | 5,920 / 8,000 |
| Verify the fix across CLI builds | 3,910 | 3,882 | −0.72% | 4 / 4 | 0 / 0 | 7,492 / 9,048 |
| All decisions | 13,111 | 13,005 | −0.81% | 12 / 14 | 0 / 2 | 24,829 / 34,419 |

The two merge decisions used counts alone. Both coverage decisions with
Lean required the original names. The model requested exactly those two
originals and never requested a report it already had in full.

Provider totals include the repeated conversation, follow-ups, cached
input and reasoning. Input fell from 7,654 to 5,510 tokens (3,452 and
3,288 cached). Generation rose from 5,457 to 7,495 tokens (5,042 and
7,018 reasoning tokens). That leaves a difference of 106 tokens overall.
The reported charge was zero in both arms.

Time is summed HTTP request latency through JSON parsing, excluding
deliberate spacing, shell execution and filtering. The increase from
24.829 s to 34.419 s includes provider variability. These are four
questions, repeated in reversed arm order on one project's reports with
Meta Muse Ember 1.1 at temperature zero, an 8,192-token response limit and
up to four generations per attempt. They do not establish a general change
in speed, cost or productivity. No autonomous editing was measured.

## Verify

Run `node scripts/agent-tasks/check.mjs` and `node scripts/agent-tasks/replay.mjs`
from the repository root. Replay validates request hashes, distinct
generation IDs, usage, optional reads, answers and required inspections
without contacting a provider. For the tool output counts, run the following
with Python and tiktoken 0.13.0.

```python
import json
import tiktoken
from pathlib import Path

path = Path("docs/benchmark/agent-tasks/repository/captures.json")
rows = json.loads(path.read_text(encoding="utf-8"))["captures"]
enc = tiktoken.get_encoding("o200k_base")
for key in ("original", "lean"):
    counts = [len(enc.encode_ordinary(row[key])) for row in rows.values()]
    print(key, counts, sum(counts))
```
