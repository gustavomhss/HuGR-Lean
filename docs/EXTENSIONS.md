# Extension guide

[v0.12.1](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.12.1) is the current verified public baseline. Use the [agent check](../src/cli/MANUAL.md#agent-activation-check) to test the installed shell route. Version 0.11.0 introduced the exact Jest JSON, grouped Turbo, explicit-shell Docker replica and TAP admission changes. The earlier v0.9.0 introduced [GraphQL introspection](GRAPHQL.md) and [readable-output/original-recovery corrections](plans/LEAN-NOISE-EDITOR-DELIVERY.md). The historical #232 qualification and archive remain in the distribution ledger. See [delivery status](DELIVERY.md), [full coverage](COVERAGE.md), [measured results](benchmark/EXTENSION-RESULTS.md), [research ledger](RESEARCH.md), and [feature ledger](FEATURES.md). See also [evidence availability](benchmark/EVIDENCE-AVAILABILITY.md) for replay and retention limits.

## Start here

For coding agents, the [operational skill](../skills/hugr-lean/SKILL.md) provides
route selection, safe activation, evidence interpretation and recovery instructions.
It is repository documentation, not an automatically installed host plugin.
Native extensions use one process-level wrapper as defined by the [native process contract](NATIVE-PROCESS-CONTRACT.md).
Unqualified output stays native; no host-specific hook or command rewrite is an activation prerequisite.

On Linux or macOS with Node.js 22.15+ and a compatible Bash or Zsh, install the latest published registry version and check its identity. This command does not install unreleased delivery-source features:

```sh
npm install -g hugr-lean
hugr-lean --version
hugr-lean on
# Open a new terminal.
hugr-lean status
```

The exact published baseline is `npm install -g hugr-lean@0.12.1`. Install a future
version by an explicit registry version only after its publication.
To evaluate an unpublished candidate, use a fresh disposable Linux VM,
container with a compatible interactive shell, or dedicated test account. Do not mount or reuse
your normal home, shell configuration, Lean activation or npm global prefix. Checkout the exact
candidate SHA and archive named in [the distribution ledger](DISTRIBUTION.md), after
verifying its recorded digest. Rebuilding source produces a separate archive that must
be independently qualified. A candidate tarball is not a published artifact; record
the full source SHA and archive SHA-256 and never transfer a prior version's provenance
or registry evidence. The [0.8.0 rehearsal record](DISTRIBUTION.md#qualified-080-candidate--immutable-rehearsal-evidence)
continues to describe only its historical candidate.

Lean does not require a command prefix or extra LLM call for the native routes below. Its optional [OpenCode adapter](../src/opencode/MANUAL.md) and [pure core API](../src/core/MANUAL.md) have separate contracts. The command, producer and capture boundary matter: support in one route does not imply support in another.

## Integrated extensions

| Extension | Normal invocation | Qualified entry | What changes |
| --- | --- | --- | --- |
| Docker containers | `docker ps`, `docker ps -a`, `docker ps --all` | Conservative profile; admitted foreground Bash/Zsh and separate-stream shell capture | Seven columns, tab-separated instead of alignment padding |
| Turborepo | `turbo run lint build`, `turbo run lint`, `turbo run build` | Admitted Bash/sh collector; captured complete successful stdout | Task-prefix folding, validated inventory compaction and warning navigation |
| HTTP JSON | `curl -q -fsS 'https://…'` | Compatible foreground terminal; single literal HTTPS request | Repeated values, row schemas and exact lexical string recipes |
| GraphQL introspection (0.9.0) | Exact frozen query in canonical GET or literal JSON POST; see [arguments](GRAPHQL.md#supported-invocation) | Qualified Linux Bash foreground curl route | Compact schema view with verified local original recall |
| Kubernetes replicas | `kubectl get pods -n checkout -l app=checkout -o json` | Linux Bash/Zsh foreground; narrow actual OpenCode/Bash normal-tool route | Replica comparisons, original JSON pointers and self-contained byte-exact recovery |
| GitHub Actions matrix logs | `gh run view … --log` / `--log-failed` | Qualified foreground Bash/Zsh terminal; qualified existing Linux Bash generic captured shell (#233) | Evidence-first failure view plus verified local byte-exact recall |

### Docker: see every container field with less padding

Use the same command you already use:

```sh
docker ps
docker ps -a
docker ps --all
```

The seven columns (ID, image, command, created, status, ports, names), every displayed cell, order, empty ports and original line endings are preserved. Column alignment padding alone becomes tabs. This is field-exact, not an archive of the original padding.

**Real example:** [native capture](../fixtures/profiles/docker-ps/ps.stdout.txt) → [independently generated expected output](../fixtures/profiles/docker-ps/ps.expected.txt). The real two-container fixture includes both a published port and an empty PORTS field. Its stdout changes from 472 to 348 bytes; the complete three-command comparison is in [results](benchmark/EXTENSION-RESULTS.md).

Here is the captured header and first row (the linked pair retains both rows):

Native:

```text
CONTAINER ID   IMAGE            COMMAND               CREATED         STATUS                  PORTS                       NAMES
272e9f3e1971   busybox:1.37.0   "sh -c 'sleep 600'"   1 second ago    Up Less than a second   127.0.0.1:32768->8080/tcp   lean-proof-2319-1796432110840279057-running-ports
```

Lean (literal tab separators):

```text
CONTAINER ID	IMAGE	COMMAND	CREATED	STATUS	PORTS	NAMES
272e9f3e1971	busybox:1.37.0	"sh -c 'sleep 600'"	1 second ago	Up Less than a second	127.0.0.1:32768->8080/tcp	lean-proof-2319-1796432110840279057-running-ports
```

Admission is restricted to those literal invocations, successful complete default seven-column ASCII tables and compatible descriptors. Header-only, Unicode, malformed or unfamiliar tables, `--format`, `--filter`, `-q`, `--no-trunc`, wrappers, compounds, redirections and failures do not use this reducer. Foreground capture requires system Ruby and compatible shell context/hooks; Bash 3.2 declines the foreground hook. Separate-stream OpenCode 1.18.17 was exercised; the OpenCode 2.4.5 merged-descriptor daemon is deliberately native. See the [manual](../src/cli/MANUAL.md#global-activation), [implementation](RTK-COVERAGE-IMPLEMENTATION.md), and [observer evidence](benchmark/docker-strace-observer-results-2026-12-07.md).

### Turborepo: find warnings in a multi-package build

```sh
turbo run lint build
```

The warning navigation index belongs to the admitted captured shell route, not to the registered conservative `turbo` profile (which folds task prefixes and validated inventories without adding that index). In an admitted captured shell result, Lean keeps original task identities, messages, file locations, diagnostic context and task/cache totals. Repeated task prefixes fold; validated generated-file inventory rows can be summarized. A warning index copies representative original diagnostics by package without removing their source task diagnostics.

**Real example:** [Hexclave replay](benchmark/turbo-warnings.md), with the [original workflow](https://github.com/hexclave/hexclave/actions/runs/47321529831). In the original 12,113-line report, the first indexed example for a package appeared at median line 9,301; in Lean's 7,426-line view it appeared at median line 49. All 522 warning-signal lines were retained. Reproduce the two views using the linked replay script, which extracts the same complete report and records its hash.

An excerpt of the actual [three-package native fixture](../fixtures/profiles/turbo/cases.json) (`turbo-stream`):

Native task lines:

```text
@lean/web:lint: /project/packages/web/index.js
@lean/web:lint:   1:7  warning  'unused_web' is assigned a value but never used  no-unused-vars
```

Lean places the warning navigation index before the task output:

```text
Warnings by package (examples)
@lean/api:lint:   1:7  warning  'unused_api' is assigned a value but never used  no-unused-vars
@lean/web:lint:   1:7  warning  'unused_web' is assigned a value but never used  no-unused-vars
```

The warning still appears in its original task block (excerpt):

```text
@lean/web:lint: 
 /project/packages/web/index.js
   1:7  warning  'unused_web' is assigned a value but never used  no-unused-vars
```

Direct interactive Turbo remains native to preserve its foreground process. The captured Bash/sh route requires separate stdout/stderr pipes and preserves the producer's actual stderr. Unsupported layouts, failed or incomplete results and file redirection remain native. The index is not a lossless archive of generated inventory rows. [Terminal manual](../src/cli/MANUAL.md#turborepo-task-reports) · [PR #190](https://github.com/gustavomhss/HuGR-Lean/pull/190).

### HTTP JSON: compact repeated values and row structure

```sh
curl -q -fsS 'https://api.github.com/orgs/denoland/repos?per_page=20'
```

In a compatible foreground terminal, one native curl invocation may produce a Lean JSON view of a complete successful document. Its definitions describe exact repeated JSON values, row keys and literal URL prefixes or derived recipes. The body retains the ordered original JSON lexemes after expansion. This is a display notation, **not ordinary JSON and not an exact original-whitespace archive**. Do not feed the display to a normal JSON parser.

**Real example:** [six-endpoint replay and eight same-payload comparisons in PR #191](https://github.com/gustavomhss/HuGR-Lean/pull/191). The captured GitHub repository list is 35,591 native tokens versus 4,948 in the revised Lean view (86.10% fewer on that payload); the benchmark script writes actual `*-native.json`, `*-lean.txt`, `*-pipe.json` and `results.json` files. [Reproduction](../scripts/http-json-benchmark.mjs) · [independent lexical expansion](../tests/json-reference-proof.ts).

To obtain untouched JSON, use an ordinary pipe or redirect, which deliberately takes the native route:

```sh
curl -q -fsS 'https://api.github.com/orgs/denoland/repos?per_page=20' > repos.json
```

This starts a new native request; a mutable endpoint can return different data. If the exact observation must be archived, choose the native file/pipe route at capture time. This generic JSON view has no installed recovery command. Outside the separately described GraphQL route below, the supported form is exactly `-q -fsS` followed by one literal HTTPS URL, without credentials in the URL or curl glob/escape syntax. Other argv, nonterminal routes, failures and unsupported/nonbeneficial JSON remain native. The native redirects and pipes were byte-compared in the controlled proof; the compact view was compared at the lexical JSON level. [CLI manual](../src/cli/MANUAL.md#http-json-terminal-view).

### GraphQL introspection in 0.9.0

The admitted foreground curl route recognizes the exact frozen introspection query
in a canonical GET URL or literal JSON POST body. A complete supported response
becomes a schema view with a byte count, SHA-256 and `hugr-lean recall <id>` footer.
The original is saved and read back before the view is emitted. Errors, partial
responses, unsupported schemas and storage failures preserve the original.
See [supported arguments, boundaries and retained evidence](GRAPHQL.md); this route
does not broaden the generic JSON view or activate research reducers.

### Kubernetes: compare observed pod replicas

```sh
kubectl get pods -n checkout -l app=checkout -o json
```

Use `pod`, `pods` or `po`, a single explicit namespace, a supported equality selector, and explicit JSON output. Lean runs the original executable and argv once. It groups only observed compatible replicas with verified controller/identity information, shows exact pod/container differences and source paths, and shares configuration only where literal evidence agrees. Missing means unavailable; Events are not in this observation. A Running pod may be unready.

**Real example:** the [cart and dispatch rollout report](benchmark/kubectl-pods-json-v2-k3-r2-results-2026-12-07.md) compares the exact original JSON with the complete rendered views and includes artifact links. Cart contains 12 old and one new pod; dispatch contains five old worker pods, one new worker and five stable gateway pods. In the fixed v1.37.0 cart capture, 39,161 original tokens become 9,269 tokens, including recovery material. Do not substitute a fabricated shortened view for the full artifact.

Save the **complete** compact view to a file without editing its index or recovery data, then reconstruct the original:

```sh
hugr-lean recover kubectl-pods-json-v2 < view.txt > original.json
```

The decoder verifies the index and original SHA before emitting bytes. Invalid or incomplete views emit no partial original. The separate v1 decoder remains available for older research views only. An ordinary redirect of the original kubectl command is native, not a way to save the compact view.

Linux foreground Bash/Zsh and kubectl 1.32.2 / 1.37.0 are exercised. The optional system C compiler is needed for the preserving entry; unavailable compilation leaves kubectl native. Noninteractive qualification is limited to the actual OpenCode 1.18.17 binary with Bash and distinct captured streams. Ordinary pipes, ambiguous parent/shell context, unknown layouts, malformed/partial responses, one or zero pods, names, mixed kinds, all namespaces, `describe`, watch and mutation commands remain native. No new cluster request, implicit Event lookup or generic core/plugin reducer. [CLI manual](../src/cli/MANUAL.md#candidate-pod-json-integration) · [contract](KUBECTL-PODS-BRIEF.md) · [final integrated evidence](benchmark/EXTENSION-RESULTS.md#kubernetes-pod-json).

## Other published and baseline capabilities

The [complete profile and automatic-reducer inventory](COVERAGE.md) lists individual admitted formats, exact-preservation-only families, all producer pins and negative controls. The [terminal manual](../src/cli/MANUAL.md) describes numbered ripgrep, Bun, TypeScript, Vite, Vitest, ESLint and supported package-script paths. The [structured interface](STRUCTURED-TOOLS.md) is opt-in and is not evidence of automatic interception. The [OpenCode manual](../src/opencode/MANUAL.md) covers native tools, MCP, summarize/lossless modes and recall. These are separate routes; don't infer that all tools or flags in a family are compressed.

### GitHub Actions matrix logs

Version 0.8.0 includes delivery #217's qualified foreground terminal route and
#233's separately qualified existing generic Linux Bash captured-shell entry.
The older v0.7.0 artifact contains neither. Keep the same commands:

```sh
gh run view 47482515888 --log -R cli/cli
gh run view 47482515888 --log-failed -R cli/cli
```

A managed capture requires the exact supported shell and descriptor boundary;
ordinary direct producer calls, pipes and redirects remain native. A compact
view contains original failure locations and a `gh-actions:ID` receipt. Recall
the complete original using `hugr-lean recall gh-actions:ID`. On the final pinned
real jq matrix proof, 2,034,193 local o200k_base output tokens became 3,291
(explicit shell) or 3,290 (global managed shell), both 99.84% rounded, with exact
readback. This is not provider usage, a universal or complete-session measurement.
[Supported scope](GH-ACTIONS-LOGS-SUPPORTED-SCOPE.md) ·
[exact qualification](plans/GH-GENERIC-CAPTURE-CANDIDATE.md).

## Research and excluded coverage

[Kafka and multi-hop](RESEARCH.md#kafka-and-multi-hop), [request-level and Git context compression](RESEARCH.md#complete-request-and-git-context-compression), and [event streams](RESEARCH.md#cdp-websocket-and-sse-events) have different research or open-PR dispositions. Do not advertise or activate them as released features.

## Troubleshooting

- Unchanged output is often the intended result. Check status, the loaded shell, original invocation, stdout/stderr boundary and supported format before assuming a bug.
- Do not rewrite commands or invent exit/completeness metadata just to force a reduction. For the standalone conservative CLI, only supply actual recorded execution facts.
- Need raw bytes? Use the documented recovery mechanism for that route or capture native output. Field/lexeme preservation, source-backed summaries and byte-exact inverse are different guarantees.
- Report a reproducible issue with the exact Lean source/release, tool version, invocation, platform/shell/host, descriptors, exit status and a sanitized complete input/output pair. Never attach credentials or production secrets.
