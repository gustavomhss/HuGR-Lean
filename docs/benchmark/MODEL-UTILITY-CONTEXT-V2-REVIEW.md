# Independent design review: contextual product revision

This review selects four supplemental tasks for a follow-up to the five-case
contextual replay. The selection uses only pinned original sources. The reviewer
has not inspected the new candidate's rendered views or any new model answers.
These are prospective supplemental tasks, not a random sample or a claim that
every source file is previously unseen by every product contributor.

The original five case objects, including their context, question, rubric,
presentation and source pins, remain unchanged. Their results form a separate
regression basket. The four supplemental cases form a second basket. Report both
baskets and the explicitly named nine-case combined basket; do not replace the
old negative read case with a more favorable supplemental case.

## Frozen supplemental selection

The ready-to-append JSON array is 11,458 bytes, SHA-256
`de84709693badc8a8625678057c38214587ad8efe94b428c9e9a7d2355a6e177`.
The versioned v2 catalog must contain these exact four objects. Every source is
the complete file at `215750db5e37893fa8c94079f6ced98116991acc`; product source
and evidence source are separate identities.

| Case | Complete source | Bytes | Decision |
| --- | --- | ---: | --- |
| `read-cli-completeness` | `src/cli/index.ts` | 10,317 | Whether missing `--complete` causes direct streaming even after EOF; truthful invocation correction. |
| `read-turbo-warning-index` | `src/profiles/turbo.ts` | 11,292 | Whether the optional warning examples replace retained task evidence, and how the renderer handles index overhead. |
| `json-browser-dialog` | `fixtures/automatic/browser/native/cdp-before.json` | 15,924 | Choose the dialog control rather than a disabled button and propose a state check after activation. |
| `json-next-compatibility` | `fixtures/profiles/next/registry-next.json` | 9,302 | Compare a historical application's Node/React versions with the archived engine and peer ranges. |

The code cases exercise two different control-flow decisions without requesting
line coordinates, source reconstruction or an inventory of every function.
One asks about the CLI's data path; the other asks about an optional renderer
index and retained evidence. Neither task tells the model to read the whole file.

The JSON cases differ from the original CI-job snapshots: a heterogeneous browser
accessibility graph and an already-minified package metadata object. Both retain
all fields. Repetition, input size, compression outcome and model result are not
case-admission filters. A poor reduction on either document remains a result.

### Source hashes

| Source | SHA-256 |
| --- | --- |
| CLI entry | `8e2934c52e63e46c883ca64a7014588dd3fb08513874881b1f5ea2f74f9ab4b3` |
| Turbo renderer | `0d411a2190d3da00934703d45a5caacf3f87d6852e8726301104a2a73cfe6393` |
| Browser capture | `6b085598fc29f2e525492a37f8d3a68614c5c711837cb3cb3370e2afb2077fb1` |
| Registry metadata | `cc5203276d6c141d63caaca4f3a36ed26a2cecbbd39233cd499398ef8092963c` |

### Evidence scope and provenance

All four use the repository's retained bytes, not new producer calls. The code
files are authored MIT sources. Their accepted read wrappers are constructed for
the replay and do not establish current native-host interception.

The browser document is a complete retained browser metadata/accessibility
capture from an owned demo page. It is not a live user page, third-party account,
or a raw byte-for-byte HTTP capture. The historical collector receipt records
the document's byte count and hash, the authored MIT page, and upstream browser
tools. That receipt is `fixtures/automatic/browser/native/receipt.json`, 4,988
bytes, SHA-256
`ca0c684dde4c72386e0e42cac4ae4dcd8f88c383969b173f3e33f7b71377ba61`.
The snapshot carries an explicitly disabled `Unavailable` button and a distinct
focusable `Open dialog` button. It does not prove a later click or dialog outcome.

The registry document is the archived response for `next@15.5.9`, associated
with `https://registry.npmjs.org/next/15.5.9`. The repository receipt pins its
SHA-256 and the package's MIT license and gitHead
`c5de33e93ccccaf3bee60cf50603e2152f9886e1`. The receipt is
`fixtures/profiles/next/capture-receipt.json`, 10,873 bytes, SHA-256
`25bbf8e501a3b144cf020e17f52a98a8ef21ac3e49fc4302ef7889b6d23fce0c`.
The provenance explanation in `fixtures/profiles/next/SOURCES.md` is 5,271
bytes, SHA-256
`a8f532c42a9c0a3257c09d77e53b7b3238c5c3dd2e151370e545412d96c2333e`.
Its engine range rejects Node 18.17.0, while the React and React DOM peer ranges
admit 18.2.0. The question explicitly asks about recorded range compatibility,
not current deployment advice, present security status or successful execution.

## Functional grading boundaries

Use the exact supplemental rubrics in the catalog. Their required outcomes are
ordinary decisions supported by the supplied evidence:

- CLI: no `--complete` means streaming starts true; bytes are forwarded and EOF
  does not retroactively run formatting. Add truthful completeness information
  if the caller can guarantee it, without promising admission or savings.
- Turbo: warning examples supplement retained task evidence. The optional index
  is omitted when absent or when its overhead would defeat the smaller-output
  condition. Its presence does not authorize the consumer to discard the task
  section. Do not demand a claim that every original byte always survives.
- Browser: reject the disabled button, identify `Open dialog`, and propose
  verifying the resulting dialog state. A role/name or equivalent unique
  identification suffices; exact IDs and framework-specific API syntax are not
  required.
- Registry: correct Node to an admitted range; React and React DOM 18.2 may stay
  under the declared peers. Producer `_nodeVersion` and development dependencies
  do not become consumer requirements. Installation or application tests remain
  proposed verification, not an asserted successful result.

Do not grade optional detail as mandatory. Preserve each first final answer,
including wrong, empty or truncated answers. No model-facing rubric, answer
feedback, correction prompt or retry is introduced.

## Keep the shell limitation visible

In the earlier round, both arms redundantly recalled the complete shell step.
That behavior is part of the existing replay and its measured cost. Keep the
original shell case unchanged as a known limited control in this product
comparison. Removing the shared recovery line or rewriting the question only
for the follow-up would confound a product comparison with prompt changes.
Neither its previous nor future saving establishes ordinary native-session
economy without that redundant recovery. A separate future framing experiment
would require its own predeclared comparison.

## Minimal execution changes and provenance

The existing contextual runner is a sufficient design. Version the new catalog,
preparer, runner, reconciler and workflow rather than editing already-measured
history. The renderer still receives only source bytes and presentation
metadata. It must not receive the case ID, question, context or rubric.

For the new product, an exact checked-out Git commit can be built, packed and
installed once in Linux CI. Freeze the source commit, tarball SHA-256, complete
installed distribution manifest, package manifest, source/catalog hashes and
execution plan before the first provider request. Preserve those files with the
raw requests and responses. A second CI run solely to hardcode the resulting
tarball digest is unnecessary if validation and reconciliation verify this
chain. The source documents remain pinned to their earlier commit regardless of
the candidate commit that built the formatter.

Keep the inference settings and per-task bounds unchanged. Nine cases times two
arms times three repetitions produce 54 tasks. A ceiling of 324 requests,
650,000 known tokens and 3,600 seconds provides room for the four extra complete
documents, whose source bytes total 46,835, and for actual recovery. These are
ceilings, not a target to consume. A response that crosses a checked token bound
still belongs in the ledger. Do not increase the budget after observing an
unfavorable task without recording an explicitly separate continuation.

The unchanged runner/reconciler behavior worth retaining is:

- Exact system, context, question, tool schema and generation settings agree
  within each pair; only the installed product's presentation changes.
- Source selection, native and Lean text hashes, source attribution, RawStore
  record bytes/modes/deadline, installed package files and exact CLI full recall
  are validated before inference.
- Every request and response is retained with matching hashes and receipts.
  Recovery results come from the installed CLI, with original stdout/stderr and
  the actual continuation conversation retained.
- The first final answer ends a task. Only recovery makes another model turn.
  Task limits remain negative task outcomes; infrastructure problems retain the
  partial evidence and known usage.
- Reconciliation recomputes official input plus output for each unique
  generation; reasoning is a subset of output and cached input a subset of
  input. Unknown usage, duplicate IDs, protocol errors and all failed attempts
  stay visible.
- Two independent blind reviews are sealed before arm/cost disclosure. The
  candidate result is not approved for economy merely because execution and
  evidence-integrity checks are green.

Historical IDs now include the 42 generations from the first contextual round,
in addition to the 121 earlier IDs. Check the new campaign against all 163 before
combining historical cost totals. The prior known total is 620,379 tokens,
including the original interrupted 1,947 exactly once.

## Reporting decision

For every case, publish quality, complete-task tokens and the full observation's
token reduction, including headers and product recovery receipt. The 70% floor
remains a distinct observation criterion; do not use it to choose which tasks
count. Both retained baskets and their combined total include identity,
negative, low-reduction and incomplete outcomes. Three repeats on one provider
remain a bounded replay, not general product or native activation qualification.
