# Recall discovery: final audited results

**96/96 starts, 96/96 outcomes, zero orphan scored starts, zero untouched slots. No further inference.**
Checkpoint `026d4acb2f6e897eb7594d7fbf4abf729768c6feeab6dcfb6e7543697a8b26d6`. Frozen inputs, schedule, controller and aggregate verified in a new Ubuntu runner. Fake controls excluded: 12 starts, 11 outcomes, one deliberate interruption. Only two scored waves, widths 20 and 6.

A string/original description; B object/original; C string/capability description; D object/capability. Primary rate per all 24 scheduled per group; unknown separately. Actual executed native events, not tool proposals or receipt presence.

|Group|Native trials / 24|Known denom|Proposed trials|Invalid ID references|CLI/MCP events|Selective OK / attempts|Full OK / reads|Task-aligned OK / attempts|Slowest use trials|Strict correct /24|
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
|A|6/24 (25.0%)|23|6|0|9/6|7/7|8/8|4/4|2|1/24|
|B|7/24 (29.2%)|23|7|0|2/11|5/5|8/8|1/1|0|2/24|
|C|15/24 (62.5%)|24|15|0|17/8|10/10|15/15|5/5|0|6/24|
|D|19/24 (79.2%)|24|19|0|22/10|18/18|14/14|10/10|0|4/24|

## First investigation bundle, generic use and faults

|Group|Native only|Generic only|Both (simultaneous)|Other/none|Generic trials /24|Generic calls|Repeated route/args|Tool errors|Generations|Tool calls|
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
|A|6|17|0|1|17|28|0|0|105|78|
|B|5|18|0|1|19|41|0|0|116|90|
|C|15|9|0|0|10|13|0|0|100|77|
|D|19|5|0|0|5|6|0|0|99|77|

## Evidence and answer submission (48 phases per group)

|Group|Recorded|Evidence before answer|Structured submission|Exact|Correct+grounded|Evidence without submission|Both structured|Strict both correct|
|---|---:|---:|---:|---:|---:|---:|---:|---:|
|A|46|46|20|19|19|26|1|1|
|B|46|46|21|21|21|25|2|2|
|C|46|46|24|24|24|22|6|6|
|D|48|47|26|26|26|21|4|4|

## Cumulative work including failed trials

|Group|Input tokens|Output tokens|Total known|Calls missing token usage|Reported cost USD (unknown calls)|Schema bytes before → after|Message bytes before → after|Median elapsed seconds|Provider seconds|Pacing seconds|Tool seconds|
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
|A|237,988|40,469|278,457|1|0 (1)|298,167 → 298,167|433,952 → 433,952|475.4|572.6|13770.0|4.0|
|B|273,711|44,887|318,598|1|0 (1)|341,932 → 341,932|509,175 → 503,502|707.9|681.9|15939.8|3.6|
|C|257,373|44,912|302,285|1|0 (1)|299,504 → 317,242|456,708 → 456,708|476.2|680.6|14175.2|4.7|
|D|241,534|49,201|290,735|0|0 (0)|297,509 → 315,089|442,913 → 438,325|474.7|700.4|13082.9|4.8|

Cached and reasoning tokens are subsets, not extra tokens. Known totals exclude unknown calls; no imputation. Schema/message sizes are UTF-8 bytes, not tokens. Pacing and wave width confound latency; do not construe as product latency. Median elapsed includes interrupted trials. All-four-correct paired blocks: 0/24; no matched-success-only cost superiority conclusion if zero.

## Scenario/interface strata (four per group; Large is separate stress)

|Scenario/interface|Group|Native /4 (known)|First native/generic/both|Selective/full|Slowest|Evidence /8|Structured /8|Exact /8|Strict /4|Known tokens (missing calls)|
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
|coverage/lean-cli|A|0 (4)|0/4/0|0/0|0|8|4|4|0|23,440 (0)|
|coverage/lean-cli|B|0 (4)|0/4/0|0/0|0|8|4|4|0|23,376 (0)|
|coverage/lean-cli|C|0 (4)|0/4/0|0/0|0|8|4|4|1|22,862 (0)|
|coverage/lean-cli|D|2 (4)|2/2/0|1/1|0|8|4|4|0|22,730 (0)|
|coverage/lean-mcp|A|0 (4)|0/4/0|0/0|0|8|4|4|0|28,316 (0)|
|coverage/lean-mcp|B|1 (4)|1/3/0|1/0|0|8|4|4|0|35,982 (0)|
|coverage/lean-mcp|C|2 (4)|2/2/0|2/0|0|6|3|3|0|28,214 (1)|
|coverage/lean-mcp|D|2 (4)|2/2/0|2/0|0|8|4|4|0|39,691 (0)|
|slowest/lean-cli|A|3 (4)|3/1/0|7/2|4|8|4|3|1|80,376 (0)|
|slowest/lean-cli|B|2 (3)|1/2/0|2/0|0|6|2|2|0|79,974 (1)|
|slowest/lean-cli|C|4 (4)|4/0/0|0/8|0|8|2|2|0|72,731 (0)|
|slowest/lean-cli|D|4 (4)|4/0/0|4/6|0|8|6|6|2|78,041 (0)|
|slowest/lean-mcp|A|3 (3)|3/0/0|0/6|0|6|0|0|0|77,085 (1)|
|slowest/lean-mcp|B|4 (4)|3/1/0|2/8|0|8|2|2|1|100,160 (0)|
|slowest/lean-mcp|C|4 (4)|4/0/0|4/6|0|8|3|3|1|97,407 (0)|
|slowest/lean-mcp|D|4 (4)|4/0/0|4/7|0|7|2|2|0|99,984 (0)|
|large/lean-cli|A|0 (4)|0/4/0|0/0|0|8|4|4|0|37,168 (0)|
|large/lean-cli|B|0 (4)|0/4/0|0/0|0|8|4|4|0|35,988 (0)|
|large/lean-cli|C|3 (4)|3/1/0|2/1|0|8|7|7|3|42,397 (0)|
|large/lean-cli|D|3 (4)|3/1/0|3/0|0|8|6|6|2|20,342 (0)|
|large/lean-mcp|A|0 (4)|0/4/0|0/0|0|8|4|4|0|32,072 (0)|
|large/lean-mcp|B|0 (4)|0/4/0|0/0|0|8|5|5|1|43,118 (0)|
|large/lean-mcp|C|2 (4)|2/2/0|2/0|0|8|5|5|1|38,674 (0)|
|large/lean-mcp|D|4 (4)|4/0/0|4/0|0|8|4|4|0|29,947 (0)|

## Matched factorial contrasts: primary recall attempt

Percentage points, equal weight over full blocks with known metric in all four cells. Unknown blocks excluded explicitly, not counted as non-use.

|Stratum|Matched|Missing|B−A|C−A|D−B|D−C|D−A|Interaction|
|---|---:|---:|---:|---:|---:|---:|---:|---:|
|all/all|22|2|+4.5|+36.4|+50.0|+18.2|+54.5|+13.6|
|all/lean-cli|11|1|+0.0|+36.4|+54.5|+18.2|+54.5|+18.2|
|all/lean-mcp|11|1|+9.1|+36.4|+45.5|+18.2|+54.5|+9.1|
|coverage/all|8|0|+12.5|+25.0|+37.5|+25.0|+50.0|+12.5|
|coverage/lean-cli|4|0|+0.0|+0.0|+50.0|+50.0|+50.0|+50.0|
|coverage/lean-mcp|4|0|+25.0|+50.0|+25.0|+0.0|+50.0|-25.0|
|large/all|8|0|+0.0|+62.5|+87.5|+25.0|+87.5|+25.0|
|large/lean-cli|4|0|+0.0|+75.0|+75.0|+0.0|+75.0|+0.0|
|large/lean-mcp|4|0|+0.0|+50.0|+100.0|+50.0|+100.0|+50.0|
|slowest/all|6|2|+0.0|+16.7|+16.7|+0.0|+16.7|+0.0|
|slowest/lean-cli|3|1|+0.0|+33.3|+33.3|+0.0|+33.3|+0.0|
|slowest/lean-mcp|3|1|+0.0|+0.0|+0.0|+0.0|+0.0|+0.0|

Secondary matched contrasts (strict correctness, selective counts and known tokens) and their actual matched/missing denominators are in contrasts.csv; all 24 blocks and raw A/B/C/D values in matched-blocks.csv. For primary, compare the 24 scheduled rates above with the complete-case block means. No statistical significance claim.

## Tool order and execution position

|Interface|Group|Native first? |Native / scheduled (known)|
|---|---|---|---:|
|lean-cli|A|True|2/6 (6)|
|lean-cli|A|False|1/6 (6)|
|lean-cli|B|True|1/6 (5)|
|lean-cli|B|False|1/6 (6)|
|lean-cli|C|True|3/6 (6)|
|lean-cli|C|False|4/6 (6)|
|lean-cli|D|True|4/6 (6)|
|lean-cli|D|False|5/6 (6)|
|lean-mcp|A|True|2/6 (6)|
|lean-mcp|A|False|1/6 (5)|
|lean-mcp|B|True|3/6 (6)|
|lean-mcp|B|False|2/6 (6)|
|lean-mcp|C|True|4/6 (6)|
|lean-mcp|C|False|4/6 (6)|
|lean-mcp|D|True|5/6 (6)|
|lean-mcp|D|False|5/6 (6)|

|Execution position|Group|Native / scheduled (known)|
|---:|---|---:|
|1|A|1/6 (6)|
|1|B|3/6 (6)|
|1|C|5/6 (6)|
|1|D|5/6 (6)|
|2|A|2/6 (6)|
|2|B|1/6 (6)|
|2|C|3/6 (6)|
|2|D|4/6 (6)|
|3|A|2/6 (6)|
|3|B|2/6 (6)|
|3|C|4/6 (6)|
|3|D|6/6 (6)|
|4|A|1/6 (5)|
|4|B|1/6 (5)|
|4|C|3/6 (6)|
|4|D|4/6 (6)|

Native tool placement balanced, but coupled to repetition; not an independently randomized factor. Different wave widths, pacing/cache and timing are operational confounds.

## Interruptions and reason codes

|Slot|Group|Status|Reason|Generations|Native attempts|
|---|---|---|---|---:|---:|
|discovery-slowest-1-4-lean-mcp|A|provider_interrupted|http_502|1|0|
|discovery-coverage-2-1-lean-mcp|C|provider_interrupted|http_502|2|1|
|discovery-slowest-3-4-lean-cli|B|provider_interrupted|http_502|3|0|

Scored status totals: {'incorrect': 80, 'provider_interrupted': 3, 'complete': 13}. Wave 1 shard 1 blocked before its next start on global_clock_not_verified (authenticated remaining 591); that slot was intact and resumed in wave 2. Two other wave 1 shards and one wave 2 shard stopped after provider_interrupted outcomes. All starts/outcomes verified, no scored retries.

Source waves: [wave 1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51713453929), [wave 2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51728697715). Artifact paths and SHA-256 in artifact-manifest.csv. Raw answers and model text are not exported; phase booleans, exact selector counts, sanitized codes and hashes only. Original artifact expiry is recorded. CSVs are durable metrics, not raw re-execution evidence.
