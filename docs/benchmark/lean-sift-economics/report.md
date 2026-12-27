# Lean vs Sift: when does recovering omitted information reverse the economy?

**Verdict: neither is universally cheaper; the answer depends on what information the workload needs and where it is omitted.** This is a preregistered secondary mechanical comparison of 120 exact matched captures from [Evidence Atlas #334](https://github.com/gustavomhss/HuGR-Lean/pull/334), not a model-agent task experiment. Both tools demonstrated original-byte availability on 120/120 in the tested route; that is an independent constraint, not a mandate to expose all original bytes to the model.

## Executive findings

1. On the 100 non-archived observations (actual commands), requiring all sampled diagnostic literals per observation, the receipt-only conditional lower bound is **887,174 proxy tokens for Lean vs 1,220,116 for Sift (Lean 27.29% lower)**. On the 20 passing test observations, it is 114,934 vs 182,131 (Lean 36.90% lower).
2. Across all 120, the conclusion reverses: **Sift 4,280,235 vs Lean 4,806,165 (Sift 10.94% lower)** at the same diagnostic target. The 20 enormous archived CI-log reads make up 81.53% of the Raw token volume; Sift preserved every sampled diagnostic marker in each while reducing initial payload, without requiring recovery to meet this target. This positive competitor result is material.
3. Starting with the full initial presentation, if every changed view needs full original retrieval, Lean's conditional total is 4,827,871 vs Sift 8,540,009; neither needs to retrieve unchanged views. If the probability/fraction of changed views requiring full recall is varied *as a hypothetical parameter shared by both*, the aggregate break-even is 22.33% (24.22% without archived logs). Below the crossing Sift has lower proxy totals; above it Lean does. No agent recovery frequency was measured.
4. A 100% **diagnostic literal** requirement is not exact-byte visibility or zero-loss storage. If all sampled literals (diagnostic and other) are required, conditional receipt-only cost is nearly tied over all observations (Lean 4,827,871 vs Sift 4,807,990); without archived logs Lean 908,880 vs Sift 1,557,771 (Lean 41.65% lower). If actual original-byte identity is required, both had exact storage/recovery in this corpus; forcing all originals into context would be a separate choice.

**This strengthens the loss/economy mechanism, not a claim of cost per externally verified fix, actual model-token usage, or universal superiority.**

## Inputs, frozen policy and audit

[Protocol](protocol.md) and [source](source.json) frozen at `ede3fe69883c8f0abfb981da18abdb02d01b9c6d` before calculating new per-pair results (prior #334 aggregate totals were known). [Metadata-only run 52146343478](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52146343478) verified exact source ZIP SHA-256 and internal files, pinned raw manifest SHA, all 120 Raw/Lean/Sift IDs and original hashes, bytes, proxy tokens, marker counts and original-availability evidence, then computed all predeclared groups and thresholds. Prior [independent Atlas audit 52141169770](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52141169770) rederived exact aggregate and journal records. No adapter execution, new raw downloads or model calls in this secondary analysis. Only sanitized metadata, not actual raw texts, were used.

The metric is exact **o200k_base** token proxy of presented text and independently measured native retrieval requests/responses, not actual Astra model input/output/history/cache/bill. Marker rubric is hash-ranked normalized distinct sampled literals; “diagnostic” identifies observable test/warning/error/status/total categories, **not causally necessary evidence** or semantic JSON equality. Of 120, 56 observations have one or more diagnostic markers and 64 have none; 36/100 non-archived are positive. All 120 initial exposures remain in total cost, but zero-denominator coverage is N/A, never 0% or 100%.

For a target, choose the lowest-cost *already measured* single path satisfying that observation's threshold from (A) initial only; (B) initial, default or full receipt; (C) B plus visible-cue query; (D) B plus oracle-informed privileged query. Fixed tie order, no speculative combinations or calls to find missing text. The chooser uses known raw marker denominators and post-operation union, so even B and C are **hindsight threshold-conditioned lower bounds**, not a live agent policy; D explicitly assumes oracle information. Include exact associated request, response and list discovery tokens. Separate full original recovery from a target which may not need every byte.

## The paired evidence

| Group | Diagnostic-positive/planned | Initial tokens Lean / Sift | Initial diagnostic markers Lean / Sift | 100% diagnostic receipt-only total Lean / Sift |
|---|---:|---:|---:|---:|
| build | 1/20 | 1,695 / 1,633 | 5 / 5 of 5 | 1,695 / 1,633 |
| Archived CI read | 20/20 | 3,918,991 / 3,060,119 | 1,067 / 1,067 of 1,067 | 3,918,991 / 3,060,119 |
| search | 11/20 | 227,764 / 158,692 | 584 / 22 of 584 | 227,764 / 383,820 |
| small | 0/20 | 63 / 63 | 0 / 0 of 0 | 63 / 63 |
| structured | 5/20 | 542,718 / 440,888 | 91 / 7 of 91 | 542,718 / 652,469 |
| tests | 19/20 | 110,577 / 73,452 | 858 / 196 of 944 | 114,934 / 182,131 |

The 56 diagnostic-positive observations split as follows at initial visibility: Sift Pareto-dominates 23 (20 archived logs, 3 tests), Lean 0, 7 tie, 26 tradeoffs (cost and visibility differ in opposing directions). Thus **do not claim Lean always dominates at initial presentation**. Across all 120 initial pairs, Sift is smaller in 63, Lean smaller in 2, and 55 tie. Median Lean-minus-Sift initial difference is 61.5 proxy tokens (0 without archived logs), indicating the sum is dominated by large outputs rather than a typical pair.

At the **100% diagnostic target, receipt-only conditional** costs among 56 positive pairs: Lean lower in 25, Sift lower in 24, tie 7. Excluding archives: Lean 25/36, Sift 4/36, tie 7. Tests: Lean 11/19, Sift 4/19, tie 4. Examples are the largest positive/negative differences within the stated groups, not a random sample:

- `undici-structured-2` (largest non-archived gap favoring Lean): Lean 161,302 tokens, all 53 diagnostics initially visible. Sift 148,693 initially, 0/53; native full restoration raises its conditional cost to 310,039. Exact original available in both.
- `memchr-tests-1` (largest non-archived gap favoring Sift): both initially show the sole sampled diagnostic marker; Sift 192 vs Lean 3,014. No recall needed at this narrow target. This does not establish the rest of the output is useless.
- `ci-failure-08` (largest archive gap favoring Sift): both show all 104 sampled diagnostic literals; Sift 365,067 vs Lean 546,337 initial tokens. The original archive read exited 0 (the historical CI job failed, but this is log-read replay). A real task might need additional omitted information outside those markers.

## Threshold and recovery-cost sensitivity

Receipt-only conditional costs, all initial exposure retained. Initial positive counts are separate from cost totals; both paths can attain every diagnostic target on the positive observations when needed.

| Diagnostic threshold | All: initial satisfied Lean / Sift | All: total Lean / Sift | Non-archived: initial satisfied Lean / Sift | Non-archived: total Lean / Sift |
|---:|---|---:|---|---:|
| 50% | 54/56 / 32/56 | 4,806,165 / 4,277,291 | 34/36 / 12/36 | 887,174 / 1,217,172 |
| 75% | 54/56 / 31/56 | 4,806,165 / 4,280,235 | 34/36 / 11/36 | 887,174 / 1,220,116 |
| 90% | 54/56 / 31/56 | 4,806,165 / 4,280,235 | 34/36 / 11/36 | 887,174 / 1,220,116 |
| 95% | 54/56 / 31/56 | 4,806,165 / 4,280,235 | 34/36 / 11/36 | 887,174 / 1,220,116 |
| 100% | 54/56 / 31/56 | 4,806,165 / 4,280,235 | 34/36 / 11/36 | 887,174 / 1,220,116 |

At 100% diagnostics, Lean needs default recovery on 2 positive views, Sift on 25; the other 54 vs 31 are initially sufficient. In non-archived captures Lean 34/36 initially sufficient, Sift 11/36. The counts are rubric-conditioned, not spontaneous recalls or essential evidence.

| 100% diagnostic target | Receipt only Lean / Sift | Receipt + visible-cue Lean / Sift | Receipt + privileged oracle Lean / Sift |
|---|---:|---:|---:|
| All 120 | 4,806,165 / 4,280,235 | 4,806,165 / 4,274,448 | 4,806,165 / 4,276,933 |
| Non-archived 100 | 887,174 / 1,220,116 | 887,174 / 1,214,329 | 887,174 / 1,216,814 |
| Tests 20 | 114,934 / 182,131 | 114,934 / 181,969 | 114,934 / 182,131 |

No new queries were executed. In the prior measured Sift paths, 23 visible-cue queries returned and improved diagnostic union 136→574/1,448 at additional 43,995 proxy tokens; privileged 24 returned and improved 137→162/1,502, adding 2,296 tokens. Lean's two returned visible queries added 576 and diagnostic union remained 20/106; privileged added 199 and improved 20→22/106. Only **one common pair** had both tools' respective query candidates for each variant, so these own-cohort query totals are not comparable rates. Oracle queries cannot demonstrate spontaneous recovery; even generic visible cues were generated conditional on known omitted markers.

Initial exposure includes visible receipts. Lean has 358 separately tokenized stderr tokens (not additively separable in joint BPE), Sift zero initial stderr, but Sift's 65 documented list discoveries cost 1,986 tokens on recovery paths (45 non-archived lists cost 1,368). Lean's six changed views have 26,063 additional tokens for exact full retrieval; Sift's 65 changed views have 4,805,162, dominated by restored original payload, not the small discovery overhead. Each unchanged original is already available. No universal retention claim beyond the verified storage/recovery window.

### Full-retrieval parameter (not an observed probability)

For all captured views, conditional token proxy totals if a fraction of changed views need full restore:
- Lean = 4,801,808 + 26,063 × *pL*
- Sift = 3,734,847 + 4,805,162 × *pS*

If *pL = pS = p*, the break-even is 22.33%. On the non-archived group the coefficients are Lean 882,817 + 26,063pL and Sift 674,728 + 885,219pS (same-p crossing 24.22%). Tests crossing 33.74%; search 30.68%; structured 19.46%; archived reads 21.91%; build 8.96%; small views tie without a crossing. At p=0, Sift is smaller in aggregate; p=1 (retrieve every changed view), Lean is smaller. Actual agents may use selective queries, ordinary reads, alternate evidence or no retrieval, and their probabilities differ by tool and task. Neither p nor cost per successful fix is established. No agent has been compelled to recover anything.

## Next experiment: go / no-go

**No-go for new adaptive scoring under the currently authorized execution surface.** Native Dot Astra/Lucy task evidence #325–326 was exploratory and measured broker traffic/bytes, not actual complete billed-token usage; the later #329 native solver admission was blocked before any solver began. The earlier result must not be retried, rephrased or bypassed. Available native task tooling does not expose a supported, exact per-attempt model input/output/retention/cache/billed-token meter or verified restricted observation boundary allowing a new comparable campaign to be qualified today. Account/workspace usage allowance is not per-task telemetry. See [official Dot usage guidance](https://help.openai.com/en/articles/20001530-getting-started-with-your-dot) and [shared usage limits](https://help.openai.com/en/articles/20001625-understanding-chatgpt-and-codex-shared-usage-limits); these describe availability/allowance, not a native per-attempt benchmark meter. No Codex or external API/model is substituted.

The next **meaningful** experiment, only with a supported future admission/instrumentation surface and separate approval, is a small paired real-engineering campaign: same native agent/model/harness/reviewer and limits, same source/test oracle, Lean vs Sift plus Raw calibration, corpus stratified including test failures, noisy logs and small outputs, equal normal reads/recovery, no forced recall. First prove genuine interface/exit/retention parity and externally verified fix competency (no scoring before it), then primary aggregate all actual measured input+output tokens/verified fixes (including failures, retries, retrieval and reviewer), or clearly labeled complete broker token proxy where billing is unavailable. Independent byte-exact original preservation is a separate veto/guardrail, and correctness must remain within a preregistered non-inferiority margin. No agent success or economy conclusions from #335. The [native Bats smoke issue](https://github.com/gustavomhss/HuGR-Lean/blob/1dc35c3e4e3398129c6ebf25848a480117254931/docs/benchmark/evidence-atlas/report.md#m2-native-smoke-and-adverse-integration-findings-not-pooled) remains unresolved for Lean launch (exit 127, missing Bats helpers even after symlink-preserving clean copy); Sift's smoke success is not proof of native task/harness parity. Product fix/coverage investigation should be separate, not a post-hoc benchmark change.

My engineering recommendation: prioritize **diagnostic-preserving reduction of large archived or live log formats** for Lean (Sift's clear strength here), maintain conservative exact recovery, investigate the launcher/shell incompatibility independently, and wait for legitimate adaptive measurement. In non-archived source/test/structured work, the Atlas secondary data show how Lean's up-front preservation can reduce conditional recovery burden; they do not prove an agent actually needs that evidence. A falsifiable economics benchmark must count full tasks and actual adaptive work, not raw compression ratios or these oracle-conditioned estimates.

## Durability and reproducibility

[120 paired rows with per-operation numerical metadata](results/pairs.csv), [complete fixed calculation summary](results/summary.json), [checksums](results/SHA256SUMS), [source](source.json), [result provenance](result-provenance.json), [core Atlas ZIP inventory](atlas-core-zip-inventory.json). All documents and numerical metadata are versioned in this independent draft. No raw observations, original output snippets, private traces, receipts/IDs or credentials published.

The 12 core #334 ZIPs (sealed raw, nine measurement journals, aggregate, independent audit) were verified available by metadata: 2,633,794 bytes; expiry starts **2027-03-27 16:20:34 UTC**. No durable backup could be confirmed: the #334 repository contains only versioned numeric data/manifests, two metadata-only title searches in authorized Library returned no matching files. This does not prove a backup does not exist elsewhere. Do not upload raw files into a public branch or unapproved store; the owner should authorize an appropriate private archival destination before expiry. No copying or upload undertaken here. This #335 results artifact is also temporary until its recorded expiry; numerical data and code are versioned.

Verify with `python3 -B scripts/agent-tasks/lean-sift-economics/verify.py` at repo root; verification independently recomputes every group/target/mode from versioned pair CSV and checks integrity. Source artifact checksum is from the input #334 aggregate; this preserves frozen #334 and earlier drafts. No runtime edits, merge, release or new benchmark inference.
