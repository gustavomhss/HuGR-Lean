# Git context replay: first attempt and visibility follow-up

## Immutable first campaign: HOLD_INCOMPLETE

Executed source `4afdc15f5687c7a06a8b22204c9660b438277560`; offline [run 47887933507](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47887933507) passed; [live run 47888293687](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47888293687) stopped on attempt 4. Live artifact 16090342714 (657,536 bytes, SHA-256 `3ac5ee53d418d2a96ec23b85178ffa7a00937beda5e01e463330aa9226985878`), plan SHA-256 `6cd2605f7263a08d4989537976a24de28780e0d26211b56530c5c6f1b6d1cbb5`. Artifact expires 2027-03-07. ZIP CRC, nine host request pairs, 27 expanded occurrences, 18 plan/ledger pins and four response pins checked independently in Python against retained bytes.

- 18 planned, four attempted, three completed with known usage, 14 unattempted.
- Known input 16,178; output 2,313; total 18,491 tokens; reported cost zero on known receipts only.
- Fourth attempt (2-native): HTTP 200 carrying application error 504, timeout, no usage receipt; 192,768 ms.
- First two pairs have identical native and pack bodies. No genuinely compressed request was dispatched.
- Both zero-result responses invented eight entries. The one-result Pack control got three of four facts but used `call_1` instead of the actual `hugr_context_1`. No whole response passed; these failures occurred without compression.
- No complete token reduction, semantic acceptance or production promotion.

## Fresh experiment (not replacement of the failed run)

Same generated Git workload, all nine stages and 144 facts per arm. Put genuinely compressed stages 3 and 9 first; order 3,9,1,2,4,5,6,7,8, alternating arms with Pack first. Same original native/packed snapshots, metadata, tool schemas, IDs, calls, and Git values. Add a reversible **visible** occurrence/ID label to each tool content in both arms, and an identical explicit completed-result count and output task to both arms at each stage. Label is not counted as a Git line. This tests a possible source-ID visibility problem; the previous model errors do not establish the provider's internal rendering.

Preflight checks both arms, recomputes ground truth, rejects invalid labels, confirms exact full labeled native reconstruction, and verifies all 18 request bodies and zero/one controls. The local pinned Nemotron template must render every label and the tool schemas, with historical calibration retained; its counts are diagnostic only, not provider receipts. Fresh live comparison uses the existing free NVIDIA-only route and test secret, once, no fallback or retry, all failures retained. No claim of autonomous agent behavior, generalization, or production activation.

The 40% total-token floor with correct interpretation and 70–90% target remain unchanged.
