# Kubernetes replica comparison: round 5 offline index refinement

**K3 remains unaccepted.** This continuation makes a small verified presentation
change after the round-4 result. It performs **zero model requests**, does not
regrade or replace any earlier answer and does not enable native interception.
All 36 replay variants pass the existing 40% first-view token threshold, with
146–254 additional tokens saved per view. The worst reduction is now 41.2365%,
and the smallest margin above the threshold is 190 tokens, previously 44.

The implementation is [`b39b966eed456d93a076c9f778ff0f884d9d6088`](https://github.com/gustavomhss/HuGR-Lean/commit/b39b966eed456d93a076c9f778ff0f884d9d6088),
tree `1de114dc558724d606fb3e264a6b78b457fbf57c`. It follows the prior review head `ccd603d82b441588b24ba096095829d7f9f28851` and remains on
`codex/lean-kubectl-pods`, targeting `delivery/github-ready`. The Actions feature
branch remains independent. The first compiling implementation was published
before this report; the local reviewed commit `fb60fa9ea01a093c7ae3e6350677f46bcf67ac84`
and public implementation have the identical Git tree.

## Why this change, and what it does

The round-4 index repeated a generated Ready/container/events summary beside
every pod name even when the complete summary was identical. Original readiness
and event evidence was already displayed below it. Removing every generated
status would save slightly more space but would also remove the shortcut for
locating relevant pods. This change retains that navigation while grouping
identical generated summaries inside the same observed replica group.

Every pod still has its own `Pn` and literal bare name. The status groups are
explicitly generated navigation, never original source quotations. Equality
uses the complete generated status: pod readiness, every container's name,
kind and readiness, and event availability. Unknown, false, empty and unavailable
remain distinct. The renderer compares the bytes of the complete proposed view
and accepts a grouped index only when it is strictly smaller. Distinct statuses
that make grouping larger retain the previous expanded layout.

The beginning of the fixed checkout view now maps the twelve literal pod names
to P1–P12 and then displays:

```text
Generated status index (not source quotes):
P1 P2: Ready=False; app.Ready=False, sidecar.Ready=True; events=present
P3 P4 P5 P6 P7 P8 P9 P10 P11 P12: Ready=True; app.Ready=True, sidecar.Ready=True; events=present
```

All original evidence blocks, reference lines, shared configuration claims,
their ordering and explicit unavailable-events warnings are unchanged. The
new decoder additionally requires the exact observed group membership,
namespace/controller, each identity and status once, complete container/kind
coverage and complete unavailable-events warnings. It retains decoding of
archived R3 and R4 layouts.

Only six implementation/test files changed. Parser/model, command admission,
CLI/core/raw/OpenCode I/O, dispatcher, inference question/judge, model transport
and workflow definitions are outside this change. The prototype remains absent
from the production dispatcher.

## Offline method and population

The existing `scripts/kubectl-pods-benchmark.mjs` was run on six preserved capture
directories: both clients, 1.32.2 and 1.37.0, for each of the three populations
below. Each directory contains billing and checkout in default, explicit-true
and explicit-false event modes. Every original SHA-256 was checked against its
previous receipt before replay. All populations are **reused**; the earlier
held-out billing workload is not an unseen workload in this continuation.

The unchanged tokenizer is `@dqbd/tiktoken` 1.0.22, `o200k_base`. Every count
includes the whole first view, all generated text, references and the actual
external recovery hint. Default and explicit-false remain separate captures.
The local timer covers parser/renderer only, with one warmup excluded; these
measurements do not replace model, harness, command or human-reading latency.

For every one of the 36 views the replay verifies matching independent API
truth, original UTF-16 source spans, visible literal observation ownership,
multiplicity and shared-field witnesses. It compares all parsed `pods`,
`groups`, `evidence`, `shared` and input-byte data with R4, and compares the
complete text outside the generated index. Those values remain identical.
The local original copy is also read back byte for byte before omission.
These are external research copies, not native RawStore or self-contained
recovery proofs.

| Population | Variants | Worst reduction vs native | Smallest token margin |
| --- | ---: | ---: | ---: |
| fixed | 12 | 41.4726% | 226 |
| prior-fresh-reused | 12 | 41.2365% | 190 |
| round4-ci-reused | 12 | 42.5663% | 397 |

### Complete token matrix

`events` means explicit `--show-events=true`; `no-events` means explicit false.
The two fixed v1.37 event views used in the earlier timed study now contain
11,363 tokens for billing and 8,998 for checkout. They have **not** been sent
to a model in R5.

| Population | Client | Workload | Mode | Native | R4 view | R5 view | Saved vs R4 | Reduction vs native |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| fixed | v1.32.2 | billing | default | 21649 | 10484 | 10242 | 242 | 52.6907% |
| fixed | v1.32.2 | billing | events | 21649 | 10484 | 10242 | 242 | 52.6907% |
| fixed | v1.32.2 | billing | no-events | 16224 | 8019 | 7765 | 254 | 52.1388% |
| fixed | v1.32.2 | checkout | default | 14950 | 8309 | 8163 | 146 | 45.3980% |
| fixed | v1.32.2 | checkout | events | 14950 | 8309 | 8163 | 146 | 45.3980% |
| fixed | v1.32.2 | checkout | no-events | 10431 | 5000 | 4844 | 156 | 53.5615% |
| prior-fresh-reused | v1.32.2 | billing | default | 21667 | 11112 | 10870 | 242 | 49.8315% |
| prior-fresh-reused | v1.32.2 | billing | events | 21667 | 11112 | 10870 | 242 | 49.8315% |
| prior-fresh-reused | v1.32.2 | billing | no-events | 16242 | 8380 | 8126 | 254 | 49.9692% |
| prior-fresh-reused | v1.32.2 | checkout | default | 14951 | 8620 | 8474 | 146 | 43.3215% |
| prior-fresh-reused | v1.32.2 | checkout | events | 14951 | 8620 | 8474 | 146 | 43.3215% |
| prior-fresh-reused | v1.32.2 | checkout | no-events | 10438 | 5066 | 4910 | 156 | 52.9603% |
| round4-ci-reused | v1.32.2 | billing | default | 21745 | 11215 | 10973 | 242 | 49.5378% |
| round4-ci-reused | v1.32.2 | billing | events | 21745 | 11211 | 10969 | 242 | 49.5562% |
| round4-ci-reused | v1.32.2 | billing | no-events | 16270 | 8396 | 8142 | 254 | 49.9570% |
| round4-ci-reused | v1.32.2 | checkout | default | 14978 | 8229 | 8083 | 146 | 46.0342% |
| round4-ci-reused | v1.32.2 | checkout | events | 14978 | 8229 | 8083 | 146 | 46.0342% |
| round4-ci-reused | v1.32.2 | checkout | no-events | 10449 | 4976 | 4820 | 156 | 53.8712% |
| fixed | v1.37.0 | billing | default | 16215 | 8423 | 8169 | 254 | 49.6207% |
| fixed | v1.37.0 | billing | events | 22584 | 11605 | 11363 | 242 | 49.6856% |
| fixed | v1.37.0 | billing | no-events | 16215 | 8424 | 8170 | 254 | 49.6146% |
| fixed | v1.37.0 | checkout | default | 10350 | 5046 | 4890 | 156 | 52.7536% |
| fixed | v1.37.0 | checkout | events | 15374 | 9144 | 8998 | 146 | 41.4726% |
| fixed | v1.37.0 | checkout | no-events | 10350 | 5047 | 4891 | 156 | 52.7440% |
| prior-fresh-reused | v1.37.0 | billing | default | 16194 | 8530 | 8276 | 254 | 48.8947% |
| prior-fresh-reused | v1.37.0 | billing | events | 22563 | 11792 | 11550 | 242 | 48.8100% |
| prior-fresh-reused | v1.37.0 | billing | no-events | 16194 | 8531 | 8277 | 254 | 48.8885% |
| prior-fresh-reused | v1.37.0 | checkout | default | 10354 | 5087 | 4931 | 156 | 52.3759% |
| prior-fresh-reused | v1.37.0 | checkout | events | 15382 | 9185 | 9039 | 146 | 41.2365% |
| prior-fresh-reused | v1.37.0 | checkout | no-events | 10354 | 5088 | 4932 | 156 | 52.3662% |
| round4-ci-reused | v1.37.0 | billing | default | 16213 | 8334 | 8080 | 254 | 50.1634% |
| round4-ci-reused | v1.37.0 | billing | events | 22598 | 11395 | 11153 | 242 | 50.6461% |
| round4-ci-reused | v1.37.0 | billing | no-events | 16213 | 8335 | 8081 | 254 | 50.1573% |
| round4-ci-reused | v1.37.0 | checkout | default | 10363 | 5002 | 4846 | 156 | 53.2375% |
| round4-ci-reused | v1.37.0 | checkout | events | 15470 | 9031 | 8885 | 146 | 42.5663% |
| round4-ci-reused | v1.37.0 | checkout | no-events | 10363 | 5003 | 4847 | 156 | 53.2278% |

## Independent review of the earlier latency result

The read-only review verified 30 trials and 120 trial files, request settings,
exact messages/observations, response identity, usage, hashes and recorded
aggregate arithmetic: **1,075 checks, zero mismatches**. It did not regrade
answers or retokenize old observations. There were two distinct diagnostic
problems, each repeated five times per alternative: 20 correct diagnoses and
10 correct Warning-only abstentions. The 36 capture variants are not 36 timed
problems or 36 independent workloads.

| Workload | Native median | R4 candidate median | Candidate slower |
| --- | ---: | ---: | ---: |
| billing | 8,516.100064 ms | 9,026.327335 ms | 5.9913% |
| checkout | 7,812.522214 ms | 8,509.765927 ms | 8.9247% |

Those original preregistered all-five aggregates remain the valid speed result.
The HTTP timer includes transport and service time, excludes local view
generation and does not measure human reading. The randomized sequence was
frozen but not temporally blocked; repetition labels are not contemporaneous
matched pairs. No response, including the 32.204-second native checkout
response, has been removed.

Four of five requests in each diagnostic arm reported positive provider cache:

| Workload / alternative | Full prompt tokens per request | Cached when positive | Prompt minus cache when positive |
| --- | ---: | ---: | ---: |
| billing native | 28,960 | 26,304 | 2,656 |
| billing R4 candidate | 15,882 | 13,152 | 2,730 |
| checkout native | 19,808 | 17,536 | 2,272 |
| checkout R4 candidate | 12,627 | 8,768 | 3,859 |

The smaller view did not necessarily yield fewer tokens outside the reported
cache. These are subtractions of provider counters, **not measured internal
prefill work and not a causal explanation of latency**. Fresh sessions do not
prove an empty provider cache. An exploratory cache-only subgroup changes the
checkout direction; the review explicitly labels that subgroup ineligible to
replace the original gate. This continuation makes no such substitution.

The first-view gate and provider usage also have different denominators. R4's
o200k first-view reductions were 48.6141% billing and 40.5230% checkout; the
provider's complete-prompt reductions were 45.1588% and 36.2530%. Provider
accounting includes the common instruction and its own tokenization. Neither
counter silently replaces the other. R5 has no new provider usage measurement.

This evidence justifies a small offline cleanup, not another inference batch
merely to obtain a favorable median. A future timed trial still needs a
concrete hypothesis, a frozen full schedule/budget, all results retained and
the required real authorized external comparator comparison. None of K3's requirements
has been waived or changed.

## Verification and preservation

- 33 focused TypeScript tests passed, with typecheck, build and structure checks.
- The `tsx` launcher encountered a local IPC permission error. The same suite
  ran using `node --import tsx --test`. Its first run had one assertion whose
  expected error text needed updating because the stronger decoder rejected
  changed container ownership earlier; no preservation guard was removed.
- A mutation omitted later members of a generated status group. The affected
  test failed with `Visible status index is incomplete or repeated` (exit 1).
  The renderer was restored byte for byte and the same test passed (exit 0).
- Independent review found no blocker in the six-file diff. An immutable Git
  blob of the new decoder verified 12 real archived R3 and 24 real archived R4
  views: 36 successful compatibility checks, zero failures.
- The lead replay separately verified all 36 R5 views, 36 source-hash matches,
  36 external byte-identical readbacks and unchanged non-index evidence/layout.

Local checks used Node v24.22.3 on Linux. Hosted Linux CI is a separate check
on the final review SHA that includes these report files. Its exact run,
candidate identity and package provenance belong to the PR and final CI receipt;
this offline report does not claim a hosted result before it is observed.

## K1–K6 decision

| Contract | R5 outcome |
| --- | --- |
| K1 | Not implemented for native activation/admission; controlled captures only. |
| K2 | Generated-index refinement preserves all literal replica evidence in the 36 reused variants; arbitrary native source ownership remains unproved. |
| K3 | Not accepted. All 36 offline token checks pass; R5 timing is NOT_RUN; the valid R4 speed result fails both cases and the external comparator remains blocked. |
| K4 | 36 byte-identical external research readbacks; no self-contained/default native recovery or RawStore fault acceptance. |
| K5 | No kubectl process integration or pipe, redirect, signal, exit-code or collector-SIGKILL acceptance. |
| K6 | No packed one-activation terminal plus normal harness-shell proof without adapter. Generic package CI cannot stand in for this. |

No external comparator denial was retried, no approval was self-granted and no previously
refused native-boundary investigation was resumed. No merge, tag or release
is authorized by these results. The draft remains for lead review.

## Evidence and reproduction

The archived companion JSON contains the complete offline plan/results and
independent review receipts. Raw native captures and per-trial request bodies
remain outside Git. The external review bundle contains the replay outputs,
original copies, helper scripts, local test/mutation logs and audit records.

Archived evidence JSON SHA-256: `416d02a008de31e4f309cfc639df0e67863461fcd6ffe9d62f0effa5011a7ef0`.

| Receipt | SHA-256 |
| --- | --- |
| `offlinePlan` | `21e75ed68d16b327136c1a9108107ec946266c2d0123413fd8bf53a9481e7ebc` |
| `offlineResults` | `41d390f256c774938da9d974164e709ab87d0916cdf39640da32d183a76a70d8` |
| `implementation` | `9e13f9826a173741b9228b0aed1dc75cb7ef261e0a7b4c137d1581ba0ada6714` |
| `checks` | `c3a3ccf7560440768e1a671717b00cd1a57cb06c63046466b7ce6a318b14bc30` |
| `mutation` | `21e2c15a3087c854d0225764f4b8fee641b23d228a5cbb2aca5cfa232eff7e54` |
| `historicalCompatibility` | `328187299f746cb6e33caedaa700bec6781fcef8aac7a112bb9f8a4c4ff084f6` |
| `independentReview` | `429a4494c110fecdeb7426b34e7005c18e190d1fa34df7d9bf38f6e941d561cb` |
| `round4LatencyReview` | `7ca95f62e12a5ea0f14f50ac1a9911ad5047c14a64c9625d19ff83807d06dd7c` |

| Changed source | SHA-256 |
| --- | --- |
| `scripts/kubectl-pods-observations.d.mts` | `aed3f9fcb6c45fb7a4b0ca734429f5d67e1dc81ec724f78bd651533c5d294554` |
| `scripts/kubectl-pods-observations.mjs` | `5e1d4823b15fcfc8c862a48b6261a316fa8eed0ee27eea79592b5ca6eaba4bc4` |
| `src/profiles/kubectl-pods.ts` | `6005c1402158de7806e34996354f291e56e6910aad9182644e7b6e0870b445e0` |
| `tests/kubectl-pods-observations.test.ts` | `9a98eda6ab91af834a50c1dbabbcabad18fb91acb1d979828b33091dfe1ee291` |
| `tests/kubectl-pods-view.test.ts` | `67c8c9510454c77d7d91de0f48324b54bc8238bbaca8d344cdd9de1e53970641` |
| `tests/kubectl-pods.test.ts` | `51549018a6e3b7f187cc0db38fe821aaaea35591f01cd018dff3a111a8dd268d` |

Replay each preserved capture directory with the unchanged benchmark command:

```sh
node --import tsx scripts/kubectl-pods-benchmark.mjs CAPTURES NEW_OUTPUT TOKENIZER_DEPS
```

The external `run-replay.py` pins the six input directories and original
hashes, rejects a dirty candidate or existing output directory and compares
R4/R5 evidence before writing its result. Its SHA-256 is
`79da64f59ea9697281d67ee8b4c07fcc8e1a92f893d440fbfec9bf9155b9c750`; the frozen offline plan SHA-256 is
`21e75ed68d16b327136c1a9108107ec946266c2d0123413fd8bf53a9481e7ebc`. The independent cache-review helper reads only the
fixed R4 files/Git objects and records the complete source hash inventory.
