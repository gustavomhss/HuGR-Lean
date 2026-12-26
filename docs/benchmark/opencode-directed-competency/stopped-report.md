# Stopped independent directed OpenCode competency pilot (#321)

**Decision:** stop. One unscored Raw attempt, zero Lean attempts, zero scored slots. No reroll. This pilot does not establish relative engineering efficiency, accuracy, or cost for Raw, RTK, Lean CLI or MCP. In particular, no live Lean arm was reached; this is not a Lean information-loss result.

## Frozen configuration and independent qualification

The distinct change from #320 was the 4,096 completion-token cap, explicit early native edit instruction and deterministic native Bash deny-default policy (allow only the exact ordinary public test command). No forced tool choice. OpenCode 1.18.17 Build, Lean CLI 0.16.2, native SSE parser, Flint 1.1 free Recursive BF16 20261202, fixed route, original Actions secret, no paid or fallback. Caps: 24 physical POSTs, 180,000 known accumulated tokens checked **between** calls, 900s session, 300s transport deadline and 75s socket timeout. Authenticated quota gate required 60 before Raw, 36 before conditional Lean.

Real historical #271 mixed-failure TAP marginal savings defect: baseline `9cf600113cab9a8693077e5eb8a35202c3bd0716`, historical source-only reference `3e5c93bddbc405eab094830e57e8823b348a3308`. Only src/core/summarize.ts may change. The baseline passes 20/21 public tests and 70/78 independent hidden/regression tests; source-only reference passes 21/21 + 78/78 and typecheck. The oracle requires actual source change and an ordinary public test run, and evaluates the candidate in an independent pristine workspace. No reference patch, hidden tests or hidden outputs were provided to the live agent.

Secretless [offline qualification](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51994935822), frozen head `3c3f3a4365fefc873b172964cbae5cb74d8a0ddc`, used the real native OpenCode entry point. Both arms passed one native edit and one allowed Bash test, with three completed mock SSE exchanges each. The successful native test output reached the next model-bound request. Raw 4,746→4,746 bytes; Lean 4,746→472 bytes, a 90.05% reduction on this particular capture, with exact recall verified by matching full SHA-256. The negative native shell-write control was denied, yielded zero changed paths and zero completed Bash calls. This is deterministic tool/transport/oracle qualification, not inference-level performance.

## Actual live result

Live [run 51995462823](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51995462823), request-only head `e3162d668a5017bbad79f2b9a45f316acbbb2864`. Authenticated gate indicated 82 of 1,000 free daily requests remaining (918 used), Recursive BF16 exact zero-price, native auto tools and 100% recent 5/30-minute uptime. The request was admitted. The run recorded the following:

| Metric | Raw |
| --- | ---: |
| Physical outbound POSTs | 12 |
| Verified terminal SSE responses with usage | 12 |
| HTTP 200 / tool_calls finish | 12 |
| Prompt tokens | 201,053 |
| Completion tokens | 2,585 |
| Total reported tokens | 203,638 |
| Reported cost / unknown-usage requests | $0 / 0 |
| Session seconds / summed provider seconds | 152.001 / 133.253 |
| Completed glob / grep / read | 4 / 3 / 6 |
| Completed Bash / denied-or-other Bash | 0 / 1 |
| Native edits / changed paths | 0 / 0 |
| Successful public test reaches agent | false |
| Scope / independent qualification pass | false / false |

No stream timeout, no incomplete response, no provider error. Every returned completion was below 4,096 tokens (maximum 884 reported). The first response proposed a Bash call; the native exact-command policy did not permit it. The model continued with its native discovery tools, but never produced an edit call. There were 170,056 cumulative tokens before the twelfth call and 203,638 after it. The gateway then refused another local request with `budget_or_prior_error`, used=12. The frozen cap is checked between calls and is not a strict upper bound on realized cumulative tokens; the final admitted response overshot 180,000 by 23,638. This is not a provider quota error or a twelfth-call timeout. The candidate was empty, so it did not satisfy the required edit/test qualification; the hidden oracle was not run against a nonexistent fix. The pristine baseline and source-only reference were independently tested above. Lean was **not** started because Raw failed the prerequisite.

The raw outcome's reported total is the sum of all 12 confirmed physical generations. No discarded failed attempts or hidden cost assumptions. Provider-reported $0 is not a statement that GitHub runner time has zero economic cost. No inference occurred in the offline controls or audit.

## Independent audit and evidence

[Secretless audit run 51996406148](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51996406148) downloads the exact four immutable ZIP artifacts, validates their SHA-256 and byte size, compares start/outcome/qualification copies with the final package, confirms no live Lean start, verifies the chronological 12 physical POSTs and terminal SSE replies/known usage, original gate, original baseline/reference, native positive/negative controls, outcome and budget refusal. It has read-only contents/actions permissions and does not receive the OpenRouter secret.

The versioned [audit.json](results/audit.json) contains the sanitized complete provider-call measurements, tool names, model-bound content lengths and hashes, gate, qualification, results and artifact manifest. It excludes raw prompts, tool output bodies, credentials and private reasoning. The four artifact byte-level proofs remain separately replayable through GitHub Actions until expiry (2027-03-26T19:14:30Z), subject to GitHub retention and authorized access; the versioned report, sanitized independent audit and their checksums persist in the draft branch after that. In particular, revalidation of original ZIP bytes cannot be promised after retention expiry. The campaign's collection request is sealed stopped; no inference on this audit or delivery.

| Original artifact | ID | SHA-256 (ZIP) |
| --- | ---: | --- |
| directed-competency-raw-outcome-51995462823 | 17931090907 | `eef2efd1599b4b5295bc890f499cb5cdbc92b1a70ba5ecb7d4195b67ff137bf6` |
| directed-competency-final-51995462823 | 17930937152 | `9e5e714bb04f169a10d4983ca57fe0b0c67d02deb2ffae1bf0210e0693f91319` |
| directed-competency-raw-start-51995462823 | 17930886961 | `10beac8a2f3b2ac37601f8e92bb21a36305095e7024745df51cf297c09e0758f` |
| directed-competency-qualification-51995462823 | 17930856162 | `dc8687366c296c594ee25e7a37b3318e069b6473268966176162757590eba640` |

## Technical conclusion and next decision (prospective only)

#315 could not get its agent to edit; #316/#319 were provider throttles before a response; #317/#318 encountered a transport timeout; #320 repaired the streaming transport but exposed a long active generation and no edits; this independently changed #321 configuration returned twelve complete valid replies with a smaller response cap and native edit/test controls proved operable, yet made no edit and completed no public test. The final blocker in this configuration is the observed model/harness/task behavior within the frozen budget; the Bash policy may have influenced the behavior, and these heterogeneous pilots do not isolate model, harness, task, permissions or provider individually. We cannot extrapolate to all free models. It is not useful to continue repeating similar no-edit free pilots or to start a comparison with a zero-solution denominator.

Recommended materially different candidate, **only after owner explicitly approves paid use**: keep the qualified native OpenCode/SSE harness and use DeepSeek V4.1 Flash 1214 (`deepseek/deepseek-v4.1-flash-1214`) on a uniquely identified standard Fireworks endpoint, no fallback or Spot routing, no new account or raw credential. The [publisher's December 14 2026 documentation](https://api-docs.deepseek.com/updates/) explicitly describes coding-agent evaluation in Claude Code; [OpenRouter's current provider listing](https://openrouter.ai/deepseek/deepseek-v4.1-flash-1214) showed standard Fireworks at $0.15/M input, $0.60/M output and 99.90% uptime when checked. This is a credible candidate, not a claimed repair or verified personal credit balance.

Proposed separate non-scored pilot: one genuinely new holdout, one Raw attempt; only a real nonempty allowed edit, an actual normal public test passing, and independent pristine hidden/regression oracle pass permit one conditional Lean attempt. Requalify exact provider/model/permissions and native SSE, with explicit physical request and upper-bound cost checks; verify existing authorized key balance and route in a no-inference gate before any start. No top-up, other model/provider, paid fallback, or scored slots. At a hypothetical hard bound of 24 physical calls per session × two sessions, 65,536 billed input and 8,192 billed output per call, advertised price gives $0.7077888 total before any extra charges. Enforce a conservative $1 all-in budget including uncertainty and reserve before each POST, with exact endpoint price, guaranteed billable-token upper bounds and no extras, or stop rather than promise an unprovable ceiling. Actual usage and charges must be accounted, including failures. No expenditure or paid inference is authorized by this document.

A separately authorized existing OpenCode/Codex subscription session might avoid marginal API spend, but its plan/availability, correct native context-layer hooks and execution environment would need independent verification. Do not move personal login/session tokens to Actions; do not assume an included Team subscription or switch to Mac without authorization.

No further inference was started. Prior #311–320, production, merge, release and published packages remain untouched.
