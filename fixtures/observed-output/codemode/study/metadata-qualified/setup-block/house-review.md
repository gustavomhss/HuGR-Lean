# Independent House agent review — protocol 9 metadata amendment

Date: 2026-12-06. Reviewer: `/root/dr_house_continuation_review`, the Dr. House adversarial review agent. This is an attributed agent review, not a human approval or an endorsement by the named real person.

## Decision and boundary

**GO for a separately declared, pre-submission model-metadata qualification and a newly sealed protocol 9 preparation.** Preserve the prior setup attempt as blocked. This methodological decision does not qualify model answers, establish provider availability, promote Lean, or authorize a resumed or selectively repeated matrix.

The blocked setup belongs to manifest `2072ecbce0f012ab957517d9634954e6c487688e69a7fa25d06845a083b07b8b`. Its report records zero attempted native submissions, zero observed SDK model calls, zero completed workflows, and all 32 planned submissions unattempted. Complete condition costs and comparisons remain null. A known diagnostic subtotal of zero does not turn the unexecuted study into a zero-cost result. Provider HTTP request count remains unknown in the retained report.

The separate local observer fixture records one synthetic request against a loopback endpoint, with no failures. That request is infrastructure evidence, not a real provider response or a corpus trial; its usage is synthetic. Catalog collection is a read-only metadata observation. These three scopes must remain distinct when citing this archive.

## Exact bindings already reviewed

| Artifact or contract | Binding |
| --- | --- |
| Original protocol 9 manifest | `2072ecbce0f012ab957517d9634954e6c487688e69a7fa25d06845a083b07b8b` |
| Original preparation pins | `ba85abaac9b884fe1e96bc7512a36222a45dfdd90b3f529ab2281d76ed3bf059` |
| Original protocol 9 text | `0151b7ac86fb32d3114a5148c3583bae1eaa8a13e112b1f5f3d3f8b3c842bd9d` |
| Historical Nemotron metadata | `d06218b492ad6f775d0919fc9c0944490f3161a485eaab3580d3b4b7626e4431` |
| Current native metadata, retained here | `56ebf4b68d45448fc1a7287ebbe9ce7a78d2e9717b7ce4ee929a2d4fd210adf8` |
| Unchanged native observer source | `d63e307a0b6b93e330e35337f34bf7a18bf6f7a9d247cff0534cefdb10fdf68f` |
| Native client version | OpenCode `1.18.17` |
| Native client binary | `2fee0aef0b324aee38da52198a39bc344737996a4f0a9fc7926daafe9a0a28c2` |
| Pinned OpenCode source | `02546dfc2e4515a4f90aaf9ceb3890df2ac2b479` |
| Selected API model | `nvidia/nemotron-3-ultra-550b-a55b:free` |

The completed independent comparison found exactly two metadata differences: `/family` changed from `nemotron-ultra-free` to `nemotron`, and `/variants/none` — whose value was `{"reasoning":{"effort":"none"}}` — is absent. All other metadata fields are identical. The historical metadata is identified by its retained repository hash; it was deliberately not added to this ZIP because it is outside this package's explicit raw-file allowlist.

## Why the configured request path permits requalification

The pinned [request preparation](https://github.com/anomalyco/opencode/blob/02546dfc2e4515a4f90aaf9ceb3890df2ac2b479/packages/opencode/src/session/llm/request.ts) applies a variant only when `input.user.model.variant` is selected; otherwise the variant contribution is an empty object. The supplied agent prompt also takes precedence over the provider default prompt.

The pinned [provider implementation](https://github.com/anomalyco/opencode/blob/02546dfc2e4515a4f90aaf9ceb3890df2ac2b479/packages/opencode/src/provider/provider.ts) uses `model.family` in automatic small-model selection. The [title path](https://github.com/anomalyco/opencode/blob/02546dfc2e4515a4f90aaf9ceb3890df2ac2b479/packages/opencode/src/session/prompt.ts) returns before selecting a small model when the session has a nondefault title. The harness supplies an explicit model, agent and title, and does not select a variant. The [system prompt implementation](https://github.com/anomalyco/opencode/blob/02546dfc2e4515a4f90aaf9ceb3890df2ac2b479/packages/opencode/src/session/system.ts) derives its model identity text from API/provider identifiers. This is a conclusion about the configured replay path, not a claim that these metadata fields never matter elsewhere.

The retained synthetic request independently exposes the relevant effective request controls: the same selected model, temperature 0, maximum output 4096, `reasoning.enabled=false`, provider `nvidia` only, `allow_fallbacks=false`, `require_parameters=true`, and maximum prompt/completion/request prices all zero. A synthetic request verifies serialization; it cannot establish a successful real inference or immutable hosted weights.

## Conditions before the first actual submission

1. Preserve the blocked setup and its original manifest as a closed, unsuccessful setup attempt. Do not populate, resume, or reclassify it later.
2. Add a separately named protocol 9 metadata snapshot and addendum, with the current exact hash and the two explicit differences. Preserve historical metadata and the existing protocol text.
3. Keep the native observer and its complete `validateModel()` deep equality check intact. The new preparation must bind exactly one reviewed current snapshot; it must not ignore fields, accept arbitrary future catalog changes, or fabricate the observed metadata.
4. Preserve the 52 already reviewed method files byte for byte: original captures, questions, rubric, views, descriptor, prompt/templates and main protocol. Preserve the 24-workflow/32-submission matrix, order, control and grading rules.
5. Keep the selected model/API, NVIDIA-only free route, response-identity checks, all parameters, no operator retry or repair, and all cost/stopping rules. The 32 planned real submissions remain unused; this addendum adds no real inference or availability preflight.
6. Publish and review the new addendum, pins, manifest and sealed bundle, with applicable exact-source CI, before starting a separate fresh output directory for the first actual matrix.

This GO rests on a failure before any inference and on an explicitly reviewed metadata-only change. It is not a general exception to the rule against restarting an interrupted model matrix after outcomes have been observed.

## Preservation and scan

The accompanying `blocked-setup-and-model-metadata.zip` contains exactly 21 allowlisted source files in four groups: `blocked-setup/`, `launcher-control/`, `catalog-observation/`, and `native-observer-fixture/`. Every member preserves its original bytes; originals were not modified. No directory-wide copy, credential file, database, cache or runtime directory is included.

All ZIP timestamps are fixed to 1980-01-01 00:00:00 for reproducibility; these are packaging timestamps, not observation dates. Members are sorted, stored as regular read-only files, and compressed with DEFLATE level 9. A second in-memory build was byte-identical. The ZIP SHA-256 is `036558034248c39e4f8b4e65c3119a90fe935591a2f65654c617bb093b0bdbc5` and its size is 43330 bytes. `index.json` supplies each member's source path, byte length and SHA-256, plus this review's hash.

Credential-pattern scan of the 21 included source files: **0 recognized provider/access-token or private-key matches; 1 generic credential-assignment match; 1 classified synthetic loopback-fixture placeholder; 0 unresolved matches; 0 matched values disclosed.** The fixture placeholder is preserved unchanged. No live credential value is printed in this report or the scan output. This is a bounded pattern scan and scope classification, not proof of absence of every possible secret encoding.
