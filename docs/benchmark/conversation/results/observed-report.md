# Conversation controller — observed collection

Starts 128/128; outcomes 128; scheduled phases 192; recorded 191; untouched 0. Fake and probe excluded.
Primary is valid answer tool submission even if incorrect; strict requires exact and grounded. Fact_match may be unclassified, never forced false. Unknown/unobserved explicit.

|Arm|Placement|Scheduled|Recorded|Submitted|Evidence|Strict|Any JSON|Grounded factual|Grounded JSON wrong channel|Evidence w/o answer|Known tokens (unknown calls)|
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
|A|all|48|48|31|48|31|44|44|13|17|145398 (0)|
|A|first|16|16|12|16|12|14|14|2|4|50522 (0)|
|A|second|16|16|6|16|6|15|15|9|10|40211 (0)|
|A|isolated|16|16|13|16|13|15|15|2|3|54665 (0)|
|B|all|48|48|47|48|47|48|48|1|1|185998 (0)|
|B|first|16|16|16|16|16|16|16|0|0|80950 (0)|
|B|second|16|16|15|16|15|16|16|1|1|41642 (0)|
|B|isolated|16|16|16|16|16|16|16|0|0|63406 (0)|
|C|all|48|47|41|47|41|47|47|6|6|142252 (1)|
|C|first|16|16|14|16|14|16|16|2|2|45973 (0)|
|C|second|16|16|13|16|13|16|16|3|3|42690 (0)|
|C|isolated|16|15|14|15|14|15|15|1|1|53589 (1)|
|D|all|48|48|22|48|22|48|48|26|26|163367 (0)|
|D|first|16|16|9|16|9|16|16|7|7|71573 (0)|
|D|second|16|16|2|16|2|16|16|14|14|49936 (0)|
|D|isolated|16|16|11|16|11|16|16|5|5|41858 (0)|

## Matched position effects (valid tool submission)

Second minus first/isolated. Count of paired known, then mean difference in percentage points. Same question, arm, task, repetition; history/evidence accumulation inseparable from position.

|Task|Question|Arm|Scheduled sets|Second−first n|pp|Second−isolated n|pp|
|---|---|---|---:|---:|---:|---:|---:|
|coverage|all|A|8|8|-37.5|8|-25.0|
|coverage|all|B|8|8|-12.5|8|-12.5|
|coverage|all|C|8|8|+0.0|8|-25.0|
|coverage|all|D|8|8|-50.0|8|-50.0|
|coverage|X|A|4|4|+0.0|4|+0.0|
|coverage|X|B|4|4|+0.0|4|+0.0|
|coverage|X|C|4|4|+0.0|4|+0.0|
|coverage|X|D|4|4|-75.0|4|-75.0|
|coverage|Y|A|4|4|-75.0|4|-50.0|
|coverage|Y|B|4|4|-25.0|4|-25.0|
|coverage|Y|C|4|4|+0.0|4|-50.0|
|coverage|Y|D|4|4|-25.0|4|-25.0|
|large|all|A|8|8|-37.5|8|-62.5|
|large|all|B|8|8|+0.0|8|+0.0|
|large|all|C|8|8|-12.5|7|+0.0|
|large|all|D|8|8|-37.5|8|-62.5|
|large|X|A|4|4|-75.0|4|-75.0|
|large|X|B|4|4|+0.0|4|+0.0|
|large|X|C|4|4|+0.0|3|+0.0|
|large|X|D|4|4|-50.0|4|-75.0|
|large|Y|A|4|4|+0.0|4|-50.0|
|large|Y|B|4|4|+0.0|4|+0.0|
|large|Y|C|4|4|-25.0|4|+0.0|
|large|Y|D|4|4|-25.0|4|-50.0|

Conversation status counts: {'strict_failed': 43, 'complete': 84, 'provider_interrupted': 1}. Recorded phase channels, evidence, invalid envelopes, tools, stops, usage, timing, comparative gaps and matched transitions in report.json. Coverage and large stress remain separate.
Scored checkpoint 8515334023fea5b94748e686f2223881f20bca0c4b6c4b66603fcbce9c04debc; next untouched None. Fake checkpoint ffe12a143a6f351cae2ead1b66ad7ebbf79cdc3b1c4e1393cf2e11cf59d199fa; next fake conversation-v1-coverage-1-Y-D.
