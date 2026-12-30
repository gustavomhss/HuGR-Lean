# Frozen investigation protocol

## Question and scope

How much cumulative context, time and work does an agent need to reach a correct decision, including later questions? This is a decision study on recorded command output. It does not test automatic shell activation, editing a repository or billing savings. Keep any live-host validation in its own table.

Use the [pack builder](pack.py) as the sole source of prompts, job ordering, exact typed answers and assignments. Pin its commit and the generated manifest digest before a provider call. Reject a changed manifest, source status, argument list or report. Build once on the study runner. Preserve original stdout as one recorded stream. No hidden answer fields, tool marks or controller paths in model inputs.

| ID | Evidence | Investigation |
|---|---|---|
| gate | Repository core suite | Make an all-pass release decision |
| coverage | Repository boundaries suite | Count, then confirm a particular passing check and time |
| failure | Go fixture run | Locate one failure, then recover Unicode context |
| cluster | Controlled Node execution | Group 100 failing invoices by distinct application errors |
| cascade | Controlled Node execution | Trace 12 downstream failures to a missing file |
| regression | Published and candidate CLI checks | Identify the failure, inspect the assertion, verify the fix |
| slowest | Two repository suites | Rank individual tests across jobs, then name number three |
| audit | Cargo and Go fixture runs | Catch a warning despite a zero exit, then check the skipped test |
| large | Separate controlled stress cohort | Gate 10,000 passing tests, then find one test number |

The four repository decisions reuse [real reports](../agent-tasks/repository/README.md). The two utility decisions use recorded [Go](../../../fixtures/utility/go/SOURCES.md) and [Cargo](../../../fixtures/utility/cargo/SOURCES.md) fixture runs. The remaining jobs execute [controlled Node tests](workload.cjs). Report these strata separately. The slowest task measures the ability to retrieve recorded timings, not reproducible performance regressions.

## Four matched arms

1. Raw receives the original stream.
2. RTK 1.4.0 receives both streams of the real wrapper. Use `rtk test node …`, `rtk test go …` and `rtk cargo test …` with the approved emitter from [preflight.py](preflight.py). Preserve hints. Expose native recall, including list, full, grep and line windows. Never invent a recovery ID. Specialized `rtk go test` requests JSON, so a plain text emitter would be invalid. Do not use that route here. A live Go JSON run is a separate experiment.
3. Lean 0.16.2 CLI receives `filter --receipt --complete` output plus the actual receipt on stderr. Expose native recall selectors and full recall.
4. Lean MCP receives exactly the same initial presentation policy as CLI, including the receipt. Add a real stdio session, initialize, tools/list, tools/call and the advertised lean_recall schema, preserving pagination and continuation state. Keep CLI available. This measures incremental MCP availability. Log which interface was actually chosen.

All arms receive the same job names, source status, recorded command and phase text. Expose the same general tools for opening another job, rerunning, reading original lines and literal search of an explicitly retained report. Keep those artifacts equally available in every arm and report every read. No automatic searches, routing by task, injected suggestions or instructions to use recall. Do not expose a shell to model-generated arguments. Validate allowed job IDs, receipt ownership, selector types and limits. Use argument vectors and never execute log text. Logs are untrusted.

Use a fresh process environment, empty storage and new conversation per trial. Deliver the first job observation with phase one. Do not prefetch other jobs. Release the next question only after a final answer for the previous step. Preserve conversation history and tool calls across phases. No intermediate feedback. Determine observed jobs from actual events. Save evidence references and independently check that the reported facts were visible before each answer. A guessed answer without evidence fails, even if judge() passes.

## Controls and accounting

- Four repetitions per task with a balanced four-order rotation. 128 main trials plus 16 stress trials. Use schedule.json and stress.json exactly. All 144 assignments must be accounted for. Never pool the stress cohort with the main study.
- First candidate is the [historical free route](../agent-tasks/selective/protocol.md), nvidia/nemotron-3-ultra-550b-a55b:free on Nvidia. Verify current availability, tool support, free pricing and context before collection. If unavailable stop before scored requests. No paid fallback or provider switching. Use an approved isolated runner, no credentials in the checkout, prompts, logs, artifacts or child environment. Never send private data.
- Temperature 0. Same model revision, provider and schema policy. At most 10 generations and 12 tool calls across the entire trial, 4,096 completion tokens per generation, 90 seconds per request. Maximum 1,440 scored requests. Pace at least four seconds between requests. Run sequentially. A ceiling is not permission to change quotas or incur cost. On provider errors save the interruption and pause. Never repeat a started trial. Resume only untouched assignments.
- Common observation cap of 16,384 UTF-8 bytes per result, including explicit truncation marker with job, original size and visible offset. Split only at code point boundaries. Retain the entire backing result with identical pagination access for all arms. Keep exit status and receipts visible in a separate envelope. Record pre-cap and delivered bytes, whether truncated and all later pages. Do not silently drop history. On context overflow record incomplete. This cap is a harness behavior, not a product saving.
- Use a controller-only answer tool accepting one JSON object per phase. No answers embedded in schemas. Run judge(task, answers, observed) and independent evidence validation after completion. Keep invalid answers, failed recovery, bypasses and timeouts visible. Separate harness faults and provider interruptions from model mistakes. A broken adapter blocks scoring for the matched block.
- Per generation record trial ID, request ID, model, provider, prompt and completion usage, cached/reasoning token subsets if present, stop reason, elapsed time, request and response hashes. Include instructions, schemas, actual receipts, repeated context, calls and follow-ups. Never double count cached or reasoning tokens. Missing usage means unknown, never zero. Track tool route, exact request, result hash, source and wrapper status, wall time, reads, pages, reruns and cumulative prompt growth at each phase. Split provider wait, tool time and deliberate pacing. Report observed cost only.
- Publish exact task and phase correctness over all scheduled attempts with completion coverage. For economics show all observed spend, then matched correct four-arm blocks separately, with counts, median and paired differences. Include first response vs cumulative context, failures and examples where each arm lost. Distinguish access to recovery from actual use. No population or universal savings claim from these captures.

## Dot's acceptance gate

Implement the controller and transport in scripts/agent-tasks/progressive/ before collection. Keep the offline workflow free of credentials and model calls. Verify protocol replay with a scripted fake provider, continuation, truncation, bad answers, missing usage, forbidden jobs, missing and forged receipts, duplicate attempts, wrong model and interrupted collection. Prove full recovery independently of scored trials. Freeze driver SHA and pack before model access. Do not expose the answer key or the repo to the worker. No shell activation or product changes.

Deliver a reviewable PR update with exact source, runner, hashes, commands, CI URL, all assignments and sanitized machine-readable receipts, matched table and limitations. Keep original evidence intact. If any gate cannot be met, identify the exact blocker and remaining work. Stop for review.
