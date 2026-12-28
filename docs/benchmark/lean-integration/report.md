# Integrated native launch candidate — technical qualification, not publication

**Disposition:** exact **Q4** archive qualified by combined same-artifact evidence.
Original canonical run **29/30 jobs passed, one failed**. The one failing GH
fixture was independently reproduced and then passed on the identical archived
package with an ordinary FD-only test caller. The original red run is retained;
this is **not a single all-green canonical workflow**. The PR remains draft,
unmerged, untagged and unpublished. No version change, new filter, runtime
guard relaxation, external model inference or paid resource.

## 1. Immutable integration

The official frozen base `d0518999bdf4c6414a072c5cf52c20af04e8bb92` remains unchanged.
The branch retains #336 `44e53dff5ae2c856fc014070f2296b013c82a563` and
#337 `3ace7d758b99fe059ab63ad387ec1e0e2f16fe21` ancestry; #338 `927ddc49b2a1d289b245a507883705692cb18564` contributes exactly its
two fixture/test files, two diagnostic/qualification scripts and evidence
receipt. The product `src/`, manifests, frozen codec hashes and package
content definitions match the sealed reviewed #337 composition. The only
prospective CLI admission adds an exact complete dependency map for three
changed reviewed launcher blobs, not a wildcard or relaxed historical gate;
old map, mixed-map negatives and historical codec freeze remain tested.

The tested source candidate is [`7d453d21beff54495fefcc7608038e0966611bbc`](https://github.com/gustavomhss/HuGR-Lean/commit/7d453d21beff54495fefcc7608038e0966611bbc).
The later GH caller patch and this report are workflow/evidence-only and
are not relabeled as packaged Q4 source. The published v0.16.2 is unchanged;
the rehearsal archive bearing that version is **not a distributable release**.

## 2. One closed archive and authenticated source/relink evidence

| Identity | Verified value |
|---|---|
| Inner npm tarball SHA256 | `379dcfb6421d144cdc18acd52a2aee7b0aa44a00cb0bbb7206ad864c3747e1f8` |
| Compressed / unpacked / files | 2,580,368 / 6,798,842 bytes / 476 |
| [Actions package ZIP](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52170457194/artifacts/18000414446) SHA256 | `sha256:52e4bdf87386243f813cc340be05097460552dac49e4dfcdd8b9849b7129f3b9` |
| Package ZIP expires | 2027-01-03T21:23:26Z |
| Linux x64 helper | 799,552 bytes, `3926b51153edf62b4bbc03ad08382a6401f43cbe4527c0feeb147b66ba169c63` |
| Linux ARM64 helper | 709,328 bytes, `16aaae1ea4d4ba035e587144a0f62b6d11e3b090885a87e3d3ad53c0a968f747` |
| Exact source/relink kit inner SHA256 | `49f0bbbdbd19934192c4ad45556dcb5b69eccf32422a7de42c14e64e208c750a` |
| Source kit size / verified members | 141,311,830 bytes / 39 |
| [Actions kit ZIP](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52170457194/artifacts/18000211946) SHA256 | `sha256:14b9bc96514b595498c17b79c1f8bf54a6df3d495e23c8b066f6434135f07071` |
| Kit ZIP expires | 2027-01-03T20:59:25Z |

Both native architectures were built on standard public hosted Ubuntu 24.04
runners with authenticated current Noble indexes and exact patched linked
input sources. The package contains all 21 native notice/provenance files.
The retained actual generated C, linked object, map, installed toolchain and
source package materialization were checked. Both architecture relinks
produced byte-identical helper binaries.

| Ubuntu source | Exact version on both native builders | official notice |
|---|---|---|
| glibc | `2.39-0ubuntu8.14` | [USN-9923-1](https://ubuntu.com/security/notices/USN-9923-1) |
| gcc-13 | `13.3.0-6ubuntu2~24.04.2` | [USN-9787-1](https://ubuntu.com/security/notices/USN-9787-1) |
| binutils | `2.42-4ubuntu2.12` | [USN-9794-1](https://ubuntu.com/security/notices/USN-9794-1) |

All three corresponding source records came directly from signed current
APT indexes, with exact DSC/patch/component checks; ten content-addressed
source files, materialized and verified. The x64 VM's Objective-C development
dependency additionally required official signed Universe, explicitly pinned
to GCC's same source revision. No removals/downgrades, insecure repository or
unsigned source substitute. ARM uses Main only. These are version/provenance
proofs at qualification time, not a blanket security claim.

## 3. Canonical checks and same-archive consumer results

[Q4 52170457194](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52170457194)
verified 25 prospective admission checks, seven source-preservation mutations,
two architecture builds, retained corresponding-source kit, fifteen native
security/provenance mutations, six archive mutations, and one closed pack.
The general tests' Linux ordinary CI caller closes only extra inherited
descriptors in its subprocess; negative tests attach their own when testing
native passthrough.

| Full partition | Tests | Passed | Skipped | Failed |
|---|---:|---:|---:|---:|
| Linux x64 | 3298 | 3290 | 8 | 0 |
| macOS Intel | 3299 | 3240 | 59 | 0 |
| Windows x64 | 3289 | 3040 | 249 | 0 |
| Pinned historical Node retained | 78 | 78 | 0 | 0 |

All six installed consumers independently verified the same archive digest,
`npm install --ignore-scripts`, no rebuild/repack:

| Consumer | Qualified route |
|---|---|
| Linux x64/glibc 2.39 | Active; Bats native parity, 25/25 review controls, seven fail-open/three cross-architecture controls |
| Linux ARM64/glibc 2.39 | Same active scope and controls |
| macOS Intel | Existing active shell route |
| macOS ARM64 | Existing active shell route |
| Windows x64 | Existing standalone CLI/library |
| Alpine x64/musl pinned Node container | Exact native fallback, no capture receipt |

Both Linux installed Bats cases preserve exact 488-byte native stdout,
empty stderr and exit 0, without a receipt for unsupported native
passthrough. Ordinary Cargo positive capture 119→72 bytes and full recall
remains exact on both architectures. Unknown/missing/incompatible native
manifest, ELF, architecture and libc controls remain fail-open as tested.
No claim that every OS/libc version or privileged caller supports capture.

Seven of the eight original native archive lanes were green: terminal
Docker/curl, Docker replica/grouped Turbo replay, retained reports, and
both pinned kubectl clients in Bash and Zsh. Terminal curl retained the exact
324,501-byte fixture, SHA `0b20c70e67a495849655f98445fda240ced078380c1fb745cdd010da70afdffe`,
including status 0, native error 22, killed collector 137, transfers and
redirect/pipe parity. Retained reports: 44 archived cases, 34 exact
verified recalls, 125 invocations, zero runtime overlays. Docker/Turbo
retained proofs: 11 Docker cases, 2 cancellation controls, 7 Turbo cases.
All four Kubectl receipts bind unchanged frozen codec hashes, exact archive,
deterministic replay and controlled local real-client proof, no model call.

### GH caller: one original red result and the exact-package recovery

Original [failed job 161334506742](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52170457194/job/161334506742)
received 5,823,771 bytes (the synthetic raw fixture length) for the
positive process-launch/SHELL test. Its [original evidence ZIP](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52170457194/artifacts/18000104861)
retains package provenance. Earlier controlled diagnosis established that
hosted-runner FD142/145 FIFOs can enter otherwise ordinary test callers;
the product intentionally declines capture when a descriptor boundary is
unqualified. The raw return is not loss.

[Separate GH proof 52174095477](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52174095477)
installed the exact Q4 archive, no rebuild/repack, and reproduced the same
failure with explicit inherited FD3/142. It then used only FD cleanup in the
test subprocess, preserving the entire environment and all test scripts.

- 49/49 synthetic cases completed; SHELL positive 5,823,771→6,933 bytes,
  exact original SHA `9bf6cffb6d819b36536741b070cc564b08d213c87335365ff459fd98da60e6cc`
  on recovered bytes, and the explicit FD142 negative returned the complete
  identical original; status 0.
- Both outer-FIFO and late-descendant mutations went red at their intended
  preservation proofs and restored green; actual installed files unchanged.
- Both pinned public GH v2.79.0 routes passed with only one native execution
  each: original public log 5,079,086 bytes → 8,631 bytes with exact recall.
  The frozen o200k_base tokenizer observation was 2,034,193→3,291/3,293
  tokens on these two output displays; not total task cost or billing.
- The archive SHA-256 was verified before and after, source bytes untouched.

The prospective GH CI steps now invoke their original four commands through
the exact FD-only caller verified by that run. No product/test source or
guard was changed. This corrects the fixture environment and preserves
deliberate additional descriptor, FIFO, signal and descendant negatives.
The [independent readback 52174945825](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52174945825)
verified all read-back artifact receipts, archive/source kit, general counts,
all six consumers, all eight native lanes and byte-identical wrapper functions.
The earlier readback 52174740010 failed solely on the audit's mistaken
assumption of a bare Kubectl shell name; the actual emitted absolute
`/bin/bash` or `/bin/zsh` was checked in the corrected audit.

## 4. Audit trail, expiry and release hold

The prior runs are not overwritten: Q1 52165434590's APT no-removal guard
refused x64 dependency removals; Q2 52166080337's four Linux grouping tests
returned native bytes due to ambient FDs (Mac/Windows passed);
52167684031 reproduced four of six failures, and FD-only 6/6 including
explicit FD3 negative. Q3 52169961545 failed before Node due to a one-dollar
YAML typo; the exact YAML readback/preflight 52170284522 established zero
extra descriptors, 6/6 tests and smoke. Q4 has one preserved red GH fixture
and a separately proven correction on exactly the same archive. These are
full recorded operational attempts, not waived tests.

The versioned [qualification.json](qualification.json) contains the read-only
sanitized receipt and artifact inventory. The source kit's inner checksum and
Actions ZIP checksum are different values, as shown above. The first Q4
native provenance ZIP expires **2027-01-03 20:58:39 UTC**; the kit expires
**2027-01-03 20:59:25 UTC**. Q2/Q3 kits are separate candidate identities.
No durable corresponding-source service is verified.

**Still blocks publication:**

1. Preserve, through an explicitly authorized durable destination, the exact
   Q4 source/relink kit and metadata before expiry (or regenerate an exact
   new-candidate kit). No public source upload or release was authorized here.
   Verify both ZIP and inner archive digest; `materialize_sources.py` reconstructs
   the full versioned DSC directories and verifies exact component hashes.
   Each native architecture retains generated C, object, map, notices and
   exact package/toolchain identities. Native matching Ubuntu 24.04 plus
   those authenticated versions re-links via `cc -static bridge.o -o bridge.relinked`;
   check the helper SHA. Source package archives include vendor patches and
   build instructions; exact snapshot availability at future dates is not proven.
2. Legal/license review must establish an appropriate persistent source and
   relink delivery method for **both npm and GitHub channels**, including the
   applicable LGPL terms, GCC runtime exception and component notices. A
   version-bound GitHub release asset of this size could technically hold
   the kit, but its long-term availability, discoverability for npm users,
   appropriate license offer/instructions and exact public readback must be
   reviewed and implemented before distribution. A temporary Actions artifact
   or upstream link is not sufficient proof of final compliance.
3. Choose a new authorized release version, verify current authenticated
   security revisions, exact canonical full release qualification and
   package/source readback; no reuse of the already-published 0.16.2 version.
   The present corrected caller is proven by same-archive combined evidence,
   not by a new all-green full canonical run. Independent review of the draft
   integration is required before any merge and human release decision.

The unconditional hold in `.github/workflows/release.yml` remains intact.
No publish/tag job or external model call was run in this campaign.
