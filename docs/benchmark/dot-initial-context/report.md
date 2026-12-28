# Native Dot: two real engineering tasks with differentiated initial context

**Status: scored collection closed; 8/8 complete fixes.** All four arms repaired both historical bugs under one preregistered bounded same-model protocol. This is an exploratory two-task matched block study, not a general token, price, latency or causal product-superiority benchmark. No new native inference after these eight attempts.

## Design and integrity

- Draft PR #326 only; base d0518999bdf4c6414a072c5cf52c20af04e8bb92. Before any native solver, the two tasks and distribution were frozen at 93dd42c2c77b84c6d835bcb36a117f9c8a574006; distribution SHA-256 d7257f1dcd863e5ee43a2a0466882a3bcad8d197b6ecbbea37f59b62df974bf1. One attempt for every task × arm, zero repeats or exclusions. R04 spawn order MCP/Raw/RTK/CLI; R05 Raw/MCP/RTK/CLI. Native Dot Astra (`gpt-6.2-astra`, high, fork-none) in each solver and independent read-only reviewer. Eight solver/reviewer pairs; same task prompt, aliases, action budgets and public/hidden oracle within each task; no hidden feedback.
- R04: historic #271, mixed failed TAP admission; baseline 20/21 public, 70/78 hidden; reference 21/21, 78/78. R05: historic #250, repeated event rows and occurrence spans; baseline 32/33 public, 36/40 hidden; reference 33/33, 40/40. Both references pass typecheck. Exact pinned base/fix/dependency lock/image and one allowed source target per task; candidates in benchmark-only paths. Public fixture overlay and separate oracle, reference not supplied to solver. Qualification [52011127864](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52011127864).
- Published RTK v1.4.0 and HuGR-Lean 0.16.2 with pinned checksums. For each initial test capture, all arms use identical original bytes/exit; Raw displays raw; RTK actually filters a fixed-argv replay of the real command output; Lean actually filters, stores and retrieves every transformed capture using CLI or MCP. Source reads are untreated in every arm. Failed TAP is preserved by Lean where policy requires, rather than selectively deleting evidence. RTK also returned exact raw recall on both failed initial outputs. Body first-page cap 6,000 UTF-8 bytes; subsequent pages were available. Actual native MCP initialize/tool metadata was verified by runner, not injected as a distinct native Dot tool schema.
- Scoring is independent of assistant self-report: changed one permitted source file and matched complete reference public/hidden suite counts with typecheck exit 0. Native Dot has no trustworthy total model tokens or billed usage exposed to this broker; no external inference, credentials, Codex, paid API or Mac used. Cost and total model tokens are **unknown**, not assumed $0 or estimated from bytes.

## Complete matched results

| Slot | Arm | External fix | Reconstructed input bytes | Solver/Lucy reads | Public test calls | Broker actions | Wall seconds |
|---|---|---|---:|---:|---:|---:|---:|
| R04-1 | lean-mcp | PASS | 32,478 | 3/2 | 1 (0 failed) | 10 | 862 |
| R04-2 | raw | PASS | 63,984 | 3/4 | 1 (0 failed) | 12 | 930 |
| R04-3 | rtk | PASS | 33,921 | 2/3 | 1 (0 failed) | 10 | 674 |
| R04-4 | lean-cli | PASS | 44,009 | 2/4 | 1 (0 failed) | 11 | 768 |
| R05-1 | raw | PASS | 28,057 | 1/0 | 1 (0 failed) | 8 | 603 |
| R05-2 | lean-mcp | PASS | 10,533 | 1/0 | 1 (0 failed) | 8 | 550 |
| R05-3 | rtk | PASS | 25,661 | 1/3 | 1 (0 failed) | 11 | 630 |
| R05-4 | lean-cli | PASS | 35,336 | 2/3 | 2 (1 failed) | 13 | 777 |

Every R04 candidate passed 21/21 public and 78/78 external hidden tests; every R05 candidate passed 33/33 and 40/40; every candidate passed typecheck. R04 Raw/RTK independently produced identical candidate SHA-256 b7c6671e60d0241c53a989bc2aebf5d754fe65bb63d5909cb76ec2a99edd182e. R05 CLI used its second and last public-test opportunity after initial partial edit failed 32/33 (a nonfinal multi-operation message was not applied; only final single edit accepted). No hidden feedback or reroll. All eight completed native review. Total 9 public test calls, 1 intermediate failure, 0 solver/reviewer recall requests, zero external inference calls.

| Arm | Fixes | Total reconstructed input bytes | Bytes / verified fix | vs Raw | Source reads | Public tests | Broker actions | Sum wall s |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| raw | 2/2 | 92,041 | 46,020.5 | 0.0% | 8 | 2 | 20 | 1533 |
| rtk | 2/2 | 59,582 | 29,791 | -35.3% | 9 | 2 | 21 | 1304 |
| lean-cli | 2/2 | 79,345 | 39,672.5 | -13.8% | 11 | 3 | 24 | 1545 |
| lean-mcp | 2/2 | 43,011 | 21,505.5 | -53.3% | 6 | 2 | 18 | 1412 |

All scored attempts are included; sum 273,979 reconstructed inbound bytes. The sum of per-slot wall times includes parallel overlap, broker copying, queue/runner setup and model interaction, not inference latency; it is not elapsed campaign duration. RTK had largest direct display reduction, MCP the lowest observed full-session reconstructed input bytes. Each achieved exactly 2/2 fixes. Two tasks with one attempt per arm cannot establish general superiority, accuracy equivalence, or price ratios.

## What was actually transformed?

| Task | Arm | Initial passing full raw → shown | Initial failing full raw → shown | Both initial body first pages exposed | Candidate public test full raw → shown (all attempts) |
|---|---|---:|---:|---:|---:|
| R04 | raw | 4553 → 4553 | 975 → 975 | 5528 | 4746 → 4746 |
| R04 | rtk | 4553 → 103 | 975 → 145 | 248 | 4747 → 103 |
| R04 | lean-cli | 4553 → 407 | 975 → 975 | 1382 | 4741 → 407 |
| R04 | lean-mcp | 4553 → 407 | 975 → 975 | 1382 | 4745 → 407 |
| R05 | raw | 6808 → 6808 | 1015 → 1015 | 7015 | 6995 → 6995 |
| R05 | rtk | 6808 → 103 | 1015 → 145 | 248 | 6990 → 103 |
| R05 | lean-cli | 6808 → 123 | 1015 → 1015 | 1138 | 14669 → 7793 |
| R05 | lean-mcp | 6808 → 123 | 1015 → 1015 | 1138 | 6991 → 123 |

Passing initial captures genuinely differed before first source read (R04 Raw 4,553 bytes, Lean 407, RTK 103; R05 Raw 6,808 bytes, Lean 123, RTK 103). R05 Raw first page limited to 6,000; actual raw remains accessible through paging. Both Lean arms display the same initial text (differing native receipt IDs as applicable), with full exact native recall validated for every transformed capture. No agent requested raw recall or additional output page in these eight attempts. The passing TAP compression figures are direct, verified transformation measurements, not model-token measurements.

Reconstructed inbound decomposition: actual initial/body pages, all public test body pages, and latest test body duplicated in Lucy prompt; generic source read responses; remainder (instructions, metadata, editing receipts, review result, candidate edit representations, and known relay discrepancy bytes). Test bodies are counted at first-page caps, with the additional failed CLI test retained. This is an accounting decomposition, not a causal mediation analysis.

| Arm | Initial exposed body | Public + Lucy test bodies | Generic source reads (solver + Lucy) | Other reconstructed bytes | Total |
|---|---:|---:|---:|---:|---:|
| raw | 12,543 | 21,492 | 45,177 | 12,829 | 92,041 |
| rtk | 496 | 412 | 45,524 | 13,150 | 59,582 |
| lean-cli | 2,520 | 7,062 | 56,198 | 13,565 | 79,345 |
| lean-mcp | 2,520 | 1,060 | 26,324 | 13,107 | 43,011 |

MCP saved 49,030 total bytes vs Raw: 30,455 fewer exposed test/initial body bytes and 18,853 fewer generic read bytes, offset by 278 extra other bytes. CLI saved 12,696 = 24,453 fewer body bytes minus 11,021 additional generic read bytes minus 736 additional other bytes. RTK saved 32,459 = 33,127 fewer body bytes minus 347 additional reads minus 321 additional other bytes. Controlled initial body reduction alone was 12,543 raw to 2,520 for both Lean arms, 496 RTK. Later body differences include behavior and extra test count; the reduction in generic reads is descriptive. **The lower MCP total is not a measurement of intrinsic MCP vs CLI protocol overhead.** Both Lean adapters exposed identical initial body content, and the differences arise from realized solver/reviewer behavior and CLI's failed intermediate test. R05 MCP and Raw had the same one solver read and zero reviewer reads; their reconstructed total difference primarily reflects treated body reduction. R04's Raw and RTK identical candidate is an informative matched observation but not a repeated causal estimate.

## Measurement limits and deviations

Measured input is solver start prompt UTF-8 bytes + Lucy start prompt bytes + all reconstructed broker response bytes (including correction messages and failed tests). Action request bytes are separately recorded in CSV, not input bytes. Native hidden/system prompts, internal reasoning, model output tokens, repeated retained history, platform wrappers, actual serialized tool schema and billed costs are unavailable. No native Dot hard capability sandbox or independent ingress transcript is available: the solvers complied with instructed broker-only surface in reported actions, but complete prevention of unobserved direct tool use cannot be established. All four arms share these limitations. Native adapter/recall is executed in a deterministic GitHub runner, relayed via text, not an actual registered CLI/MCP tool inside Dot. Brokers were manually relayed, and exact agent-side ingress is not independently auditable.
- Known relay discrepancies preserved, not silently normalized: R04 RTK and CLI Lucy excerpts of an unrelated recall eviction test contained one extraneous 48-byte assertion line; CLI received correction later, RTK reviewer had closed and was not rerun. R05 Raw public-test duration was transcribed as 8.164874 rather than 8.16475 (one extra byte; no count changed). R05 CLI Lucy parser excerpt had two incorrect lines in unchanged code (9 bytes fewer), then exact correction with next requested page; all known delivered corrections included. None altered the executed candidate or tests. They limit strict parity and may affect review behavior.
- Duplicate/nonfinal native messages were ignored, one final broker action applied; one trailing non-JSON marker after a complete reviewer read was treated as a single read. CLI's intermediate failure reflects a partial final action versus nonfinal proposal; not evidence of lost stored Lean data. All test corpus counts and native recoveries are runner-backed.
- Measured wall includes broker/queue and is not model speed. The two historical bugs are local, TypeScript, supported TAP and narrow scope; tests are not evidence for unrelated output formats or large multi-file repairs. Native known full recovery is not agent adoption, and zero observed requests cannot establish retrieval usability.
- #325 R03 is separate: one matched block, 3/4 fixes, Raw native turn error before any source edit/test, and Raw/CLI/MCP initial views and first two reads byte-identical. It does not demonstrate a causal Lean effect and cannot be pooled as the same initial treatment. #315–324 were stopped attempts/competency pilots; do not treat them as comparative repeated samples.

## Independent verification and delivery

[Grade R04 52013281405](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52013281405), [Grade R05 52014797429](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52014797429). The independent audit downloads and SHA-256 checks all 19 original artifact ZIPs, verifies underlying raw/shown/recall digest, task/run/head identity, and source/fixture/lock/candidate identity; installs locked dependencies and independently regrades all eight final source snapshots in fresh runners under the pinned base. Audit workflow run [52015059622](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52015059622). Independent replay completed SUCCESS, 9 + 10 original ZIP digests verified and 8/8 grade outcomes reproduced. Audit summary/CSV/manifest/checksums versioned; original actual output artifacts retained by GitHub for 90 days (exact expiration in manifest, 2027-03-26 21:27–21:59 UTC), not raw conversation or private reasoning. The current request is stopped. Reproduction uses archived artifact Zips while available; after expiry they cannot be fetched from GitHub by digest alone, but pinned task/source fixtures and candidate grade replay are still reproducible separately. No secret values or raw hidden feedback in report. No production code modifications, merge or release.

## Recommendation

This constitutes working real-engineering evidence for the **context payload**, not model token/cost superiority. All four solved both tasks; no demonstrated Lean accuracy penalty in these two, verified full raw recovery, and an observable tradeoff: RTK smaller direct TAP display, Lean retains failures and allows exact native recovery. For a scalable next experiment, first implement a mechanically relayed broker with inspectable authorized native tool/usage telemetry (or state bytes as the only outcome); preserve matched tasks with varied output profiles, long outputs requiring actual selective recall, and multi-file repairs; preregister multiple independent repetitions and include all failures in bytes/fix. Separate system-level bytes from generic read strategy and native tool measurements. Do not start another study without explicit decision.
