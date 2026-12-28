# Stopped independent free Pi INTELLECT-4 competency pilot (#322)

**Decision: stop, preserve the interrupted attempt; no reroll.** One Raw unscored start and outcome, zero Lean starts, zero scored slots. Three actual valid provider replies were followed by an upstream 429. No real code repair was submitted. It would be incorrect to infer comparative engineering efficiency, model incompetence, or Lean information loss.

## Materially different candidate and exact qualification

The owner selected free only after #321. INTELLECT-4 was a substantive alternative, not another Flint/OpenCode repetition: the publisher [technical report §4.5](https://www.primeintellect.ai/papers/intellect-4.pdf#page=26) evaluated the same weights in Pi (63% on its Harness Tax subset, lower token cost) and its native Prime Agent; these are vendor data, not a prediction of a particular fix. The model's [card](https://huggingface.co/PrimeIntellect/INTELLECT-4) strongly recommends temperature 1.0 and top-p 0.95, frozen prospectively with high reasoning, 8,192 completion cap, native auto tool calls, 24 physical POSTs and 240,000 known cumulative tokens checked between calls, 900s session; no inference after first failed provider call.

The initial [GET-only preflight](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51998337633) failed closed because the public display provider "Prime Intellect" differs from the API identity `PrimeIntellect`. No POST. It uniquely established exact `prime-intellect/intellect-4:free`, `PrimeIntellect | prime-intellect/intellect-4-20261218:free`, tag `primeintellect/mxfp8`, zero prompts and completions price, 1,048,576 context, auto native tools, recent endpoint uptime 100%, daily key quota 70/1000 remaining. Those literal fields were frozen, not widened.

Holdout: genuine Orchestra [PR #2071](https://github.com/gustavomhss/hugr-orchestra/pull/2071), a context-budget selector bug, untouched in #315. The frozen base `a40521cbd0e057ccc9b932a6d3f22fdf03da857e` and external historical fix `7fc94dfc373e84a410eaae680146a0ee80f894ee` are exact. Only `packages/core/src/session/context-budget.ts` is writable through a separate bind mount; original repo, public tests, dependencies and other source are readonly. Independent grader alone has hidden historical tests with #315's variant and candidate patch, plus typecheck. No Git history, hidden oracle, reference, GitHub/OpenRouter key or external egress in model workspace.

| Oracle | Baseline | Source-only reference |
| --- | ---: | ---: |
| Public tests | 18/19 | 19/19 |
| Hidden + regressions | 18/21 | 21/21 |
| Typecheck | pass | pass |

Actual Pi 1.12.0 JSON-mode native tool control in both arms: completed one native edit and two Bash commands through the isolated sandbox; the protected-file write negative control was denied. The first offline proof [51999026293](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51999026293) correctly discovered that merged Bun output remains native; it did not fabricate a reduction. The correction [51999748331](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51999748331) qualified the actual root package manifest JSON capture as a non-scored exposure control, not an engineering cost endpoint or synthetic test. Raw 6,647→6,647 bytes; Lean CLI 0.16.2 6,647→5,549 bytes inclusive of recovery notice (16.52% reduction in this one capture), full recall SHA-256 matches the original and reduced content hash reached the next actual Pi model-bound request. Public Bun output remained unchanged. Controller also rejected ten malformed/drift/error/price SSE mutations. All local controls repeated at the exact live head. No provider inference for offline qualifications.

## Live result

[Live run 52000161053](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52000161053), request-only head `79a7ff88ac09ec006110aa7c4e94e77458280ca0`, prepared parent `7f00093f5b0b94962f61c61b5de99c2873d9900a`. The live authenticated gate independently confirmed 70/1000 free requests left (930 used), exact route, 100% recent 5/30-minute and 1-day endpoint uptime, and $0 pricing. Start artifact persisted before any actual request. Raw lasted 15.781s.

| Physical POST | Outcome | Prompt tok | Completion tok | Provider ms |
| ---: | --- | ---: | ---: | ---: |
| 1 | HTTP 200 terminal SSE, bash/find | 2,089 | 48 | 535 |
| 2 | HTTP 200 terminal SSE, read/find | 4,846 | 56 | 1,786 |
| 3 | HTTP 200 terminal SSE, bash | 7,041 | 63 | 2,030 |
| 4 | **HTTP 429 upstream PrimeIntellect** | unknown | unknown | 156 |
| Known totals | 3 verified of 4 actual | 13,976 | 167 | 4,507 including failure |

Total 14,143 confirmed tokens, provider-reported cost $0 for three verified generations; fourth rejected response has no verified usage/cost and is not silently counted as zero. The frozen zero-price route/fallback guard remained enforced. The fourth request had provider-identified upstream HTTP 429 and Retry-After 1 second, not exhausted daily quota, no stream timeout and no evidence of another route. The 5-second minimum spacing between POST starts was active, but did not guarantee upstream capacity. The stop-on-first-provider-fault rule stopped the attempt rather than retrying or changing models.

Two Bash calls and one read completed; two find calls were errors/other. No native edit invocation, candidate file SHA-256 equaled the frozen baseline, no public testing success and no candidate external grade; the actual pristine baseline/reference verifications were performed above. The actual raw workspace manifest reached the model. Lean did not start because the Raw competence requirement failed. This is an interrupted agent trajectory with observed discovery, not evidence of model inability to edit if given capacity. We do not have sufficient model behavior to identify the two find call errors' detailed causes, because raw tool arguments/results and reasoning are intentionally not retained. Likewise the provider rejection does not establish an exact upstream quota threshold. No scored allocation or product conclusion.

## Independent audit and permanence

[Secretless audit 52000667604](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52000667604) independently downloads the original ZIPs via authenticated GitHub artifact API, strips authorization from the signed redirect, verifies ZIP byte length/SHA-256, compares identical start/outcome/qualification entries to the aggregate, verifies first three complete SSE replies and token sums, fourth rate fault, positive and negative controls, exact zero-price gate, empty candidate and absent Lean start. No provider requests. Collection request sealed stopped. The versioned [audit.json](results/audit.json) preserves sanitized per-request events, known usage and unknown count, gate, tool names/hashes/lengths, oracle metrics and immutable manifest; no raw prompt, private reasoning, raw tool body, credential, or candidate patch (no change). ZIPs remain independently retrievable until 2027-03-26T19:54:05Z, subject to authorized GitHub retention; exact ZIP byte replay cannot be promised after expiry, while versioned sanitized evidence/checksums persist.

| Original artifact | ID | ZIP SHA-256 |
| --- | ---: | --- |
| pi-intellect-qualification-52000161053 | 17932667178 | `a9231ec61112e0b42005fa155090325158807fb8c5df273f8aceacb7bb7c07d6` |
| pi-intellect-raw-outcome-52000161053 | 17932587455 | `a03533f70c1fdbdab8492182dfe9cacb41e1a8bb2c94a3bfd9a50bc655f9c062` |
| pi-intellect-final-52000161053 | 17932581764 | `40677d4c9fd36c7203d5d42d1c4ea2af062a4cce28e74778d75110caf35d1239` |
| pi-intellect-raw-start-52000161053 | 17931993445 | `efe9e1f018675dd0b30297fe8a7ffc8de9e4e0a4311f6da7998037d48091e2a1` |

## Next decision

Do not rerun the same slot or start a scored experiment. The newly demonstrated difference is a working, materially different Pi native harness and three accepted INTELLECT-4 requests, followed by objectively provider-level throttling; it is not a successful fix. This free route is technically plausible, but the advertised health and daily quota are insufficient evidence of sustainable agentic capacity. A future **new** independent pilot would require an objective route-level availability/rate-limit basis and a preregistered safe pacing budget; no retry loop, no switching accounts, no paid or fallback. A retry-after header is not a guarantee of a sustainable 24-call session, and using it to resume this already-started candidate would violate the sealed protocol. We cannot give a guaranteed productive free model configuration after the current evidence. Any further material alternative should be explicitly evaluated before spending quota, not another blind no-edit sequence. The paid recommendation is not authorized; there was no spend, no Mac use, no prior PR modification, production, merge or release.
