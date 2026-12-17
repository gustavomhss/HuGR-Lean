# CLI maintenance

Run from the repository root after `npm ci`; `tests/cli.test.ts` builds and spawns the compiled entry:
```sh
npx --no-install tsx --test tests/cli.test.ts tests/core.test.ts tests/raw.test.ts
npm run typecheck && npm run build
```
1. Reproduce through the actual built executable with exact arguments, supplied bytes, native exit/completeness facts, stdout/stderr, and process status.
2. Add admitted reduction and byte-exact failure/unknown/malformed-UTF-8 controls; verify raw recovery/purge, doctor JSON, version, and statuses 0/1/2. Test clean-installed bin discovery separately from the compiled entry.
3. For automatic command mode, add an admitted `auto-cli`/`auto-json` control and a non-exit-0 or incomplete control that must stream unchanged. Mutation-probe falsely defaulting exit/completeness to success or adding a newline to passthrough/recovered output; the CLI preservation tests must fail. Restore and rerun focused tests/typecheck/build.
4. The filter accepts supplied execution facts. For `launch`, verify PID, descriptors and literal argv through the launched process and check both shell-selection routes from a clean-installed tarball.
5. For native pod JSON, preserve the measured v2 view/codec and test admission separately from reduction. Exercise foreground Bash/Zsh, configured Bash `-c`, startup/function refusal, parent identity and nested pipelines. The optional native bootstrap also needs inherited signal, environment and descriptor controls, including descriptors closed before entry; interpreter startup must not silently repair or replace those states. Keep the existing Docker startup block intact and prove the additive dispatcher is idempotent. Installed checks use fixed official clients against a controlled API plus deterministic producer replay; [the protocol](../../docs/benchmark/kubectl-native-protocol-2026-12-07.md) separates those observations from model-quality experiments.

6. For GH logs, run the exact installed Linux generic capture proof and full deterministic integration. Retain one native execution, original argv, independent source/recall hashes, output-token counts, global on/off, pipe and file refusal, extra descriptors, late writers and native signal/recovery semantics. No host-specific setup or weakened preserving bootstrap. See [generic qualification](../../docs/plans/GH-GENERIC-CAPTURE-CANDIDATE.md). Mutation-probe new capture admission and EOF gates on a disposable installed package and restore its original bytes.

7. For GraphQL, run `tests/graphql-cli.test.ts` and the archived projection tests,
   then build and execute `node --import tsx scripts/graphql-package-smoke.mjs <evidence-dir>`.
   It installs the ordinary tarball, checks all 38 archived cases, sends actual
   local HTTPS requests and recovers originals through the installed CLI. Keep
   the projection import deferred until `reduce`: its `node:util` inverse must
   not be loaded before native fallback. The canonical JSON mutation probe is
   `node scripts/graphql-preservation-mutation.mjs <evidence-dir>`.

For Deployment summaries, run `tests/captured-shell.test.ts` and
`tests/kubectl-deployments*.test.ts`, then the normal installed package proof
`node scripts/kubectl-deployments-package.mjs <evidence-dir>`. The shared capture
guard must retain GH admission/refusals. Mutation probes in
`scripts/kubectl-deployments-mutation.mjs` check namespace and exact-status
preservation; restore every mutated byte before packaging.

For ReplicaSets, also run `tests/kubectl-replicasets*.test.ts` and the namespace,
original-owner and original-status probes in `scripts/kubectl-replicasets-mutation.mjs`.
The existing package script exercises resource routes with one normal tarball/install.
Keep the source manifest's historical Deployment-only expectation separate from
the combined route's explicitly expanded dispositions.

For Nodes, run `tests/kubectl-nodes*.test.ts` and the scope, original-spec and
original-status probes in `scripts/kubectl-nodes-mutation.mjs`. The combined
installed proof now has five archived summaries and four native controls,
including Node-all and retaining the original single-Node selector as native.
Keep explicit assertion diagnostics and save partial TAP before subprocess
error checks so failed preservation probes remain observable under Node 22.

For the 0.10.1 readable reports, use `tests/test-report-summary*.test.ts`,
`tests/iac-event-summary*.test.ts` and the affected captured-shell checks.
Keep literal argv selection separate from process admission: both runner and
relay must use `captured-document.ts`, and the runner must apply
`captured-shell.ts` to the selected command. No producer flag or reporter
configuration may be rewritten to make a source eligible. Retain the original
stdout/stderr/status and distinguish the new manifest disposition from each
historical research receipt's eligibility flag.

The integrated proof entry is `node scripts/readable-reports-package.mjs
<absolute-evidence-dir>`. Its independent `readable-reports-source-oracle.mjs` checks
original diagnostic/spec/event fragments and their source association instead
of constructing expectations with production parsers. Require normal tarball
installation, one replay invocation per case, exact native/refusal streams and
statuses, verified full/partial recall, and cancellation during pending raw
publication. This is a qualification procedure, not a receipt of publication
or CI success; actual publication receipts belong in
[distribution status](../../docs/DISTRIBUTION.md).

Run `scripts/readable-reports-mutation.mjs <evidence-dir>` with `CANDIDATE_SHA`
set to the exact candidate when qualifying code changes. Its three test-report
probes protect prior failures, source lexemes and Playwright output; the IaC
probe protects literal events. Require the named assertion diagnostic, retain
partial TAP even on timeout/error, restore exact source bytes in `finally`,
and verify restored tests before packaging. Keep shared capture/deadline and
descriptor regressions in scope when changing runner/relay behavior; changing
only a pure source grammar does not authorize a broader transport.

Keep the activation compiler's `node:util` import inside `buildPreservingEntry`.
In Node 22.17.1, loading it initializes stderr and can change a shared pipe's
`O_NONBLOCK` flag before native fallback. Descriptor controls must cover separate
and merged pipes, including deliberately nonblocking input states, and retain
the complete output of a delayed reader. Do not clear flags to make a test pass;
preserve the state supplied by the caller.
Native additions must obey the [native process contract](../../docs/NATIVE-PROCESS-CONTRACT.md):
no harness-specific hook, adapter, command rewrite or policy bypass. Preserve process-level
execution and exact fallback; producer/harness names and env hints cannot authorize replacement.
Run architecture guard and negative process tests before admitting a new route.
File budget: target 400 LOC, allow 600, tolerate 750; above 750 split argument parsing from user I/O within this package. Reconcile [manual](MANUAL.md) with the actual implementation.

For explicit MCP recall, run `node --import tsx --test tests/mcp-recall.test.ts`,
then confirm both discovery and initialization clients against an installed
tarball. Recheck unknown selectors, changed records, Unicode and CRLF at page
boundaries. The release manifest pins the CLI, protocol and tool together.
