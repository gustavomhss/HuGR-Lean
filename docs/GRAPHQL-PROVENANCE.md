# GraphQL source and evidence provenance

This delivery ports the already exercised W05 GraphQL projection into the normal
TypeScript package. The frozen query, admission decisions, compact body strings
and exact inverse remain the reference behavior. Native selection and recovery
compose with the existing CLI/process boundary; the pure modules do not acquire
filesystem, process or network I/O.

This record distinguishes retained research evidence from the package integration.
It does not claim publication, release, a new model trial or a new latency result.
The [native process contract](NATIVE-PROCESS-CONTRACT.md) remains authoritative.

## Source reuse and license

Donor repository: `gustavomhss/HuGR-Lean`, commit
[`bca809927f8465e9e9bee9d438072df8ce1299d6`](https://github.com/gustavomhss/HuGR-Lean/commit/bca809927f8465e9e9bee9d438072df8ce1299d6),
under the project's [MIT license](../LICENSE). Each donor path is
`scripts/dominance/w05-graphql-<name>.mjs`; its target is
`src/profiles/graphql/<name>.ts`.

| Name | Original source SHA-256 |
| --- | --- |
| `direct-render` | `5fddccabf8448320810453673ded21f1ddfaaeda2cb07561ba6ec5e72c7ca01c` |
| `inverse` | `4bf33941290202118c858dbca738934e19927798c6c1374153b07f749fa88935` |
| `admission-defaults` | `9ee5e4cdbf6027ad26061c7fdb077b896095da8a774f8246c9458a59648f87a3` |
| `admission-guard` | `7eb6e7aad63fb09a725d76d883830ba93ba3181c17b93da1acdb5525454dafa7` |
| `compact-render` | `f6b56ad32ddfe3a53e0c2c42f780bbcc55d875dc40f8dd877e5449a0598dfafd` |
| `pinned-contract` | `e0de7e05b91adc6893c0644df4a7c2e789002b39cb172fa181a788812a2de6b8` |
| `numeric-defaults` | `d62549c4b5c3455680d1c6e1d4cb27ca11f88f5419f5d138654282554f811bb5` |
| `numeric-guard` | `c696b89a65a201ae50430ee48f47407d9219ff2a185591674ef46137115c03aa` |
| `numeric-projection` | `2ee24ec5d62cf08b69e38cbfa4985f90ad59507c21421e3e73a2bbdfb4891e78` |

The port changes file names and import locations, adds TypeScript declarations
and narrows values for the package's strict compiler. The old import of the
already compiled structured-JSON parser becomes the corresponding normal source
import. There is no new GraphQL.js runtime dependency. Query identity, standard
fact fingerprints, canonical-default checks, fact ordering, renderer text and
inverse checks are preserved. `query.ts` extracts the unchanged frozen query hash,
reference depth and query-identity check from `inverse`; `inverse` re-exports
that API. The CLI can check query identity without eagerly importing the full
inverse and its `node:util` dependency. `types.ts` contains new type-only support
declarations, not copied runtime algorithms.

The CLI loads `numeric-projection` lazily inside the asynchronous reducer, after
native descriptor admission. Loading its `node:util` dependency earlier changes
stderr/O_NONBLOCK state on Node 22.17.1; the
[CLI maintenance contract](../src/cli/MAINTENANCE.md) records that boundary.
The extraction and lazy import change module-loading order, not the frozen query,
projection logic, constants or emitted body strings.

The [retained equivalence receipt](GRAPHQL-PROJECTION-EQUIVALENCE.json) records
local TypeScript 5.9.3 emit comparison for all nine modules against their unchanged
research copies at `b58276435c2cea31c995ab2c44bc7bffbac0afb3`. It relocates imports,
re-inlines the query extraction, removes comments and normalizes arrow-parameter
parentheses before comparison. All nine normalized JavaScript bodies match.
This is a source-normalization check, distinct from the retained fixture parity
below; it is not literal equality of the TypeScript files with their donors or
a new native, model or timing result.

The CLI composition derives from the same donor commit's
`scripts/dominance/w05-graphql-verified-overlay.mjs` and
`scripts/dominance/w05-graphql-post-{projection,overlay}.mjs`. Its product placement
must preserve the demonstrated selection and verified-recovery behavior, rather
than copying the disposable installer or changing a caller's invocation.

## Exact fixture retention and integration checks

The [fixture provenance](../fixtures/graphql/SOURCES.md) pins the original
artifact, query and manifest, records the only path relocation, and includes the
GraphQL.js MIT notice for generated standard descriptions. All 38 original source
cases are retained, including all 14 native/refusal controls. All 24 admitted
expected bodies are copied byte for byte. No fixture was recaptured, selectively
dropped, padded or regenerated during this integration.

The pure integration test imports the product projection from
`src/profiles/graphql/numeric-projection.ts`. It checks every retained source and
expected body, all original admissions/refusals, and equality between each
accepted body's inverse and the full parsed source. Focused controls exercise
query identity, duplicate decoded JSON keys, truncation/trailing data, changed
standard descriptions, nested canonical custom numbers, noncanonical `-0` and
`1.0`, altered displayed values and source array order.

Those checks establish parity of the port with preserved evidence. They do not
pretend to execute the old GraphQL.js oracle or native runs again. A complete
body comparison also does not substitute for package selection, real footer,
storage, signal or recovery checks at the CLI boundary. Those belong to the
integrated installed-package verification, using the unchanged caller command
and existing native admission contract.

## Qualifications already recorded

| Evidence | Evaluated source / run | Preserved conclusion |
| --- | --- | --- |
| Numeric semantics and HTTPS GET | `18420f6eef7b05e0e2dcedb413d806ea015ff90e` / [48889639767](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48889639767) | 178 semantic controls; all 38 original cases retained; 24 admitted and 14 refused; six original complete-output cohort floors pass. |
| Literal-body HTTPS POST | `bca809927f8465e9e9bee9d438072df8ce1299d6` / [48896529889](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48896529889) | 56 parser controls, 65 native controls, 119 requests, 26 actual CLI recalls and six cohort floors pass. Original piped-stdin POST remains native. |
| V4 task packet | `0e63f92cfd560e1a2a5a0854f9dcdc9b73eac9ac` / [48916033147](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48916033147) | Eight new task pairs, 16 actual POST captures and eight installed recalls; exact source/display facts and preserved raw/2 records. |
| Muse task utility | `f6174eb2d94a1c843e6f8e23b54eea44e40454ed` / [48918982302](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48918982302) | Both arms answer 8/8 tasks correctly on the first response; 16 calls, USD 0, no recall, repair or retry. |

The historical native installation used explicit overlays on a frozen package.
It qualified that composition, not a newly packed product release. The TypeScript
integration and its installed-package evidence must retain their own identity.
The historical 178 semantic controls are reused evidence, not an additional 178
tests claimed by this port's fixture replay.

The original semantic oracle is GraphQL.js 16.11.0 with the exact full query
SHA-256 `5734100704c67c9132dcb506b454d99a042aed6b6b77faffa0b8e44d06d1a663`.
It validates the supported printed introspection facts. It does not establish
arbitrary remote custom-scalar coercion or admission of other introspection
queries, producer versions or unsupported response shapes.

The recorded Muse model is `meta/muse-ember-1.1:free`, routed through Meta. Its
complete reported task consumption is 80,343 original-arm tokens versus 23,837
compact-arm tokens, a pooled reduction of 70.330956%. Already compact JSON tasks
save 61.4625%; formatted JSON tasks save 76.0486%. Both arms are correct on these
eight synthetic tasks. Reasoning tokens are already part of completion usage.
This evidence is not a universal model/task claim or a promise of 70% savings on
every input. No new provider execution follows from package integration.

## Current delivery decision and remaining scope

The owner explicitly ended latency exploration and prioritized completing the
GraphQL delivery. The 10-ms objective is therefore not an isolated blocker for
this integration. This is a prospective delivery decision: it does not turn any
historical FAIL/HOLD result into PASS, alter a measured denominator, or qualify a
new performance claim.

The current delivery retains the delivery branch's serial RawStore scan and ports
only the required verified-publication capability. It does not adopt the W05
batch-four scan, raw/3 format, batch eight, proof-reuse cache, sized reader or any
other rejected storage experiment. The existing exact recovery contract remains
necessary even though latency is no longer being optimized here.

The supported native scope is the documented canonical HTTPS GET and literal-body
POST under the already admitted terminal boundary. Ordinary pipes, redirection,
ambiguous descriptors, original POST stdin `@-`, unsupported query/body forms and
unqualified process boundaries retain their existing native behavior. A
nonmatching GET may still use the preexisting generic JSON route; its behavior
must remain unchanged rather than being mislabeled as a GraphQL refusal.

Installed integration, lead review and any separately authorized release remain
distinct from these preserved research conclusions. This document does not
claim a release, registry publication, all-platform native qualification or
successful GraphQL compaction of the original piped-stdin POST route.
