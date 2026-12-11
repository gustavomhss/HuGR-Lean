# W05 GraphQL — canonical numeric custom-scalar defaults

## Execution receipt

The first prospective run completed successfully at `18420f6eef7b05e0e2dcedb413d806ea015ff90e`: [Linux run 48889639767](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48889639767). All six original complete-output token gates pass. The [measured result and evidence identities](W05-GRAPHQL-NUMERIC-RESULT.md) close this coverage experiment; latency, current-display model utility, original POST and production integration remain open. The protocol below is preserved as evaluated at that commit.

## Prospective decision and scope

This is a new, explicit support-subset candidate after the restored head `86d2dfe0b16241cd888b0671c2b4626fdea93518`. It leaves the existing admission guard, default validator, renderer, inverse, compact codec, pinned manifest, tracked runtime and previous measurements unchanged. It does not activate GraphQL in a release.

The previous holdout has four originally eligible schemas. Its two laboratory layouts stay native under the old policy because a nested `Decimal` default contains numeric values. They cost 8,269 compact / 13,327 pretty tokens. This candidate seeks to support that class of source facts with an exact semantic proof. Original membership and the 70% floor stay fixed. The old refusal remains the control; it is not retroactively relabeled as a successful reduction.

The dictionary diagnostic saves 183 tokens per holdout cohort but leaves every measured holdout gate below 70%; its optimizer also exceeds the native timing budget. The storage read diagnostic supplies no adoptable solution. Both remain separately documented research. Neither optimization is installed in this candidate.

## Supported numeric contract

For an application custom scalar, a non-null default leaf may be a finite numeric literal whose spelling is an exact JavaScript numeric fixed point: `Number.isFinite(Number(token)) && String(Number(token)) === token`. The existing bounded literal parser, declared input-list/object structure, nullability, ordering, required/defaulted input fields, OneOf rules and type references remain authoritative. All existing built-in scalar branches are unchanged.

This is a statement about reconstructing the supplied introspection facts through the pinned GraphQL.js 16.11.0 source/display oracle. That oracle builds a client schema with identity custom-scalar serialization and checks both the source and rendered application schema by exact reintrospection. Finite canonical numbers reproduce their original literal spelling through this operation. No claim is made about a remote server's custom coercion, resolver execution or acceptance of a user's runtime value.

Arbitrary opaque constants do not have this property: an enum-like name can reprint as a quoted string, and object/list values at a scalar position can fail serialization. Noncanonical numeric spellings, overflow, numeric conversions that change the literal spelling, and other unsupported scalar literals retain refusal. This proves preservation of printed introspection facts, not arbitrary-precision real-number arithmetic. A declared list of numeric custom-scalar leaves is distinct from treating a list literal as the value of one scalar.

## Narrow source boundary

The three research modules are:

- `w05-graphql-numeric-defaults.mjs`: a fork with one marked custom-numeric branch; removing that branch must reproduce the exact old default validator.
- `w05-graphql-numeric-guard.mjs`: a fork whose sole normalized difference is the import of that validator.
- `w05-graphql-numeric-projection.mjs`: a wrapper with no caller-supplied manifest or policy override; it uses the immutable existing standard manifest and unchanged compact renderer/inverse.

Source normalization is checked before qualification. Existing standard fingerprints and all definitions/descriptions remain inline and unchanged. The 22 previously admitted displays must remain byte-identical. Only `holdout/laboratory-compact` and `holdout/laboratory-pretty` may change admission in the frozen 38-case corpus, giving 24 admitted eligible observations and the same 14 native controls.

## Independent semantic qualification

The study loads the exact original source/display oracle block from `w05-graphql-admission-study.mjs`, pinned by SHA-256 `ef50b31aaff7d3d21122dfcda5e08a34f63f6ba47eca588551d61e50fa67584c`. Schema text is data; it is never executed. Runtime projection has no GraphQL.js dependency.

All 105 original semantic controls are replayed. Their frozen control block is `43c78081574a43cb90fb99d22cdf368fae4497798abd357b847bf55c4e4990a1`. Exactly one policy witness changes deliberately: the previously unsupported `LocalDecimal = 1.25` baseline must now pass both unchanged source and display oracles. The other assertions remain unchanged, including the 32 hash-bound historical invalid admissions and the isolated structural/default counterexamples.

Additional numeric controls exercise accepted fixed points, unsupported and noncanonical forms, declared list/input nesting, and the full original 42 mutations on the baseline with its numeric custom default retained. A positive supported baseline and all positive mutations must pass so that an unrelated refusal cannot mask structural defects. Preservation mutations must fail their intended witness while the real candidate files remain untouched.

The frozen 38 observations are recovered from the sized-run baseline archive: actual persisted CLI recall bytes for its 22 admitted cases, and exact recorded native views for its 16 refusals. The entire baseline report is pinned before any case metadata is trusted. Each source digest, byte count and native-token count is reproduced; both source and display oracles and the compact fact inverse must pass for all 24 candidate admissions.

## Actual installed/native comparison

Install the same package base `ff7cb68c7c93f34333799517f0421d96b6913ece` and historical GraphQL overlay used by earlier qualification. Both disposable lanes receive the same frozen verified-publication RawStore from `2a0d1b6648cd1f349827177f2febccacbfe6e104` and the same verified recovery overlay. The candidate alone receives the three numeric modules and a single projection-import substitution in that recovery overlay. The old pinned module is retained. Inventory equality/differences and exact source hashes must prove this boundary before and after execution.

Replay all 38 original source bodies through actual loopback HTTPS GET and a foreground PTY with unchanged executable and argv. Compare the old admitted/refused behavior with the explicit candidate policy. Persist complete visible outputs, actual recovery IDs, full actual CLI recall bytes and request/exit receipts. Every candidate reduction must recover the source byte-for-byte. All 14 native controls retain exact original output and create no recovery record.

Additional native controls cover the newly admitted laboratory case under redirection, piping/descriptors, unsupported defaults, noncanonical defaults, wrong query, HTTP failure, truncation, ambiguous storage-lock fallback and before-body/post-native signals. The committed script requires 62 controls, 114 actual requests and 46 actual CLI recoveries across both lanes. These controls qualify the exercised GET foreground route; original POST transport and broader process boundaries remain separately open.

Tokenize each actual complete output, including its fresh recovery footer, with `@dqbd/tiktoken@1.0.22` / `o200k_base`. Every original eligible cohort contains four observations. Use the unchanged integer rule `after * 10 <= before * 3` independently for all six cohorts:

| Cohort | Original native tokens |
| --- | ---: |
| Development compact | 31,854 |
| Development pretty | 51,480 |
| Holdout compact | 33,154 |
| Holdout pretty | 53,548 |
| V3 compact | 26,646 |
| V3 pretty | 42,568 |

Pure-body token counts in the semantic report exclude footers and cannot satisfy these output gates. Existing timing failures are retained. This run does not repeat the 608-pair storage experiment because RawStore is unchanged; it does not claim latency qualification from historical or instrumented timings.

## Inputs, reproducibility and disposition

| Input | Immutable identity |
| --- | --- |
| Sized baseline run / artifact | `48875948288` / `16568264596` |
| Sized evaluated candidate | `1ebbb5aadb623570d3aee897a7d0600db1affe84` |
| Sized ZIP SHA-256 | `560e5271a8761903f93773c394596107388c0267477a7d36d24160d354527e8b` |
| Sized baseline report SHA-256 | `d6f084f9f31b39da0fd7f6b99bff86667a663275abe8a186d25618ae2fa34671` |
| Validity audit run / artifact | `48693643035` / `16478236994` |
| Validity evaluated candidate | `56390a0ce0006b10c8022e8ecb3f66239932d99d` |
| Validity ZIP SHA-256 | `01b6338366c496c366244820890e5ef98f6403367e0e497ac5d321562a77f7af` |
| Validity report SHA-256 | `786ee523e6b6d136d3fd854210a9a27e9b0f04b1647f47ad47742dbc78cb4b1e` |
| Original synthetic baseline SHA-256 | `744b51d3f98b3fb2cb21f29a49e5e7e97ae786229e5491836f54416e0ed5cf0a` |
| Exact query SHA-256 | `5734100704c67c9132dcb506b454d99a042aed6b6b77faffa0b8e44d06d1a663` |

The semantic CLI accepts `<sized-archive-root> <validity-audit-root> <oracle-deps> <output>`. Its complete manifest is the native study's input. The native CLI accepts `<manifest-root> <package-base-repo> <verified-control-repo> <prior-composition-root> <oracle-deps> <output>`.

Run one prospective Ubuntu 24.04 / Node 22.17.1 qualification after local source/type/regression checks. The workflow records the tested commit and uploads failures as well as successes. A semantic/native/token pass closes only this coverage experiment. Current-display model utility, the unchanged p95 target, original POST and production integration remain open. There are no provider/model calls in this protocol.

Keep PR #245 draft for lead review under `AGENTS.md`. No merge or release. Preserve the first completed result, including any failed gate, with exact commit/run/artifact hashes before considering another candidate.
