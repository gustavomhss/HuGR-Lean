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
