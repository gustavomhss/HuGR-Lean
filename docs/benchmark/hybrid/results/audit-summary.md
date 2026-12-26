# Hybrid controller qualification — final independent audit

256 scheduled conversations, 384 phases, starts 256, outcomes 256, observed phases 381, unobserved 3. All slots accounted, no new inference. Checkpoint `b68de6847f4aa39642ffd5e260fccdbc8c6dffc7c60c03362db76606fdd94983`. Input, schedule, prior aggregate ZIP digests, full stable journals, qualification artifacts, and latest aggregate metric equality verified independently.

Observed grounded 381/381; strict 273/381; exact grounded JSON either channel 374/381; grounded factual 374/381; grounded exact JSON penalized only by strict channel 101; evidence without valid tool submission 108.
Known scored generations 721, reported total tokens 1314529, unknown token calls 2; reported USD 0 (unknown cost calls 2). Diagnostic and fake excluded. Unknown usage cannot be inferred from price.

## Primary and channel counts

|Arm|Strict complete/32|Grounded JSON complete/32|Grounded factual complete/32|Observed/48|Evidence|Strict|Any JSON|Grounded fact|Correct JSON wrong channel|Channels|
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
|A|16|31|31|48|48|30|46|46|16|answer:30, text_object:18|
|B|31|31|31|46|46|46|46|46|0|answer:46, unobserved:2|
|C|27|32|32|48|48|42|48|48|6|answer:42, text_object:6|
|D|12|29|29|47|47|26|45|45|19|answer:26, text_object:21, unobserved:1|
|E|31|32|32|48|48|47|48|48|1|answer:47, text_object:1|
|F|15|32|32|48|48|24|48|48|24|answer:24, text_object:24|
|G|14|29|29|48|48|29|45|45|16|answer:29, text_object:19|
|H|18|32|32|48|48|29|48|48|19|answer:29, text_object:19|

Arms: A=000 control; B=100 reminder; C=010 envelope; D=001 flexible response permission; E=110 strict hybrid; F=101 reminder+permission; G=011 envelope+permission; H=111 hybrid+permission. R/E/F are factors; exact same judge for each cell. Strict submission is not primary and cannot distinguish retrieval reliability alone.

## Direct matched contrasts

Signed high−low effects, binary percentage points, tokens absolute. Each paired block shares task, order, repetition, and (for phase) question/position. A token-success pair requires both conversations fully correct under neutral primary criterion. No significance claim.

|Level|Scenario|Comparison|Metric|Known pairs/scheduled|Mean delta|High > low|High < low|Equal|
|---|---|---|---|---:|---:|---:|---:|---:|
|conversation|all|B-A|strict|31/32|+48.4|15|0|16|
|conversation|all|C-A|strict|32/32|+34.4|11|0|21|
|conversation|all|D-A|strict|31/32|-9.7|4|7|20|
|conversation|all|E-B|strict|31/32|-3.2|0|1|30|
|conversation|all|E-C|strict|32/32|+12.5|4|0|28|
|conversation|all|E-A|strict|32/32|+46.9|15|0|17|
|conversation|all|F-B|strict|31/32|-54.8|0|17|14|
|conversation|all|G-C|strict|32/32|-40.6|0|13|19|
|conversation|all|H-E|strict|32/32|-40.6|1|14|17|
|conversation|all|H-F|strict|32/32|+9.4|8|5|19|
|conversation|all|H-G|strict|32/32|+12.5|9|5|18|
|conversation|all|H-D|strict|31/32|+16.1|9|4|18|
|conversation|all|B-A|any_json|31/32|+3.2|1|0|30|
|conversation|all|C-A|any_json|32/32|+3.1|1|0|31|
|conversation|all|D-A|any_json|31/32|-3.2|1|2|28|
|conversation|all|E-B|any_json|31/32|+0.0|0|0|31|
|conversation|all|E-C|any_json|32/32|+0.0|0|0|32|
|conversation|all|E-A|any_json|32/32|+3.1|1|0|31|
|conversation|all|F-B|any_json|31/32|+0.0|0|0|31|
|conversation|all|G-C|any_json|32/32|-9.4|0|3|29|
|conversation|all|H-E|any_json|32/32|+0.0|0|0|32|
|conversation|all|H-F|any_json|32/32|+0.0|0|0|32|
|conversation|all|H-G|any_json|32/32|+9.4|3|0|29|
|conversation|all|H-D|any_json|31/32|+6.5|2|0|29|
|conversation|all|B-A|fact_grounded|31/32|+3.2|1|0|30|
|conversation|all|C-A|fact_grounded|32/32|+3.1|1|0|31|
|conversation|all|D-A|fact_grounded|31/32|-3.2|1|2|28|
|conversation|all|E-B|fact_grounded|31/32|+0.0|0|0|31|
|conversation|all|E-C|fact_grounded|32/32|+0.0|0|0|32|
|conversation|all|E-A|fact_grounded|32/32|+3.1|1|0|31|
|conversation|all|F-B|fact_grounded|31/32|+0.0|0|0|31|
|conversation|all|G-C|fact_grounded|32/32|-9.4|0|3|29|
|conversation|all|H-E|fact_grounded|32/32|+0.0|0|0|32|
|conversation|all|H-F|fact_grounded|32/32|+0.0|0|0|32|
|conversation|all|H-G|fact_grounded|32/32|+9.4|3|0|29|
|conversation|all|H-D|fact_grounded|31/32|+6.5|2|0|29|
|conversation|all|B-A|tokens|31/32|967.7|22|9|0|
|conversation|all|C-A|tokens|32/32|-66.9|18|14|0|
|conversation|all|D-A|tokens|31/32|267.7|15|16|0|
|conversation|all|E-B|tokens|31/32|-431.0|12|19|0|
|conversation|all|E-C|tokens|32/32|670.1|21|11|0|
|conversation|all|E-A|tokens|32/32|603.2|22|10|0|
|conversation|all|F-B|tokens|31/32|-121.9|13|18|0|
|conversation|all|G-C|tokens|32/32|-295.1|17|15|0|
|conversation|all|H-E|tokens|32/32|-254.8|13|19|0|
|conversation|all|H-F|tokens|32/32|-532.3|13|19|0|
|conversation|all|H-G|tokens|32/32|710.4|21|11|0|
|conversation|all|H-D|tokens|31/32|27.1|16|15|0|
|conversation|all|B-A|tokens_success|30/32|996.3|21|9|0|
|conversation|all|C-A|tokens_success|31/32|-86.1|17|14|0|
|conversation|all|D-A|tokens_success|28/32|280.2|13|15|0|
|conversation|all|E-B|tokens_success|31/32|-431.0|12|19|0|
|conversation|all|E-C|tokens_success|32/32|670.1|21|11|0|
|conversation|all|E-A|tokens_success|31/32|619.5|21|10|0|
|conversation|all|F-B|tokens_success|31/32|-121.9|13|18|0|
|conversation|all|G-C|tokens_success|29/32|-177.8|16|13|0|
|conversation|all|H-E|tokens_success|32/32|-254.8|13|19|0|
|conversation|all|H-F|tokens_success|32/32|-532.3|13|19|0|
|conversation|all|H-G|tokens_success|29/32|925.1|20|9|0|
|conversation|all|H-D|tokens_success|29/32|-59.0|14|15|0|
|conversation|coverage|B-A|strict|16/16|+62.5|10|0|6|
|conversation|coverage|C-A|strict|16/16|+31.2|5|0|11|
|conversation|coverage|D-A|strict|15/16|+6.7|2|1|12|
|conversation|coverage|E-B|strict|16/16|-6.2|0|1|15|
|conversation|coverage|E-C|strict|16/16|+25.0|4|0|12|
|conversation|coverage|E-A|strict|16/16|+56.2|9|0|7|
|conversation|coverage|F-B|strict|16/16|-50.0|0|8|8|
|conversation|coverage|G-C|strict|16/16|-31.2|0|5|11|
|conversation|coverage|H-E|strict|16/16|-31.2|1|6|9|
|conversation|coverage|H-F|strict|16/16|+12.5|5|3|8|
|conversation|coverage|H-G|strict|16/16|+25.0|4|0|12|
|conversation|coverage|H-D|strict|15/16|+20.0|4|1|10|
|conversation|coverage|B-A|any_json|16/16|+0.0|0|0|16|
|conversation|coverage|C-A|any_json|16/16|+0.0|0|0|16|
|conversation|coverage|D-A|any_json|15/16|-6.7|0|1|14|
|conversation|coverage|E-B|any_json|16/16|+0.0|0|0|16|
|conversation|coverage|E-C|any_json|16/16|+0.0|0|0|16|
|conversation|coverage|E-A|any_json|16/16|+0.0|0|0|16|
|conversation|coverage|F-B|any_json|16/16|+0.0|0|0|16|
|conversation|coverage|G-C|any_json|16/16|+0.0|0|0|16|
|conversation|coverage|H-E|any_json|16/16|+0.0|0|0|16|
|conversation|coverage|H-F|any_json|16/16|+0.0|0|0|16|
|conversation|coverage|H-G|any_json|16/16|+0.0|0|0|16|
|conversation|coverage|H-D|any_json|15/16|+6.7|1|0|14|
|conversation|coverage|B-A|fact_grounded|16/16|+0.0|0|0|16|
|conversation|coverage|C-A|fact_grounded|16/16|+0.0|0|0|16|
|conversation|coverage|D-A|fact_grounded|15/16|-6.7|0|1|14|
|conversation|coverage|E-B|fact_grounded|16/16|+0.0|0|0|16|
|conversation|coverage|E-C|fact_grounded|16/16|+0.0|0|0|16|
|conversation|coverage|E-A|fact_grounded|16/16|+0.0|0|0|16|
|conversation|coverage|F-B|fact_grounded|16/16|+0.0|0|0|16|
|conversation|coverage|G-C|fact_grounded|16/16|+0.0|0|0|16|
|conversation|coverage|H-E|fact_grounded|16/16|+0.0|0|0|16|
|conversation|coverage|H-F|fact_grounded|16/16|+0.0|0|0|16|
|conversation|coverage|H-G|fact_grounded|16/16|+0.0|0|0|16|
|conversation|coverage|H-D|fact_grounded|15/16|+6.7|1|0|14|
|conversation|coverage|B-A|tokens|16/16|929.4|12|4|0|
|conversation|coverage|C-A|tokens|16/16|122.1|11|5|0|
|conversation|coverage|D-A|tokens|15/16|-299.9|6|9|0|
|conversation|coverage|E-B|tokens|16/16|-323.6|6|10|0|
|conversation|coverage|E-C|tokens|16/16|483.7|12|4|0|
|conversation|coverage|E-A|tokens|16/16|605.8|13|3|0|
|conversation|coverage|F-B|tokens|16/16|-426.9|6|10|0|
|conversation|coverage|G-C|tokens|16/16|-308.2|10|6|0|
|conversation|coverage|H-E|tokens|16/16|-286.9|8|8|0|
|conversation|coverage|H-F|tokens|16/16|-183.6|9|7|0|
|conversation|coverage|H-G|tokens|16/16|505.0|13|3|0|
|conversation|coverage|H-D|tokens|15/16|505.8|11|4|0|
|conversation|coverage|B-A|tokens_success|16/16|929.4|12|4|0|
|conversation|coverage|C-A|tokens_success|16/16|122.1|11|5|0|
|conversation|coverage|D-A|tokens_success|14/16|-322.6|5|9|0|
|conversation|coverage|E-B|tokens_success|16/16|-323.6|6|10|0|
|conversation|coverage|E-C|tokens_success|16/16|483.7|12|4|0|
|conversation|coverage|E-A|tokens_success|16/16|605.8|13|3|0|
|conversation|coverage|F-B|tokens_success|16/16|-426.9|6|10|0|
|conversation|coverage|G-C|tokens_success|16/16|-308.2|10|6|0|
|conversation|coverage|H-E|tokens_success|16/16|-286.9|8|8|0|
|conversation|coverage|H-F|tokens_success|16/16|-183.6|9|7|0|
|conversation|coverage|H-G|tokens_success|16/16|505.0|13|3|0|
|conversation|coverage|H-D|tokens_success|14/16|374.4|10|4|0|
|conversation|large|B-A|strict|15/16|+33.3|5|0|10|
|conversation|large|C-A|strict|16/16|+37.5|6|0|10|
|conversation|large|D-A|strict|16/16|-25.0|2|6|8|
|conversation|large|E-B|strict|15/16|+0.0|0|0|15|
|conversation|large|E-C|strict|16/16|+0.0|0|0|16|
|conversation|large|E-A|strict|16/16|+37.5|6|0|10|
|conversation|large|F-B|strict|15/16|-60.0|0|9|6|
|conversation|large|G-C|strict|16/16|-50.0|0|8|8|
|conversation|large|H-E|strict|16/16|-50.0|0|8|8|
|conversation|large|H-F|strict|16/16|+6.2|3|2|11|
|conversation|large|H-G|strict|16/16|+0.0|5|5|6|
|conversation|large|H-D|strict|16/16|+12.5|5|3|8|
|conversation|large|B-A|any_json|15/16|+6.7|1|0|14|
|conversation|large|C-A|any_json|16/16|+6.2|1|0|15|
|conversation|large|D-A|any_json|16/16|+0.0|1|1|14|
|conversation|large|E-B|any_json|15/16|+0.0|0|0|15|
|conversation|large|E-C|any_json|16/16|+0.0|0|0|16|
|conversation|large|E-A|any_json|16/16|+6.2|1|0|15|
|conversation|large|F-B|any_json|15/16|+0.0|0|0|15|
|conversation|large|G-C|any_json|16/16|-18.8|0|3|13|
|conversation|large|H-E|any_json|16/16|+0.0|0|0|16|
|conversation|large|H-F|any_json|16/16|+0.0|0|0|16|
|conversation|large|H-G|any_json|16/16|+18.8|3|0|13|
|conversation|large|H-D|any_json|16/16|+6.2|1|0|15|
|conversation|large|B-A|fact_grounded|15/16|+6.7|1|0|14|
|conversation|large|C-A|fact_grounded|16/16|+6.2|1|0|15|
|conversation|large|D-A|fact_grounded|16/16|+0.0|1|1|14|
|conversation|large|E-B|fact_grounded|15/16|+0.0|0|0|15|
|conversation|large|E-C|fact_grounded|16/16|+0.0|0|0|16|
|conversation|large|E-A|fact_grounded|16/16|+6.2|1|0|15|
|conversation|large|F-B|fact_grounded|15/16|+0.0|0|0|15|
|conversation|large|G-C|fact_grounded|16/16|-18.8|0|3|13|
|conversation|large|H-E|fact_grounded|16/16|+0.0|0|0|16|
|conversation|large|H-F|fact_grounded|16/16|+0.0|0|0|16|
|conversation|large|H-G|fact_grounded|16/16|+18.8|3|0|13|
|conversation|large|H-D|fact_grounded|16/16|+6.2|1|0|15|
|conversation|large|B-A|tokens|15/16|1,008.6|10|5|0|
|conversation|large|C-A|tokens|16/16|-255.8|7|9|0|
|conversation|large|D-A|tokens|16/16|799.8|9|7|0|
|conversation|large|E-B|tokens|15/16|-545.5|6|9|0|
|conversation|large|E-C|tokens|16/16|856.6|9|7|0|
|conversation|large|E-A|tokens|16/16|600.8|9|7|0|
|conversation|large|F-B|tokens|15/16|203.5|7|8|0|
|conversation|large|G-C|tokens|16/16|-281.9|7|9|0|
|conversation|large|H-E|tokens|16/16|-222.7|5|11|0|
|conversation|large|H-F|tokens|16/16|-881.1|4|12|0|
|conversation|large|H-G|tokens|16/16|915.8|8|8|0|
|conversation|large|H-D|tokens|16/16|-421.8|5|11|0|
|conversation|large|B-A|tokens_success|14/16|1,072.8|9|5|0|
|conversation|large|C-A|tokens_success|15/16|-308.1|6|9|0|
|conversation|large|D-A|tokens_success|14/16|883.1|8|6|0|
|conversation|large|E-B|tokens_success|15/16|-545.5|6|9|0|
|conversation|large|E-C|tokens_success|16/16|856.6|9|7|0|
|conversation|large|E-A|tokens_success|15/16|634.3|8|7|0|
|conversation|large|F-B|tokens_success|15/16|203.5|7|8|0|
|conversation|large|G-C|tokens_success|13/16|-17.2|6|7|0|
|conversation|large|H-E|tokens_success|16/16|-222.7|5|11|0|
|conversation|large|H-F|tokens_success|16/16|-881.1|4|12|0|
|conversation|large|H-G|tokens_success|13/16|1,442.1|7|6|0|
|conversation|large|H-D|tokens_success|15/16|-463.5|4|11|0|
|phase|all|B-A|strict|46/48|+37.0|17|0|29|
|phase|all|C-A|strict|48/48|+25.0|13|1|34|
|phase|all|D-A|strict|47/48|-6.4|6|9|32|
|phase|all|E-B|strict|46/48|-2.2|0|1|45|
|phase|all|E-C|strict|48/48|+10.4|5|0|43|
|phase|all|E-A|strict|48/48|+35.4|17|0|31|
|phase|all|F-B|strict|46/48|-52.2|0|24|22|
|phase|all|G-C|strict|48/48|-27.1|1|14|33|
|phase|all|H-E|strict|48/48|-37.5|1|19|28|
|phase|all|H-F|strict|48/48|+10.4|13|8|27|
|phase|all|H-G|strict|48/48|+0.0|11|11|26|
|phase|all|H-D|strict|47/48|+4.3|11|9|27|
|phase|all|B-A|any_json|46/48|+4.3|2|0|44|
|phase|all|C-A|any_json|48/48|+4.2|2|0|46|
|phase|all|D-A|any_json|47/48|+0.0|2|2|43|
|phase|all|E-B|any_json|46/48|+0.0|0|0|46|
|phase|all|E-C|any_json|48/48|+0.0|0|0|48|
|phase|all|E-A|any_json|48/48|+4.2|2|0|46|
|phase|all|F-B|any_json|46/48|+0.0|0|0|46|
|phase|all|G-C|any_json|48/48|-6.2|0|3|45|
|phase|all|H-E|any_json|48/48|+0.0|0|0|48|
|phase|all|H-F|any_json|48/48|+0.0|0|0|48|
|phase|all|H-G|any_json|48/48|+6.2|3|0|45|
|phase|all|H-D|any_json|47/48|+4.3|2|0|45|
|phase|all|B-A|fact_grounded|46/48|+4.3|2|0|44|
|phase|all|C-A|fact_grounded|48/48|+4.2|2|0|46|
|phase|all|D-A|fact_grounded|47/48|+0.0|2|2|43|
|phase|all|E-B|fact_grounded|46/48|+0.0|0|0|46|
|phase|all|E-C|fact_grounded|48/48|+0.0|0|0|48|
|phase|all|E-A|fact_grounded|48/48|+4.2|2|0|46|
|phase|all|F-B|fact_grounded|46/48|+0.0|0|0|46|
|phase|all|G-C|fact_grounded|48/48|-6.2|0|3|45|
|phase|all|H-E|fact_grounded|48/48|+0.0|0|0|48|
|phase|all|H-F|fact_grounded|48/48|+0.0|0|0|48|
|phase|all|H-G|fact_grounded|48/48|+6.2|3|0|45|
|phase|all|H-D|fact_grounded|47/48|+4.3|2|0|45|
|phase|all|B-A|tokens|46/48|652.2|33|13|0|
|phase|all|C-A|tokens|48/48|-44.6|24|23|1|
|phase|all|D-A|tokens|47/48|176.6|22|25|0|
|phase|all|E-B|tokens|46/48|-290.5|20|26|0|
|phase|all|E-C|tokens|48/48|446.8|27|21|0|
|phase|all|E-A|tokens|48/48|402.2|33|15|0|
|phase|all|F-B|tokens|46/48|-82.1|21|25|0|
|phase|all|G-C|tokens|48/48|-196.7|26|22|0|
|phase|all|H-E|tokens|48/48|-169.9|22|26|0|
|phase|all|H-F|tokens|48/48|-354.9|20|28|0|
|phase|all|H-G|tokens|48/48|473.6|32|16|0|
|phase|all|H-D|tokens|47/48|17.9|25|22|0|
|phase|all|B-A|tokens_success|44/48|679.3|31|13|0|
|phase|all|C-A|tokens_success|46/48|-58.0|23|22|1|
|phase|all|D-A|tokens_success|43/48|182.7|19|24|0|
|phase|all|E-B|tokens_success|46/48|-290.5|20|26|0|
|phase|all|E-C|tokens_success|48/48|446.8|27|21|0|
|phase|all|E-A|tokens_success|46/48|417.5|31|15|0|
|phase|all|F-B|tokens_success|46/48|-82.1|21|25|0|
|phase|all|G-C|tokens_success|45/48|-33.8|26|19|0|
|phase|all|H-E|tokens_success|48/48|-169.9|22|26|0|
|phase|all|H-F|tokens_success|48/48|-354.9|20|28|0|
|phase|all|H-G|tokens_success|45/48|501.0|30|15|0|
|phase|all|H-D|tokens_success|45/48|3.6|23|22|0|
|phase|coverage|B-A|strict|24/24|+45.8|11|0|13|
|phase|coverage|C-A|strict|24/24|+20.8|6|1|17|
|phase|coverage|D-A|strict|23/24|+4.3|3|2|18|
|phase|coverage|E-B|strict|24/24|-4.2|0|1|23|
|phase|coverage|E-C|strict|24/24|+20.8|5|0|19|
|phase|coverage|E-A|strict|24/24|+41.7|10|0|14|
|phase|coverage|F-B|strict|24/24|-50.0|0|12|12|
|phase|coverage|G-C|strict|24/24|-16.7|1|5|18|
|phase|coverage|H-E|strict|24/24|-29.2|1|8|15|
|phase|coverage|H-F|strict|24/24|+16.7|9|5|10|
|phase|coverage|H-G|strict|24/24|+8.3|5|3|16|
|phase|coverage|H-D|strict|23/24|+8.7|5|3|15|
|phase|coverage|B-A|any_json|24/24|+0.0|0|0|24|
|phase|coverage|C-A|any_json|24/24|+0.0|0|0|24|
|phase|coverage|D-A|any_json|23/24|-4.3|0|1|22|
|phase|coverage|E-B|any_json|24/24|+0.0|0|0|24|
|phase|coverage|E-C|any_json|24/24|+0.0|0|0|24|
|phase|coverage|E-A|any_json|24/24|+0.0|0|0|24|
|phase|coverage|F-B|any_json|24/24|+0.0|0|0|24|
|phase|coverage|G-C|any_json|24/24|+0.0|0|0|24|
|phase|coverage|H-E|any_json|24/24|+0.0|0|0|24|
|phase|coverage|H-F|any_json|24/24|+0.0|0|0|24|
|phase|coverage|H-G|any_json|24/24|+0.0|0|0|24|
|phase|coverage|H-D|any_json|23/24|+4.3|1|0|22|
|phase|coverage|B-A|fact_grounded|24/24|+0.0|0|0|24|
|phase|coverage|C-A|fact_grounded|24/24|+0.0|0|0|24|
|phase|coverage|D-A|fact_grounded|23/24|-4.3|0|1|22|
|phase|coverage|E-B|fact_grounded|24/24|+0.0|0|0|24|
|phase|coverage|E-C|fact_grounded|24/24|+0.0|0|0|24|
|phase|coverage|E-A|fact_grounded|24/24|+0.0|0|0|24|
|phase|coverage|F-B|fact_grounded|24/24|+0.0|0|0|24|
|phase|coverage|G-C|fact_grounded|24/24|+0.0|0|0|24|
|phase|coverage|H-E|fact_grounded|24/24|+0.0|0|0|24|
|phase|coverage|H-F|fact_grounded|24/24|+0.0|0|0|24|
|phase|coverage|H-G|fact_grounded|24/24|+0.0|0|0|24|
|phase|coverage|H-D|fact_grounded|23/24|+4.3|1|0|22|
|phase|coverage|B-A|tokens|24/24|619.6|16|8|0|
|phase|coverage|C-A|tokens|24/24|81.4|13|10|1|
|phase|coverage|D-A|tokens|23/24|-195.6|8|15|0|
|phase|coverage|E-B|tokens|24/24|-215.8|11|13|0|
|phase|coverage|E-C|tokens|24/24|322.5|16|8|0|
|phase|coverage|E-A|tokens|24/24|403.8|18|6|0|
|phase|coverage|F-B|tokens|24/24|-284.6|11|13|0|
|phase|coverage|G-C|tokens|24/24|-205.5|16|8|0|
|phase|coverage|H-E|tokens|24/24|-191.2|14|10|0|
|phase|coverage|H-F|tokens|24/24|-122.4|14|10|0|
|phase|coverage|H-G|tokens|24/24|336.7|19|5|0|
|phase|coverage|H-D|tokens|23/24|329.9|16|7|0|
|phase|coverage|B-A|tokens_success|24/24|619.6|16|8|0|
|phase|coverage|C-A|tokens_success|24/24|81.4|13|10|1|
|phase|coverage|D-A|tokens_success|22/24|-207.0|7|15|0|
|phase|coverage|E-B|tokens_success|24/24|-215.8|11|13|0|
|phase|coverage|E-C|tokens_success|24/24|322.5|16|8|0|
|phase|coverage|E-A|tokens_success|24/24|403.8|18|6|0|
|phase|coverage|F-B|tokens_success|24/24|-284.6|11|13|0|
|phase|coverage|G-C|tokens_success|24/24|-205.5|16|8|0|
|phase|coverage|H-E|tokens_success|24/24|-191.2|14|10|0|
|phase|coverage|H-F|tokens_success|24/24|-122.4|14|10|0|
|phase|coverage|H-G|tokens_success|24/24|336.7|19|5|0|
|phase|coverage|H-D|tokens_success|22/24|322.5|15|7|0|
|phase|large|B-A|strict|22/24|+27.3|6|0|16|
|phase|large|C-A|strict|24/24|+29.2|7|0|17|
|phase|large|D-A|strict|24/24|-16.7|3|7|14|
|phase|large|E-B|strict|22/24|+0.0|0|0|22|
|phase|large|E-C|strict|24/24|+0.0|0|0|24|
|phase|large|E-A|strict|24/24|+29.2|7|0|17|
|phase|large|F-B|strict|22/24|-54.5|0|12|10|
|phase|large|G-C|strict|24/24|-37.5|0|9|15|
|phase|large|H-E|strict|24/24|-45.8|0|11|13|
|phase|large|H-F|strict|24/24|+4.2|4|3|17|
|phase|large|H-G|strict|24/24|-8.3|6|8|10|
|phase|large|H-D|strict|24/24|+0.0|6|6|12|
|phase|large|B-A|any_json|22/24|+9.1|2|0|20|
|phase|large|C-A|any_json|24/24|+8.3|2|0|22|
|phase|large|D-A|any_json|24/24|+4.2|2|1|21|
|phase|large|E-B|any_json|22/24|+0.0|0|0|22|
|phase|large|E-C|any_json|24/24|+0.0|0|0|24|
|phase|large|E-A|any_json|24/24|+8.3|2|0|22|
|phase|large|F-B|any_json|22/24|+0.0|0|0|22|
|phase|large|G-C|any_json|24/24|-12.5|0|3|21|
|phase|large|H-E|any_json|24/24|+0.0|0|0|24|
|phase|large|H-F|any_json|24/24|+0.0|0|0|24|
|phase|large|H-G|any_json|24/24|+12.5|3|0|21|
|phase|large|H-D|any_json|24/24|+4.2|1|0|23|
|phase|large|B-A|fact_grounded|22/24|+9.1|2|0|20|
|phase|large|C-A|fact_grounded|24/24|+8.3|2|0|22|
|phase|large|D-A|fact_grounded|24/24|+4.2|2|1|21|
|phase|large|E-B|fact_grounded|22/24|+0.0|0|0|22|
|phase|large|E-C|fact_grounded|24/24|+0.0|0|0|24|
|phase|large|E-A|fact_grounded|24/24|+8.3|2|0|22|
|phase|large|F-B|fact_grounded|22/24|+0.0|0|0|22|
|phase|large|G-C|fact_grounded|24/24|-12.5|0|3|21|
|phase|large|H-E|fact_grounded|24/24|+0.0|0|0|24|
|phase|large|H-F|fact_grounded|24/24|+0.0|0|0|24|
|phase|large|H-G|fact_grounded|24/24|+12.5|3|0|21|
|phase|large|H-D|fact_grounded|24/24|+4.2|1|0|23|
|phase|large|B-A|tokens|22/24|687.7|17|5|0|
|phase|large|C-A|tokens|24/24|-170.5|11|13|0|
|phase|large|D-A|tokens|24/24|533.2|14|10|0|
|phase|large|E-B|tokens|22/24|-372.0|9|13|0|
|phase|large|E-C|tokens|24/24|571.0|11|13|0|
|phase|large|E-A|tokens|24/24|400.5|15|9|0|
|phase|large|F-B|tokens|22/24|138.7|10|12|0|
|phase|large|G-C|tokens|24/24|-188.0|10|14|0|
|phase|large|H-E|tokens|24/24|-148.5|8|16|0|
|phase|large|H-F|tokens|24/24|-587.4|6|18|0|
|phase|large|H-G|tokens|24/24|610.5|13|11|0|
|phase|large|H-D|tokens|24/24|-281.2|9|15|0|
|phase|large|B-A|tokens_success|20/24|751.0|15|5|0|
|phase|large|C-A|tokens_success|22/24|-210.1|10|12|0|
|phase|large|D-A|tokens_success|21/24|590.8|12|9|0|
|phase|large|E-B|tokens_success|22/24|-372.0|9|13|0|
|phase|large|E-C|tokens_success|24/24|571.0|11|13|0|
|phase|large|E-A|tokens_success|22/24|432.5|13|9|0|
|phase|large|F-B|tokens_success|22/24|138.7|10|12|0|
|phase|large|G-C|tokens_success|21/24|162.4|10|11|0|
|phase|large|H-E|tokens_success|24/24|-148.5|8|16|0|
|phase|large|H-F|tokens_success|24/24|-587.4|6|18|0|
|phase|large|H-G|tokens_success|21/24|688.8|11|10|0|
|phase|large|H-D|tokens_success|23/24|-301.4|8|15|0|

## Same question, position, and scenario

See observed-report.md and groups.csv for all scenario/question/placement counts; contrasts.csv for matched second−first and second−isolated, relative-to-A.csv for differences in those position gaps; transitions.csv for each XY/YX pair. Prior question and accumulated evidence are inseparable from position. Below aggregate matched differences per arm.

|Arm|Metric|Second−first: known n, pp|Second−isolated: known n, pp|
|---|---|---:|---:|
|A|strict|16, -62.5|16, -50.0|
|B|strict|14, +0.0|15, +0.0|
|C|strict|16, -12.5|16, -6.2|
|D|strict|16, -43.8|15, -33.3|
|E|strict|16, -6.2|16, -6.2|
|F|strict|16, -31.2|16, -43.8|
|G|strict|16, -25.0|16, -6.2|
|H|strict|16, -6.2|16, -6.2|
|A|any_json|16, +0.0|16, -6.2|
|B|any_json|14, +0.0|15, +0.0|
|C|any_json|16, +0.0|16, +0.0|
|D|any_json|16, +0.0|15, -6.7|
|E|any_json|16, +0.0|16, +0.0|
|F|any_json|16, +0.0|16, +0.0|
|G|any_json|16, +6.2|16, +12.5|
|H|any_json|16, +0.0|16, +0.0|
|A|fact_grounded|16, +0.0|16, -6.2|
|B|fact_grounded|14, +0.0|15, +0.0|
|C|fact_grounded|16, +0.0|16, +0.0|
|D|fact_grounded|16, +0.0|15, -6.7|
|E|fact_grounded|16, +0.0|16, +0.0|
|F|fact_grounded|16, +0.0|16, +0.0|
|G|fact_grounded|16, +6.2|16, +12.5|
|H|fact_grounded|16, +0.0|16, +0.0|
|A|grounded|16, +0.0|16, +0.0|
|B|grounded|14, +0.0|15, +0.0|
|C|grounded|16, +0.0|16, +0.0|
|D|grounded|16, +0.0|15, +0.0|
|E|grounded|16, +0.0|16, +0.0|
|F|grounded|16, +0.0|16, +0.0|
|G|grounded|16, +0.0|16, +0.0|
|H|grounded|16, +0.0|16, +0.0|

## Cost, retrieval and timing

|Arm|Generations|Input tokens|Output tokens|Known total|Unknown calls|Reported USD/unknown|Native attempts|Generic attempts|Tool errors|Schema bytes|Message bytes|Median elapsed s|Provider s|Pacing s|
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
|A|89|137636|16242|153878|0|0 / 0|0|40|0|188027|201918|367.4|230.5|10,372.7|
|B|103|167411|16672|184083|1|0 / 1|0|52|0|217589|266930|388.2|275.4|12,017.6|
|C|85|135001|16737|151738|0|0 / 0|0|33|0|179615|206155|369.1|242.6|10,298.1|
|D|85|146475|15784|162259|1|0 / 1|0|37|0|179595|223731|302.6|236.0|9,908.8|
|E|96|157077|16105|173182|0|0 / 0|0|46|0|202808|248558|376.9|239.3|11,241.9|
|F|101|165698|16366|182064|0|0 / 0|0|48|0|213323|263715|388.1|238.1|12,616.4|
|G|80|127523|14773|142296|0|0 / 0|0|28|0|169040|191661|352.1|218.6|9,425.7|
|H|82|149898|15131|165029|0|0 / 0|0|30|0|173306|247656|272.9|215.8|9,299.2|

Pacing, wave width and provider time confound elapsed time. Cached/reasoning token counters are subsets, not additive. No real-world efficiency claim: prompt interventions affect controller behavior, not storage fidelity.

## Preserved failure records

|Slot|Phase|Status|Recorded|Reason|Transport error|Last request evidence|Calls|Unknown usage|
|---|---:|---|---|---|---|---|---:|---:|
|conversation-hybrid-v1-large-1-XY-B|1|provider_interrupted|False|provider_interrupted|http_502|True|4|1|
|conversation-hybrid-v1-large-1-XY-B|2|provider_interrupted|False|provider_interrupted|None|None|0|0|
|conversation-hybrid-v1-coverage-3-X-D|1|provider_interrupted|False|provider_interrupted|http_502|True|2|1|

Recorded fact comparisons failed 7; exact-schema wrong values 1; shape incompatible/unknown 6; unclassified 0.
|Slot|Arm|Question/position|Channel|Shape|Exact|Grounded|JSON valid|
|---|---|---|---|---|---|---|---|
|conversation-hybrid-v1-large-1-YX-A|A|Y/first|text_object|False|False|True|True|
|conversation-hybrid-v1-large-1-YX-A|A|X/second|text_object|False|False|True|True|
|conversation-hybrid-v1-large-1-X-G|G|X/isolated|text_object|False|False|True|True|
|conversation-hybrid-v1-large-1-XY-G|G|X/first|text_object|False|False|True|True|
|conversation-hybrid-v1-large-3-Y-G|G|Y/isolated|text_object|False|False|True|True|
|conversation-hybrid-v1-large-3-YX-D|D|Y/first|text_object|False|False|True|True|
|conversation-hybrid-v1-coverage-4-XY-D|D|Y/second|text_object|True|False|True|True|

Statuses: {'strict_failed': 90, 'complete': 164, 'provider_interrupted': 2}.
Complete known-block main effects and interactions (including matched all-success costs) in observed-report.md, factorial-summary.csv, factorial-blocks.csv. Scheduled counts preserve interruptions. The test's two tasks, one provider/model and fixed prompts do not generalize to other agents; no production decision or competitor efficiency conclusion.
Durable metrics and checksums below; original GitHub artifact ZIPs and pack remain temporary and their expiry is in artifact-manifest.csv. These artifacts are needed to reproduce raw journal verification independently. No raw provider responses, answer values, prompt arguments, reasoning, or credentials stored in results. Prior campaigns referenced, not copied.
