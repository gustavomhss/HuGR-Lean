# P12 — separately authorized replication of the frozen P11 method

This package prepares campaign `P12-20261206-contract-replication-1`. It reuses the unchanged P11 engine (`engineProtocol: 11`) and four controlled Kafka benchmarks under a new campaign protocol (`campaignProtocol: 12`). The original P11 run remains STOP and immutable. Its one known native-host submission is not evidence of an HTTP request count; provider requests, observed SDK calls, usage and cost remain unknown. P12 has a separate full budget of 32 native workflows, with no operator retry, repair, replacement slot or availability model probe.

## Review and execution records

- The protocol is `docs/plans/observed-output/CLIENT-UTILITY-CONTRACT-P12-REPLICATION.md` at repository root.
- `planning/authorization.json` preserves the literal user question and answer. The user response timestamp was not supplied; `receiptCreatedAt` records creation of this receipt only. No credential value is retained.
- `planning/campaign.json` binds the authorization, protocol, original method artifacts, prior P11 closure, budget, new directories and new launcher source.
- `admission/source-3ca6ca31/review-input.json` supplies the exact bindings for two new independent method reviews. It is an input record, not an approval or an admission.
- `planning/commands.json` is a prospective command proposal with an unresolved new-admission digest. It must remain a proposal. After actual new receipts exist, the integrator creates a separate `planning/execution-plan.json` with schema `contract-p12-resolved-execution-plan-1`, the actual new admission digest and the corresponding exact command.
- `planning/launch.py` is new campaign guard code. Its validation is separate from historical engine CI. `planning/test_launch.py`, `launcher-tests.log` and `launcher-validation.json` retain six passing offline guard/stop controls using local synthetic Python children only. They do not execute OpenCode, read the user credential or call a provider.
- `planning/ci-plan.json` distinguishes exact historical method CI, new launcher checks and planned final integration CI.

The resolved plan must preserve all campaign/authorization/protocol/launcher hashes and runtime paths from the proposal. Add the same campaign binding fields from `review-input.json` to the new engine admission and both actual reviewer receipts. The ordinary engine schemas remain protocol 11; do not rewrite raw engine results to pretend they were produced by a new engine. Reviewer names, receipt bytes and hashes must come from the actual independent reviews. No preparer-authored approval is valid.

## Frozen method evidence

`admission/source-3ca6ca31/` contains byte-identical copies of the original pins, manifest, qualification report, CI archive/index/run/artifact metadata and prepared archive/index. The historical manifest `preparedAt` remains unchanged. The method source is `3ca6ca31fd295cd8d313da84e31062392cf8b7be`, and the historical study candidate source tree is `78ee9ba04ac329c27ca20937eb1373f949d84be1`. The current delivery tree must not be used to regenerate the study views.

| Artifact | SHA-256 |
| --- | --- |
| manifest.json | `69441567b3e488a5db4fb942b4c028e0dcb8769fef47908a5ce56c330e8f66c5` |
| pins.json | `7c8c0b87740d7d015d0818c1101e2aa4ae7ecf0494393476295f27d5cc117ba9` |
| prepared.zip | `ba140c67fcf76f3111b9f8bbf45c63a6ea19166d6a964188b2df77273ff86862` |
| ci-proof.zip | `35ce1672392fb76dbac0248ec8dfff2e06433aa99c18280e191f6c83982e9300` |

`prepared/` and `ci-unpacked/` are local expansions of the retained archives. They are intentionally excluded from the publication snapshot; their identities are checked by the frozen engine. The prepared archive has 251 members and the CI archive has 386 members. Existing runtime and dependency paths are recorded in `commands.json`; planning reuses them without a new install, build or model-availability probe. The root-level `node_modules` symlink is local tooling and is not part of this package.

## Publication and single-launch boundary

All authoritative campaign records, the launcher, archives, two actual new receipts, new admission and resolved plan must be committed and published before execution. The launcher requires exact byte equality with blobs at the supplied published commit; an untracked file under an older HEAD is rejected. Expanded method directories remain separately hash-validated. `newCampaignFreezeCommit` stays null in the immutable prospective campaign plan to avoid a commit-hash self-reference; the published full SHA is supplied explicitly to the launcher and retained in its launch receipt.

Reserved fresh paths:

- Run: `/tmp/louis100-p12-execution-20261206`
- Launcher: `/tmp/louis100-p12-launch-20261206`

Both paths must be absent before validation. No P12 run or launcher directory is created by this preparation. The launcher provides an offline `--check` path that reads no credential and spawns no native/model process. The complete published-package check can occur only after the actual receipts, admission and resolved plan are published. The exact CLI arrays are in `commands.json`; replace the published SHA and resolved-plan SHA placeholders with the actual values, without changing the reviewed command or adding a bypass.

The normal launch path reserves the fresh launcher directory once, reads the existing temporary credential with `getpass`, passes it only through the child environment and records no value. A post-spawn exception or TERM/INT/HUP uses a bounded stop: 15 seconds for graceful exit, then at most 5 seconds for observed exit after a forced stop of that launcher's own process group. Forced or unproved cleanup is never promoted to engine lifecycle qualification. There is no relaunch loop. Any further platform rejection must be preserved and respected; it cannot be worked around through indirect execution.

## Scope of the preparer index

`planning/preparer-index.json` is a snapshot of the preparer's concrete files, including this README and the protocol document. It intentionally excludes itself, archive expansions, local dependencies and reviewer/integrator files created later. It is not the final publication index or an admission. The integrator should generate the final complete publication index after adding actual review receipts, admission and resolved plan. The preparer made no external provider call, accessed no real credential, changed no historical P11 artifact and published no commit.
