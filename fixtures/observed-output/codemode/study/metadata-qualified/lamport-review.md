# Protocol 9 metadata admission: independent technical review

Date: 2026-12-06.

Reviewer: Lamport independent adversarial review agent.

Decision: **CONDITIONAL GO** for the narrowly scoped, pre-inference metadata
admission. No technical blocker was found in the reviewed addendum or planner
delta. This is not permission to run an unpublished or unqualified bundle.
Activation remains conditional on the new exact CI, evidence retention, pins
and prepared-manifest binding described below.

## Reviewed artifacts and scope

The root worktree was
`/workspace/scratch/774e6fc7127d/lean-louis99-codemode`. The independently
reviewed implementation commit was
`758f138d118515b0da8deb8af2b0abb18dbd95d5` in
`/workspace/scratch/774e6fc7127d/lean-l99-codemode-metadata`.

| Artifact | SHA-256 |
| --- | --- |
| `CLIENT-UTILITY-CODEMODE-METADATA-ADDENDUM.md` | `c118a9d96354cf77f0a28062bc88486744759bed453855b70da194b00bbcee2b` |
| New `client-model-nemotron-codemode.json` | `56ebf4b68d45448fc1a7287ebbe9ce7a78d2e9717b7ce4ee929a2d4fd210adf8` |
| Historical `client-model-nemotron.json` | `d06218b492ad6f775d0919fc9c0944490f3161a485eaab3580d3b4b7626e4431` |
| Revised `scripts/observed-output/utility-codemode-plan.mjs` | `17958383a79d0c8387007c85bc08c1205e8a389f03c80357285a3d65c4d75ace` |
| Revised `tests/observed-output-codemode-study.test.ts` | `99856ad2b4c0db2889d90625cb26ee71dc87189e26c5cb6ff6766f6df5129dc5` |
| Unchanged `scripts/observed-output/utility-codemode.mjs` | `217d632d272a90611e78cd89e3bf5b65b230cc0a38b6aafd2ac4694f63ad4a2a` |
| Unchanged `scripts/observed-output/utility-client.mjs` | `d63e307a0b6b93e330e35337f34bf7a18bf6f7a9d247cff0534cefdb10fdf68f` |
| Unchanged main `CLIENT-UTILITY-CODEMODE-PROTOCOL.md` | `0151b7ac86fb32d3114a5148c3583bae1eaa8a13e112b1f5f3d3f8b3c842bd9d` |

The unchanged files above were compared byte for byte against publication
commit `bca5f3fe852ce608f7fb63f984bd27053de6b4d1`. This review examined the
actual committed diff and test assertions; it did not rerun tests, execute a
new model request, access credentials, modify the repository or alter any
historical artifact. This report is the sole new file written by the reviewer
for this task.

## Exact observed difference

Independent recursive comparison of the historical JSON with the read-only
capture `/tmp/l99-codemode-model-metadata-20261206/model.json` found only:

| Field | Historical value | Newly observed value |
| --- | --- | --- |
| `family` | `nemotron-ultra-free` | `nemotron` |
| `variants.none` | `{ "reasoning": { "effort": "none" } }` | Absent |

The complete remaining parsed objects match. The new repository snapshot
matches the captured bytes and the exact SHA-256 above. No family label or
variant was rewritten in the live catalog to manufacture equality.

## Source-supported technical findings

The following sources were retrieved independently at OpenCode commit
`02546dfc2e4515a4f90aaf9ceb3890df2ac2b479`, the source pinned to executable
SHA-256 `2fee0aef0b324aee38da52198a39bc344737996a4f0a9fc7926daafe9a0a28c2`
and version 1.18.17.

1. `SessionPrompt.createUserMessage` resolves a variant from explicit request
   input or a configured agent variant. `LLMRequestPrep.prepare` applies a
   variant to the main request only when one was selected; otherwise the
   variant contribution is an empty object. The frozen agent config and CLI
   argv select no variant. Removing the catalog entry `none` therefore does
   not automatically select `medium` or `high` in this main request.
   [Variant resolution](https://github.com/anomalyco/opencode/blob/02546dfc2e4515a4f90aaf9ceb3890df2ac2b479/packages/opencode/src/session/prompt.ts)
   and [request preparation](https://github.com/anomalyco/opencode/blob/02546dfc2e4515a4f90aaf9ceb3890df2ac2b479/packages/opencode/src/session/llm/request.ts).

2. The main model is selected by explicit provider/model identifiers, and the
   ordinary SDK loader receives the API model identifier. The reviewed family
   change does not alter those fields. Main prompt preparation uses the
   supplied agent prompt; default prompt selection, where applicable, is
   based on the API identifier rather than `family`. The CLI `--thinking`
   option controls display of reasoning blocks, not variant selection.
   [Provider](https://github.com/anomalyco/opencode/blob/02546dfc2e4515a4f90aaf9ceb3890df2ac2b479/packages/opencode/src/provider/provider.ts),
   [system prompts](https://github.com/anomalyco/opencode/blob/02546dfc2e4515a4f90aaf9ceb3890df2ac2b479/packages/opencode/src/session/system.ts),
   and [CLI](https://github.com/anomalyco/opencode/blob/02546dfc2e4515a4f90aaf9ceb3890df2ac2b479/packages/opencode/src/cli/cmd/run.ts).

3. These metadata fields are not universally inert. `getSmallModel` uses
   families for auxiliary model selection, and `smallOptions()` takes the
   first available variant. An auxiliary `small` request to this model could
   therefore change its options after removal of `none`. Neither reviewed
   family value belongs to the pinned auxiliary family priority
   (`gemini-flash`, `gpt-nano`, `claude-haiku`). More importantly, the frozen
   observer creates a fresh session with an explicit nondefault title and
   asserts that the server retained it. `ensureTitle` returns for that title
   before selecting or invoking an auxiliary model. The retained loopback
   capture contains one request. The addendum correctly limits its conclusion
   to this frozen path rather than all uses of OpenCode.
   [Auxiliary options](https://github.com/anomalyco/opencode/blob/02546dfc2e4515a4f90aaf9ceb3890df2ac2b479/packages/opencode/src/provider/transform.ts)
   and [title early return](https://github.com/anomalyco/opencode/blob/02546dfc2e4515a4f90aaf9ceb3890df2ac2b479/packages/opencode/src/session/prompt.ts).

4. `ModelsDev.populate` tries the on-disk catalog before the compiled snapshot.
   Disabling model fetching does not bypass that disk read. Thus the same
   executable can expose different catalog metadata. This establishes a
   mechanism by which the mismatch can occur; it does not establish the exact
   historical provenance of the previous snapshot. The addendum states this
   uncertainty correctly.
   [Catalog loading](https://github.com/anomalyco/opencode/blob/02546dfc2e4515a4f90aaf9ceb3890df2ac2b479/packages/core/src/models-dev.ts).

The addendum's source-supported claims and its conditional auxiliary scope
need no correction.

## Existing local body evidence

The already retained `/tmp/l99-codemode-native-observer-smoke-1/requests.json`
contains exactly one request, with the intended free Nemotron model,
temperature 0, `max_tokens: 4096`, `reasoning: { enabled: false }`, NVIDIA-only
routing, fallback disabled, required parameters and all three maximum price
fields set to zero. There are two messages, system and user, and no `tools`
or `tool_choice` fields. The client and backend receipts report no forced
cleanup; the observer reports complete reconciliation without problems.

| Evidence | SHA-256 |
| --- | --- |
| Loopback `requests.json` | `4fabc061287e3727254d71a64576d92679e1a384821a8547bd6ebaed53fda960` |
| Loopback `report.json` | `7f3bddb805986adf96f1852f92384d136d3de5d1396efea90946ae6580079258` |
| Catalog `models.stdout` | `8568c7b930ac211d6d4ccc7d859d7e19aba33e1683fdc9bb9bb639e5ede44914` |
| Catalog `process.json` | `85ac8e38d03aa93b36fcc94bfca850ef81c5eaee68e0510ad7852b08983979ae` |
| Interrupted setup `setup-error.json` | `ec0dc5be51c9c037208466a434890042d01579f82ef7253d5a62edccd0d693c7` |
| Interrupted setup `report.json` | `2e3dfcd7c28d7205c02584c6fd46681a30030420e0fa4d40a6904b1012c36735` |

The loopback response and usage are synthetic. This evidence establishes the
emitted body and observation behavior; it does not establish real provider
availability, model utility or real campaign cost. No extra availability
completion is needed or authorized by this technical review.

## Planner and tests review

Commit `758f138d118515b0da8deb8af2b0abb18dbd95d5` changes only the Protocol 9
planner and its test file. The substantive invariants are retained:

- The independently supplied pins digest is verified before trusting the pins.
  Both `modelMetadataSHA256` and `metadataAddendumSHA256` are now mandatory
  valid digests.
- Preparation reads the separately named snapshot, checks all its bytes and
  checks its model/provider/API model identities. It includes those exact
  bytes as `client-model.json`, and indexes the exact addendum bytes.
- Bundle validation checks the snapshot and addendum against the trusted
  hashes and also checks the corresponding current reviewed source files.
  The addendum is included in the complete fixed artifact inventory.
- `checkedModelMetadata` returns the whole parsed object. It does not strip
  family, variants or other fields. The unchanged runtime still calls the
  unchanged native `validateModel`, which compares the entire actual and
  expected objects by strict deep equality.
- The execution harness, native observer, old model snapshot and main protocol
  remain byte-identical to the prior publication.

The added tests exercise absent or malformed pins, old and changed snapshots,
malformed metadata, incorrect identities, changed archived and current source
bytes, missing source files, and the continued strict rejection of individual
field differences by the native validator. The test-only snapshot is checked
against the exact independently captured SHA; it is not used to modify the
runtime catalog. These assertions target the relevant failure modes. This
review is a source review of those tests and does not claim a new test run.

## Conditions before activation

1. Preserve the interrupted run and prior admission as immutable evidence.
   Its zero attempted submissions, zero SDK calls and null primary totals are
   not successful or zero-cost observations of the planned matrix. The empty
   known subtotal is not a completed condition total.
2. Retain and publish the allowlisted interruption and catalog evidence,
   including the launcher receipt claimed by the addendum. The final archive
   path did not yet exist during this review, so archive custody and its
   final inventory are publication checks still to be completed by the root.
   This reviewer did not inspect or access a credential file.
3. Bind the exact revised planner and reviewed snapshot/addendum to passing
   Linux CI, new qualification, trusted pins and a freshly prepared manifest.
   Independently verify the bundle using the expected external hashes.
4. Document byte identity of the 52 existing method files against interrupted
   manifest `2072ecbce0f012ab957517d9634954e6c487688e69a7fa25d06845a083b07b8b`:
   prompts/templates, source captures, Lean views, oracle, rubric, full
   official descriptor and unchanged main protocol. Preserve the 24-workflow,
   32-submission matrix, order, gates, timing, routing and accounting rules.
5. Publish the new admission before using the already authorized credential.
   Start in a new output directory. Any subsequent full-object metadata
   mismatch must stop setup again; no normalization, ignored fields, catalog
   replacement, adaptive acceptance, model fallback or operator repair is
   admitted.

Subject to these concrete binding and retention conditions, this is a
technically justified pre-inference metadata qualification, with no
result-dependent method change. **CONDITIONAL GO; no source correction
requested.**
