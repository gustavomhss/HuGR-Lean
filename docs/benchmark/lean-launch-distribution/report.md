# Native launch distribution rehearsal: one archive, six consumers

**Draft [#337](https://github.com/gustavomhss/HuGR-Lean/pull/337), stacked on exact [#336](https://github.com/gustavomhss/HuGR-Lean/pull/336) head `44e53dff5ae2c856fc014070f2296b013c82a563`.** Qualified archive source `5d41f9e5d9ffa0ba1bcbd9d740d15731615ac68f`; runtime changes first compiled at `9205f7bae3e220c1c4fca82b820d529d511dbcaa`. No merge, release, npm publication, filter/recovery changes, model calls or curl edit. This is a **technical distribution rehearsal**, not a release approval or legal-compliance certification.

## Result

[Rehearsal 52163198664](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52163198664): **10/10 jobs successful**, including both native builders, exact corresponding-source/relink material, shared canonical closed pack and all six installed consumers. [Independent artifact readback 52163814527](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52163814527) succeeded, rechecking the actual tarball/source kit and every lane. Standard public GitHub runners only; no emulated/substituted/purchased runner. The current published v0.16.2 remains unchanged; this rehearsal used the source tree's existing 0.16.2 package version locally, never republished it.

One closed archive `hugr-lean-0.16.2.tgz` ([temporary artifact 17997039689](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52163198664/artifacts/17997039689)):
- **2,555,420 bytes compressed, 6,657,707 bytes unpacked, 474 files**.
- SHA-256 `77b0a0afa7033da27fff90836ac29f131868fe0eb43c5cd9fe1bb7c165458a11`.
- Both independent native subtrees, six real ELF entries and 19 native provenance/notice files (including the central manifest). Node 22.17.1 throughout installed proof.
- Generic archive verifier source/build comparison, npm SHA/integrity and installed readback passed; six deliberate archive mutations (missing helper, wrong libc/ELF, executable mode, missing notice, extra architecture) rejected. The exact installed wrong-architecture ELF-with-updated-digest negative control also passed in both Linux lanes.

## Same-tarball consumer matrix

All rows independently installed **the same archive SHA** with `npm install --ignore-scripts`; no build or repack in consumers. The installed package smoke (standalone API/CLI, fixture corpus, recovery and notices) and both ELF SHA/machine readbacks passed on every row.

| Consumer | Actual route | Installed proof |
|---|---|---|
| [Ubuntu 24.04 x64](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52163198664/job/161301517325) | x64 helper, glibc 2.39 | Bats exact 488 bytes, exit 0; 25/25 review controls, 7 fallback negatives, 3 cross-arch controls; 119→72 bytes + 1 receipt/exact recall |
| [Ubuntu 24.04 ARM64](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52163198664/job/161301517366) | native AArch64 helper, glibc 2.39 | Same exact Bats, 25/25, 7 fallback negatives, 3 cross-arch controls; 119→72 + receipt/exact recall |
| [macOS 15 Intel](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52163198664/job/161301517353) | existing macOS shell route | 119→72 + receipt/exact recall, same archive |
| [macOS 15 ARM64](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52163198664/job/161301517368) | existing macOS shell route | 119→72 + receipt/exact recall, same archive |
| [Windows x64](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52163198664/job/161301517327) | standalone CLI/library only | same archive, smoke/recall and Windows shim; native launch N/A |
| [Alpine x64/musl](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52163198664/job/161301517300) | expected conservative native fallback | original PATH/SHELL, full 119 bytes, no receipt; no glibc header, no compiler or Bash installation |

Linux [Bats source](https://github.com/bats-core/bats-core/tree/713504bc0224a19b3d7c7958c18dc07f64f54b44) identical to #336: stdout SHA-256 `0ebe55bb1ef786b863d9e4934fa2b6db225bdfad8bc747d844193071cb95859f`, 488 bytes, empty stderr, exit 0 on both. Native passthrough does not create a receipt. The cross-architecture tests preserve a genuine unrelated directory and skip actual helper file identities in lookup, remove only known owned directory routes, restore native SHELL/PATH on fallback, and reject swapped foreign ELF bytes even with updated manifest SHA. Missing/bad manifest/digest/arch/libc/version/schema and foreign ELF all produce native exact output and no new receipt; installed file/manifest bytes restored. No inference or synthetic performance claim.

Earlier [source-focused run 52161795907](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52161795907) passed the 58 CLI/shell/recall/profile tests on each native architecture, structure/typecheck and local package smoke. Alpine uses the actual official pinned `node@sha256:5539840ce9d013fa13e3b9814c9353024be7ac75aca5db6d039504a56c04ea59`; the test ran read-only with network disabled, without installing a toolchain. Linux observation jobs ran in isolated network namespaces; macOS and Windows did not have that Linux egress isolation but used only the exact local archive and deterministic fixtures, no provider credentials or calls.

## Architecture and runtime boundary

The matching ELF manifest is now schema 2, with architecture, libc family/version, digest and size. Linux process launch is admitted only for x64/arm64 plus an identified **glibc 2.39** Node runtime header and matching helper integrity; unknown, musl or other versions remain native. The report header is read locally, not emitted. This is a conservative version-family check, not a proof for every glibc vendor patch, container compatibility layer, kernel or privilege state. Source build fallback remains native if qualification/compiler absent; no runtime compiler, download, new per-harness hook or changed capture admission. Existing macOS route/Windows standalone behavior kept. Both package-owned known architecture paths are recognized by path/inode; unrelated directories retained. Arbitrary user-created links in unrelated directories are not a general PATH security policy. Existing #336 secure-execution refusal remains. The generic development smoke defaults to checking active POSIX launch; the qualified fallback consumer explicitly supplies its independent fallback expectation, rather than silently treating missing capture as a pass.

The canonical archive is assembled from the actual independently built helper artifacts, not regenerated x64 at pack time or cross-emulated arm64. [Shared pack workflow](https://github.com/gustavomhss/HuGR-Lean/blob/5d41f9e5d9ffa0ba1bcbd9d740d15731615ac68f/.github/workflows/native-launch-pack.yml) are used by the non-publishing rehearsal and canonical release-checks. Initial rehearsal [52162910080](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52162910080) intentionally stopped on ARM64 linker map's `LOAD linker stubs`: [GNU AArch64 linker source](https://sourceware.org/pipermail/binutils/2012-07/msg00278.html) confirms that exact pseudo-file is linker-generated. Parser records it only on arm64, still rejects other relative/unknown inputs; the real linked-file inventory remains complete. No hidden retry or substitution.

| Native helper | Bytes per ELF | SHA-256 | Actual Ubuntu linked libc source | Actual GCC source |
|---|---:|---|---|---|
| x64 | 799,552 | `455531bd1e505a2bfdbd6626afe2615c0b81693816438e1a7077adb33c9d936a` | 2.39-0ubuntu8.12 | 13.3.0-6ubuntu2~24.04.1 |
| arm64 | 709,328 | `16aaae1ea4d4ba035e587144a0f62b6d11e3b090885a87e3d3ad53c0a968f747` | 2.39-0ubuntu8.13 | 13.3.0-6ubuntu2~24.04.2 |

Eight actual linked inputs each (including libc.a, GCC runtime archives and startup objects), plus the arm64 synthetic linker stubs. Both original generated C, **actual linked object**, link map, compiler/linker/package ownership and digests retained. Relinking the same object on each matching native builder produced the exact helper bytes/SHA. The ELF copies total 4,526,640 unpacked bytes. The full rehearsal archive is larger than the current published closed v0.16.2's 478,185-byte archive (source differs; this is not a clean controlled size experiment). No optimization/rewrite attempted. Archive size isn't model token cost; per-launch hashing overhead remains unmeasured.

## Exact corresponding-source and license evidence

[Temporary source/relink kit artifact 17997376296](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52163198664/artifacts/17997376296), inner `native-source-kit.tar.gz` **142,435,309 bytes**, SHA-256 `96ee8c62c35e049983c642fd4c7e8b92f2b28374981941f59f8fbf4c51b131d3`. Source index artifact [17997506000](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52163198664/artifacts/17997506000). Every corresponding Ubuntu source package retrieved with authenticated APT archive/snapshot, and DSC Source/Version plus component sizes/SHA-256 checked:

| Ubuntu source | Exact version | Authenticated source |
|---|---|---|
| binutils | 2.42-4ubuntu2.11 | 20261127T095644Z |
| gcc-13 | 13.3.0-6ubuntu2~24.04.1 | 20260227T014614Z |
| gcc-13 | 13.3.0-6ubuntu2~24.04.2 | current archive |
| glibc | 2.39-0ubuntu8.12 | 20261113T083254Z |
| glibc | 2.39-0ubuntu8.13 | 20261209T114028Z |

These are vendor-patched source packages, not substitutes using unpatched upstream glibc. Deduplication only on identical file hashes: 252,772,269 original source bytes → 141,489,427 unique bytes, 14 source blobs. The included `materialize_sources.py` recreated every exact source directory and reverified the DSC inventory. The readback audit rehashed the **actual** kit, all 41 members, the corresponding source blobs, both actual C/objects/link maps and notices, and compared packaged source index/build provenance bytes to their original artifacts. Exact version/source hashes, source package publication provenance, actual input package ownership and notices, relink command/hash, toolchain hashes, per-lane evidence and artifact digests are in [qualification.json](qualification.json).

The source/relink kit is not placed in the npm archive. It contains the actual generated C and object enabling relink, source packages including Ubuntu patches, notices/license texts and instructions for a matching isolated native environment. The npm archive includes the linked component notices and exact provenance/source-kit binding. **The project MIT license does not relicense embedded library/runtime code.** The [glibc 2.39 LGPL §6](https://sourceware.org/glibc/manual/2.39/html_mono/libc.html) and [GCC Runtime Exception](https://gcc.gnu.org/onlinedocs/libstdc++/manual/license.html) are relevant; exact per-package notices accompany actual inputs. This is verified technical source counterpart/relink evidence, not legal advice or a license-compliance opinion.

## Remaining release gates

1. **Durable corresponding-source delivery is not qualified.** All temporary Actions artifacts expire **2027-01-03 UTC**. Before any release, retain exact complete source/relink materials under project control and qualify a legally reviewed durable delivery mechanism that covers every publication channel (npm and GitHub). No reliance on expiring artifacts or upstream links alone. The draft publish job **explicitly fails before trusted publishing** until a separate approved change establishes durable delivery; no release/tag workflow was triggered.
2. **Static runtime security/toolchain freshness.** Actual builders linked the above old Ubuntu patch revisions. Official [glibc USN-9923-1](https://ubuntu.com/security/notices/USN-9923-1) and [binutils USN-9794-1](https://ubuntu.com/security/notices/USN-9794-1) describe newer patches; GCC x64 .1 also precedes [USN-9787-1](https://ubuntu.com/security/notices/USN-9787-1). This does not establish a specific exploitable bridge defect. Before release, review/adopt current security-patched link/toolchain inputs, record exact identities and rebuild/requalify same archive/source kit; do not silently relabel this artifact.
3. **Canonical full release gates remain required.** #336's full Linux check reproduced the same sole curl SIGKILL failure on untouched base and candidate. The separate curl investigation is out of this PR. No curl file/test suppression, no general/retained/native-host CI waiver; this rehearsal did not execute the complete multi-OS general and pinned research/release-native partitions or publication. The shared pack/consumer path is proven, not a universal platform/security guarantee.

Verdict: the bounded same-archive distribution path is technically demonstrated on all six planned consumers. Independent read-only review of the exact qualified candidate and artifact audit approved this **bounded distribution-preparation scope**, finding no concrete remaining P0–P2 blocker. The release/security/durable-delivery gates above remain. Keep the stacked PR draft; no merge/publication. No more model/benchmark experiments were performed.
