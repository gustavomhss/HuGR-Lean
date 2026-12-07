# Kubectl prototype: historical records

## Archive identity

The original benchmark reports, protocols, raw diagnostic JSON and collection
source files were preserved byte for byte before the public documentation and
tooling cleanup. The archive is a separate review deliverable, outside the Git
working tree; it is not an installed-product receipt.

| Identity | Value |
| --- | --- |
| Archive | `kubectl-benchmark-original-records-2026-12-06.tar.gz` |
| Original source commit | `365a20b98fe5f394f4e025e73649f79ab3734789` |
| Source files | 52 |
| Archive bytes | 345,245 |
| Archive SHA-256 | `3a702c42c4cccf79880294965f2f7424cbdb854646793720796c09893c8174da` |

`MANIFEST.sha256` covers the original source files. `SOURCE.json` records the
repository and commit. The separately delivered review evidence also contains
native captures, exact source/view hashes, API request/response records and CI
receipts. This page identifies those retained records without rewriting them
or publishing vendor-specific diagnostics in the current source tree.

## Historical JSON records

These five files are in the archive under `docs/benchmark/` with their original
bytes. They were removed from the current tracked tree, rather than edited in
place or relabeled as fresh measurements.

| Original file | Bytes | SHA-256 |
| --- | ---: | --- |
| `kubectl-pods-evidence-2026-12-05.json` | 46,474 | `80b6bb66e005b319a108b8b2c96d24eefde391f816dac762034f9d108342f9e4` |
| `kubectl-pods-round-2-evidence-2026-12-05.json` | 58,538 | `b0ca5fe15f236cc4d0de9deed9b67ea9e314cfeb50a0f11dc75d026a69117994` |
| `kubectl-pods-round-3-evidence-2026-12-05.json` | 521,031 | `aebd4e89d41835077d8b7a115f628d9fcb0586b649fddb6606e75619202407bb` |
| `kubectl-pods-round-4-evidence-2026-12-05.json` | 587,578 | `a0d48d2a38e5045a03a64019605abaa87de23e5a49ac0261a51b3848a5fa12c6` |
| `kubectl-pods-round-5-offline-evidence-2026-12-05.json` | 212,667 | `416d02a008de31e4f309cfc639df0e67863461fcd6ffe9d62f0effa5011a7ef0` |

The Markdown reports preserve the measurements and unsuccessful results of each
round. Original frozen protocols and command-line spellings remain in the archive;
current reproduction examples use the neutral `comparator` arm and
`--comparator-blocker` option. New attempts must freeze their own source and
protocol identity. The cleanup did not change scores, acceptance requirements or
the then-blocked K3 state. The later user-approved
[native-gate amendment](kubectl-pods-native-gate-2026-12-06.md) changes only the
required comparison, with a separate audit of the immutable experiment.

## Public result sequence

- [Initial prototype](kubectl-pods-results-2026-12-05.md): token threshold missed
  in the original default-command cases; no successful timed comparison.
- [Second round](kubectl-pods-round-2-2026-12-05.md): 11/12 fixed and 12/12 fresh
  token cases passed; no valid timed trials.
- [Third round](kubectl-pods-round-3-2026-12-05.md): all fixed/fresh token checks
  passed, but native and candidate scored 0/5 per workload under the fixed
  literal evidence rubric; no speed advantage.
- [Fourth round](kubectl-pods-round-4-2026-12-05.md): correct diagnoses, but slower
  candidate medians in both workloads.
- [Fifth offline round](kubectl-pods-round-5-offline-2026-12-05.md): 36 token checks
  passed; no new inference experiment.
- [Explicit identities](kubectl-pods-explicit-identities-2026-12-06.md): five
  correct answers per case/arm and smaller candidate medians on its fixed corpus,
  with a worse checkout mean; no completed external comparison.
- [Latest native captures](kubectl-pods-mcp-results-2026-12-06.md): all twelve
  token checks passed; no new four-arm timed experiment or activation proof.
- [Amended native gate](kubectl-pods-native-gate-2026-12-06.md): the previously
  measured prototype meets the user-approved native comparison requirement;
  no new model campaign and no activation acceptance.

These populations are separate. Missing trials remain missing; historical
failures are not regraded, discarded or pooled into a later favorable result.
