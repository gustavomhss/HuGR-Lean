# GraphQL introspection in the normal package

**Published in 0.9.0, 12 December 2026.** The qualified GraphQL presentation is
included in the normal TypeScript build and npm package. The published release
uses frozen [source `493d56c7`](https://github.com/gustavomhss/HuGR-Lean/commit/493d56c78123c182305ed09e36a02ac6ed3a61e5);
its archive qualification and registry readback are recorded in the
[distribution ledger](DISTRIBUTION.md#published-090--artifact-identity).

## What the user receives

A recognized, complete introspection response becomes a compact schema view.
Application types, fields, arguments, defaults, descriptions and deprecations
remain available in the view. Standard introspection facts use the qualified
compact notation. The display is a readable schema presentation with metadata;
it is not a replacement JSON response or a general-purpose SDL input file.

The footer identifies the original byte count, SHA-256 and a local recall command:

```text
# original <bytes> bytes SHA-256 <digest>
[full output: hugr-lean recall <id>]
```

Run the printed recall command when the original response is more useful. The
original is written and read back successfully before the compact view is
published. The normal store keeps its raw/2 format, default 64 MiB capacity and
seven-day retention. Expired, purged or unavailable records are reported as
unavailable. If saving or verifying fails, the terminal receives the original.
See the [raw contract](../src/raw/MANUAL.md).

## Supported invocation

Use normal Lean activation and a supported foreground terminal. Version 0.9.0
qualifies Linux Bash with the existing native process wrapper and document
broker. There is no additional GraphQL installation step.

The query must match the exact [frozen query](../fixtures/graphql/query.graphql),
including whitespace. Its SHA-256 is
`5734100704c67c9132dcb506b454d99a042aed6b6b77faffa0b8e44d06d1a663`.
The query comes from the pinned GraphQL.js 16.11.0 full-introspection contract;
GraphQL.js is not a runtime dependency.

| Route | Actual arguments after `curl` |
| --- | --- |
| GET | `-q -fsS HTTPS_URL` with exactly one `query` parameter, encoded by `URLSearchParams` |
| Literal POST | `-q -fsS --request POST --header 'Content-Type: application/json' --data-raw BODY HTTPS_URL` |

For POST, `BODY` must be exactly `JSON.stringify({query})`: a sole `query` member,
no duplicate keys, extra variables or alternate JSON spelling. The HTTPS URL
must be canonical and have no query, fragment, credentials, curl glob or escape
syntax. The first arguments disable curl configuration and preserve its native
HTTP error behavior. Other option layouts remain outside this GraphQL route.

For example, save the linked query as `query.graphql`, then construct its literal
JSON body without modifying the query:

```sh
INTROSPECTION_BODY=$(node -e 'const fs=require("node:fs");process.stdout.write(JSON.stringify({query:fs.readFileSync("query.graphql","utf8")}))')
curl -q -fsS --request POST --header 'Content-Type: application/json' --data-raw "$INTROSPECTION_BODY" 'https://your-service.example/graphql'
```

The selector reads actual arguments. It never consumes stdin, opens a request
file, changes the command, sends an extra HTTP request or adjusts permissions.

## Preserved boundaries

- A recognized GraphQL route with `errors`, partial facts, malformed input or an
  unsupported schema returns the original response. Failed HTTP calls retain
  their native status and diagnostics.
- A response reduces only when the complete view, including its recovery footer,
  is smaller in UTF-8 bytes. There is no universal reduction percentage gate.
- Ordinary pipes, redirection, unsupported descriptors and unsupported POST
  options retain native execution. POST using `--data-binary @-` is not compacted.
- A GET that does not match the frozen GraphQL query keeps the existing generic
  JSON route. That route may change JSON presentation while preserving facts;
  it is not a promise of byte-exact passthrough for every arbitrary GraphQL GET.
- Core/profile registries, the explicit library API and the historical host
  adapter gain no new automatic GraphQL entry. Admission belongs to the existing
  foreground curl route.

The standard schema policy and the complete fact reconstruction checks remain
the same as in the archived candidate. Support is bounded; unknown custom-scalar
coercion or other GraphQL versions are not inferred from similar-looking JSON.

## Evidence reused and release qualification

The integration gate is complete for the merged source. The
[original 0.9.0 release run](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49009085268)
separately qualified the closed release archive and completed npm publication.
The [recovery receipt](DISTRIBUTION.md#published-090--artifact-identity) records the
subsequent exact-byte registry verification and GitHub Release creation. The
integration results below retain their original source and artifact scope;
they do not become new model measurements or wider host-compatibility claims.

| Evidence | What it establishes |
| --- | --- |
| [Numeric/GET result](https://github.com/gustavomhss/HuGR-Lean/blob/b58276435c2cea31c995ab2c44bc7bffbac0afb3/docs/plans/operation-dominance/W05-GRAPHQL-NUMERIC-RESULT.md) | Exact query binding, semantic admission and fact reconstruction; 38 archived sources, 24 accepted views, 14 refusals |
| [Literal POST result](https://github.com/gustavomhss/HuGR-Lean/blob/b58276435c2cea31c995ab2c44bc7bffbac0afb3/docs/plans/operation-dominance/W05-GRAPHQL-POST-LITERAL-RESULT.md) | Actual foreground GET/POST, negative native boundaries and exact CLI recovery in the research installation |
| [Muse result](https://github.com/gustavomhss/HuGR-Lean/blob/b58276435c2cea31c995ab2c44bc7bffbac0afb3/docs/plans/operation-dominance/W05-GRAPHQL-MUSE-V4-RESULT.md) | Eight paired tasks, 8/8 first-answer correctness in both arms, 16 calls and 70.33% lower pooled total tokens on that finite workload |
| [Source and fixture provenance](GRAPHQL-PROVENANCE.md) | Pinned original modules, exact archived sources/views and the TypeScript relocation |
| [Package integration workflow](../.github/workflows/graphql-delivery.yml) | Typecheck, architecture, focused preservation, mutation control, ordinary npm pack/install, 38-case parity and actual local HTTPS calls with CLI recall |
| [Final integrated package run 48998009117](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48998009117) | Commit `e27719dc352e56bd78217698eecbbbf113b13c65`: 214 checks passed, 38 installed cases, 13 local HTTPS curl requests and three exact recalls; merged through [#255](https://github.com/gustavomhss/HuGR-Lean/pull/255) without changing the tested tree |

Historical overlay installations did not qualify a normal package tarball. The
package integration workflow closes that specific gap; it does not repeat
the model trial or claim universal token savings. Its package, installed-file
inventory, complete outputs and recalls are retained together in the CI artifact.
The merged product integration and its retained package are recorded in [#255](https://github.com/gustavomhss/HuGR-Lean/pull/255).
The closed release archive and registry readback remain separate from this integration check.

## Decision to stop the storage experiments

On 12 December 2026 the user approved returning to GraphQL delivery after asking
whether the existing numbers were already sufficient. The standalone sub-10-ms
list target is no longer an isolated blocker for this integration. This is a
prospective priority decision, not a changed measurement or a latency PASS.

All earlier FAIL/HOLD results remain in the research branch. Raw/3, scan batch
eight and the proposed next profiling experiment are not adopted here. The
delivery baseline keeps its serial raw/2 scan; this change adds only verified
publication needed by the qualified GraphQL report. Prototype list timings are
not advertised as installed-package latency.
