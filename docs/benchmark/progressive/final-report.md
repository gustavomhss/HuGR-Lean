# Final progressive four-arm benchmark — audited, not a superiority claim

## Summary

**144/144 assignments started; 139 durable outcomes; 5 durable orphan starts (never repeated); no untouched slot remains.** Final strict correct-and-grounded investigations: 30/144 (20.8%); 106 incorrect, 3 incomplete, 5 interrupted. The five orphans have no scored outcome/token receipt, not zero measured tokens.
All measured scored receipts: 2,994,434 cumulative tokens (input plus completion), 556 calls, provider-reported cost $0. Cached and reasoning tokens are subsets, never added again. Diagnostic/fake runs excluded; runner time and future paid inference are not free-cost estimates.
Frozen study, same exact free Lightning model/provider across all scored arms, no changes to scientific driver after starts. Controls migrated for matrix pacing/readback only; serial and two matrix waves differ operationally. No host automatic integration or production behavior tested.
Only two fully matched correct four-arm blocks out of 32 main blocks (none of four stress blocks). A token saving on failed work is not a quality-adjusted win. No universal competitive superiority or architectural/business conclusion is justified.

## Full prespecified schedule: quality and consumption

|Arm|Starts|Outcomes|Strict correct /36|All structured answers /36|Known input|Known output|Known total|Known cost|
|---|---:|---:|---:|---:|---:|---:|---:|---:|
|raw|36|35|10/36 (27.8%)|11/36|1,229,076|56,382|1,285,458|$0|
|rtk|36|33|6/36 (16.7%)|6/36|634,736|51,067|685,803|$0|
|lean-cli|36|35|9/36 (25.0%)|10/36|422,466|52,280|474,746|$0|
|lean-mcp|36|36|5/36 (13.9%)|5/36|507,238|41,189|548,427|$0|

### Keep main and stress separate

|Cohort|Arm|Correct / scheduled|Incorrect|Incomplete|Interrupted|Known tokens|Median tokens / observed trial|
|---|---|---:|---:|---:|---:|---:|---:|
|main|raw|10/32|21|0|1|393,403|6,409|
|main|rtk|6/32|23|0|3|488,507|13,690|
|main|lean-cli|7/32|24|0|1|448,150|8,725|
|main|lean-mcp|5/32|27|0|0|519,332|11,392|
|stress|raw|0/4|3|1|0|892,055|163,512|
|stress|rtk|0/4|2|2|0|197,296|54,284|
|stress|lean-cli|2/4|2|0|0|26,596|5,078|
|stress|lean-mcp|0/4|4|0|0|29,095|7,288|

### Missing structured submissions and grounding

A recorded phase can be invalid when the model returns text rather than the required answer function or supplies an invalid tool argument. 'Grounded evidence' means the controller observed evidence for the expected phase answer; it can accompany an absent or wrong answer and is not itself an accuracy credit. A phase never reached (including infrastructure orphans) is unobserved. Rates below include every scheduled phase, not only submissions.

|Arm|Scheduled phases|Structured answers|Missing required answer|Invalid recorded|Unobserved|Exact|Grounded evidence|Correct + grounded|
|---|---:|---:|---:|---:|---:|---:|---:|---:|
|raw|72|33|39 (54.2%)|35|4|31|60|31|
|rtk|72|20|52 (72.2%)|44|8|18|60|18|
|lean-cli|72|37|35 (48.6%)|32|3|34|60|33|
|lean-mcp|72|24|48 (66.7%)|48|0|24|63|24|

All trial endings: {'all_phases_submitted': 136, 'durable_start_without_outcome': 5, 'generations_exhausted': 3}. Invalid phase finish-reason counts: {'length': 3, 'stop': 156}. Finish reason 'stop' with absent structured answer does not establish whether free-text content was correct; no private reasoning or free-text answer is retained. The first Coverage block audit found all four phase-two answers absent despite observed evidence and finish_reason stop, not length/error. Later results are included, never rerolled.
## Scenario matrix

Each cell shows correct/scheduled, known cumulative tokens across all scored outcomes, missing structured phases/scheduled phases. Incorrect and interrupted work remain in the denominator; totals are not conditioned on success.

|Scenario|Raw|RTK|Lean CLI|Lean MCP|
|---|---|---|---|---|
|gate|4/4; 7,334 tok; missing 0/4|2/4; 8,255 tok; missing 2/4|4/4; 12,472 tok; missing 0/4|4/4; 34,009 tok; missing 0/4|
|coverage|1/4; 11,168 tok; missing 3/8|0/4; 29,365 tok; missing 7/8|0/4; 23,670 tok; missing 4/8|0/4; 29,868 tok; missing 4/8|
|failure|1/4; 19,551 tok; missing 3/8|3/4; 12,591 tok; missing 1/8|3/4; 12,925 tok; missing 1/8|1/4; 19,053 tok; missing 3/8|
|cluster|0/4; 194,237 tok; missing 6/8|0/4; 192,950 tok; missing 7/8|0/4; 191,195 tok; missing 5/8|0/4; 216,989 tok; missing 8/8|
|cascade|0/4; 40,195 tok; missing 5/8|0/4; 50,509 tok; missing 8/8|0/4; 47,110 tok; missing 5/8|0/4; 47,246 tok; missing 7/8|
|regression|0/4; 43,363 tok; missing 8/12|0/4; 59,515 tok; missing 10/12|0/4; 48,119 tok; missing 10/12|0/4; 53,667 tok; missing 11/12|
|slowest|1/4; 52,332 tok; missing 4/8|1/4; 73,401 tok; missing 4/8|0/4; 87,644 tok; missing 4/8|0/4; 84,147 tok; missing 5/8|
|audit|3/4; 25,223 tok; missing 2/8|0/4; 61,921 tok; missing 6/8|0/4; 25,015 tok; missing 4/8|0/4; 34,353 tok; missing 6/8|
|large|0/4; 892,055 tok; missing 8/8|0/4; 197,296 tok; missing 7/8|2/4; 26,596 tok; missing 2/8|0/4; 29,095 tok; missing 4/8|

## Entire matched correct subset (not representative)

|Block|Arm|Operational epoch|Tokens|Δ tokens vs raw|Saving vs raw|Provider seconds|Paced wait seconds|Elapsed seconds|
|---|---|---|---:|---:|---:|---:|---:|---:|
|main/gate-r2|raw|matrix-1-20|1,825|0|0.0%|3.38|148.24|151.62|
|main/gate-r2|rtk|matrix-1-20|4,561|2,736|-149.9%|7.93|469.38|477.34|
|main/gate-r2|lean-cli|matrix-1-20|1,563|-262|14.4%|4.22|148.79|153.10|
|main/gate-r2|lean-mcp|matrix-1-20|2,368|543|-29.8%|8.66|149.20|158.01|
|main/gate-r4|raw|matrix-1-20|1,837|0|0.0%|2.77|152.62|155.39|
|main/gate-r4|rtk|matrix-2-16|3,694|1,857|-101.1%|4.49|242.78|247.29|
|main/gate-r4|lean-cli|matrix-2-16|7,651|5,814|-316.5%|12.38|494.86|507.31|
|main/gate-r4|lean-mcp|matrix-1-20|14,498|12,661|-689.2%|44.19|748.00|792.34|

Both complete blocks are listed in full; no cherry-picked matched row. Negative saving means more tokens than raw. Medians of paired differences below have n=2, so no reliable interval or general winner. Do not compare latency across different wave widths or serial vs matrix.

- rtk vs raw: median paired token difference 2,296, median paired saving -125.5%; n=2 matched blocks.
- lean-cli vs raw: median paired token difference 2,776, median paired saving -151.1%; n=2 matched blocks.
- lean-mcp vs raw: median paired token difference 6,602, median paired saving -359.5%; n=2 matched blocks.

## Tool exposure, retrieval and compression

Initial raw bytes and initially shown text bytes measure the view of each replay, not billable tokens; per-request schema and conversation history affect token totals. Native use below counts actual recorded routes, not availability or assumed automatic use.

|Arm|Initial raw / shown bytes|Text-byte reduction|Median schema bytes|Generic read/search|Native RTK / Lean CLI / MCP recall|Full / selective / list native retrieval|Failed tools|MCP init/discovery|
|---|---:|---:|---:|---:|---:|---:|---:|---:|
|raw|4,317,869 / 187,037|95.7%|1,639|4 / 32|0 / 0 / 0|0 / 0 / 0|4|0 / 0|
|rtk|4,253,448 / 4,454|99.9%|2,077|38 / 38|18 / 0 / 0|8 / 9 / 1|10|0 / 0|
|lean-cli|4,326,163 / 112,739|97.4%|2,123|14 / 36|0 / 0 / 0|0 / 0 / 0|8|0 / 0|
|lean-mcp|4,327,144 / 113,720|97.4%|3,819|4 / 25|0 / 0 / 9|8 / 1 / 0|0|36 / 36|

## Timing by execution epoch (per observed trial medians)

Epochs reflect original one-slot serial runner, matrix wave 1 (20 shards; dispatch frame 160s) and matrix wave 2 (16 shards; frame 128s). Elapsed includes paced wait; provider milliseconds, explicit pacing and measured tool milliseconds are distinct. Summing concurrent trials is not wall-clock. Cross-epoch latency is not a product comparison.

|Epoch|Arm|Observed trials|Correct|Median elapsed s|Median provider s|Median pacing s|Median tool s|Known cached tokens|
|---|---|---:|---:|---:|---:|---:|---:|---:|
|serial-legacy|raw|3|1|33.58|29.62|3.96|0.00|0|
|serial-legacy|rtk|2|1|15.89|9.14|6.74|0.01|0|
|serial-legacy|lean-cli|3|2|14.59|6.07|3.90|0.07|0|
|serial-legacy|lean-mcp|3|1|11.49|6.40|4.99|0.09|2,112|
|matrix-1-20|raw|22|5|477.60|12.45|464.36|0.00|177,408|
|matrix-1-20|rtk|20|2|947.34|25.62|892.96|0.03|166,848|
|matrix-1-20|lean-cli|20|4|476.05|13.02|468.29|0.08|164,736|
|matrix-1-20|lean-mcp|25|4|477.13|15.18|464.31|0.08|211,200|
|matrix-2-16|raw|10|4|400.35|23.90|368.33|0.00|568,128|
|matrix-2-16|rtk|11|3|760.52|21.42|735.44|0.03|90,816|
|matrix-2-16|lean-cli|12|3|379.57|9.40|371.20|0.13|19,008|
|matrix-2-16|lean-mcp|8|0|377.50|11.85|364.83|0.14|65,472|

## Interpretation and limitations

- Raw provides the highest observed strict main-task success and may already be economical on small, straightforward outputs; its very large stress input makes gross all-schedule token use much larger. Neither observation establishes optimal policy for arbitrary tasks.
- RTK and both Lean modes are real, available retrieval paths, but view compression alone did not guarantee cumulative token savings or successful follow-up. Lean CLI alone completed two stress investigations; n=4 stress assignments per arm does not support a universal conclusion. Lean MCP cannot be credited for merely exposing tools or blamed for isolated failed model submissions. Compare actual route usage and complete correct pairs.
- This is a single substituted free model, an exact pinned route and one frozen synthetic/public log pack, four counterbalanced repetitions per scenario; actual operational scheduling, model response nondeterminism, quantization and model-tool compatibility limit generalizability. No paid-model extrapolation, price extrapolation, or claim of automatic activation in arbitrary coding agent host.
- Strict JSON answer requirements expose a substantial model/contract bottleneck across all arms. Missing structured responses are counted as failures, not assumed to be wrong free-text content. Correct evidence requires an exact answer and observations. The paired subset is selected by joint correctness and tiny, so report it alongside the full schedule and do not use it alone as an estimator of a general product benefit.
- Fixed budgets: 10 scored model generations, 12 tool calls, 4096 completion tokens per generation, 90s per request. No paid inference/retry/reroll; 5 irreversible infrastructure start records had no outcome. Interrupted attempts are not assigned fabricated token or accuracy measurements.
- Cache and reasoning counts are provider-reported subsets. Provider latency, orchestrator pacing, tool wall time and end-to-end trial time differ. Workload sizes and prompt schema differ across arms by the intended treatment; compute/caching/parallel epochs can affect observed latency.
- The data justify targeted further product research: improve answer-tool adherence and investigate retrieval behavior on larger outputs, then preregister a new, stronger fixed-model experiment with more matched correct blocks and same-host native comparison. They do not justify a universal marketing claim or a change to existing tool behavior on this evidence alone.

## Reproduction and durable evidence

Study `progressive-four-arm-v1`; frozen pack [run 51665289906, artifact 17800352292](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51665289906/artifacts/17800352292), archive SHA256 `84d5cda6a9491408fc25880263b5abb8d45d09939c376602c4a041911a946a8e`, manifest SHA256 `ec252fc8c085369e278678b5dad2df79c7da4b0f280340d34be3cf00694ec471`; exact scientific driver `8eed8d034eea1cdfb49954cbc762b82892a8fa13`.
Model `nvidia/nemotron-3.5-lightning:free` / `Nvidia | nvidia/nemotron-3.5-lightning-20260807:free` / `nvidia/nvfp4`; reasoning effort `low`. Same frozen artifacts and evaluator. [Protocol](runbook.md), [model-selection history](model-amendment.md), [matrix operational protocol](matrix.md).
Final aggregate [run 51698759187, report artifact 17816524347](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51698759187/artifacts/17816524347), ZIP digest `sha256:c0661c9fe9b5929c12243265164081dfd72ce862bf029c9215105c016e9dd86c`, scored checkpoint `4704aff465f4345715212f951120ad81c063ddcf4a6583643238c4e3b81e0a5f`, no next slot. Final read-only audit independently revalidated all immutable start/outcome records, the frozen pack and the final aggregate ZIP.
Repository exports in this folder: `final-results.csv` (144 slots; blanks indicate unknown/nonexistent receipts), `final-phases.csv` (all scheduled phases; no answer content), `final-summary.csv` (all relevant cohort/scenario/epoch/arm summaries), `final-pairs.csv` (all qualified matched block arms), `final-artifact-manifest.csv` (artifact names, immutable IDs, hashes, expiry), `final-SHA256SUMS` (content checks). Per-slot raw public observations/structured answer evidence remain in the hashed GitHub Actions outcome artifacts; no raw private reasoning, credentials, raw provider responses, or model free text included in the durable exports.
Artifact manifest contains 548 records. Observe their individual retention dates and download before expiration. Reproduction of this audit is read-only via the dedicated workflow and request file; it verifies the pinned final result, does not invoke any model. Do not restart a scored slot.
