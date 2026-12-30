# Final campaign audit

128 scheduled conversations, 192 scheduled phases. Starts 128; outcomes 128; recorded phases 191; unobserved within started conversations 1; untouched 0 with 0 phases. Checkpoint `8515334023fea5b94748e686f2223881f20bca0c4b6c4b66603fcbce9c04debc`; next `None`.
Frozen source, pack, schedule, stable entire artifact chain and pinned aggregate ZIP hashes independently verified; all analyzed metric records equal the latest aggregate. Fake and one unforced diagnostic excluded. No inference.

|Arm|Started/32|Strict conversations|Grounded JSON conversations|Grounded factual conversations|Recorded/48 phases|Evidence|Tool submitted|Strict|Any JSON|Fact grounded|Wrong channel JSON|Grounded/no submission|Factual wrong|Unclassified prose|Empty|
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
|A|32/32|17|29|29|48/48|48|31|31|44|44|13|17|4|0|0|
|B|32/32|31|32|32|48/48|48|47|47|48|48|1|1|0|0|0|
|C|32/32|25|31|31|47/48|47|41|41|47|47|6|6|0|0|0|
|D|32/32|11|32|32|48/48|48|22|22|48|48|26|26|0|0|0|

## Channel and placement

|Protocol|Position|Recorded/16|Submitted|Strict|Any JSON|Grounded factual|Missing submission with evidence|Channels|
|---|---|---:|---:|---:|---:|---:|---:|---|
|A|first|16/16|12|12|14|14|4|answer:12, text_object:4|
|A|second|16/16|6|6|15|15|10|answer:6, text_object:10|
|A|isolated|16/16|13|13|15|15|3|answer:13, text_object:3|
|B|first|16/16|16|16|16|16|0|answer:16|
|B|second|16/16|15|15|16|16|1|answer:15, text_object:1|
|B|isolated|16/16|16|16|16|16|0|answer:16|
|C|first|16/16|14|14|16|16|2|answer:14, text_object:2|
|C|second|16/16|13|13|16|16|3|answer:13, text_object:3|
|C|isolated|15/16|14|14|15|15|1|answer:14, text_object:1, unobserved:1|
|D|first|16/16|9|9|16|16|7|answer:9, text_object:7|
|D|second|16/16|2|2|16|16|14|answer:2, text_object:14|
|D|isolated|16/16|11|11|16|16|5|answer:11, text_object:5|

## X versus Y in XY, YX and isolated runs

The same question is compared against itself, within task/arm/repetition. First in XY = X; first in YX = Y. This is a position/history effect, not position separated from prior evidence. Missing responses excluded only from known paired denominators. A false criterion on an observed phase is a known failure, not unobserved.

|Scenario|Question|Arm|First valid submissions/observed|Second|Isolated|Second−first paired n, pp|Second−isolated n, pp|
|---|---|---|---:|---:|---:|---:|---:|
|coverage|X|A|4/4|4/4|4/4|4, +0.0|4, +0.0|
|coverage|X|B|4/4|4/4|4/4|4, +0.0|4, +0.0|
|coverage|X|C|4/4|4/4|4/4|4, +0.0|4, +0.0|
|coverage|X|D|4/4|1/4|4/4|4, -75.0|4, -75.0|
|coverage|Y|A|3/4|0/4|2/4|4, -75.0|4, -50.0|
|coverage|Y|B|4/4|3/4|4/4|4, -25.0|4, -25.0|
|coverage|Y|C|2/4|2/4|4/4|4, +0.0|4, -50.0|
|coverage|Y|D|1/4|0/4|1/4|4, -25.0|4, -25.0|
|large|X|A|4/4|1/4|4/4|4, -75.0|4, -75.0|
|large|X|B|4/4|4/4|4/4|4, +0.0|4, +0.0|
|large|X|C|4/4|4/4|3/3|4, +0.0|3, +0.0|
|large|X|D|3/4|1/4|4/4|4, -50.0|4, -75.0|
|large|Y|A|1/4|1/4|3/4|4, +0.0|4, -50.0|
|large|Y|B|4/4|4/4|4/4|4, +0.0|4, +0.0|
|large|Y|C|4/4|3/4|3/4|4, -25.0|4, +0.0|
|large|Y|D|1/4|0/4|2/4|4, -25.0|4, -50.0|

## Direct paired treatment C vs B

Matched by scenario, order, question, position and repetition. Positive means C more often succeeded; no inferential significance. Both treatments change instructions, C bundles format and contract, not serialization alone.

|Scenario|Position|Metric|Pairs known|C−B pp|C-only successes|B-only successes|
|---|---|---|---:|---:|---:|---:|
|all|all|submitted|47|-10.6|1|6|
|all|all|strict|47|-10.6|1|6|
|all|all|any_json|47|+0.0|0|0|
|all|all|fact_grounded|47|+0.0|0|0|
|all|first|submitted|16|-12.5|0|2|
|all|first|strict|16|-12.5|0|2|
|all|first|any_json|16|+0.0|0|0|
|all|first|fact_grounded|16|+0.0|0|0|
|all|second|submitted|16|-12.5|1|3|
|all|second|strict|16|-12.5|1|3|
|all|second|any_json|16|+0.0|0|0|
|all|second|fact_grounded|16|+0.0|0|0|
|all|isolated|submitted|15|-6.7|0|1|
|all|isolated|strict|15|-6.7|0|1|
|all|isolated|any_json|15|+0.0|0|0|
|all|isolated|fact_grounded|15|+0.0|0|0|
|coverage|all|submitted|24|-12.5|1|4|
|coverage|all|strict|24|-12.5|1|4|
|coverage|all|any_json|24|+0.0|0|0|
|coverage|all|fact_grounded|24|+0.0|0|0|
|coverage|first|submitted|8|-25.0|0|2|
|coverage|first|strict|8|-25.0|0|2|
|coverage|first|any_json|8|+0.0|0|0|
|coverage|first|fact_grounded|8|+0.0|0|0|
|coverage|second|submitted|8|-12.5|1|2|
|coverage|second|strict|8|-12.5|1|2|
|coverage|second|any_json|8|+0.0|0|0|
|coverage|second|fact_grounded|8|+0.0|0|0|
|coverage|isolated|submitted|8|+0.0|0|0|
|coverage|isolated|strict|8|+0.0|0|0|
|coverage|isolated|any_json|8|+0.0|0|0|
|coverage|isolated|fact_grounded|8|+0.0|0|0|
|large|all|submitted|23|-8.7|0|2|
|large|all|strict|23|-8.7|0|2|
|large|all|any_json|23|+0.0|0|0|
|large|all|fact_grounded|23|+0.0|0|0|
|large|first|submitted|8|+0.0|0|0|
|large|first|strict|8|+0.0|0|0|
|large|first|any_json|8|+0.0|0|0|
|large|first|fact_grounded|8|+0.0|0|0|
|large|second|submitted|8|-12.5|0|1|
|large|second|strict|8|-12.5|0|1|
|large|second|any_json|8|+0.0|0|0|
|large|second|fact_grounded|8|+0.0|0|0|
|large|isolated|submitted|7|-14.3|0|1|
|large|isolated|strict|7|-14.3|0|1|
|large|isolated|any_json|7|+0.0|0|0|
|large|isolated|fact_grounded|7|+0.0|0|0|

## Two-question transitions

|Scenario|Arm|Order|Both known|Both submitted|First only|Second only|Neither|Strict both|
|---|---|---|---:|---:|---:|---:|---:|---:|
|coverage|A|XY|4|0|4|0|0|0|
|coverage|A|YX|4|3|0|1|0|3|
|coverage|B|XY|4|3|1|0|0|3|
|coverage|B|YX|4|4|0|0|0|4|
|coverage|C|XY|4|2|2|0|0|2|
|coverage|C|YX|4|2|0|2|0|2|
|coverage|D|XY|4|0|4|0|0|0|
|coverage|D|YX|4|0|1|1|2|0|
|large|A|XY|4|1|3|0|0|1|
|large|A|YX|4|0|1|1|2|0|
|large|B|XY|4|4|0|0|0|4|
|large|B|YX|4|4|0|0|0|4|
|large|C|XY|4|3|1|0|0|3|
|large|C|YX|4|4|0|0|0|4|
|large|D|XY|4|0|3|0|1|0|
|large|D|YX|4|0|1|1|2|0|

## Cost and tool/process telemetry

|Arm|Generations|Input tokens|Output tokens|Total known|Usage unknown calls|Reported USD / unknown|Schema bytes|Message bytes|Tool errors|Median elapsed seconds|Provider seconds|Pacing seconds|
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
|A|85|129,936|15,462|145,398|0|0 / 0|179,555|184,944|0|150.1385|261.0|5073.3|
|B|102|168,427|17,571|185,998|0|0 / 0|215,426|272,432|0|183.132|338.9|6262.7|
|C|83|126,259|15,993|142,252|1|0 / 1|175,429|187,706|0|175.845|279.3|4906.9|
|D|81|148,840|14,527|163,367|0|0 / 0|171,123|231,791|0|138.393|355.1|4739.5|

Matched full conversations, all: C−B mean tokens = -1,354, n=31. Includes unsuccessful strict submissions, not conditioned on comparable success.

Matched full conversations, coverage: C−B mean tokens = -458, n=16. Includes unsuccessful strict submissions, not conditioned on comparable success.

Matched full conversations, large: C−B mean tokens = -2,309, n=15. Includes unsuccessful strict submissions, not conditioned on comparable success.

Tool selection, valid-envelope counts, bytes, stop reasons and stage timing remain in the phase/group CSVs. Cached/reasoning counters are subsets of total, not additional tokens. Provider/pacing and different matrix widths confound elapsed time.

## Preserved failures and unknowns

|Slot|Status|Phase|Recorded|Reason|Transport error|Last request evidence|Generations|Unknown usage|
|---|---|---:|---|---|---|---|---:|---:|
|conversation-v1-large-2-X-C|provider_interrupted|1|False|provider_interrupted|http_502|True|3|1|

## Exact-comparison failures: value versus schema

|Slot|Arm|Question/placement|Channel|Shape|Exact|Fact match|Grounded|JSON valid|Finish|
|---|---|---|---|---|---|---|---|---|---|
|conversation-v1-large-1-YX-A|A|Y/first|text_object|False|False|False|True|True|stop|
|conversation-v1-large-1-YX-A|A|X/second|text_object|False|False|False|True|True|stop|
|conversation-v1-large-3-YX-A|A|Y/first|text_object|False|False|False|True|True|stop|
|conversation-v1-large-4-Y-A|A|Y/isolated|text_object|False|False|False|True|True|stop|

Recorded fact-comparison failures 4; exact-schema wrong values 0; incompatible/unknown schema 4. Only correct-shape non-exact values establish value disagreement under the frozen comparator; no reconstruction of ambiguous or wrong-schema prose.


Scored conversation statuses: {'strict_failed': 43, 'complete': 84, 'provider_interrupted': 1}. Unclassified public text is not presumed incorrect or reconstructed. Channel scoring is preserved exactly; no new inference, judgment or change to protocol.
Artifact manifest lists verified original IDs/digests/expiry. Metric-only CSVs can be versioned for durable review; the original frozen input archive and authorized journal ZIPs are needed to independently replay the audit. Do not archive or copy prior campaign journals. Raw provider responses, answer values and private reasoning are never exported.
