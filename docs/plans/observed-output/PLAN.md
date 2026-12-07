# Observed-output expansion

Status: planning specification. Readiness is recorded in the [review record](REVIEW.md). No feature implementation or release is authorized by this document.

Owner: Gustavo / HuGR-Lean. Planning base: `delivery/github-ready` at `29b7d343b2a5c68e615390ca90186220becadd2c`.
Planning branch: `codex/lean-distributed-plan`. Date: 2026-12-05.

## 1. Outcome and scope

Help an engineer investigate repeated results from several sources without losing the one difference, occurrence or missing response that changes the diagnosis. Cover three families: Kafka queries, bounded event observations, and explicitly related operation results. Keep one local TypeScript package, deterministic processing and the existing ways of using Lean.

The demonstration question is: **where was an event observed, which records differ, and which part of the investigation still has no conclusion?** A fresh reader must answer from the compact result alone. Payload sharing may reduce repetition; it must not remove occurrences or invent relationships.

This is a product hypothesis, not a claim of an uncontested market. Existing tools already provide Kafka coverage metadata, browser diffs and efficient tool composition. The experiment must show additional value over a competent existing workflow; see section 8.

### Included in this campaign

- One producer-supplied Kafka multi-source result. A finite single-source table is an optional entry pilot; it does not fulfill the distributed objective.
- One bounded CDP/event-result format, observed across successive windows of a live producer. CDP, WebSocket and SSE receive separate coverage statuses; additional formats enter only if the same work package meets its gates without a new capture subsystem.
- One existing batch format with explicit operation IDs and relationships, such as a read/write/read receipt sequence.
- A shared internal helper only where two implemented formats actually need it; preservation proofs and native qualification for each admitted route.

### Excluded

Kernel/eBPF collection; proxying application traffic; a broker, daemon, query engine or new package; retries, fan-out or transaction orchestration; schema inference; causal inference; a persistent graph; cross-conversation dictionaries; raw-store redesign; arbitrary log deduplication; replacing the user's tools; changing producer arguments/reporters; extra model calls in Lean.

No implementation belongs to this planning change. Future feature PRs stop for review before merge or publication.

## 2. Contracts that stay true

1. **Execution:** the caller's operation runs once, with its original command/argv or protocol method/parameters. Preserve cwd, relevant environment, descriptors, exit status and signals. Capture decline must preserve execution too. Lean never performs an additional read or write.
2. **Admission:** validate producer identity, the entire supported grammar and the observation boundary. Keep current conservative rejection rules for nonzero/error, malformed, truncated and ambiguous observations. Decline unknown formats in the new reducer without widening existing routing; a valid JSON block can still receive existing generic lossless processing. A nested operation failure does not authorize changing an otherwise rejected packet.
3. **Evidence:** keep all admitted fields, their presence/absence, every occurrence, explicit identities and relationships. Equal payloads at different offsets/IDs remain different occurrences. Preserve observed order; do not manufacture global or causal order between sources.
4. **Coverage:** observation ended, coverage complete and operation succeeded are separate facts. Only reproduce coverage and expected-source membership supplied by the producer. Unknown stays unknown; silence is not an empty successful response. A bootstrap address is a connection label, not a proven Kafka cluster ID.
5. **Self-contained output:** any dictionary accompanies the same result. No reference depends on an earlier tool call or raw recovery to make the current result interpretable. No merging across independent tool calls or MCP text blocks in this campaign.
6. **Bounded and smaller:** retain existing input limits (default 4 MiB, configured maximum 16 MiB). Accept a replacement only when its complete UTF-8 representation is smaller. No silent dropping, sampling, hidden payload or unbounded buffering. UTF-16 spans and UTF-8 size metrics retain their existing meanings.

For JSON, preserve lexical values, array/member order and the distinction between absent, null and empty; decline ambiguous duplicate keys unless an existing proved representation already preserves them. For tables, preserve each displayed cell and row, including empty cells. Only explicitly permitted presentation changes may differ. Original strings/binary encodings are not silently normalized.

A complete successful outer result may describe an incomplete search scope only when its recognized producer schema says so. The inner state remains explicit. This does not turn a truncated transport, failed command or `isError` packet into an eligible success.

Qualification configurations are explicit: shell activation proof uses `hugr-lean on` and the harness's built-in shell **without the Lean plugin**, so it cannot hide a second transform. MCP proof uses the existing plugin with `mode: "lossless"`, `automatic: true`, `raw: false`, and records all other output processors. OpenCode's default summarize mode has a separate lossy contract; any default-mode measurement is labeled separately and cannot establish this campaign's preservation claim.

## 3. Small design, existing boundaries

The implementation has three steps: admit an existing result, factor exact repetition where useful, validate and emit a smaller result or return the original. Keep parsing and formatting pure; the existing host/CLI owns I/O.

The information needed internally is limited to known origin, observation boundary, ordered occurrences, exact fields and declared relationships. These are requirements, not a new public API or mandatory universal intermediate representation. Do not add an abstraction before two formats use it.

Use the existing span renderer when it can express the result. Its monotonic spans cannot express every dictionary layout. Where necessary, follow the project's existing structured-renderer pattern with an independent reconstruction oracle; do not weaken `Profile`, its required spans or the global admission guards. The current Turbo-specific path is prior art, not permission to bypass preservation checks.

Keep the visible notation small: a local shared-fields block and occurrence rows, with differences present inline. Escaping and references must be unambiguous. Count notation and instructions in the model's token cost. Unrepeated/high-entropy results may remain unchanged.

### Native routes to qualify before writing reducers

| Family | First candidate | Existing entry point | Explicit limitation |
| --- | --- | --- | --- |
| Kafka | Optional native `kafka-consumer-groups.sh --bootstrap-server … --describe --group …` pilot; distributed candidate: an already-grouped `kafka-mcp` result | Potential captured-shell path for a new profile; existing OpenCode MCP hook for an already configured server | Kafka has no direct global/foreground registration at the planning base. A new profile alone does not establish normal-terminal support. Distributed coverage needs a real multi-source envelope. |
| Events | A real browser tool's bounded CDP/network event result; prioritize WebSocket observations if the available tool exposes them | Existing OpenCode MCP text-result hook, before host clipping | Existing `auto-cdp` handles AX node arrays; it does not prove live protocol interception. Direct sockets and infinite streams are not covered by the shell activation. |
| Multi-hop | A real existing tool's batch result containing operation IDs, responses and explicit relationships | The existing result hook for that tool, as one eligible result/block | Independent calls, invented wrapper receipts and synthetic-only producers do not qualify this feature. A raw `structuredContent` field alone is not a mutable text route. |

The campaign adds no harness-specific adapter and no per-call Lean prefix. Reuse an already supported integration. `hugr-lean on` qualifies shell routes only; the existing OpenCode plugin requires its own existing setup. Do not advertise one global activation for MCP unless a native proof actually establishes it without expanding this scope. Machine-consumed pipes, files, redirections and application protocol data retain native behavior.

For the optional Kafka CLI pilot, W0 records **captured harness shell** and **ordinary foreground terminal** as separate route decisions. It names the existing collector and any required program registration/admission changes. The integrator may add narrow command-specific bindings to existing machinery in W1; a new collector, weakened descriptor guard or harness-only proof cannot satisfy the combined terminal/harness gate.

## 4. Work packages and tasks

Five work packages, one owner each, one reviewable PR per package where practical. A failed feasibility decision is a completed investigation, not an implemented feature.

| WP | Tasks | Deliverable / exit | Depends on |
| --- | --- | --- | --- |
| **W0 — qualify inputs** | 0.1 Reconcile HEAD and read module rules. 0.2 Obtain one real capture per candidate, pin producer/host versions, configuration and native route. 0.3 Freeze corpus, question/answer oracle, bounded trial matrix and baseline commands. 0.4 Write a go/hold decision per objective and assign owners/files. | Small `EVIDENCE.md` manifest with capture hashes, formats, boundaries, expected invariants and decisions. No speculative production API. | None |
| **W1 — Kafka** | 1.1 Qualify a producer-supplied multi-source result; optionally start with the finite-table pilot. 1.2 Preserve/factor its records. 1.3 Add independent preservation and mutation tests. 1.4 Integrator adds only needed existing-route bindings; prove the exact native route. For the CLI pilot, prove terminal + harness, one activation and off. | Separate outcomes: **single-source pilot** and **distributed slice**. Only a real grouped result with at least two identified sources and preserved per-source records/coverage can fulfill the distributed objective. | W0 for Kafka |
| **W2 — bounded events** | 2.1 Admit one producer and event family. 2.2 Compact a complete bounded result. 2.3 Check lifecycle, ordering, repeated identities and incomplete-scope controls. 2.4 Prove the real native result hook. | Qualified event-result reducer. Additional WS/SSE formats are optional extensions inside the same gates, never implied by CDP support. | W0 for events |
| **W3 — related results** | 3.1 Admit one real batch format. 3.2 Preserve operations and explicit references. 3.3 Test equal payloads on unrelated chains, unresolved links and conflicts. 3.4 Prove no additional execution. | Qualified reducer for one declared batch schema, with every occurrence and relation reconstructible. | W0 for multi-hop |
| **W4 — decide and deliver** | 4.1 Run the common evaluation. 4.2 Review unknown/failure/native boundaries. 4.3 Update coverage, limitations and module documents. 4.4 Pack the exact candidate, verify CI and native evidence, request lead review. | Evidence-backed feature status and final candidate SHA. No merge or release in this campaign without separate approval. | All admitted W1–W3 slices |

W0's three read-only capture investigations can run in parallel. After its decisions, W1–W3 can use separate worktrees and non-overlapping format/test files. One integrator owns routing and any shared helper. Extract the helper after the second real use, not before. Avoid simultaneous edits to core admission or host capture.

Before implementation, W0 names each owner and the integrator, freezes assigned format/test paths, and lists required registry, host or CLI changes as integrator dependencies. Identify the distributed source unit (cluster, instance or partition) in every claim; partition coverage does not establish multiple-cluster coverage. A metadata-only comparison cannot establish message-delivery coverage.

Each W0 family gets one primary and one alternative producer investigation. If neither supplies the required native boundary and metadata, mark that objective **hold** with the exact missing capability; do not build a collector to rescue it. Continue independent qualified families. The final report lists the distributed objective, finite pilot and each event protocol separately as qualified, held, rejected or deferred. A pilot-only or partial result is never called all-three delivery.

## 5. Minimal corpus and acceptance

Use disposable local services and non-sensitive data. Capture real producer output; controlled injected scenarios are valid, but hand-authored fixtures alone cannot establish native support. Reuse captures for deterministic comparisons; replay is separate from native end-to-end qualification.

| Family | Three required scenarios | Required answer / preservation |
| --- | --- | --- |
| Kafka | Repeated rows with one differing value; equal payload/row content with distinct identities; a missing source or limited query scope | Identify the difference and its source; preserve occurrences and every displayed field; do not infer coverage or loss from offset gaps. |
| Events | Repetition with a transient error and recovery; lifecycle/reference change with unexpected observed order; a bounded result with interrupted observation | Keep the transient event and all received events; retain session/target/request identity where provided; distinguish a closed window from a completed request. |
| Multi-hop | Declared read/write/read results with different versions; partial fan-out result; equal payloads on unrelated chains or unresolved/conflicting IDs | Preserve each response and attempt; retain only declared relationships; keep missing and unresolved results visible or decline the packet. |

Add shared controls for unknown records, native failure, outer truncation, malformed data, limits, Unicode/chunk boundaries, redirected/machine output and an unchanged/no-gain input. Test only controls applicable to the actual route. If a later SSE/WS parser accepts transport chunks, add fragmented UTF-8, protocol message boundaries and an unfinished tail before admitting that route.

### Preservation gate — mandatory for every accepted reduction

- Independently reconstruct the full admitted logical record sequence and compare fields/lexemes, identity, multiplicity, order and explicit relationships. A hash of the saved original or the parser's own `required` list alone is insufficient.
- Mutate a load-bearing value/origin/identity/order/coverage check, observe the relevant test fail, restore the exact source, rerun green. Do not merely mutate expected snapshots.
- Compare observations wholly rejected by the existing conservative route byte-for-byte, stdout/stderr/status separately for shell paths. A format-local decline must retain the existing pipeline's behavior, including eligible generic JSON reduction; compare it to current Lean instead of falsely requiring byte equality. Count original operations, including failures and capture decline.
- For MCP, keep non-text blocks, annotations, metadata, `structuredContent` and tool arguments intact. Respect aggregate limits and the existing post-save live-packet revalidation.

### Utility gate — fixed before implementation

For each admitted family, W0 freezes its three scenarios above plus one no-gain/passthrough control: **four model cases per family**, each with an independent question/answer. Held families do not receive invented synthetic substitutes. Keep exhaustive malformed/error/boundary controls in deterministic tests, not extra model sessions.

Freeze at most three conditions: proposed Lean, the strongest applicable current/native lossless baseline, and one existing workflow if materially different. Distinguish native and current Lean only where their outputs differ; choose and explain the relevant baseline before implementation. Use two fresh sessions per case/condition, varied order, the same pinned model/harness/tokenizer and prompts. Maximum first-round workload: **24 sessions per family, 72 for all three**. Each session gets at most two follow-up tool calls and five minutes; hitting a cap counts as unsuccessful, never silently excluded. W0 records exact conditions and the corpus hash. One revision may rerun only the failed families' frozen matrices once. This is a bounded diagnostic experiment, not an adoption study.

For promotion: every critical completeness/identity/relationship question must be answered correctly in both proposed-view trials; an unanswered critical question or exhausted session blocks promotion. Overall correct-answer rate and follow-up count must be no worse than the best comparable baseline. **Each promoted family independently** must reduce total model-visible tokens across its own fixed corpus by at least **20%**, including metadata, instructions, follow-ups and the declared no-gain control. The aggregate is supplementary only. This is an experimental go/no-go target, not a measured claim or a universal compression guarantee. Missing the target holds/rejects that family without blocking other qualified families.

If a baseline changes operations or available evidence, publish it as a separate task-level comparison within the fixed trial budget instead of pretending it is the same replay. That comparison still governs product promotion: record the incremental benefit in total investigation cost or recurring manual work at the required evidence quality. If an existing workflow is better and Lean adds no demonstrated benefit, hold/reject the slice despite a successful replay. An unavailable relevant competitor leaves differentiation unverified and permits only an experimental status, not a competitive validation claim. Stop after the allowed revision instead of growing the architecture.

### Resource and native gate

Start with finite result processing. On the pinned Linux benchmark host, measure 30 warmed runs plus cold-start overhead: incremental p95 filter time <=250 ms at 4 MiB and incremental peak RSS <=64 MiB. Record host and input shapes. At 16 MiB configured input, permit at most 4x those budgets; larger input stays exact. These are initial acceptance budgets, not current measurements.

W0 fixes the measurement method: paired runs of the same built runner/input with the new reducer enabled versus disabled, measuring additional filter time and peak process RSS. Include repetitive and high-cardinality/no-gain shapes at the supported limits and retain existing format-local parser limits. Report cold start separately from the warmed acceptance budget; it does not silently change that budget.

No infinite socket reader or new streaming queue is included. The existing producer owns window creation and framing; Lean handles each returned window independently. Qualification requires multiple windows while the producer remains live and a new consumer context between windows. Backpressure and losses at a producer remain producer facts; do not claim Lean prevented upstream loss. If native interception requires new buffering, stop that route at W0 and document the missing boundary.

For each promoted route, install the built tarball in an isolated environment and capture original bytes, reduced bytes and actual model-visible bytes, plus argv/parameters and execution counts. Shell routes repeat the same literal command in a normal terminal and the harness's built-in shell after one activation, without a prefix or added adapter, and include `off`. MCP evidence qualifies only its stated host/version/integration. Mock hooks and post-hoc files do not substitute for this proof.

## 6. Evidence, PRs and completion

Keep the plan and [review record](REVIEW.md) together. Future W0 adds one evidence manifest here; raw fixtures use existing `fixtures/` conventions, hashes and `SOURCES.md`. Record donor repository, exact commit/path, license and modifications before copying. Large native logs belong in CI artifacts with a tracked manifest, not duplicate prose reports.

Each implementation PR names its format, native route, accepted/declined cases, exact base/head, preservation tests and observed gain. Run `npm run structure`, `npm run typecheck`, focused tests and build/package smoke; use the repository CI with workflow ref and `candidate_sha` pinned to the same final head. Any later change invalidates earlier head-specific evidence until rerun. Keep Linux as the new proof target; do not add new platform runners for this expansion.

The campaign investigation is closed when every objective has an explicit outcome. **All-three feature delivery** additionally requires a qualified Kafka distributed slice (not merely its table pilot), a qualified bounded live-event family and a qualified explicit multi-hop batch format. Every promoted slice passes its own gates and has documentation matching native evidence plus an independently reviewed candidate. Wholly rejected conservative observations stay exact; format-local declines retain existing fallback behavior. Held/rejected/deferred capabilities remain visibly unimplemented. No automatic merge or publication.

**Next execution action, after this plan is approved:** W0. Freeze real inputs and qualification decisions before adding a reducer or shared type. Planning approval is not evidence that the three native routes already work.

## 7. Risks with bounded responses

| Risk | Response |
| --- | --- |
| The desired data never reaches a writable Lean result boundary | W0 holds the route after two producer checks; no new instrumentation project. |
| Dictionaries cost more tokens or obscure the one difference | Include full notation and follow-ups; keep differences inline; use the original when larger; apply the utility gate. |
| A generic schema becomes a framework | Keep format-local code; share only after two real consumers; no public API or new dependencies by default. |
| Coverage metadata is missing or contradictory | Preserve unknown or decline. Never infer completeness from EOF, silence or offset arithmetic. |
| The feature already exists in a better workflow | Compare the workflow on the same question; stop a slice that cannot show incremental value. |

## 8. References and competitive baseline

These sources justify constraints and comparisons, not a claim of market validation. Inspected 2026-12-05; pin versions again in W0 when executing a competitor.

- [Lean conservative contract](../../../PLAN.md), [types](../../../src/core/types.ts), [automatic MCP boundary](../../../src/opencode/automatic-mcp.ts), [CLI activation](../../../src/cli/MANUAL.md), [output quality evaluation](../../OUTPUT-QUALITY.md). Existing `auto-cdp` and structured-events coverage must be checked before adding overlapping code.
- [Kafka MCP README at `0988c0c`](https://github.com/denizgursoy/kafka-mcp/blob/0988c0c220d909d40643632ef875c4a568a0f089/README.md): bounded search, examined ranges, completion/stop reasons and multi-cluster tools are existing competition. Compare the relevant native tool before writing a replacement view.
- [Scalebrowser MCP](https://scalebrowser.net/docs/agents/mcp-server): snapshot diffs, epochs and stale-reference handling already exist. Its DOM-oriented scope is an adjacent baseline, not proof that its output is equivalent to an event capture.
- [Code execution with MCP](https://www.anthropic.com/research/code-execution-with-mcp): processing intermediate tool results outside model context already addresses part of the multi-hop cost. Compare an existing executable workflow, not only a verbose raw dump.
- [Chrome DevTools MCP WebSocket request #1172](https://github.com/ChromeDevTools/chrome-devtools-mcp/issues/1172): a real inspection request with a fork implementation discussed. Neither the request nor this plan establishes an uncontested opportunity.
- [CDP Network](https://chromedevtools.github.io/devtools-protocol/tot/Network/), [CDP Tracing](https://chromedevtools.github.io/devtools-protocol/tot/Tracing/), [WHATWG SSE](https://html.spec.whatwg.org/multipage/server-sent-events.html): event ordering, reported loss and message boundaries must follow the specific pinned producer/protocol. Do not treat transport chunks as complete messages.
