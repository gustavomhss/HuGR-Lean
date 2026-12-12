# Profile maintenance

`test-report-summary.ts` uses the retained reporter sources and independent
brace/string-token oracle in `tests/test-report-summary.test.ts`. Recheck every
critical record at its suite/test pointer, including passed Vitest records with
failure messages and Playwright failed-then-passed attempt sequences. Nonempty
logs, annotations, attachments or unknown fields must prevent abbreviation.
Keep root/suite values literal, preserve escaped keys without decoding terminal
controls, and cover CRLF, Unicode, large integers, negative zero and exponent
lexemes inside retained records. A final pass alone never establishes a silent
single attempt; an absent reporter field is not evidence of absent history.

`iac-event-summary.ts` uses the pinned LF event sources and the independent
native-JSON/string-lexeme oracle in `tests/iac-event-summary.test.ts`. Preserve
every non-planned-change event byte and its position, including diagnostics,
unknown events and output tails. Recognized changes must retain original field
lexemes, address/action ownership, missing-reason semantics and consistent
plan totals. Extra planned-change fields, ambiguous addresses or incomplete
version/summary envelopes refuse the whole view.

The shared `scripts/readable-reports-mutation.mjs` protects prior failures,
original record lexemes, Playwright output and literal IaC events. Require its
specific assertion diagnostic, save partial TAP before subprocess error checks,
restore every source byte in `finally`, and pass the restored protecting test.
CLI admission, default raw recovery, native failures/stderr and cancellation
are checked separately through the installed package proof and independent
source oracle. Preserve original capture hashes and historical research
receipts; new readable dispositions belong in their new manifests. These
helpers neither modify global/default profile arrays nor require research
codecs, tokenizers or fresh producer runs for the retained-source regression.

`kubectl-nodes.ts` preserves every original labels/spec/non-image status span.
Use the retained three-Node independent source oracle and lexical diagnostics,
unknown fields, quantities, scheduling/absence and malformed catalog controls
in `tests/kubectl-nodes.test.ts`. Unknown image entry fields must refuse the
summary. Never convert allocatable values to free capacity or infer scheduling
from absent flags. The CLI retains full original recovery before publication.

`kubectl-replicasets.ts` has a separate source grammar from Deployment. Preserve
every original owner-reference/status span and reject ambiguous controllers;
an absent controller flag never becomes a positive association. Use the retained
ReplicaSet-to-Deployment namespace/name/UID oracle and lexical/missing-value
tests in `tests/kubectl-replicasets.test.ts`. All resource lookup and I/O stay out
of the pure layer; CLI supplies verified original recovery.

`kubectl-deployments.ts` is a pure Deployment summary outside the default
registry. Preserve complete status source spans, absent/zero distinctions and
finite List/identity/pagination guards. Use `tests/kubectl-deployments.test.ts`
and the nine pinned corpus entries; CLI owns successful capture and raw storage.
Do not replace status spans with JSON serialization or infer healthy states.

For `graphql/`, preserve the archived 38-case admission/output contract in
`tests/graphql-projection.test.ts`. Source pins and relocation rules are in
[GRAPHQL-PROVENANCE.md](../../docs/GRAPHQL-PROVENANCE.md). Keep filesystem,
process and raw-store work in CLI. Query identity remains separately loadable
without `node:util`; the schema inverse is loaded only after native capture.

During the native campaign, follow [scoped verification policy](../../docs/NATIVE-COVERAGE-CAMPAIGN.md#work-and-checks). Run only changed acceptance names during iteration:
```sh
npx --no-install tsx --test --test-name-pattern='<exact affected names>' tests/profile-<family>.test.ts
```
1. Reproduce actual argv/native output/metadata; pin version, source path/hash and copied-material license/modifications in family CASES/SOURCES. Preserve old captures, failures and rejected proposals; never rewrite commands to make admission pass.
2. Add an admitted success control and refused variant; prove full-stream validation, native count consistency, UTF-16 evidence spans, and exact warnings/failures/unknown logs.
3. Preserve each profile's declared evidence. Passing runner names may disappear only as documented; whole legacy plain Jest/Vitest rows, JSON tokens/EOF and Git/rg associations remain protected. Collision-shaped text is not producer authentication.
4. Mutation-probe changed preservation/refusal guard with its protecting named test; require failure, restore, rerun that test. Close owned file once; typecheck affected closure with campaign compiler flags. Registry/corpus/installed seams need independent review. Full-package tests/build/benchmark and exact-SHA CI belong to lead freeze; documentation-only audit does not run them.

Automatic reducers: run `npx --no-install tsx --test tests/auto-<id>.test.ts`; capture real producer output into the matching `fixtures/automatic/**` subtree with pins in its `SOURCES.md`. Mutation-probe by shortening a span in BOTH emitted and required pieces; the independent decoder test must fail, not only the renderer.

The observed-output candidates retain their frozen native captures under `fixtures/observed-output/`. Run `tests/auto-kafka-search.test.ts` and `tests/auto-kafka-copy.test.ts`; their independent oracles compare every reconstructed lexical field (search) or original byte (copy). Search reference tests cover explicit named addresses, literal/reference collisions, UTF-8 size decisions, int64 lexemes, nonconsecutive repeats, and rejection of forward/self/cross-field/chained references. Inner JSON strings must use bounded validation where inspected. New dictionary/reference forms require an independent reconstruction witness, not only renderer coverage. Native proof, utility and paired resource gates are separate; see [the campaign evidence](../../docs/plans/observed-output/EVIDENCE.md).

File budget: target 400 LOC, allow 600, tolerate 750; above 750 split by grammar family inside this package.
Synchronize [manual](MANUAL.md)/[coverage](../../docs/COVERAGE.md) with actual registry, closed grammar and independent evidence. Exact-ledger enrollment is not reducer completion; safe-format gaps need explicit human decisions, not empty stubs.
