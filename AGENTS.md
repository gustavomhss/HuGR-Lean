# Working rules

- Read PLAN.md and src/types.ts first. Keep one small TypeScript package.
- Each coding agent works in its own worktree and only its assigned files.
- Preserve unknown output and failures. No command rewriting or core I/O.
- Native Lean is one process-boundary wrapper. No agent-harness hooks, plugins, adapters, API proxies, command-rewrite or permission-policy workarounds to activate native compression. No per-harness installation or model instructions. See [native process contract](docs/NATIVE-PROCESS-CONTRACT.md).
- Keep executable, argv, environment, descriptors, exit status/signals and recovery contracts native. Admit only demonstrably supported process/stream boundaries; uncertainty means exact passthrough. Harness identity is never sufficient authority. Keep legacy explicit APIs separate; do not extend them as native interception routes.
- Source spans use UTF-16 indices; size metrics use UTF-8 bytes.
- Copy donor material only with pinned path/commit/license and modification record.
- Stage named files, never git add -A. No forced pushes, hard resets or skipped hooks.
- Run focused tests and typecheck; mutation-probe preservation tests and restore afterward.
- Push the first compiling commit. Open a PR, verify CI, then stop for lead review; never merge.
