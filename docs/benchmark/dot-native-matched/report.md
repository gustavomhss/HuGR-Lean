# Native Dot matched real engineering: one-block audited result

**3/4 externally complete repairs.** This is one genuine task and one matched block, not a general product benchmark. Fresh native Dot Astra (requested gpt-6.2-astra, high, fork:none), same task/source/edit/test budgets and independent read-only Lucy review policy. No external model/API, Codex CLI, paid API, or product change. Treatment was real public test-output presentation, not all source/context or MCP-tool schema overhead.

Task: historical Lean #255, emitted JSON reference label collision. Baseline public 10/11 and hidden 19/24 (4 fail, 1 historical skip); reference public 11/11, hidden 23/24 (0 fail, 1 skip), typecheck exit 0. RTK, CLI and MCP independently edited the designated file, passed public tests, and received one Lucy review approval. Raw's native turn returned an incomplete response (max_output_tokens) after its second source read, with no edit or public test; no reroll and baseline independently graded.

| Arm | Complete fix | Public | Hidden (24 incl. 1 skip) | Typecheck | Solver/reviewer reads | Edits | Public tests requested | Recall requests | Measured total bytes | Wall s |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Raw | No (native turn error) | 10/11 | 19/24 | 0 | 2/0 | 0 | 0 | 0 | 20,725 | 1714.207 |
| RTK | Yes | 11/11 | 23/24 | 0 | 5/3 | 1 | 1 | 0 | 48,534 | 876.497 |
| Lean CLI | Yes | 11/11 | 23/24 | 0 | 4/3 | 2 | 1 | 0 | 44,546 | 774.800 |
| Lean MCP | Yes | 11/11 | 23/24 | 0 | 2/4 | 3 | 1 | 0 | 39,863 | 716.399 |

Total 153,668 reconstructed UTF-8 bytes for all attempts, including Raw's unsuccessful turn, or 51,222.67 per verified repair aggregated across this block. Per-arm bytes per verified repair equal each successful arm total in this one observation; Raw has zero verified repairs, so its ratio is undefined. Bytes count initial and reviewer prompts and reconstructed broker responses; not model input/output/total tokens, internal usage, cache or actual billed cost. Actual native usage is not exposed; $0 external inference requests/spend. Wall includes coordination, manual relay and Actions wait, not provider inference latency. Different source read choices and edit granularity affect reviewer prompt size; metrics are descriptive.

| Arm | Identical baseline raw 5,169 bytes → shown | Actual successful public test raw → shown |
|---|---:|---:|
| Raw | 5,169 | no solver test |
| RTK 1.4.0 | 146 | 2,569 → 103 |
| Lean CLI 0.16.2 | 5,169 | 2,570 → 123 |
| Lean MCP 0.16.2 | 5,169 | 2,571 → 123 |

RTK has verified baseline native recall; no receipt on successful test. Lean left this failing TAP unchanged, and verified exact full recall for both successful test captures. Actual MCP stdio server initialized/listed/called full recall. Same reference success capture measured 2,570 → RTK 102, Lean CLI/MCP 122. Agents made zero additional raw-output/recall calls. Native replies were cached actual verified adapter outputs, not integrated native tools in Dot; no inference of MCP schema overhead. This was real test-output treatment only.

**Critical causal caveat:** Raw, CLI and MCP had byte-identical reconstructed 7,937-byte initial prompts and identical first two source read responses (hashes in causal-prefix.json). Raw diverged before any difference in Lean treatment. Its failure cannot be attributed to Lean compression. No causal evidence of Lean fix-rate advantage over Raw. RTK initial view differed. Among completed attempts, CLI bytes 8.2% below RTK and MCP 17.9% below RTK / 10.5% below CLI, but n=1 each, source choices and review scope differ, so no causal comparative/token claim. Native tool access cannot be technically fully filtered: one CLI solver/reviewer made duplicate collaboration messages for identical requests (three duplicates), ignored without repeating reads. Some trailing text ignored; details in existing checkpoint. Manual text relay limits independently verified ingress.

## Evidence

[Offline qualification](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52006398857), public [RTK](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52007567664), [CLI](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52007539632), [MCP](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52007500055), [four independent grades](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52010058723), [independent audit](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52010261072). Audit downloaded 8 ZIPs by ID, checked each size/digest/run/head, capture SHA/byte identity and exact candidates, and independently reran all candidates, reproducing all counts and outcomes. The versioned sanitized aggregate summary, metrics, CSV, causal-prefix, protocol and checksums contain no raw model transcript, prompts or hidden test result bodies. Detailed audit artifact remains in Actions, not duplicated into the report. Existing starts, finishes, checkpoint and pinned candidate source support replay. Artifact expiry 26 March 2027 (precise dates in manifest); thereafter candidate grade can be reproduced from pins, original ZIP verification requires retained artifacts. Collection is stopped, no native reroll.

Next test: distinct real tasks, initial true failing repro plus directly relevant actual passing regression output in a supported native test format, so Lean and Raw receive materially different presentation before repair. Preregister tasks and qualification gates before new solvers; no post-outcome selection. More matched blocks necessary.
