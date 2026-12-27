# Historical task-traffic reconstruction: partial token evidence, no new inference

**We recovered every nonempty recorded broker response from #325 exactly, at the contemporaneous SHA-256 and byte length. That is meaningful task-level evidence, but it does not recover whole-task input or billing.** Native model usage is unavailable. #326 has a different evidence limitation: actual output-body components survive, but the per-action source-read ledger and prompt text do not. We have not invented missing text, accessed private traces, launched agents, or retried #329.

All counts use the same pinned public `@dqbd/tiktoken@1.0.22`, `o200k_base`, SHA-256 `67ae64fbbe889ff19b74d4e95a16da403b24aee6a506b74a9b84908a5d6f15a1` as #327. Count each exact text as one message; hidden/system/tool transport messages, internal reasoning, actual model output, retained history/cache and token billing are unavailable. No external inference. Successful deterministic run [52042250287](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52042250287).

## Tier 1 — #325 complete recorded response channel

One genuine engineering task (JSON reference collision), four independent attempts, Raw stopped at native turn error before edit/test; three complete externally verified fixes. The original checkpoint provides precise ranges, recipient, order, expected hash and bytes. Reconstruction used exact historical source, the immutable arm-specific final candidate for reviewer reads, public test captures and their frame, edit receipts and actual recorded review result. All 23 reads, 6 edit receipts, 3 test responses, 3 returned review results (35 nonempty messages, plus empty responses verified) match both historical SHA and UTF-8 length; recipient assigned to the solver when Lucy returns advice. All original recorded responses are included; manual historical relay means recorded hash identity is not independent proof of native platform ingress. No actual agent recall or additional-output request in this block.

| Arm | Fixes | Solver verified response tokens | Lucy verified response tokens | Total verified response tokens | Recovered / original measured bytes | Initial body tokens* | Lucy test body tokens* |
|---|---:|---:|---:|---:|---:|---:|---:|
| raw | 0/1 | 3,202 | 0 | 3,202 | 12,788 / 20,725 (61.7%) | 1,612 | 0 |
| rtk | 1/1 | 6,722 | 3,426 | 10,148 | 39,652 / 48,534 (81.7%) | 58 | 42 |
| lean-cli | 1/1 | 4,947 | 3,409 | 8,356 | 33,302 / 44,546 (74.8%) | 1,612 | 55 |
| lean-mcp | 1/1 | 3,632 | 3,561 | 7,193 | 28,511 / 39,863 (71.5%) | 1,612 | 55 |

*Separate count of capture-backed observation body standalone, not the complete prompt. Do not sum these counts and present them as exact whole-model input. They are different evidence tiers.*

**28,899** proxy tokens in the entire verified recorded-response channel (18,503 solver, 10,396 Lucy); 114,253 of the original 153,668 measured bytes (74.35%). Remaining 39,415 bytes are initial and reviewer prompts, whose complete text/template was not retained in the authorized artifacts. The known initial/review observation bodies separately account for 16,002 bytes and 5,046 standalone proxy tokens, but encoding a substring independently does not recover the unknown full-message token count. The canonical parsed request subset verifies 4,058/11,107 recorded request bytes and 903 proxy tokens; the unknown request bytes include edit payloads. These outgoing action JSON counts are separate, not actual model output tokens.

On this channel only, MCP sent 1,163 fewer verified response tokens than CLI and 2,955 fewer than RTK. Initial Raw/CLI/MCP prompts have the exact same recorded hash; their first two source-read responses are also byte-identical. A shared initial prompt would cancel in a descriptive paired CLI/MCP comparison, but Lucy prompt text remains unknown and the agents chose different sources/edits. **Whole-task token or billed-cost ranking therefore remains unproven.** Raw consumed 3,202 verified response tokens and failed; tokens/fix is undefined, not zero. These are not generalized success-rate or product-superiority estimates.

## Tier 2 — #326 capture-backed fragments with unequal coverage

Two real engineering tasks, both solved by every arm (8/8 total). Published starts/finishes preserve source/candidate and initial view digests, and metrics CSV has totals by class and actor, but no per-action source ranges/digests, exact solver/Lucy prompt text, or review-result messages. The 4 original baseline observations and all 9 actual public test captures (including one failed CLI test) are retained in artifact ZIPs. Each original capture's raw/shown hash and bytes were verified, with original view hashes crosschecked against starts and #327 observed token counts. We reconstructed standard first-page bodies and test framing, reconciling every length to #326 metrics. The latest passing test body is counted again as a standalone component of Lucy's review prompt; no double-counting of test bodies within framed test responses. No recall requests were observed.

Eight public test messages reconcile exactly by recorded length and artifact values, but not a contemporaneous full-message digest; the ninth, Raw R05, uses the explicitly documented one-byte transcription difference in the duration (original capture counted separately, correction variant included only in this labeled tier). Do not call these fully verified delivered messages. Source excerpt, review advice and unretained prompt overhead remain unknown. In R04, two reviewer source pages had documented manual insertions; they remain in original byte totals but there are no ranges retained to reconstruct them.

| Arm | Fixes | Solver component proxy | Lucy component proxy | Total component proxy | Reconstructed component bytes / measured |
|---|---:|---:|---:|---:|---:|
| raw | 2/2 | 6,085 | 2,727 | 8,812 | 34,296 / 92,041 (37.3%) |
| rtk | 2/2 | 373 | 84 | 457 | 1,164 / 59,582 (2.0%) |
| lean-cli | 2/2 | 2,661 | 186 | 2,847 | 10,024 / 79,345 (12.6%) |
| lean-mcp | 2/2 | 1,081 | 186 | 1,267 | 3,892 / 43,011 (9.0%) |

Coverage varies dramatically (2.0% RTK vs 37.3% Raw). These sums are exact tokenizer counts of the selected strings, **not comparable task-level totals** and not an estimate of missing tokens. The large generic source-reading portion—the very behavior potentially changed by information loss or retention—is not reconstructible from aggregates. Whole-task bytes/fix from #326 remain Raw 46,020.5, RTK 29,791, Lean CLI 39,672.5, Lean MCP 21,505.5, including review and all attempts. That is a recorded descriptive UTF-8 byte proxy, not token/bill. #327's same-capture output-only proxy showed RTK returning the smallest TAP body; this cannot settle task economy.

## What this tells us about loss and cost

Lean is a noise reducer, not a maximum-compression objective. Exact raw recovery where receipts were emitted is independently verified in the original studies. Neither #325 nor #326 had an agent request additional output/recall, and no native irreversible data loss is demonstrated; the common raw path remained available to all arms. RTK's smaller display is an observed payload difference, not proof that useful information was lost or that fewer total model tokens would be spent. #325's Raw native failure occurred before materially different Lean treatment; #326 all four arms solved both tasks. We have no complete token-level task-cost/quality comparison, and no legitimate way to manufacture one from missing message bodies.

The permissible future method, only through a supported platform-admitted agent pathway, is exact mechanical per-message counting at delivery with fresh preregistered matched tasks, preserving ordinary reads, recovery, retries, errors and reviewer traffic, including all failed attempts. Actual native provider input/output usage would supersede the proxy if a supported authorized telemetry mechanism becomes available. We will not retry or rephrase the blocked #329 prompt. This deterministic analysis completes the currently reconstructible historical evidence without new inference.

## Reproducibility

- Sources: sealed #325 `b1010713f544f20f604f9d89fa6f314967b79c71`, #326 `3d54afe06f101d6a9d34025d79c89d50856373c3`, #327 `9fe3a25e3937ab764c3bc3f83a459571acc1dded`, original #325 base `81995cfec5d834f6c752f3d977c7949ccc12aa83`.
- 15 original public/initial ZIPs downloaded and verified by size/digest (4 #325, 11 #326). Original artifact retention as recorded in prior manifests (26 March 2027). Only numeric records/hashes, no raw transcripts or hidden test outputs in this report. Result artifact ID 17949091530, digest sha256:02f2fe33b95cd8847c8cc5c8799ad84cf70624208537c8c56dc04c16d5f9f729.
- New independent draft, prior PRs unchanged; no merge/release/production modification. 
