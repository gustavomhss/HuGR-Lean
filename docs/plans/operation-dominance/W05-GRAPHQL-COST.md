# W05 GraphQL — actual installed reducer cost

Completed: [actual installed reducer cost result](W05-GRAPHQL-COST-RESULT.md). Measurement correctness passed; both p95 targets and both holdout floors remain HOLD.

## Question and frozen boundary

Measure the unmodified pinned composition's installed `reduce(source)` cost with an empty and a growing real recovery store. The [completed composition](W05-GRAPHQL-COMPOSITION-RESULT.md) established bounded foreground/lifecycle correctness, but its stimulus timings did not measure normal persistence cost.

The [older latency study](W05-GRAPHQL-LATENCY.md) timed the earlier direct renderer and reused one `RawStore` object in its growing-store scenario. `RawStore` has a per-instance validation cache. The actual composition constructs a new store inside each reduction, so it cannot inherit that object cache. Older measurements cannot qualify this path.

Freeze the whole tree at `168f744046f1388cb60d840d3bbd4645f2698017`. Add only the cost-study scripts, this protocol/result record and their Linux workflow. Production source, package/dependencies, query, pure proof/guard/codec, installer, overlay, activation, broker, store, recall dispatcher, previous evidence and cohort membership remain unchanged. No new presentation, admission widening, process route, provider request, production activation, merge or release.

## Installation and immutable inputs

Reuse `createCompositionInstallations` without modification. It packs the actual package, installs two disposable copies, and proves that the candidate differs in exactly the same nine paths as the completed composition. Require its package digest and entire overlay proof to equal the prior artifact. Import the installed `curlJsonTerminalReport` and call its actual reducer; no copied reducer, prototype replacement, dependency injection or timing hooks in product code.

Inputs are the original development run `48644884752`, holdout run `48645641107`, V3 run `48673919235`, and composition run `48825275422` at evaluated candidate `52aa44593298b2d81701e5f017c4f3db7c8dd28f`. Require these exact prior report digests:

| Prior report | SHA-256 |
| --- | --- |
| Foreground | `41d44f8cc71d8132769c3b6e549b7db08cda05e5b36dd33992cfe1fd2f12eabc` |
| Lifecycle | `4eeef143b7ca390822d66d2feced0bc3caa382b6a83d7e4c543abdf7c76d3132` |
| Qualification | `cc08a8c6be28b8e49a479d0fa38305144158c38e532cb31c7ba9542367a019b0` |

Reconcile all 38 original observations, 24 eligible and 22 admitted, their source bytes, empty stderr, original native token costs, query, body hashes and refusal reasons. The 14 native controls and both laboratory fallbacks remain present. Previous 67 foreground/eight lifecycle controls are retained historical evidence, not rerun counts.

## Prospective execution

Run two separate worker processes sequentially against the same disposable package and fixture-owned home. Each worker preloads the 38 immutable sources, imports the installed modules and selects the report outside the timer. The exact frozen query is put in the canonical HTTPS URL only to select the existing report; this study makes no HTTP request and invokes no native curl producer.

| Scenario | Recovery state before a call | Measured calls | Expected accepted calls |
| --- | --- | ---: | ---: |
| Fresh store | Default raw directory absent; remove only the verified fixture directory after each checked call | 304 | 176 |
| Growing store | Keep every earlier record; start empty and end with 176 records, below default 64 MiB | 304 | 176 |

Use eight complete rounds in each scenario. Round `r` starts at `(r * 7) % 38` and visits every case exactly once. No warm-up observations or outliers are removed. Report first round and later rounds separately; neither is a cold-process or cold-filesystem guarantee. The package reducer constructs its own new `RawStore` on every admitted call in both scenarios.

The measured interval starts immediately before `await report.reduce(source)` and stops immediately after it returns. It includes the existing proof/guard, digest/footer construction, real put/get, readback comparison and final byte-size check. Source-file I/O, UTF-8 decoding, imports, route selection, package/Node startup, producer capture, terminal broker, output emission, independent recovery verification and tokenization are outside this interval. This is **installed reducer cost**, not native process overhead, complete post-capture latency or full-task performance.

Outside the timed interval, hash every existing recovery record before and after each attempt. Require all old record bytes to stay unchanged, exactly one new record per admitted call, no record on refusal and no leaked lock. Verify each accepted body against the prior body hash, parse the actual freshly generated plain-ID footer and execute actual installed CLI recall for that ID. Compare recovered bytes with the original. Save every actual visible view, including native fallbacks, for independent retokenization. Recovery/hash verification can warm filesystem caches; results are not cold-disk claims.

After all 304 actual calls, each worker performs one separate 38-case pure pinned-projection pass, with body/refusal equality checks. This diagnostic has no store and is not included in the primary timing denominator. Do not subtract separately measured quantiles to invent storage-stage timings.

## Independent evidence and statistics

An evidence module independently verifies every sample identity, deterministic order, source/view hashes, actual footer, complete body, record accounting and recorded exact recall witness. It retokenizes all 608 complete views using `o200k_base` from `@dqbd/tiktoken@1.0.22`; each fresh ID's actual cost stays included. Report original six cohorts separately for each scenario and round, using the integer rule `after * 10 <= before * 3`. Repeated rounds are repeated measurements of 38 cases, not 608 independent schemas or new foreground/lifecycle controls.

Use nearest-rank p50/p95/max with explicit denominators. Report admitted (22), eligible including both fallbacks (24), original native controls (14), and all refusals (16) separately. Show first/later/all rounds, byte classes `<=32KiB`, `32-64KiB`, `64-128KiB`, `>128KiB`, and pre-call record counts grouped as `0`, `1-43`, `44-87`, `88-131`, `132-176`. The final three growing-store refusals occur after all 176 records exist; admitted calls have at most 175 preceding records. Log runner CPU, memory, OS/kernel and Node. Groups without observations are omitted; groups with few observations keep their small denominator.

The engineering target remains strict **p95 <10 ms**. Evaluate it on all 176 admitted calls in each scenario, including the first round. Refusals cannot make that primary target easier. Correctness, latency and six-cohort token floors are distinct results. The measurement step succeeds only when all evidence checks pass. A separate final CI step fails if either scenario misses the latency target or any of the 96 scenario/round/cohort measurements misses 70%. Upload all evidence even on failure. A green measurement step never substitutes for green engineering gates or production qualification.

## Decision policy

Do not optimize shared RawStore, loosen permissions/readback, cache unverified facts or change the immutable candidate inside this measurement. Use the observed occupancy/cost relationship and source behavior to identify a concrete next engineering question. An association with growing occupancy is not by itself a controlled causal decomposition of all elapsed time.

A new inline representation was considered before this phase. The installed holdout compact has only 1,677 tokens available for its three admitted complete views, versus their current 5,998; pretty allows 2,737 versus 6,002. Whole-description interning has no repeated complete standard descriptions to remove, and the recorded whole-standard deletion counterfactual already misses compact with all surrounding sections fixed. Exact phrase/field factoring remains a possible research idea, but has no measured path to that budget. No speculative encoding is introduced or credited here.

Overall promotion remains HOLD while the two holdout floors, current-display model utility or production integration remain unresolved. Preserve the prior installed composition, previous latency/model evidence and all limitations. Keep PR #245 draft.
