# Native Dot Astra R02 competency: completed, externally verified

**One genuine engineering repair, not a comparative result.** The isolated solver and independent read-only Lucy reviewer both ran as fresh native Dot Astra agents (requested gpt-6.2-astra, high reasoning, fork:none). No Codex CLI, OpenRouter, third-party inference, API credential or paid API was used. GitHub Actions ran deterministic sandbox tests only. No production code, releases or prior studies were modified.

Task: [historical Orchestra #2017](https://github.com/gustavomhss/hugr-orchestra/pull/2017), typed board_issue → board_read argument handoff. Baseline ea3e3d732a793d7fa0662f59844a4b0996c57851, pinned historical source-only reference 5eeb46918250bbff8bd9765ed133c98e7e6f80b7. Candidate changed only the designated tool registration file by 3 unique exact replacement operations. It extends the result schema with optional typed handoff, derives project and positive-integer issue number from validated input/actual successful result, preserves the existing mapping of errors and invocation writer, and adds a suggested-read description. The reviewer read four public source ranges and approved as-is. Solver closed before hidden evaluation. No second solver or review, no hidden feedback.

| Check | Baseline | Historical reference | Astra candidate | Independent replay |
|---|---:|---:|---:|---:|
| Public tests | 7/8 | 8/8 | 8/8 | 8/8 |
| Hidden tests | 6/8 | 8/8 | 8/8 | 8/8 |
| Scoped typecheck | not run | exit 0 | exit 0 | exit 0 |

Candidate SHA256 `ce023b3dea13b5e46e170fd2edd74b725911818b3874812d767b1ffc28c88401`; unified patch SHA256 `e472091bcf462dbc0aaad30f83f9d6bdd1c766a1cc2e9ed4fc6a1caf489eb90e`. Independent audit downloaded and verified three immutable GitHub artifact ZIP digests and exact run/head IDs, reconstructed pristine base and both fixtures, verified lock hashes, and reran the exact candidate (passed).

## Measured interaction

Solver: 6 source reads, 3 edits, 1 actual public test; 1 independent reviewer with 4 source reads and no edits/test requests. No further public test was needed because candidate SHA did not change after first success. Reconstructed UTF-8 response bytes: 24,980 to solver and 20,083 to reviewer = **45,063 bytes**. Including the two initial prompts, 51,274 UTF-8 bytes. 466.211 seconds from journal timestamp through final solver response, including manual coordination and Actions waiting, excluding subsequent external grading and audit. Three messages had extraneous trailing text after one valid action JSON object; ignored and recorded. No manual transfer mismatch was detected, but delivery was manually copied and complete tool trace/ingress cannot be independently verified. These are measured reconstructed broker bytes, **not model tokens or billed costs**; Dot does not expose reliable per-child native token/cost accounting. No provider calls made. The protocol's zero external API spend does not establish a monetary cost for any native Dot inference.

## Evidence and reproduction

- [Qualification](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52004079092) (baseline/reference), [solver public test](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52004763765), [final independent grade](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52005295586), [independent artifact replay](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52005647010).
- Versioned protocol, candidate source, start/finish, sanitized broker ledger, metrics, audit JSON and SHA256SUMS. Source fixture and original/reference commits are pinned; artifacts are identified by ID/name/digest/size/expiry in audit JSON. GitHub ZIP artifacts expire after 90 days (March 26, 2027); exact source/fixture replay remains possible after expiry, but original ZIP readback requires those artifacts. Reproducing the solver itself is not promised.
- Collection is stopped. Use deterministic workflow audit entry point to verify stored artifact integrity and execute tests on the exact committed candidate; after artifacts expire, apply the same grader to pinned baseline/candidate and compare counts.
- Earlier R01 (#323) yielded a different partial fix, 9/9 public, 15/17 hidden, preserved as unsuccessful. R02 proves competent repair on one task using a solver+reviewer. It does not establish general engineering success rate, Lean/RTK efficiency, comparative cost, native tool access isolation, or that review caused success. No scored allocations occurred.

Next useful experiment: one matched four-arm test-output context block on a different real task using the same native solver/reviewer rules and isolated external oracle. Use actual pinned Raw/RTK/Lean CLI/MCP transformations/recovery; account all broker traffic and all attempts, report exact external success and elapsed separately. A native Dot text broker cannot establish actual tokens or MCP schema overhead; distinguish real adapter execution from native model integration.
