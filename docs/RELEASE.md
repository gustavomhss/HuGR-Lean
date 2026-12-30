# HuGR-Lean releases

Each `## X.Y.Z — date` section is the GitHub release body for tag `vX.Y.Z`
(extracted by `scripts/release-tag.mjs`). A candidate section is prepared notes,
not publication evidence; the distribution ledger records actual release receipts.
Published sections retain their release-time claims, not verification of later changes.

Version [v0.16.3](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.16.3) is published and verified. See the [publication receipt](DISTRIBUTION.md#published-0163--artifact-identity).
The [fixed-cohort comparison](benchmark/READABLE-REPORTS-REDUCTION.md) records the
70.44% test-report and 71.79% IaC byte reductions with their individual exceptions.

[0.4.0 is published](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.4.0).
The later audit found that its absolute failure-preservation and strict cap claims below do
not hold for all inputs. See [current status and limitations](DELIVERY.md) and
[artifact identity](DISTRIBUTION.md). Local fixes do not modify that published artifact.

The release workflow uses [npm Trusted Publishing](https://docs.npmjs.com/trusted-publishers/).
In the npm settings for `hugr-lean`, authorize GitHub Actions for owner `gustavomhss`,
repository `HuGR-Lean`, and workflow `release.yml`. Enable `npm publish` and leave the
environment name blank. The workflow publishes the verified tag with npm provenance.

## macOS release capacity

The release selects `macos-15-intel` when the preceding release run failed
solely because GitHub could not allocate a hosted ARM64 runner. It requires
both capacity annotations, no runner and zero steps. Other cases use
`macos-latest`. All three platforms must pass the same checks as before.
If allocation fails, confirm that npm has no such version, then dispatch
`gh workflow run release.yml --ref vX.Y.Z -f tag=vX.Y.Z` for the same tag.
A full dispatch runs the selector again. Retrying only the queued job keeps
the original runner selection. Intel success certifies Intel only.

## Publishing MCP metadata

For each release, update both versions in [server.json](../server.json) alongside
the npm manifest and lockfile. Keep the npm `mcpName` equal to the registry name.
After the tagged release has verified npm and created its GitHub release, run
`gh workflow run mcp-registry.yml --ref vX.Y.Z` with that exact tag. The
[workflow](../.github/workflows/mcp-registry.yml) checks the GitHub release
archive against npm, validates the manifest and uses GitHub OIDC to publish
only the local stdio entry. It never publishes npm packages. Repeating this
step accepts an identical active record. Confirm the exact registry version
and run the advertised command before updating the distribution ledger.

## 0.16.4 — 2026-12-30 (candidate)

Correct MCP stdio result envelopes for the 2026-07-28 protocol. Completed
results carry `resultType: "complete"`; discovery and tool listing provide
private zero-TTL cache hints. Legacy handshakes and recall results are retained.

The tested OpenCode 2.7.0 Linux x64 host can connect in automatic, explicitly
modern and legacy modes to the source-built MCP correction, and invoke
selective and full recall through its manual MCP Apps endpoint. This
model-free qualification neither proves model-facing behavior nor ports
the V1 plugin. See [host qualification](OPENCODE.md#opencode-270-model-free-host-qualification)
and [PR #348](https://github.com/gustavomhss/HuGR-Lean/pull/348).
The same bounded host checks passed on a private source-built 0.16.4 package;
this is not qualification of the canonical release archive. No native process
launcher, recovery store or filtering algorithm changes.

The original project remains MIT licensed. Static Linux helpers remain
subject to applicable third-party license and exception terms. For released
copies of this version, the [corresponding source and relink kit](https://github.com/gustavomhss/HuGR-Lean/releases/download/v0.16.4/hugr-lean-0.16.4-native-source-kit.tar.gz)
and [SHA-256 checksum](https://github.com/gustavomhss/HuGR-Lean/releases/download/v0.16.4/hugr-lean-0.16.4-native-source-kit.tar.gz.sha256)
are offered separately at no charge. The version-specific written offer in
NOTICE remains independent of the public download. Publication requires the
reviewed source-first gates and durable retention; these notes alone are not
publication evidence.

## 0.16.3 — 2026-12-28

Preserve the native process boundary for exported Bash functions, opaque
inherited data and custom shell identity; use exact native fallback when
the preserving launcher is unavailable or the caller cannot be admitted.
One canonical archive carries Linux x64 and ARM64 glibc 2.39 helpers;
unsupported libc/architecture remains native. Existing macOS and Windows
routes are unchanged.

The original HuGR-Lean code remains MIT licensed. Linux static helper
components remain under their applicable third-party license and exception
terms; see `NOTICE` and the packaged per-architecture notices.

For distributed copies of this release, the
[corresponding source and relink kit](https://github.com/gustavomhss/HuGR-Lean/releases/download/v0.16.3/hugr-lean-0.16.3-native-source-kit.tar.gz)
and [SHA-256 checksum](https://github.com/gustavomhss/HuGR-Lean/releases/download/v0.16.3/hugr-lean-0.16.3-native-source-kit.tar.gz.sha256)
are offered alongside the binary on this version's release. The written offer
in NOTICE identifies HUMAN GUARDRAIL LTDA as distributor and provides
no-charge electronic fulfillment of the materials under the applicable terms.
See [native delivery preparation](benchmark/lean-release-preparation/protocol.md).
The default release workflow's hold was preserved; the separate [authorized source-first controller](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52376077517) completed publication.

## Historical 0.16.2 publication

The [publication receipt](DISTRIBUTION.md#published-0162--artifact-identity)
covers npm, GitHub and the [official MCP Registry](https://registry.modelcontextprotocol.io/v0.1/servers/io.github.gustavomhss%2Fhugr-lean/versions/0.16.2).
See [MCP setup](../README.md#mcp-recall) for direct stdio configuration.

## Historical 0.16.0 publication

Run `npx --yes hugr-lean@0.16.0 mcp --help` or see the [MCP setup](../README.md#mcp-recall).
The [release workflow](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49963433520) published the checked archive to npm and GitHub.
The [publication receipt](DISTRIBUTION.md#published-0160--artifact-identity)
covers the archive identity, installed CLI and MCP client checks.

## Historical 0.15.0 publication

Run `npx --yes hugr-lean@0.15.0 recall --help` to inspect the query options.
The [release workflow](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49852299080) published the verified archive to npm and GitHub.
The [publication receipt](DISTRIBUTION.md#published-0150--artifact-identity)
covers archive identity and installed recovery checks.

## Historical 0.14.0 publication

Run `npx --yes hugr-lean@0.14.0 --version` to check the published CLI.
The [release workflow](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49699914309)
stopped before publication on its first attempt. The failed native check passed
on the unchanged tag on the second attempt. The workflow then published once
and verified the registry download before creating the GitHub release.
See the [archive and installed checks](DISTRIBUTION.md#published-0140--artifact-identity).

## Historical 0.13.0 publication

The [release workflow](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49625283296)
qualified the archive, published it once, verified the registry download
and created the GitHub release. See the [artifact identity](DISTRIBUTION.md#published-0130--artifact-identity)
for the archive, checksums and installed checks.

## Historical 0.12.1 publication

The [release workflow](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49470400650) qualified the archive and published to npm.
Immediate metadata reads returned 404. The [recovery](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49475862715)
verified the published bytes and created the GitHub Release. See the [publication receipt](DISTRIBUTION.md#published-0121--artifact-identity) for the source, checksums and consumer check.

## Historical 0.11.0 publication

[v0.11.0](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.11.0) binds source `74a58cfb9ffc93a8e83f9c90c4cfed3492a41c57`, tree
`5c26b3a8f991fa750e1b78bc0f9b37f7a096d907`. The [18-job rehearsal](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49200429783)
and [preflight](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49200429769) qualified the identical tree and
archive. The [canonical release run](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49301811342) passed
14 prepublication jobs and successfully published to npm. Its final registry
readback failed after twelve E404 responses. The [readback-only recovery](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49315285582)
verified the exact published bytes and created the GitHub Release on
14 December 2026, without republishing or rebuilding. Both receipts remain
in the [distribution ledger](DISTRIBUTION.md#published-0110--artifact-identity).
The original workflow failure is retained. Documentation updates after the tag
do not change published bytes. See the [campaign closeout](plans/NOISE-CAMPAIGN-CLOSEOUT-20261213.md)
and [versioned performance evidence](PERFORMANCE-LEDGER.md).

## Historical 0.10.2 publication

[v0.10.2](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.10.2) binds source `b927bbec97ed27642575370bd11f95b45444d574`, tree `95d998f0e13dd5938c99f838d2849d1f0962e26a`.
The [canonical run 49047468960](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49047468960)
qualified one closed archive through the existing 13 prepublication gates,
including the fixed-cohort reduction gate in the readable-reports lane.
Its npm publication succeeded, but all twelve immediate `npm view` readback
attempts returned E404; that run retains its failed conclusion and did not
create the GitHub Release. The separate [readback-only recovery](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49050539566)
read the exact-version registry endpoint and verified identical published bytes
with the unchanged strict verifier before GitHub Release creation. It did not
republish, repack or retag. The cause of the earlier E404 responses is not
inferred from these observations. Source, tag and
archive identities are recorded in the [publication ledger](DISTRIBUTION.md#published-0102--artifact-identity).
The readback may retry bounded exact-version reads; it never repeats npm publish
and still fails on a readable identity, integrity or byte mismatch.

## Historical 0.10.1 publication

[v0.10.1](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.10.1) is published from [`9783beef56602a31e0baa075327457d492039c28`](https://github.com/gustavomhss/HuGR-Lean/commit/9783beef56602a31e0baa075327457d492039c28), tree `d7d717d0025538ac1d7f17f9c55c1822c0e020cc`.
[Release run 49035463340, attempt 1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49035463340/attempts/1) qualified
one closed archive through 13 gates before publication: resolve, three
general OS checks, retained research, pack and seven native Linux lanes.
npm publication succeeded. Immediate registry readback returned E404,
so GitHub Release creation was skipped and the original run retained
that failure; its cause is not inferred from the response.
[Recovery run 49037465929, attempt 1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49037465929)
verified identical npm bytes and created the GitHub Release without
another npm publication. Source, tag and archive remained unchanged.
Both receipts are retained in the [publication receipt](DISTRIBUTION.md#published-0101--artifact-identity).
The source integration and its normal installed-proof tarball have separate
[receipts](plans/operation-dominance/CLOSEOUT-2026-12.md).

The canonical tag-triggered `release.yml` path retains general Linux, macOS
and Windows checks and seven native Linux lanes over the same archive.
The legacy `scripts/release.sh` is not this staged-archive publication path.

## Historical 0.9.0 publication

The historical npm/GitHub publication is [0.9.0](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.9.0), confirmed on 12 December 2026. It adds the integrated GraphQL route, verified original storage, literal recall search and readable-output preservation fixes. [PR #255](https://github.com/gustavomhss/HuGR-Lean/pull/255) closed the product integration; its evidence is retained in [delivery status](DELIVERY.md). The [original release run](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49009085268) passed its 12 qualification gates and completed npm publication. Its immediate registry readback returned E404, so the GitHub Release step was skipped; this observation does not establish the cause of the registry response. The [separate recovery run](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49012807508) verified exact npm bytes and created the GitHub Release without publishing to npm again. The [distribution ledger](DISTRIBUTION.md#published-090--artifact-identity) records the artifact identity and both receipts.

The approved 0.9.0 release cut is
[`493d56c78123c182305ed09e36a02ac6ed3a61e5`](https://github.com/gustavomhss/HuGR-Lean/commit/493d56c78123c182305ed09e36a02ac6ed3a61e5).
Archive qualification and npm publication belong to the original run; final
registry readback and GitHub Release creation belong to the recovery run. Both
executions bind this same source and archive; the original workflow's readback
failure remains part of the record.
The later Deployment #257, ReplicaSet #258 and Node #259 summaries, together
with the readable test-report and IaC additions, were delivered separately
in 0.10.1 and are excluded from this cut. Their integration is recorded in the
[finite closeout](plans/operation-dominance/CLOSEOUT-2026-12.md). Reconciling branch documentation does not move the release tag
or qualify a replacement archive.

## Historical 0.8.0 candidate closeout (before publication)

The 0.8.0 candidate [#232](https://github.com/gustavomhss/HuGR-Lean/pull/232) passed the complete no-publication
rehearsal and merged into delivery with an identical tested tree. The
[immutable rehearsal record](DISTRIBUTION.md#qualified-080-candidate--immutable-rehearsal-evidence)
binds the source, package digest and all six native lanes. Editorial or later
source changes require a fresh exact-artifact gate. At the dated closeout,
the latest public npm/GitHub release remained
[v0.7.0](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.7.0) until an
explicitly authorized `v0.8.0` tag runs the complete release workflow, registry
readback and GitHub Release creation.

The candidate includes Docker tables, Turborepo warning navigation, foreground
HTTP JSON, Kubernetes Pod JSON v2 and the supported foreground-terminal GitHub
Actions matrix-log route and the existing qualified Linux Bash generic captured-shell entry.
Ordinary non-TTY direct calls and ambiguous/unqualified routes remain native. Kafka,
complete-request/Git-context, event-stream and structural-encoder research are
not active product capabilities. See the [0.8.0 changelog](../CHANGELOG.md#080--2026-12-08),
[extension guide](EXTENSIONS.md), [qualification index](benchmark/EXTENSION-RESULTS.md),
[feature ledger](FEATURES.md) and [showcase claim sheet](SHOWCASE-0.8.0.md).

The owner's merge authorization for #232 did not authorize a tag, npm publication or GitHub Release.

## Current publication gate

The release workflow resolves the requested tag to a single commit and requires
that the triggering GitHub ref and SHA match that tag/commit for provenance.
A manual dispatch must select the tag itself as its workflow ref, not a branch
with a tag string as input. It runs the
normal test partition on Linux/macOS/Windows (Node 22.17.1) and the six retained
research test files on the exact pinned Linux x64 Node 24.22.3 distribution. The
latter are evidence validation, not additional live-model experiments. The
retained Protocol 8 Kafka fixture test runs its unchanged byte-exact driver in
an isolated root populated with the manifest from its hash-verified historical
archive. A new product version does not change those archived inputs; the test
still rejects both candidate and bundled manifest mutations. Prospective installed
kubectl checks separately verify the original historical manifest hashes against
Git, allow only the exact reviewed test entrypoint changes and coherent version
identities, require the installed manifest bytes to match the candidate, and keep
all 14 other frozen source hashes strict. The prospective CLI admission accepts only the original entrypoint or
explicitly reviewed compositions. The scoped activation and verified recovery
variant pins the exact CLI, raw implementation and dependencies from
[the integrated source](https://github.com/gustavomhss/HuGR-Lean/commit/884e8c9e3d622133e1c8c5fd24021583ee73f568).
It retains the separate GH recall, literal-search and agent-check variants. It pins the
complete CLI delta and imported recovery helpers, and admits only the reviewed
raw-entry identities, including verified GraphQL storage with recall search.
The receipt records the selected admission and raw-entry mode; unrelated CLI,
helper or frozen-source changes remain rejected. This is not #217 acceptance or activation approval.
Historical model experiments
and their 17-file identity remain immutable; the new installed proof is a
separate observation. The read-only
pack job stages only the closed package surface using the installed-smoke staging
helper. Direct npm packing of the repository can implicitly include nested fixture
README and LICENSE files; it is not the publication route. The canonical pack
script [pack-release-candidate.sh](../scripts/pack-release-candidate.sh)
then independently inspects the archive inventory, compares every member
to the checked source/build, checks inline local links in the four shipped public Markdown documents against the actual package inventory, checks package and npm integrity metadata, and runs
the existing installed corpus/API/plugin/raw/CLI smoke against a byte-identical
copy of that exact archive. It retains the tarball, npm pack metadata, checksum
and source identity. The required [native release gate](../.github/workflows/release-native-checks.yml)
installs that same archive on eight Linux lanes: Docker/controlled curl faults,
both pinned kubectl versions across Bash and Zsh (including deterministic
local OpenCode transport on Bash), and the qualified GitHub Actions generic
captured-shell route (explicit/global, adverse process boundaries, restored
mutation controls and pinned real log recovery), plus `readable-reports` for
the readable resource/test/IaC reports and verified original recall, plus
`readable-noise` for the explicit-shell Docker and grouped Turbo retained
replay and cancellation proof. Both lanes consume the exact archive emitted by the release pack job; it
must not substitute a fresh pack. Each lane verifies the archive digest before and
after the native proof. The publication job cannot run unless all eight lanes
and the general/retained checks succeed. This gate has no external model
inference; it is not a replacement for the feature-specific empirical
acceptance evidence. The historical kubectl fixture downloads must still
match their pinned identities; missing/expired evidence fails closed rather
than permitting a substitute. The publish job downloads that archive and independently
validates the same closed handoff before publishing it without lifecycle scripts;
it does not rebuild the package with publication privileges. A registry lookup
failure or moved/missing tag must stop publication. After npm publish succeeds,
the read-only [registry readback](../scripts/npm-registry-readback.sh) retrieves
exact-version metadata and a fresh archive from the public npm registry, verifies
package name/version, the expected registry URL, SHA-1 and SHA-512 integrity and
byte-for-byte identity with the checked tarball. After the 0.12.1 release,
the interval between the twelve bounded reads increased to 45 seconds to cover
observed propagation delays and a five-minute cached 404. A readable mismatch
still fails immediately. GitHub release creation cannot
run if that check fails. A registry propagation error is a recovery case, not
permission to publish again. See the [release gate](../.github/workflows/release.yml)
and [candidate checks](../.github/workflows/release-checks.yml).

Before tagging a new version, reconcile all current status surfaces (README,
feature ledger, coverage, extension/CLI manuals, skill, release and distribution
notes, security guidance and benchmark index) with the exact selected tree. Move
only accepted routes out of pending/research status. Keep prior release and
benchmark identities immutable, update the manifest and lockfile together, and
write the corresponding dated changelog and release notes. Re-run the relevant
installed-host gates on the final candidate. A Linux-only rehearsal is not a
three-platform release or evidence of universal host support. Before publication, independently review the public source snapshot and retained evidence for credentials, private information, third-party license/notice obligations, and archive retention. A bounded pattern screen is not a complete history or license clearance; unresolved findings block release.

npm publication and GitHub release creation are separate operations. If npm
succeeds but registry readback or release creation fails, do not rerun publication
or repack. Verify
the published tarball against the retained exact artifact digest, confirm the
original tag binding and recover the GitHub release assets/notes through a
separately authorized recovery action. The archive is retained for 30 days by
this workflow; maintain an independent release evidence record before it expires.
Tag checks reduce accidental drift but cannot make two registries atomic or
prevent a later authorized tag move.

## 0.16.2 — 2026-12-24

Use `npx --yes hugr-lean@0.16.2 mcp` to start the local stdio server.
The MCP Registry identity is `io.github.gustavomhss/hugr-lean`.
See [MCP recall](https://github.com/gustavomhss/HuGR-Lean/blob/v0.16.2/README.md#mcp-recall)
for client setup and local log access. CLI behavior is unchanged from 0.16.0.

## 0.16.1 — 2026-12-17

The package now declares its MCP Registry identity, `io.github.gustavomhss/hugr-lean`.
Run `npx --yes hugr-lean@0.16.1 mcp` to serve `lean_recall` locally over stdio.
The [configuration guide](https://github.com/gustavomhss/HuGR-Lean/blob/v0.16.1/README.md#mcp-recall)
covers selective retrieval, full replay and access to local logs. CLI behavior,
storage defaults and runtime dependencies are unchanged.

## 0.16.0 — 2026-12-17

Use a trusted MCP client to query an original saved by Lean. Start the
stdio server with `npx --yes hugr-lean@0.16.0 mcp`, or use
`hugr-lean mcp` with an installed copy. The CLI still works independently.
No global activation or additional runtime dependency is required.

The server exposes one tool, `lean_recall`. Use an ID from `filter --receipt`
with a test name, search term, error marker, timing query or line selection.
Read the last lines with `tail`, or start at `offset` and pass the returned
`next` object as the next call's arguments. Pages fit in 8 KiB of JSON before
framing. A changed or unavailable original stops a continuation.

An ID alone returns the full original. Plaintext logs can contain secrets.
A client with an ID can read across projects under the same account and may
forward results to a provider. Existing retention rules still apply.
See the [configuration and examples](https://github.com/gustavomhss/HuGR-Lean/blob/v0.16.0/README.md#optional-mcp-recall).

## 0.15.0 — 2026-12-16

### Inspect a saved report

Use `hugr-lean filter --receipt` with your usual filter options. When Lean
shortens a report, it writes a JSON receipt with that report’s verified ID
to stderr. Keep the streams separate. The default output stays unchanged.

Use `hugr-lean recall ID --test "checkout"`, `--errors`, `--slowest 5` or
`--around 249` to inspect selected rows. Add `--context 0` to a literal
search to receive just the matching lines. Search JSON includes line numbers
and truncation status, with at most ten ranges and 8,192 bytes. Error markers
can miss failures. Only reported test durations enter the ranking.

Run `hugr-lean recall --help` or `hugr-lean doctor --agent` for discovery.
The existing `lean_recall` tool supports the same queries. Originals are
stored locally in plaintext with a configurable 72-hour default retention.

### Optional execution with Omni

Lean still has zero runtime dependencies. Existing commands, including
`doctor --agent`, activation, `launch` and `filter`, work independently of Omni.

Install Lean with `npm install -g hugr-lean@0.15.0`.
For supervised commands only, separately install `npm install -g hugr-omni@0.1.0`
in the same npm prefix. Then try
`hugr-lean omni -- node --test --test-reporter=tap demo.cjs`.
Only this command loads Omni. Missing support stops before starting the program.
The child receives closed stdin and separate output streams. Lean verifies local
recovery before shortening a recognized successful report.

## 0.14.0 — 2026-12-15

### Check local storage before upgrading

Lean now verifies a local copy of the original before showing a shorter report
unless that report has an exact inverse. This includes `hugr-lean filter`.
A storage or verification failure leaves the original output intact.

Records are local plaintext and may contain sensitive information. New records
expire after 72 hours by default. Set `HUGR_LEAN_RAW_TTL_HOURS` to a positive
integer or `never` to change that for future writes. The default 64 MiB store
keeps unexpired records when full and declines new reductions that need storage.
Use `hugr-lean raw list` to find a record, `hugr-lean recall ID --find TEXT` or
`hugr-lean recall ID --lines A-B` to inspect part of it, and `hugr-lean raw get ID`
for the complete original.

The optional OpenCode adapter now defaults to `lossless` with verified storage.
With `raw: false` it leaves output unchanged. Explicit `summarize` mode can
shorten failed or unknown output.

### Install and choose the activation scope

Once published, install this version with `npm install -g hugr-lean@0.14.0`.
Check `hugr-lean --version` before enabling it.

Use `hugr-lean on --process -- <program>` for one process tree. Persistent
`hugr-lean on --repo` and `hugr-lean on --repo --branch` install startup blocks
and check the current repository or branch at command entry. Preview removal
with `hugr-lean uninstall --dry-run`. Run `hugr-lean uninstall` before removing
the npm package. Saved records remain unless you explicitly request `--purge`.

The [native shell checks](https://github.com/gustavomhss/HuGR-Lean/blob/884e8c9e3d622133e1c8c5fd24021583ee73f568/docs/plans/NATIVE-SHELL-COVERAGE.md)
show the limits of process activation. Stock Codex CLI 0.152.0 and OpenCode
1.19.4 pinned to `/bin/sh` kept the full search result on macOS. OpenCode
inheriting `SHELL` grouped the same result. Test the command inside your host.

## 0.13.0 — 2026-12-15

### Node spec support

Lean recognizes the default spec output of `node --test` on modern Node and
the explicit `--test-reporter=spec` option. Complete, flat reports with
only silent passes keep all eight original summary lines. Test names and
individual durations remain in the original log. Failures, diagnostics,
skips, TODOs, nested suites and inconsistent summaries pass through intact.

Run `npx --yes hugr-lean@0.13.0 --version` to verify the CLI. The
[README](https://github.com/gustavomhss/HuGR-Lean/blob/v0.13.0/README.md#try-lean)
includes TAP and spec demos with a byte-for-byte failure check.

The [paired study](https://github.com/gustavomhss/HuGR-Lean/blob/38a6b7d338cf0d88f20099ed7d1acf91a6f419da/docs/benchmark/agent-tasks/repository/README.md)
used four repository test reports from the candidate. Output fell from
1,028 to 444 tokens. Both conditions scored 8/8. Total model usage went
from 13,111 to 13,005 tokens, with two additional requests for originals.
This single-model study does not predict savings for other workloads.

## 0.12.1 — 2026-12-15

### Check Lean inside your agent

- Run `hugr-lean doctor --agent` in your agent’s shell tool. The report separates
  global activation from a live search through a detected Lean shell. Run the
  printed verification command in a separate call to check what the agent sees.
  Add `--json` for structured output. Plain `doctor` keeps its existing format.
- `on` and `status` flag a possible conflict with `NODE_OPTIONS` without
  printing its value.
- [Complete-task measurements](https://github.com/gustavomhss/HuGR-Lean/blob/12f39ba5fddaaacdf1f43b2fac2fa71c5c7f197d/docs/benchmark/agent-tasks/README.md)
  use 0.11.0 reports. With an 8,192-token response budget, both conditions
  scored 8/8. Total tokens fell from 67,115 to 39,559 across those trials.
  One investigation used 18.80% more tokens. The smaller-budget pilot scored
  4/8 in each condition.

### Unpublished candidate

The [0.12.0 run](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49466968613)
stopped before npm publication. The native kubectl proof rejected the CLI
entry change. Version 0.12.1 pins the diagnostic and its dependencies for
that proof and retains the original codec checks.

## 0.11.0 — 2026-12-13

Install only after the version is published and the registry archive is verified:

```sh
npm install -g hugr-lean@0.11.0
```

### Readable noise reduction

- Count only validated silent passes in the exact retained Jest 30.2.0 JSON
  command; preserve native stderr, diagnostics, retries, unknown records and
  exact original stdout recovery.
- Share literal identical artifact inventories across the exact grouped Turbo
  command, preserving task identities, distinct lists, warnings and native
  stderr. Default and interactive routes are not newly admitted.
- Group consecutive Docker replicas with identical routine fields on the
  explicitly invoked Linux Bash `hugr-lean-shell` route. Exceptional rows stay
  literal; return native stdout unless the complete view saves at least 70%
  in bytes with verified raw recall. Global activation remains unchanged.
- Require at least 1 KiB and 10% displayed-byte reduction for mixed-failure
  TAP summaries, including the full recovery receipt; otherwise retain the
  original. Historical task economics remain partial improvement, not
  demonstrated savings versus native.

Integrated Linux evidence: Docker 75.36% live and 75.90% frozen local display
tokens; Turbo 80.48% grouped displayed bytes; 3,242 general tests pass with no
failures and five existing skips. These are bounded observations, not total
task-token savings or release-archive certification.

## 0.10.2 — 2026-12-12
This version consolidates routine output in the existing readable test-report
and completed IaC routes. Silent passes are counted by suite; complete failure,
retry/flaky and unknown records remain visible with source associations. Known
Playwright skip wrappers become compact while every original value and complete
annotation array remains. Validated routine timing/configuration stays in the
full original, while unknown or diagnostic metadata remains visible.

IaC changes use a table with named columns and original JSON values. A provider
is shared only when all original lexemes are identical. Every timestamp,
address, action, reason, source line and non-change event retains its association
and order. Process admission and verified original recovery keep their existing
contracts.

The installed proof now requires at least 70% weighted UTF-8 byte reduction and
a strict majority of cases reaching 70% in each frozen baseline cohort: five
test reports and eighteen IaC sources. The complete displayed footer counts in
the measurement. Source identities and hashes are fixed, and individual results
remain explicit. This is not a token or end-to-end task-cost claim.

Exact-version npm readback retries bounded reads after publication. It never
repeats publication, and readable but mismatching identity, integrity or archive
bytes still stop the release immediately.

## 0.10.1 — 2026-12-12

### Release qualification repair

- Target the existing outer-FIFO preservation mutation at the shared
  `captured-shell` module, where its unchanged admission guard now lives.
  Keep both mutation assertions, expected failures, exact source restoration
  and the final restored-green replay unchanged.
- Retain the failed, unpublished `v0.10.0` tag and its release evidence. Its
  native GH lane stopped before publication because the mutation probe still
  targeted the former module; this version does not move that tag or reuse
  its archive as a published 0.10.1 package.
- Carry the five bounded report families documented in the 0.10.0 candidate
  notes below: Deployment, ReplicaSet and Node inventories; readable
  Vitest/Playwright JSON; and completed Terraform/OpenTofu plan events.
  Original diagnostics and verified full raw recall keep the same contract.
- Qualify the new versioned archive through the unchanged canonical release
  matrix and exact npm byte readback. This repair adds no product route,
  producer campaign, external model call or new registry/activation ID.

## 0.10.0 — 2026-12-12

This version adds readable JSON test reports for the evidenced literal Vitest
and Playwright commands. Known passes without reported diagnostics may shorten;
complete retry/flaky/skip records, prior failure messages, logs, attachments and
unknown material keep their original source association. Missing attempt history
is not inferred. Jest, permanent failures and original process stderr remain
native. See the [test-report scope](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/TEST-REPORTS.md).

Completed Terraform/OpenTofu plan-event reports retain original timestamps,
resource addresses, actions, reasons and provider declarations. Native plan
counts reconcile, including replacement contributions, while diagnostics,
outputs, unknown events and tails remain literal and ordered. Only the exact
archived plan commands and event identities are admitted; state, saved plans,
apply and live streaming remain outside this scope. See
[IaC plan events](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/IAC-PLAN-EVENTS.md).

The version also adds three Kubernetes inventory views. Deployments retain
complete original status. ReplicaSets retain owner references/status and display
declared Deployment controller references. Nodes retain labels/spec and every
non-image status value; known image catalogs become entry counts with full
details in raw. No health or scheduling conclusions are inferred. The
[coverage inventory](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/COVERAGE.md)
links each literal command and source grammar.

These additions reuse the existing explicitly selected Linux Bash completed
capture and default verified original store. A smaller view appears only after
the original has been saved and read back. Full, line-range and literal-search
recall are ordinary use. Unsupported commands, native failures, process stderr,
uncertain capture, cancellation and unavailable storage keep native results.
There are no new activation programs, registry IDs, model calls or codec dependencies.

The release gate adds `readable-reports` to the six existing native Linux lanes,
all consuming the same checked archive. General checks remain on Linux, macOS
and Windows, followed by exact npm byte readback before GitHub Release creation.
SQL #243 is archived unmerged on HOLD; no SQL runtime route is promoted.
Historical research scores remain attached to their original experiments.
Candidate, qualification and archive receipts are recorded in the
[delivery closeout](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/plans/operation-dominance/CLOSEOUT-2026-12.md)
and [distribution ledger](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/DISTRIBUTION.md).

## 0.9.0 — 2026-12-12

```sh
npm install -g hugr-lean@0.9.0
hugr-lean on
```

This release adds the supported GraphQL introspection view to the normal
foreground curl route: canonical GET and literal JSON POST on the qualified Linux
Bash boundary. The complete original is stored and verified before a smaller
schema view is shown. Unsupported inputs and uncertain storage preserve the
original; see [the exact invocation and limits](https://github.com/gustavomhss/HuGR-Lean/blob/v0.9.0/docs/GRAPHQL.md).

The explicit summary API can remove silent passing blocks from complete flat Node
TAP reports that contain failures while retaining every failure block and final
counter verbatim. Accepted profile presentations remain intact. Required storage
failure or a final view that is not smaller preserves the original presentation.
This does not broaden native process activation or the conservative filter.

Original-output recall now supports bounded literal search with original line
coordinates and explicit incomplete results, alongside full and line-range
recovery. Structured event occurrences stay explicit; ambiguous generated JSON
references preserve their input; foreground ESLint keeps its exact transcript.
`RawStore.putVerified()` verifies original publication before returning its ID
and retains the existing raw/2 storage format.

Retrieving the original is ordinary use. There is no universal reduction target
or new model-utility claim. Kafka, guarded context compression and other retained
research remain outside automatic product activation. The release workflow
qualifies one closed archive and verifies the bytes read back from npm.

## 0.8.0 — 2026-12-08

```sh
npm install -g hugr-lean@0.8.0
hugr-lean on
```

This release adds conservative route-specific compaction for Docker container
tables, captured Turborepo reports, foreground HTTP JSON, Kubernetes Pod JSON v2
and foreground Bash/Zsh GitHub Actions matrix logs plus the qualified Linux Bash
generic captured-shell route. Kubernetes and GitHub Actions
views provide verified local recovery; unsupported, failed, redirected, piped or
ambiguous forms preserve native output according to each route's contract.

The release pipeline now packs one closed archive, validates the general suite on
Linux, macOS and Windows, runs the pinned retained-research partition, reuses the
same archive across six native Linux lanes, including the generic GH route, rejects archive mutation and verifies
the bytes read back from npm before creating the GitHub Release. The native process
contract forbids harness-specific hooks, command rewrites and permission-policy
workarounds; ordinary non-TTY direct GitHub CLI calls and unqualified routes remain native.

Measured results are workload-specific: Docker 26.27–29.30% fewer stdout bytes;
Turborepo 40.27% fewer bytes in one 32-task replay; HTTP JSON 75.65% fewer local
tokens across the original six payloads; Kubernetes 67.12–76.33% fewer first-view
tokens across four fixed cases; and the qualified OpenHands GitHub Actions case
reduced 5,079,389 to 8,703 bytes with exact original recovery. The separate final #233
pinned real matrix proof counted 2,034,193 to 3,291 (explicit captured shell) or 3,290
(global managed shell) local o200k_base output tokens, both 99.84% rounded, with exact recall.
These units and
capture boundaries are not interchangeable or universal speed/accuracy claims.

Structural encoders, guarded Git-context compression, Kafka/multi-hop and event
streams remain research-only and are not activated by this release.

## 0.7.0 — 2026-12-03

```sh
npm install -g hugr-lean@0.7.0
hugr-lean on --terminal
```

In the managed Bash or Zsh session, run `bun install`, `bun build` and
`bun test` normally. Lean compacts supported reports and keeps Bun's
foreground process, diagnostics, failures and exit status. Use
`hugr-lean terminal` to open another managed session while Lean is on.
The managed terminal requires Linux or macOS, Node.js 22.15 or newer
and system Ruby.

This release also adds coverage for supported verbose TypeScript reference
builds, Vite, Vitest and ESLint. Supported scripts work through Bun, npm,
pnpm and Yarn. The [CLI manual](https://github.com/gustavomhss/HuGR-Lean/blob/v0.7.0/src/cli/MANUAL.md#global-activation)
lists the qualifying forms and configurations.

The installed Bun terminal matrix exercised Bun 1.3.14 and 1.4.5 in Bash
and Zsh on Ubuntu and macOS Intel. It verified report reduction, diagnostic
and exit-code preservation, native SIGKILL behavior, one signal per resize,
and identical lockfiles and build artifacts.
[Verification for the managed terminal](https://github.com/gustavomhss/HuGR-Lean/pull/185).

## 0.6.0 — 2026-12-03

```sh
npm install -g hugr-lean@0.6.0
hugr-lean on
```

Global activation requires Bash or Zsh on Linux or macOS and Node.js 22.15 or newer.
Open a normal terminal after the first setup. `hugr-lean status` reports the setting
and `hugr-lean off` restores native output in sessions that have loaded the configured PATH.
Harnesses continue using their own shell tools. Managed shell lookup uses `bash` or `sh`
through PATH. Direct terminal filtering initially supports numbered ripgrep with explicit
filenames, no headings and no color. Applications with an independent environment or
absolute executable paths continue on their native paths.

In the installed macOS proof, the same real ripgrep command fell from 248 to 149 UTF-8
bytes in interactive Zsh and from 247 to 148 in Goose 1.61.1's native shell tool. Both
retained all five numbered results and the complete missing-file diagnostic. A single
`off` restored the original output with the shell still open.
[Global activation and proof](https://github.com/gustavomhss/HuGR-Lean/pull/171).

Use `hugr-lean launch -- <program> [args...]` to enable the collector for one launched
process tree, through inherited `SHELL` and PATH.
[Process launcher](https://github.com/gustavomhss/HuGR-Lean/pull/169).

## 0.5.0 — 2026-12-02

Install with `npm install -g hugr-lean@0.5.0`. Select the absolute path of `hugr-lean-shell`
in the harness's native shell setting and point `HUGR_LEAN_REAL_SHELL` at the original shell.

On POSIX, commands stay in the harness's process group while a separate process reads their
output pipes. If the group receives SIGKILL, that reader can deliver bytes already written
while the harness keeps the pipes open. Only recognized, complete output from successful
commands can reduce. The collector keeps stdout and stderr independently writable.

- Pi 0.73.1 used its built-in Bash tool and `shellPath`. A successful Cargo fixture fell
  from 1,057 to 248 bytes. The model received all 1,057 original bytes after a group SIGKILL.
- OpenCode 1.19.4 used its built-in Bash tool and `shell`. A successful Cargo fixture fell
  from 1,058 to 248 bytes. After a group SIGKILL, the native tool record retained all
  1,058 original bytes and the model received OpenCode's usual tool error.

See [native shell setup](https://github.com/gustavomhss/HuGR-Lean/blob/v0.5.0/src/cli/MANUAL.md#native-shell-selection) and the
[test evidence](https://github.com/gustavomhss/HuGR-Lean/pull/166).

## 0.4.1 — 2026-12-02

This patch improves output preservation and local recovery. The standalone CLI and TypeScript
library can be used from any integration that supplies actual execution facts. OpenCode is the
included plugin.

- Preserve recognized shell diagnostics across carriage-return frames and long continuation blocks.
- Respect the read budget for complete rows and apply the OpenCode input cap on every native text path.
- Show `hugr-lean recall <id>` in recovery footers. The OpenCode tool remains `lean_recall`.
- Publish a complete recovery record before evicting unexpired originals, and retain both errors
  when an operation and its cleanup fail.

For conservative filtering of failed or unknown shell observations, use `hugr-lean filter` or
set `mode` to `lossless` in the plugin options. The summarize mode identifies diagnostics using
text patterns and saves recoverable originals locally subject to eviction and expiration.
The read budget excludes the recall line.

## 0.4.0 — 2026-10-12

First npm release: `npm install hugr-lean`, or add `"hugr-lean"` to the `plugin` list in `opencode.json`.

### What changed

- New default `mode: "summarize"`. Large `bash` output (above 4 KiB) keeps head, tail and failure lines;
  `read` and `webfetch` cap at 8 KiB (read names the next `offset`). Thresholds are configurable.
- Failures stay whole: on a nonzero or unknown exit every failure line and its continuation block is kept.
- Every lossy summary stores the complete original locally and ends with `[full output: lean recall <id>]`.
  The model recalls it with the `lean_recall` tool; people use `hugr-lean recall <id> [--lines A-B]`.
- Lossless cleanup with no recall: ANSI and carriage-return stripping, repeated-line marking,
  read line-number compaction.
- `mode: "lossless"` keeps the 0.3 exact-evidence behavior.

### Numbers

Offline replay over 27 recorded OpenCode session databases (343,045 tool calls, 1,626.1 MB):
**41.3% fewer tool-output bytes** with the defaults (bash 58.3%, file read 36.7%, webfetch 60.8%).
This is an upper bound: it cannot count the bytes added back by recall or follow-up reads, it is one
developer's corpus, and bytes are not tokens. Details: `docs/BENCHMARK_REAL.md`.

### Upgrading from 0.3

Summaries are now on by default and need the local store (`~/.cache/hugr-lean/raw`, 64 MiB,
seven days, oldest evicted first). For the previous behavior set `"mode": "lossless"`.
`"raw": false` disables storage and therefore summaries.

### Verification

- Local (macOS, Node 22.17.1): `npm pack --dry-run` and `npm publish --dry-run --provenance=false`
  pass with no `npm pkg fix` changes; 191 files, about 205 kB packed.
- Real host, OpenCode 1.18.17 on macOS with an isolated HOME/XDG and a local model mock:
  the installed tarball reduced a Cargo log 1,058 → 248 bytes through both the file route and the
  `"hugr-lean"` package-name route (tuple `enabled` true/false); failed output (exit 101) stayed exact,
  small unknown output reached the model with only CRLF → LF under the summarize default and byte-exact
  under `mode: "lossless"`; raw off created no store, raw on stored one original recovered exactly by
  the CLI; a failing 16,647-byte build log was summarized to 3,249 bytes with its failure lines and a
  recovery line, and `hugr-lean recall` returned the exact original and the requested line range.
- CI: Node 22.17.1 on Linux, macOS and Windows runs structure, typecheck, tests, build, installed smoke
  and pack before publishing. Linux and Windows OpenCode hosts are not separately proven.

### Assets

`hugr-lean-0.4.0.tgz` and `hugr-lean-0.4.0.tgz.sha256`. The npm package is published from
GitHub Actions with provenance.

## 0.2.0 — 2026-09-30

> **Historical notice — 2026-09-30:** This record describes the original 0.2.0 delivery,
> source `69607794cbb2a3ce6707a509777ac648aa859bdd`. Its CI results, assets and reproduction
> commands remain historical; they do not certify the current candidate or asset availability
> at `gustavomhss/HuGR-Lean`. The new destination is source-only for this handoff.
> Current candidate/local-proof/CI status and pending human decisions are in
> [DELIVERY.md](DELIVERY.md); artifact identities are in [DISTRIBUTION.md](DISTRIBUTION.md).
> No new release or npm publication is announced here. The original results below are unchanged.

### Delivered
- One MIT TypeScript package, five modules: core, profiles, raw, opencode, cli.
- Eight reducing profiles; tsc and unsupported variants explicitly preserve original.
- Per-module README, ownership, maintenance, manual and blast radius.
- Compiled JavaScript/declarations, installed CLI, notices and pinned fixture provenance.

### Verification
- `npm run check`: 294 local tests passed, zero skipped; structure/typecheck/build passed.
- CI: Node 22 on Linux/macOS/Windows, including clean-installed tarball smoke.
- Real host: OpenCode 1.18.17 macOS x64 legacy route, local deterministic model mock.
- File and package-name loading, tuple enable/disable, failed and unknown output preservation.
- `opencode-raw-smoke.mjs`: raw off creates no store; raw on persists one material original;
  actual host-runtime storage and Node CLI recovery agree exactly, including Unicode.
- Core preservation guard removed deliberately: required-span test failed; restored source and test passed.
- Cargo streaming refinement preserves the previous grammar; differential and mutation checks passed.
- Measured p95 (20 warmups, 100 samples), background load recorded: core 4.584/17.247 ms,
  raw-off adapter 4.082/17.438 ms for 256 KiB/1 MiB. All four engineering budgets met.
  These are mechanical workload measurements, not universal token/cost/quality claims.

### Reproduce
```sh
npm ci
npm run check
npm run smoke
npm run benchmark
OPENCODE_BIN=/absolute/path/opencode node scripts/package-smoke.mjs --opencode
OPENCODE_BIN=/absolute/path/opencode node scripts/opencode-raw-smoke.mjs
```
Optional `HUGR_SMOKE_DEPS` reuses a validated isolated SDK installation, never user configuration.

### Distribution
GitHub release provides `hugr-lean-0.2.0.tgz` and SHA-256 checksum. Install/enable/upgrade/remove
instructions are in README. npm registry publication requires valid authentication; `npm whoami`
returned `E401` during this delivery. Registry availability is not implied by tarball or loader proof.

### Scope and compatibility
See COVERAGE.md and OPENCODE.md. Profiles use complete admitted native grammars; failures,
unknown output, truncation, overlap or invalid evidence keep original. Real-host proof applies to
the tested route/version/platform; CI proves the package/core/CLI/storage paths it executes.

## Native launch distribution follow-up (unpublished)

The single closed npm archive is assembled from independent native Linux x64 and arm64 builders; no consumer rebuild or install script is permitted. `native-launch-build.yml` binds the actual static link/object to exact architecture, Ubuntu package/source versions, licenses and corresponding source/relink kit. `native-launch-pack.yml` assembles and verifies both native subtrees, notices and source-kit identity, then uses the same closed pack script. `native-launch-consumers.yml` checks the same tarball SHA on Linux x64/arm64, macOS Intel/ARM, Windows standalone and pinned Alpine/musl fallback. Unsupported libc/architecture does not acquire process-launch activation. This is a bounded qualified matrix, not a general libc/security guarantee.

Static linking introduces corresponding-source obligations. The source/relink kit includes exact Ubuntu source packages and patches, actual generated C/object/link map, linked input/toolchain versions, notices and relink instructions. Its temporary Actions retention is not durable distribution. Before any release, the owner must arrange a reviewed durable source/relink delivery route for **all** publication channels, preserve the exact kit/source identity, and qualify that delivery. The draft release job deliberately stops before trusted publishing until a separate approved change supplies that route. Do not remove the hold solely because CI/source retrieval passed. See [glibc LGPL §6](https://sourceware.org/glibc/manual/2.39/html_mono/libc.html) and [GCC runtime exception](https://gcc.gnu.org/onlinedocs/libstdc++/manual/license.html); actual linked package notices govern their material. No claim of legal compliance or blanket MIT relicensing.
