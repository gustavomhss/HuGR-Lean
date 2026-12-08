# Official Codex 0.174.0 native hook rewrite — new version feasibility

The explicit broker proof 47983000627 passed 16 scenarios: 5,079,086 bytes to
8,629 bytes, 99.8301% byte reduction, exact recall on public separate baseline
and controlled replay. Artifact 16132798528, actual 2,199 bytes, SHA-256
b9ae603a8c9bde477f47d52a1a0aae7ecbf92bc86edd8eca8403f5e39bf7662e, CRC valid,
three unique entries. No automatic native admission or model proof.

The official stable release on 2026-12-04, rust-v0.174.0 at
2d42293d1d32079068f1e4ed8aa70fdbf146ec01, introduces a potential simpler route:
[PreToolUse output parser](https://github.com/openai/codex/blob/2d42293d1d32079068f1e4ed8aa70fdbf146ec01/codex-rs/hooks/src/engine/output_parser.rs#L162-L170)
now accepts updatedInput with permissionDecision:allow.
[ExecCommandHandler](https://github.com/openai/codex/blob/2d42293d1d32079068f1e4ed8aa70fdbf146ec01/codex-rs/core/src/tools/handlers/unified_exec/exec_command.rs#L378-L395)
rewrites only the command string in the original tool arguments.
[Preparation](https://github.com/openai/codex/blob/2d42293d1d32079068f1e4ed8aa70fdbf146ec01/codex-rs/core/src/tools/handlers/unified_exec/preparation.rs#L65-L106)
still evaluates execution approval; no permission option should be altered.
The actual runtime behavior requires independent verification.

Test the official release binary (release archive pinned by SHA-256), native
app-server hooks/list and config/batchWrite trust for only an owned test hook
in a fresh temporary CODEX_HOME. Never bypass hook trust, edit user config,
change sandbox permissions, or invoke a real provider. The deterministic
Responses fixture issues exact marker commands; prove untrusted hook is
inert, trusted literal is rewritten by the host, pipeline/compound/file
redirect are not rewritten and the native receiver/file bytes are exact.
This is feasibility of official host-owned semantic dispatch, not product
integration or a GH compact result. Explicit approval and sandbox preservation
must be separately proven on the eventual real broker route. Keep the pinned
0.118.0 failures and all prior gates; a newer host is a separate support
scope, not evidence that the original version passed.

## 2026-12-08: marker feasibility and correlation challenge

[47984868621/1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47984868621/attempts/1) completed all jobs; log reports five successful marker cases and `observed_official_native_hook_rewrite`. Artifact 16134535885, advertised SHA-256 c0684a02b0a3cc5b735b159e537deae98751f9ec65539fd4fe240d83afa97f1f, 1,139 bytes; independent archive verification is scheduled in the next isolated workflow. This does not qualify compression or the original 0.118.0 host.

The old hook side-effect lease design has a fundamental remaining correlation question: a failed/absent hook cannot attach its call identity to the unmodified child; a unique pending record keyed by literal text is not proof that the claiming child is its recipient. Do not implement automatic admission on that basis. Test the separate official 0.174.0 rewrite boundary with two identical commands in one native turn; distinct native IDs, exact output correlation, one failing hook (exit, malformed output, timeout), no shared lease and no artificial stdin. Record whether hook executions actually overlap, without interpreting a serialized observation as a race proof. This challenge does not authorize production or replace the original version gates. An explicit rewritten invocation still needs exact argv, actual broker/recovery, same-invocation oracle, group/signal and model evidence, plus unchanged permission/sandbox qualification.
