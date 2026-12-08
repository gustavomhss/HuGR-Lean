# Codex 0.174.0 opt-in GH hook: isolated extension candidate

The base delivery (PR #217, merge ff4048bf75448c39f7d22bf9b6d1019753c9aefd) is complete. This extension is a separate draft and does not alter the documented native passthrough support in that merge.

Prior installed-package experiment [47990405377](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47990405377) on 96c3a1c871ba473cf7f3767e12727aa2697b96bd passed all four cases; independently verified artifact 16136841570 (2,218 bytes, SHA-256 5df1f40f8b96672d93e47219a7f23ef6ba281c93581605ece933d5b3d655071d, CRC clean, four members). Installed package 422,105 bytes / ac0395f1f3b61ecd161cf2d9eb3ec151b1a0b0249fe47db350a54b8f3cb8936c. Public jq baseline 5,079,086 -> 8,629 bytes (99.8301%), one native argv, exact recall and unchanged pipeline/redirection/compound. This is scripted receiver evidence, not same-invocation independent bytes or actual model consumption.

New risk: upstream 0.174.0 applies PreToolUse updatedInput before exec_command prepares/validates the execution rule. Its plain shell parser deliberately rejects complex syntax and may fall back to evaluating the outer shell rather than the original argv. A preserved sandbox flag alone is not proof that an explicit original deny/prompt rule survives. This branch must not merge or be enabled until the original policy remains effective. The CI permission gate uses only an inert test-owned ELF named gh (fixed stdout marker), fresh config and native trust approval of the exact installed hook, workspace-write without network, and original-vs-hook controls. Never relax the rule, use an allow-all policy, enable trust bypass or execute a real denied network command. A mismatch is a blocker, not a qualification. Retain the old-version disposition.

Additional required gates before supported release: production shell/permission contract, native signal/group/descendant and broken-sink behavior, independent same-invocation bytes and recall, actual model consumption, documentation, deterministic full suite and green exact-head merge. All work stays separate from the completed delivery. No automatic hook install or user config edit.


## Final disposition — BLOCKED, not admitted (2026-12-08)

[Native permission gate 47993916324/1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47993916324/attempts/1) **FAILED** on exact installed source `0b71249e2bccc4bf70bad239427e5d9696303a79`, tree `337b80dfe520da744ae7816a4b0ef3a7edbe9162`. Package: 422,304 bytes, SHA-256 `8853262ac29380f3916b35387a0ed468538f3b869ca64dc17cf720b871f4e7c9`. Structure, typecheck, build, installation and focused regressions passed. Native permission equivalence did not.

Independent readback of artifact 16137528166: 1,591 bytes, SHA-256 `78fd51abc1b3e777193db766117f73546560e65811332c1c829ceb70ff731c52`, ZIP CRC clean, exactly two distinct JSON members. Candidate/package identity agrees across both members.

| Case | Native executions | Marker delivered | Policy rejection |
|---|---:|---|---|
| Allowed baseline, no hook | 1 | Yes | No |
| Allowed baseline, hook | 1 | Yes | No |
| Forbidden baseline, no hook | 0 | No | Yes |
| Forbidden baseline, hook | 1 | Yes | No |

The forbidden case disproves permission equivalence. The test stopped at that first hard failure; prompt cases were not run. Only an inert owned executable was invoked in an isolated fixture, with no real GH invocation, provider/model call, or sandbox relaxation. No production configuration was modified.

The official pinned host's PreToolUse rewrite occurs before command policy evaluation; the candidate cannot guarantee the original decision. Reviewed the pinned upstream generated output schemas: PostToolUse provides additional context and MCP-specific output updates, not a general native shell output replacement contract. PermissionRequest is not a demonstrated authorization-preserving output transport. No suitable officially supported per-call mechanism has been established for this extension. This is a bounded finding, not a claim that future upstream versions cannot support it.

**Stop rule:** retain draft #230 without enabling or merging it. Do not use a policy workaround, expand trusted permissions, or repeat the falsified experiment. Remaining signals/descendants, sink, independent same-invocation byte proof, actual model consumption and full exact-head qualification are not admitted. Any future continuation requires a supported upstream mechanism that preserves original authorization, with new independent proof. Safe existing supported-scope delivery remains unchanged; direct noninteractive Codex remains native passthrough. The previous 99.83% reduction is experimental only.

This receipt is documentation-only, preserving the failed workflow and original candidate. No tag, release or npm publication.
