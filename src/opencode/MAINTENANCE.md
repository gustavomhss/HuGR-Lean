# OpenCode maintenance

Run from the repository root after `npm ci`:
```sh
npx --no-install tsx --test tests/plugin.test.ts tests/opencode-boundary.test.ts tests/automatic-plugin.test.ts
npm run typecheck && npm run build
```
1. Record the actual host version/route, command, completion metadata, original output, and next model request; use [boundary instructions](../../docs/OPENCODE.md) for real-host replay.
2. Add an admitted reduction control and exact preservation regressions; verify title/metadata/attachments, failure facts, raw preview, and unchanged command.
3. For host-boundary changes, run `OPENCODE_BIN=/absolute/path/to/opencode node scripts/opencode-boundary.mjs --native` and `HUGR_PLUGIN="$PWD/dist/index.js" OPENCODE_BIN=/absolute/path/to/opencode node scripts/opencode-smoke.mjs` after build.
4. Mutation-probe mapping a native nonzero exit to zero or ignoring required raw-save failure; plugin preservation tests must fail. For automatic views, skip the MCP post-save argument comparison or the `isError`/`resource.blob` refusal; `tests/automatic-plugin.test.ts` must fail. Nested Kafka argument changes during raw persistence must preserve the original; the unchanged control must still reduce and reconstruct. For harness changes, remove summary/metadata checks and require their teeth tests to fail. Restore and rerun focused tests/typecheck/build.

Unit harness teeth use mocks. Kafka raw-save controls inject the retained experimental
reducer explicitly; [default isolation](../../tests/observed-output-default-isolation.test.ts)
separately checks the public plugin's stable generic fallback. The historical Linux
observed-output CI job ran its installed experimental candidate with pinned OpenCode
1.18.17 and kafka-mcp; its exact-SHA native receipt is linked from
[the expansion evidence](../../docs/plans/observed-output/EVIDENCE.md). Other host/V2
compatibility must stay within [recorded proof](../../docs/OPENCODE.md).
File budget: target 400 LOC, allow 600, tolerate 750; above 750 split option parsing from host mapping inside this package.
Review [manual](MANUAL.md) and [blast radius](BLAST_RADIUS.md) when changing options, fields, or raw thresholds.
