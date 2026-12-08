# Hosted qualification snapshot: ec035466

Candidate: `ec035466e5047a3d54887b37f78d001b7b186159`

Tree: `50ebde7d939fe7c39663ff9866d1e7cac50b6ed2`

[CI run 47546978489](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47546978489) / [job 145757683560](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47546978489/job/145757683560): **success**.

The source checkout, built package and installed CLI belong to that exact candidate.
This retained snapshot precedes the final documentation/proof-only commit. The
[draft PR](https://github.com/gustavomhss/HuGR-Lean/pull/193) records the latest head
and its separate exact-SHA CI; these receipts do not silently acquire a later SHA.

## Verification

- Typecheck, build, structure and installed-package smoke passed.
- Full regression: **2,166 passed, zero failed, zero skipped**, 406,036.232606 ms.
- **16 real-gh cases:** eight compact invocations with exact recall, four pipe/file
  redirection comparisons and four native unsupported forms. Each call executed gh once.
- **44 controlled process checks**, including 7,209,048-byte recovery, capacity,
  save/readback faults, signals and three Node-only SIGKILL stages.
- Existing curl collector smoke retained 324,501 bytes exactly through transfer/exit
  kills, pipes and redirections; native error status 22 remained 22.
- Three preservation mutations were killed, exact source bytes restored, and tests
  passed after restoration.
- Actual OpenCode 1.18.17 native Bash output was consumed by a distinct subsequent
  model response, with byte-identical exported state. Compact harness support is pending.
- All five stored readability inputs match this snapshot byte for byte.

## Evidence files

| File | What it records |
| --- | --- |
| [manifest.json](manifest.json) | Artifact digest, local file digests, regression counts and five readability-input byte comparisons |
| [package-provenance.json](package-provenance.json) | Commit/tree, CI identity, installed archive size, SHA-256 and SHA-512 integrity |
| [native-terminal-measurements.json](native-terminal-measurements.json) | Actual argv/count, versions, same-invocation PTY recovery, status, sizes and elapsed times |
| [process-proof.json](process-proof.json) | Controlled producer faults, signals, kill stages, safe fallback and exact large recovery |
| [public-measurements.json](public-measurements.json) | Six public stdout captures with run metadata, bytes/tokens, view/recovery/source-range checks and timings |
| [opencode-native-receipt.json](opencode-native-receipt.json) | Tool/session/message binding, native bytes, subsequent actual model answer and pipe/file controls |
| [mutation-preservation.json](mutation-preservation.json) | Red mutant tests, green restored tests and equal original/restored source digests |
| [curl-regression.txt](curl-regression.txt) | Existing collector regression result |
| [gh-bench-measurements.json](gh-bench-measurements.json) | Pinned competing CLI baseline and bounded output digest |

Bounded installed views are retained for [mixed](cli-mixed.installed-first-screen.txt),
[failed-only](cli-failed-only.installed-first-screen.txt), [large](lean-large.installed-first-screen.txt)
and [jq holdout](jq-holdout.installed-first-screen.txt). Receipt IDs in these examples
were resolved during the test in temporary local stores. The raw records are not
shipped with this evidence, and these historical IDs are not offered as live recall links.
The exact bounded views retain intentional trailing whitespace from source excerpts.

The complete artifact is `gh-actions-acceptance-ec035466e5047a3d54887b37f78d001b7b186159`,
ID `15943973291`, ZIP SHA-256
`fea61e3ee3c8f19f944506f61c1b3d832887112751b137a54b1fb26f7c5de3e4`.
The downloaded ZIP digest was checked before extracting the retained files.
Full raw logs, RawStore records, syscall traces and provider wire payloads are excluded.

## Limits and differing captures

See the [acceptance report](../../../GH-ACTIONS-LOGS-ACCEPTANCE.md) for the support
matrix, readable failure example, historical 7.2 MB gap, Ctrl-C terminal flags,
readability pilot limits and retrospective baseline timing.
The run + job case in this snapshot inherited `GH_PROMPT_DISABLED=1`; it proves
native passthrough, not emission of the optional warning. The final proof enables
that condition for explicit IDs and separately requires the warning once, before
log rows. Its observation belongs to the final PR-head CI, not this snapshot.

This jq capture contains `UNKNOWN STEP`, unlike the earlier
[named-step pure-profile observation](../named-step-holdout.json), whose source
identity and own candidate are preserved separately. The OpenCode job now emits
`UNKNOWN STEP` too: **19,565 bytes**, SHA-256
`64afdce89d70c4f90bb7052ba0d33c5ad2ed9cfa95405ea5abe8c2c9d3f7aaff`.
The model accurately reproduced that label. Earlier receipts with other bytes or
labels are not substituted for this candidate.
