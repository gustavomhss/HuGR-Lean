# OpenCode competency pilot — stopped before a model could attempt a repair

**Result: transport-qualified; no real repair attempt completed. No product comparison or scored allocation.** [Draft #316](https://github.com/gustavomhss/HuGR-Lean/pull/316) is independent of frozen #311–315. Source/product, releases, deployments and previous drafts unchanged. The live request is stopped, not eligible for automatic retry.

## What is proven

The historical public #164 read-report cap bug has a genuine discriminating test oracle: original snapshot **12/13 public, 2/12 hidden** (11 failures); historical source-only read-cap reference **13/13 public, 12/12 hidden**, typecheck passed. The candidate source would be independently reinserted into pristine base in an offline grader. The source fix is not given to the agent. Neither model nor output text is graded on an answer tool.

Pinned **OpenCode 1.18.17 Build** (the Lean repository's supported real host qualification, not unverified V2), published **Lean CLI 0.16.2**, isolated sandbox with no external egress, upstream secret only in the trusted gateway. Deterministic mock sent actual `edit` and `bash` calls; both native tools completed exactly once per arm and the independent public test output reached the next model request with matching digest.

| Secretless control (same successful public command) | Original bytes | Shown bytes | Verified full recall |
|---|---:|---:|---|
| Raw | 3,084 | 3,084 | Not applicable |
| Lean CLI | 3,084 | 186 | Yes, identical original bytes and model-bound receipt |

That is a **93.97% reduction in one actual tool result**, including the recovery footer. It establishes that the new OpenCode integration really executes tools and delivers reduced output, not that any AI engineer is more efficient. No external model inference was used in these controls.

Qualification [51970764696](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51970764696), live-run repeated qualification [51971229497](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51971229497). Earlier failed secretless preflights [51966862758](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51966862758), [51967153732](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51967153732), [51967523475](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51967523475), [51968136776](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51968136776), [51968862338](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51968862338), [51969440387](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51969440387), [51970061294](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51970061294) remain retained. They exposed read-only TSX temp storage, insufficiently discriminating initial fixture, local gateway bootstrap/stream/shutdown and unprivileged receipt-directory ownership. In particular the actual socket-close cause was `PermissionError` writing the gateway receipt, fixed by explicit UID ownership without giving privileges or egress to the agent. These were infrastructure qualification, not scored observations.

## Real attempt and stop

Authenticated gate at 15:57 UTC 26 Dec: **102 of 1,000 daily free requests remaining**, exact `z-ai/glm-5.3:free`, Decart FP4 endpoint `z-ai/glm-5.3-20260816:free`, prompt/completion prices $0, reported 100% uptime over 5 min, 30 min, and 24h, required tooling supported. The single Raw start was durably uploaded before any inference. On its first physical POST the **identified Decart provider** returned **HTTP 429, upstream rate limit, Retry-After 5s**, measured response 473ms. Account quota had been ample, so this was not exhaustion of the account's daily limit. No model completion or usage returned. Five SDK retry attempts were refused inside the trusted gateway; **no additional upstream inference**. No fallback, other secret, paid route, repeat or hidden retry.

| Live pilot | Started | Physical POSTs | Model replies | Native edits | Repair |
|---|---|---:|---:|---:|---|
| Raw | Yes | 1 | 0 | 0 | Not evaluated; upstream refused |
| Lean CLI | No | 0 | 0 | 0 | Not evaluated; conditional stop |

Known reported tokens/cost: zero received completions and zero known tokens/cost; usage for the one failed POST unknown, not imputed as zero. Gate independently confirmed $0 route and enforced max price zero. No repair or quality comparison can be claimed. Inference call limit was 24 per attempt, but the first provider error correctly stopped subsequent actual POSTs. The provider is the material blocker; GLM's coding capability remains unmeasured, not disproven. 

## Decisions

Keep #315's stopped benchmark intact. This pilot establishes an externally verified *instrument* for ordinary engineering, not model competence. Do not automatically retry Decart or launch a scored block. If the owner authorizes a separate bounded attempt, the natural candidate is the same NVIDIA Lightning route whose actual inference previously succeeded, on now-verified native OpenCode Build rather than the custom #315 tool harness; hold task/oracle fixed, open new independent request and stop on genuine repair failure. A stronger free model is also possible only when its route is authenticated, reliable and separately authorized. Model change does not create more account quota. No conclusion about Raw/RTK/Lean CLI/Lean MCP task efficiency is warranted.

## Evidence and reproduction

The live collection [51971229497](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51971229497) at frozen head `3df7fd4dc8a85a04890d47a778443158e3c9cb0a` has four sanitized artifacts (IDs, byte sizes, SHA-256 digests and expiry in [audit.json](results/audit.json)). Independent secretless audit [51971868925](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51971868925) verified all original ZIP bytes and compared start, outcome and qualification copies exactly. Audit artifact [17920813402](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51971868925/artifacts/17920813402), SHA-256 `78e9a919349c80d3a7b5dad8730aec3f34cafce48d6d84c4e7e9cec3a6ebb5c4`. The original Actions artifacts expire March 2027; the audit JSON and this report remain versioned. Raw prompts, private reasoning, raw provider error bodies, credentials and session databases are not retained. No candidate patch was produced. The qualification protocol and reproducer/controller remain versioned; live mode explicitly stopped. The audit is reproducible without inference while artifacts exist. No merge, release, publication or production change.

Prior heads checked unchanged: #311 `9fa34a154b4771bcae4b0a8bbd0059212778d180`, #312 `85f84d2b37ac727b5ae1c227aff041800da0fd27`, #313 `3f72410e87924a5fd52792fc84cbce2d9a616cd1`, #314 `c7f66a5d2496427d72bbd810d4a25fc6f336fb60`, #315 `aa0fd1d5789b13bd69e9d3fe8ab9bb36033fed09`.
