# Distribution status

## Current version and delivery source

Lean 0.16.3 keeps the standalone install. Standard CI and
release checks require no Omni installation, version, artifact or workflow.
Users of the optional `omni` command install Omni separately in the same npm
prefix or project. The two packages can be upgraded or removed independently.

The latest verified publication is [v0.16.3](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.16.3). Run `hugr-lean doctor --agent` in
the agent’s normal shell tool and run the printed command in a separate call.
The [repository study](benchmark/agent-tasks/repository/README.md) used the
Node spec candidate. The [earlier CI studies](benchmark/agent-tasks/README.md)
used saved 0.11.0 reports.

The [0.12.0 candidate](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49466968613)
stopped at native CLI identity checks before publication. Its tag remains unchanged.

## Published 0.16.3 — artifact identity

- [v0.16.3](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.16.3)
  points to [59c4666d0effcfd79cfe9ae0a66be5c16c86d05b](https://github.com/gustavomhss/HuGR-Lean/commit/59c4666d0effcfd79cfe9ae0a66be5c16c86d05b).
- The separately authorized source-first [publication controller](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52376077517)
  completed all three jobs, after the checked source/relink kit, release assets
  and integrity attestation were verified. The [npm package](https://www.npmjs.com/package/hugr-lean/v/0.16.3)
  archive and GitHub release archive matched at 2,582,683 bytes, SHA-256
  `ecc7b122312ef6f65dd018c262f03cce1708a64addb5ecba62498c63cba6002f`.
- [Official MCP registry publication](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52377174269)
  was successful; the [0.16.3 entry](https://registry.modelcontextprotocol.io/v0.1/servers/io.github.gustavomhss%2Fhugr-lean/versions/0.16.3)
  was verified. The GitHub release was not marked immutable; its recorded
  integrity attestation authenticates subjects but does not prevent later changes.
- The [corresponding source/relink kit](https://github.com/gustavomhss/HuGR-Lean/releases/download/v0.16.3/hugr-lean-0.16.3-native-source-kit.tar.gz)
  and its checksum remain version-specific.

0.16.4 is a candidate, not yet a verified publication. Version-specific
artifacts and publication receipts must be verified separately.

## Published 0.16.2 — artifact identity

The [0.16.1 release](https://github.com/gustavomhss/HuGR-Lean/actions/runs/50106196848)
stopped before publication after five hosted ARM64 allocation cancellations.
Its original tag remains unchanged.

- [v0.16.2](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.16.2) points to [6bed8a3b48b596cb2071c9c533a148cc8a9d9716](https://github.com/gustavomhss/HuGR-Lean/commit/6bed8a3b48b596cb2071c9c533a148cc8a9d9716).
- All 15 [release jobs](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51503054834) passed. The [macOS job](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51503054834/job/159166203386) ran on Intel. ARM64 remains unverified for this release.
- [CI artifact 17734319516](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51503054834/artifacts/17734319516), GitHub Release 495612697 and [npm](https://www.npmjs.com/package/hugr-lean/v/0.16.2) served identical 478,185-byte tarballs.
- SHA-256 `4b413a1fd3480ac5d3eb74b82c118cd52abf6fca339060472dd7b46119ada994`. The [npm provenance](https://registry.npmjs.org/-/npm/v1/attestations/hugr-lean@0.16.2) references the same commit, run and archive. All 344 files under `dist/` matched 0.16.0 byte for byte.
- [MCP publication](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51508427079) used the release commit. The [official MCP Registry](https://registry.modelcontextprotocol.io/v0.1/servers/io.github.gustavomhss%2Fhugr-lean/versions/0.16.2) reported `io.github.gustavomhss/hugr-lean` active and latest at verification.

On Intel macOS, the published stdio configuration launched
`npx --yes hugr-lean@0.16.2 mcp` and listed only `lean_recall`. The
[62-test report](https://humangr.com/reference/engineering/lean-site-example/original.log)
returned test 41 at line 243. Four pages, direct MCP recall and CLI recall
each reproduced all 14,156 bytes. A nonzero exit preserved the full report.
The first receipt parse encountered an npm update notice on stderr after
the JSON. The isolated check used `npm_config_update_notifier=false`.
Use the installed CLI directly when consuming receipt stderr as JSON.

## Published 0.16.0 — artifact identity

- Tag [v0.16.0](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.16.0) points to [`ce46bebc6da5408150cc2b3956a5f7ebef4d4b62`](https://github.com/gustavomhss/HuGR-Lean/commit/ce46bebc6da5408150cc2b3956a5f7ebef4d4b62), tree `d8a37eb8afd1c405cc6b04fcb09243d4181b9779`.
- The [release workflow](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49963433520) passed on Linux, macOS and Windows. The [CI archive](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49963433520/artifacts/17076996453) contains 447 files verified against the source and build.
- [npm hugr-lean@0.16.0](https://www.npmjs.com/package/hugr-lean/v/0.16.0), [GitHub Release 485788137](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.16.0) and the CI archive contained identical tarballs of 478,052 bytes.
- Tarball SHA-256 `76824bf9c2b21f148b802921a47b51237106fb904aa98fdbf914684670ff2a1d`.
- [Registry metadata](https://registry.npmjs.org/hugr-lean/0.16.0) reports SHA-1 `79181543e85534b91366169f63b35becd48a112e` and integrity `sha512-a6BTAATUzOoBpkKMeh2qfWolluHjrivVexK0uDWbkuMEO1Jma+ofrYhtX55CRO4KZmqLMhM0HYJ/cif4zJaIcg==`. Both matched the download. The registry lists [npm provenance](https://registry.npmjs.org/-/npm/v1/attestations/hugr-lean@0.16.0).

An isolated install of the registry archive on Intel macOS returned version
0.16.0. The MCP clients `@modelcontextprotocol/sdk@1.32.2` and
`@modelcontextprotocol/client@2.5.0` each discovered only `lean_recall`.
Both found test 41 on line 243 of the [62-test TAP report](https://humangr.com/reference/engineering/lean-site-example/original.log)
and reconstructed all 14,156 bytes in four pages. Full recall also matched.
Starting the server with `npx --yes hugr-lean@0.16.0 mcp` verified the
test, errors, tail and page examples against a fresh six-test run.
A direct CLI read of the same ID returned the complete original.

## Published 0.15.0 — artifact identity

- Tag [v0.15.0](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.15.0) points to [`b7c6ffd94ac14b995fa7c895ae97ac4189f11f47`](https://github.com/gustavomhss/HuGR-Lean/commit/b7c6ffd94ac14b995fa7c895ae97ac4189f11f47), tree `dd8593657a0babdfb81227c7103cfffa93162564`.
- [Attempt 1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49852299080/attempts/1) passed Linux and Windows. GitHub [cancelled the macOS job](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49852299080/job/153614786456) before it acquired a runner. Packaging and publication were skipped.
- [Attempt 2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49852299080/attempts/2) resumed from the cancelled job on the same tag. It qualified the package, published it once and verified the registry download. [CI artifact 17029773489](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49852299080/artifacts/17029773489) has ZIP digest `sha256:67b5f380ffdde889592c1f54b7854f995b1b6a6316e15efc253f751e2c24f2d2`.
- [npm hugr-lean@0.15.0](https://www.npmjs.com/package/hugr-lean/v/0.15.0) and [GitHub Release 485242003](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.15.0) served the same 471,668 bytes as the retained CI tarball.
- Tarball SHA-256 `65f2dc8049ad99bd7b3186a8da726a69fc65b97e8093744005df2c8a77355781`.
- [Registry metadata](https://registry.npmjs.org/hugr-lean/0.15.0) reports SHA-1 `063392af29af22f6897aa9037aa41c809899e251` and integrity `sha512-+PuWpF/W5dDA44XyFuesmexU4LdUt6bY0GLJOFMxLeN68ATAD15Vw12NU/ZV4MZDKeOXoQA3JdqB58S0aL6Img==`. The [provenance metadata](https://registry.npmjs.org/-/npm/v1/attestations/hugr-lean@0.15.0) matches the tarball, source commit, tag and workflow run.

An isolated install of the registry archive on Intel macOS ran without Omni.
On the [62-test TAP report](https://humangr.com/reference/engineering/lean-site-example/original.log),
`filter --receipt` returned the same summary on stdout and the verified ID
on stderr. With `o200k_base` the input measured 3,406 tokens, the summary
54 and this optional receipt 62. The separate `--test "old protocol bookmarks" --context 0`
reply measured 71 tokens. These counts cover the displayed data in this replay.
They exclude prompts, model responses and the rest of the task.
Queries by test name, reported duration, error marker, line and
literal text left all 14,156 bytes intact. Both `recall` and `raw get`
matched the input byte for byte. A nonzero exit preserved the full input
and emitted no receipt.

Twelve TAP and spec checks covered passing and failing runs on Node 22.17.1,
24.24.0 and 26.15.0. Passing reports supplied their own recovery IDs.
Failed reports passed through unchanged and were saved separately to test
`lean_recall` against known errors. See the [query examples](https://github.com/gustavomhss/HuGR-Lean/blob/v0.15.0/README.md#inspect-a-saved-report).

## Published 0.14.0 — artifact identity

- The tag points to [`c99767cce5a5c29fdb1d9f4b2305c49acf31393b`](https://github.com/gustavomhss/HuGR-Lean/commit/c99767cce5a5c29fdb1d9f4b2305c49acf31393b), tree `1b76f5e607e5d0530f7ca0bff1098d731c510190`. The [17-job rehearsal](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49694850883) passed on that commit.
- [Attempt 1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49699914309/attempts/1) stopped before publication. The [kubectl 1.32.2 Zsh check](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49699914309/job/153103954806) read an empty PID file while the replay fixture was writing it. The fixture fix in [#294](https://github.com/gustavomhss/HuGR-Lean/pull/294) is separate from this release.
- [Attempt 2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49699914309/attempts/2) passed the unchanged check and completed all 15 jobs using the original tag and archive. The workflow published once and verified the registry download.
- [CI artifact 16955489196](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49699914309/artifacts/16955489196) has ZIP digest `sha256:d596659185d4dfaa0a5b8041958167ba0570a447685bc05f79e30d5ef8838513`.
- [npm hugr-lean@0.14.0](https://www.npmjs.com/package/hugr-lean/v/0.14.0) and [GitHub Release 484187888](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.14.0) served the same 465,482 bytes as the retained CI tarball.
- Tarball SHA-256 `f62e4383f414cace3e292117f4608f04d7c548d2de03e146cba27b04a8f9843a`.
- [Registry metadata](https://registry.npmjs.org/hugr-lean/0.14.0) reports SHA-1 `19dff3ccfa2b26d337180ed9b5209cc9c1d0478f` and integrity `sha512-2I5MH7AcTK/wRFOg9eWto/rSbE4hDDYfHfZL6G3mo1HSy+ScI5LcJ18mR7YKTu4v5lZgd2L0Hw1IavDtDLmRfg==`. The [provenance metadata](https://registry.npmjs.org/-/npm/v1/attestations/hugr-lean@0.14.0) matches the tarball, tag commit and second attempt.

An isolated install on Intel macOS displayed 73 bytes for a 124-byte Cargo
report with UTF-8 text and CRLF endings. Search and line selection worked.
Both `recall` and `raw get` returned all 124 bytes. The record had a 72-hour
expiry. A failed command and an unavailable store each returned the full input.

The [packaged demos](https://github.com/gustavomhss/HuGR-Lean/blob/v0.14.0/README.md#try-lean)
ran in Bash with TAP on Node 22.17.1, 24.24.0 and 26.15.0 and with the default
spec reporter on 24.24.0 and 26.15.0. All five trials shortened the passing
report, stored its exact original and preserved the failed report byte for byte.

## Published 0.13.0 — artifact identity

- The tag points to [`038b5a6071a22840cfbef4eaf512ada144592750`](https://github.com/gustavomhss/HuGR-Lean/commit/038b5a6071a22840cfbef4eaf512ada144592750), tree `bc47d68f738623483739b9a4bc82914f787d1e87`.
- [Release run 49625283296](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49625283296/attempts/1) passed 15/15 jobs, including three platforms, retained tests, packaging, eight native checks and publication. Registry readback succeeded on the original run after propagation.
- [Checked archive artifact 16924710039](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49625283296/artifacts/16924710039) has ZIP digest `sha256:dfb354731b92d94396c504f33b8975716d6a2e9c16c6e370a01236d47404e033`.
- [npm hugr-lean@0.13.0](https://www.npmjs.com/package/hugr-lean/v/0.13.0) and [GitHub Release 483822851](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.13.0) serve the identical 454,966-byte archive, verified against the retained CI file.
- Archive SHA-256 `457ed3933f60509e87dafb30c3a83708e9aa35c9dcccd21063d54dc02bb917c9`.
- [Registry metadata](https://registry.npmjs.org/hugr-lean/0.13.0) reports SHA-1 `8448c6c65ef35d599249d09bba29e59011149baa` and integrity `sha512-czUQR6+UMcp4nZthd+5jBY2PokqSOz23wtftJat8uudjxaGmpVbcLj0TW4HQ+v1Ahy4va4sV16cFLdXjqAYT8A==`. [Registry attestations](https://registry.npmjs.org/-/npm/v1/attestations/hugr-lean@0.13.0).

An isolated install of the registry tarball reported 0.13.0 on Intel macOS.
The packaged README demos ran in Bash with TAP on Node 22.17.1, 24.24.0
and 26.15.0 and default spec on 24.24.0 and 26.15.0. All five runs
summarized six passes and preserved the failed report byte for byte.

## Published 0.12.1 — artifact identity

- The tag points to [`77f7278abc8b4c122bcb685a66f0cddf5b44a9db`](https://github.com/gustavomhss/HuGR-Lean/commit/77f7278abc8b4c122bcb685a66f0cddf5b44a9db), tree `14f423d5a791b4ba36c5f153888a66b0b462e6af`.
- [Release run 49470400650](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49470400650/attempts/1) passed 14 prepublication jobs including Linux, macOS, Windows, retained tests, packaging and eight native checks. The [npm publication](https://search.sigstore.dev/?logIndex=4413576297) succeeded. All twelve immediate registry checks returned 404, so the run stopped before GitHub Release creation.
- [Readback recovery 49475862715](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49475862715) verified registry metadata and bytes against the original artifact before creating the GitHub Release. [Receipt 16849001977](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49475862715/artifacts/16849001977) has ZIP digest `sha256:8314bb7483cc740b0f9f0ffacfe87b1cdbbacf7561b432a000a7b0f44459284e`. The recovery did not rebuild, repack, republish or move a tag.
- [Checked archive artifact 16847289518](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49470400650/artifacts/16847289518) has ZIP digest `sha256:b6e855501592a35e1b3e7499102dbfa06cbf0063a9fdafbddfe833fda729bc81`.
- [npm hugr-lean@0.12.1](https://www.npmjs.com/package/hugr-lean/v/0.12.1) and [GitHub Release 482751306](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.12.1) serve the same `hugr-lean-0.12.1.tgz` as the checked archive, **452,200 bytes / 433 files**.
- Archive SHA-256 `d8ed549593d9dbdee2ff51992fa42264faa30aa365110fb1bdca91ca7def88be`
- [Registry metadata](https://registry.npmjs.org/hugr-lean/0.12.1) reports SHA-1 `e3575c619cbb337685dce0adb24514fbbc5262d8` and integrity `sha512-+3e9v+uYn9BfyswSdikzcfbZWcU6/758hMePeEsJRwG4LTu0gPNdsfisfldl5lq01KfSD5DiRvkFtpPVqJ8mgA==`.

An isolated installation of the registry tarball reported 0.12.1.
With activation off, a managed launch grouped the license search. The separate
verification command produced four repeated paths in plain Bash and one path
with four numbered matches in the managed shell. Unknown commands and a
failed search preserved their original bytes.

## Published 0.11.0 — artifact identity

- Tag and source: `v0.11.0` at [`74a58cfb9ffc93a8e83f9c90c4cfed3492a41c57`](https://github.com/gustavomhss/HuGR-Lean/commit/74a58cfb9ffc93a8e83f9c90c4cfed3492a41c57); tree `5c26b3a8f991fa750e1b78bc0f9b37f7a096d907`.
- Qualified rehearsal head: `aab6b3b74237aa1db47afe2dbb6b58ab65837328`; [preflight 49200429769](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49200429769) and [complete rehearsal 49200429783](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49200429783) passed. Both independently packed the same closed archive SHA-256 as the subsequent canonical tag run.
- Canonical qualification and npm publication: [run 49301811342, attempt 1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49301811342/attempts/1), [original archive artifact 16763005715](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49301811342/artifacts/16763005715), ZIP SHA-256 `612e95b2d0c312872573bc5807c7775939373616ff638b3d5cfa1e4d54992c4a`.
- Verified registry readback and GitHub Release: [run 49315285582, attempt 1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49315285582/attempts/1), [receipt 16767910148](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49315285582/artifacts/16767910148), ZIP SHA-256 `a5f116928797f2e275f0b0a367149baac8501d59f5f2d410cdcca9d2e965986e`.
- Exact closed archive: `hugr-lean-0.11.0.tgz`, **446,779 bytes / 431 files**.
- Archive SHA-256: `7c13a0d66642acf8a4306c72a6470d76d6f844b329b925127c7d86035430071a`.
- npm version: [hugr-lean@0.11.0](https://www.npmjs.com/package/hugr-lean/v/0.11.0).
- Registry SHA-1: `90534d6a277baf6925ece9f419f0d352873fc2f6`; integrity `sha512-JpWGHLba0jDQyA7fl42XrAoWFhao3PfgUunxoLqK40gLw0rDBh5YBW50FWU5DcV9JgQfy7kB9ZTFbVbAu6BHig==`.
- GitHub Release and archive/checksum assets: [v0.11.0](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.11.0), release ID `481817108`, published 14 December 2026, 14:57:34 UTC.

The canonical run passed all 14 prepublication jobs: resolve, three general OS
checks, retained research, pack and eight native lanes. General test totals:
Linux 3,236 pass / 7 skips, macOS 3,195 / 49, Windows 3,005 / 229; retained
research 78 pass / 0 skips. Zero failures in these partitions.
Installed smoke exercised 856 fixtures. npm publication succeeded; all twelve
immediate npm-view readbacks returned E404, leaving the original workflow
failed at readback, not at qualification or publication. The separate recovery
fetched [exact-version metadata](https://registry.npmjs.org/hugr-lean/0.11.0)
and the registry tarball, verified name/version, SHA-1, SHA-512 integrity,
SHA-256 and byte equality before GitHub Release creation. No republish, rebuild,
repack or tag change occurred. The cause of the initial E404s is not established.

The tagged archive's [readable-noise proof](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49301811342/artifacts/16763006028)
passed: frozen Docker 9,290 → 2,246 local display tokens, including refusals;
exact recall/cancellation/deadline; grouped Turbo 50,772 → 9,911 bytes.
The [report proof](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49301811342/artifacts/16761183264)
passed 44 archived cases, 125 invocations, 34 recalls and 81 controls.
These are bounded output measures, not a general model-task savings claim.
The [performance ledger](PERFORMANCE-LEDGER.md) keeps integration, publication
and historical model observations separate.

## Published 0.10.2 — artifact identity

- Tag and source: `v0.10.2` at [`b927bbec97ed27642575370bd11f95b45444d574`](https://github.com/gustavomhss/HuGR-Lean/commit/b927bbec97ed27642575370bd11f95b45444d574); tree `95d998f0e13dd5938c99f838d2849d1f0962e26a`.
- Canonical qualification and npm publication: [run 49047468960, attempt 1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49047468960/attempts/1).
- Verified registry readback and GitHub Release: [run 49050539566, attempt 1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49050539566/attempts/1).
- Exact closed archive: `hugr-lean-0.10.2.tgz`, **438,561 bytes / 421 files**.
- Archive SHA-256: `d1303a0dbcc0c19de2b0f468387de41d1025c5dc3af6f908fb9341c7cdde54ec`.
- npm version: [hugr-lean@0.10.2](https://www.npmjs.com/package/hugr-lean/v/0.10.2).
- Registry SHA-1: `9920c80f0e1645a82491216c46ce878be88ec43c`; integrity `sha512-D/MVNoE7IQCh2UYmXsAPUaBxnrKUSPfeNFRRVTEWE2i3j4zGmmm/CvYIhaNupifJ8gwE3emkrAcWgxmTNr50+A==`.
- GitHub Release and archive/checksum assets: [v0.10.2](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.10.2), release ID `479988727`.

All 13 prepublication jobs passed and npm publication succeeded. The canonical
run ended with a failed readback after twelve `npm view` attempts returned E404;
GitHub Release creation was skipped in that run. The separate
[readback-only recovery 49050539566, attempt 1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49050539566/attempts/1)
fetched the [exact-version registry metadata](https://registry.npmjs.org/hugr-lean/0.10.2)
on its first acquisition attempt. The unchanged strict verifier confirmed
version, integrity, SHA-1, SHA-256 and byte-for-byte archive equality before
GitHub Release creation. Recovery did not republish, rebuild, repack or move the
tag. The original failed readback remains part of the record; these observations
do not establish why its `npm view` requests returned E404.

The exact-archive report proof met the frozen-cohort byte gate: **70.4381%**
for the original five test reports (358,346 → 105,934 bytes, 3/5 individually
at 70%) and **71.7899%** for the original eighteen IaC reports
(211,690 → 59,718 bytes, 18/18 at 70%). Every size includes the complete
recovery footer. The two retry-dense test cases remain in the test cohort's input
and displayed-byte totals at 53.04% and 51.90%; the newly summarized Vitest-small
case stays outside the old cohort.
These are UTF-8 byte results, not token or task-time savings. The
[full comparison](benchmark/READABLE-REPORTS-REDUCTION.md) retains every case.

The source qualification is a separate receipt: [PR #268](https://github.com/gustavomhss/HuGR-Lean/pull/268),
head `c1ffb8d17da77de5d9bbe9e877db00d72a199cff`, tree
`95d998f0e13dd5938c99f838d2849d1f0962e26a`, passed
[source CI 49046820827](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49046820827)
with 261 contract checks, one descriptor check and seven preservation and performance mutations;
[documentation CI 49046847737](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49046847737) passed.
Its [artifact 16647533501](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49046820827/artifacts/16647533501)
has ZIP SHA-256 `963576edbf92225304ca8fa113c0596eccc8c65810b1b73bc94ac2f244a84de6`.
That ordinary pack/install proof retained 44 sources, 111 invocations and 29
exact recalls. Its 478,434-byte / 451-file tarball has SHA-256
`c124d739bb5b2b842fee90fcc104464f7ef0ced25cf148285899af1c3a7964c2`;
it is **not** the closed release archive named above.

Version 0.10.1 remains the historical baseline below, including its 46.06% and
55.93% reductions, failed immediate registry readback and separate recovery.
This editorial closeout does not change any published tag or archive.

## Published 0.10.1 — artifact identity

- Tag and source: `v0.10.1` at [`9783beef56602a31e0baa075327457d492039c28`](https://github.com/gustavomhss/HuGR-Lean/commit/9783beef56602a31e0baa075327457d492039c28); tree `d7d717d0025538ac1d7f17f9c55c1822c0e020cc`.
- Qualification and npm publication: [original run 49035463340, attempt 1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49035463340/attempts/1).
- Final registry byte readback and GitHub Release: [recovery run 49037465929, attempt 1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49037465929).
- Exact closed archive: `hugr-lean-0.10.1.tgz`, **436,454 bytes / 421 files**.
- Archive SHA-256: `93aec43106665125cec1ed14ae2070276c44957ebbb06a278033da056c5d2f5a`.
- npm version: [hugr-lean@0.10.1](https://www.npmjs.com/package/hugr-lean/v/0.10.1).
- Registry SHA-1: `4637b933fbee77cd73a59e00dad009e9da0f2190`; integrity `sha512-7ktMrnnfUac2H+dgSJK/+TJ3aee3O6K6Y8aCsBm64bbMxH9CQox9Hxs4QH7oCqE0y5Pw1+2GUCJJcDwmdzZuLw==`.
- GitHub Release and archive/checksum assets: [v0.10.1](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.10.1).

The original run passed **13 gates before publication**: resolve, three general
checks on Linux/macOS/Windows, retained research, pack and seven native Linux
lanes (the six existing lanes plus `readable-reports`). The native lanes used
the exact closed archive from the pack job. npm publication succeeded in
[job 150834863933](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49035463340/job/150834863933).
The immediate registry readback returned E404, so GitHub Release creation
was skipped and the original run retained that failure. This observation
does not establish the cause of the registry response.

The separate recovery verified the identical published npm bytes and
created the GitHub Release without another npm publication, rebuild or
retag. Both executions bind the same source, tag and closed archive.
The original readback failure remains part of the evidence; final readback
and GitHub Release creation belong to the recovery run. This does not
widen native-route support.

Original integration PR [#261](https://github.com/gustavomhss/HuGR-Lean/pull/261), candidate
`0400212a467b4156ff93dd2dc8a9400a3b58d463` and merge `23329b9890beb21ecde10a4a35831fb016bfa965`,
[source CI 49031304707](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49031304707/attempts/1) and
[documentation CI 49031360159](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49031360159) are separate
receipts for the earlier 0.10.0 source, not the 0.10.1 release source.
The normal installed-proof tarball was **475,916 bytes**,
SHA-256 `96cacc4c1424e8e20e5d66d5632ca0edd7820ec38ea7506b754b4a22a5e30428`. It is **not the closed release archive** and does
not supply the publication digest above. The installed replay retained
44 captures, 111 invocations and 28 original recalls.

This status update records the verified result without replacing the frozen
source, tag or archive. Release correction [#263](https://github.com/gustavomhss/HuGR-Lean/pull/263)
passed [documentation CI 49035215432](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49035215432)
before the separate canonical publication run above. The failed,
unpublished 0.10.0 attempt and published 0.9.0/0.8.0 records below
retain their own identities.

## Unpublished 0.10.0 — blocked before publication

The immutable tag `v0.10.0` remains at
`23329b9890beb21ecde10a4a35831fb016bfa965`. Its
[release run 49032427968](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49032427968)
passed the general Linux/macOS/Windows checks, retained evidence and packing.
The GH native lane stopped at a mutation-probe anchor that still pointed to
`dist/cli/gh-actions.js` after the admission guard moved to the shared
`dist/cli/captured-shell.js` module. Publication was blocked.

Its closed `hugr-lean-0.10.0.tgz` is 436,063 bytes / 421 files, SHA-256
`70c37984f47b843b42073dbbe8f469441d70100a7c5b7fc842f5b75eb74f8808`.
The exact-archive report lane passed 44 retained cases, 111 invocations and
28 original recalls. These receipts remain evidence for that unpublished
candidate; they are not 0.10.1 publication or whole-release acceptance.
The 0.10.1 candidate corrects the developer probe's target file and receives
its own tag, archive and complete canonical qualification.

## Published 0.9.0 — artifact identity

- Tag and source: [`v0.9.0` at `493d56c78123c182305ed09e36a02ac6ed3a61e5`](https://github.com/gustavomhss/HuGR-Lean/commit/493d56c78123c182305ed09e36a02ac6ed3a61e5).
- Original qualification and npm publication: [release run 49009085268](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49009085268).
- Final registry readback and GitHub Release: [separate recovery run](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49012807508).
- Exact closed archive: `hugr-lean-0.9.0.tgz`, **413,413 bytes / 394 files**, SHA-256 `7194902435b5117f57eb81b93f1ad19589bc3d1539b3f4ae3bd8b0e030e74cb2`.
- npm version: [`hugr-lean@0.9.0`](https://www.npmjs.com/package/hugr-lean/v/0.9.0); registry SHA-1 `3f00a62e7c3b5595a2a1c797b5520c1711f027c2`, integrity `sha512-4IEAVThiHnoMqY7yylQTCMT8CXsLxSF5Owiz3hPDMdOJ1MG6v6cGmZtalEMyX7oOnwbrTPUVkSTL1H3JKdCkxg==`.
- GitHub release and archive/checksum assets: [v0.9.0](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.9.0), created after successful registry readback.

The original run's 12 qualification gates succeeded, including general Linux,
macOS and Windows checks, retained checks and the six native Linux lanes. Its
npm Trusted Publishing step succeeded. The immediate registry readback then
returned E404, and the GitHub Release step was skipped. Delayed registry propagation
was considered as a possible explanation; the response does not establish a cause.
The original workflow therefore did not complete successfully as a whole.

The separate recovery reused the same qualified archive, verified the registry
tarball byte for byte and then created the GitHub Release. It did not repeat npm
publication, rebuild the archive or move the tag. The qualification and publication
receipt belongs to the original run; the final readback and GitHub Release receipt
belongs to the recovery run. General checks on three operating systems do not widen
the documented native-route support.

The tag and archive retain their reviewed pre-publication documentation. This
current ledger records the final outcome; later documentation edits do not replace
the published bytes. Local preflight archives and the #255 product evidence remain
separate observations, with no transfer of their archive identities to this release.

## Published 0.8.0 — artifact identity

- Tag target: [`624da70d48e601b9e602790db987ecf7e57284d3`](https://github.com/gustavomhss/HuGR-Lean/commit/624da70d48e601b9e602790db987ecf7e57284d3).
- GitHub release: [v0.8.0](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.8.0), published on 8 December 2026 UTC.
- npm version: [`hugr-lean@0.8.0`](https://www.npmjs.com/package/hugr-lean/v/0.8.0); registry metadata reports 364 files and SHA-1 `2aa82fe935dfe619e4a176d47d3fdbfbee6dcc7c`.
- GitHub tarball asset: 380,957 bytes; asset-metadata SHA-256 `e48a79524644f3f4957059f84884a6fc3a59a442e1d2fe7626b61384abdd9687`. Its checksum file is attached to the same release.

These are fresh registry/release metadata observations, not a new independent
download audit. The earlier rehearsal below identifies a different archive and
remains unchanged; neither digest qualifies the 0.9.0 candidate.

## Qualified 0.8.0 candidate — immutable rehearsal evidence

- Exact tested source: [`d3dfee8d759b3e6a6245184bf8577ed6783a3f38`](https://github.com/gustavomhss/HuGR-Lean/commit/d3dfee8d759b3e6a6245184bf8577ed6783a3f38).
- Integrated #232 merge: [`a056a3d78e617010d49b20ff663d07929a23f13d`](https://github.com/gustavomhss/HuGR-Lean/commit/a056a3d78e617010d49b20ff663d07929a23f13d); identical Git tree `b731a16f43a85f8afd7b65365587a292fe6df2bf`.
- [No-publication rehearsal, attempt 2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48130015964/attempts/2): 15/15 successful jobs; [documentation and skill qualification](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48130033404): 13/13 tests, no skips.
- Exact closed archive: `hugr-lean-0.8.0.tgz`, 380,876 bytes, 364 files, SHA-256 `da2c5843f932389f8a3471f74352449671371ec0142c97859e6ac9c8cee8f456`. [Retained CI artifact](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48130015964/artifacts/16201721066); source/build comparison and installed smoke over 856 fixtures passed.
- General test partitions: Linux 2,993 passed / 7 skipped; macOS 2,954 passed / 47 skipped; Windows 2,765 passed / 226 skipped; zero failures in all three. Skips include explicitly scoped POSIX-only native evidence, optional or platform-specific tests; they do not establish Windows-native shell support.
- Retained research, version drift, metadata, independent archive transfer and all six native Linux lanes passed. The first kubectl 1.37.0/Zsh activation failed; its [successful retry receipt](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48130015964/artifacts/16201989206) binds the same archive digest without source changes. The earlier failed receipt remains in CI.

This is rehearsal evidence, not npm provenance or a publication receipt. No external model
inference was requested. Later source or documentation changes do not inherit this archive's
identity or qualification. The tag-triggered workflow must build, qualify and verify its own
exact archive before publishing and reading it back. A later published digest may differ.

## Published 0.7.0 — artifact identity

- GitHub release: [v0.7.0](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.7.0), published 2026-12-04 UTC.
- Tag target: [0401ab30bc3376cfaa638893b2fc549aadf487db](https://github.com/gustavomhss/HuGR-Lean/commit/0401ab30bc3376cfaa638893b2fc549aadf487db).
- npm version: [`hugr-lean@0.7.0`](https://www.npmjs.com/package/hugr-lean/v/0.7.0).
- GitHub release tarball: 258,962 bytes; asset metadata SHA-256 `146144d8fc1890195f1c1816c3c7051747d032a6c788b4186dbab2709d1beea1`.
- GitHub release also provides `hugr-lean-0.7.0.tgz.sha256`.

An independently downloaded archive audit on 2026-12-07 ([run 47947578463](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47947578463)) compared the npm and GitHub tarballs byte-for-byte, verified the release checksum and registry SHA-1/SHA-512 integrity, checked the advertised attestation and registry signature metadata, and installed the exact published version in an isolated consumer. `npm audit signatures --json` exited zero with empty `invalid` and `missing` lists; the installed CLI reported 0.7.0. This verifies the recorded published artifact, not the safety or qualification of later builds. Later delivery builds have separate source pins and digests. The [operational skill](../skills/hugr-lean/SKILL.md)
is repository documentation and is not automatically registered by npm install.

## Published 0.4.0 (historical artifact)

- npm package: [`hugr-lean@0.4.0`](https://www.npmjs.com/package/hugr-lean/v/0.4.0).
- [GitHub release `v0.4.0`](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.4.0):
  `hugr-lean-0.4.0.tgz` and `hugr-lean-0.4.0.tgz.sha256`.
- Tag source: `0660c2b5dc9249816330603160aadfaeb33e5fc7`.
- Tarball SHA-256: `5ff983c58aa056d82059d5edd5b428478dda50a7683a201b7d844949aa1712a3`.
- [Release CI](https://github.com/gustavomhss/HuGR-Lean/actions/runs/38402476737) and
  [npm provenance](https://registry.npmjs.org/-/npm/v1/attestations/hugr-lean@0.4.0)
  identify the published artifact. The npm tarball matches the GitHub release asset digest.

The package is one MIT TypeScript/JavaScript package with zero runtime dependencies and Node
22+ support. OpenCode is needed for the plugin, not for the CLI, `hugr-lean/core` or
`hugr-lean/raw`. Installation and standalone examples are in the [README](../README.md).
The root and `./server` exports are the OpenCode plugin; `./core` and `./raw` are library APIs.
The installed command is `hugr-lean`, not `lean`.

See the [installation instructions](../README.md#install) for current version pins.
Add the package to the OpenCode plugin list to enable it. The tarball installation uses npm
to install the downloaded archive without contacting the registry.

## Verification boundary

Installation, registry signatures and provenance establish availability, package shape and
origin. They do not establish the summarizer's preservation guarantees or real-world usefulness.
See [current delivery status and published-artifact limitations](DELIVERY.md).

A locally rebuilt archive is a separate artifact even when `package.json` still declares the published version.
Record its full source SHA and digest; do not reuse the published archive's evidence or claim
that local changes have shipped. Node/package CI and actual OpenCode-host tests are separate.

## History

The [pre-publication distribution record](history/DISTRIBUTION-2026-10-13.md) retains the 0.2.0
archive identities and 0.3.0/0.4.0 candidate discussion. Its source-only and unpublished statements
are superseded by the verified 0.4.0 release above. Earlier archive hashes remain identifiers
for those artifacts only.
