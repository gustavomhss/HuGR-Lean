# Source-first distribution preparation — review only

**No authorization to create a tag, release (including draft release), publish
an npm staged version or registry entry, submit public source assets, change
settings, or merge.** This follows the maintainer's approved design: retain the
small normal npm package, keep original HuGR-Lean MIT, and distribute separate
exact versioned corresponding materials. The qualified provisional 0.16.3
archive and source kit from #340 are retained, **not a ready-to-publish release**.
The current release workflow's unconditional hold is byte-for-byte unchanged.

## Evidence and license decision matrix (technical review, not legal advice)

Read the actual [#340 qualification report](../lean-release-preparation/report.md)
and [exact qualification ledger](../lean-release-preparation/qualification.json).
Run 52182525612 completed 30/30. Exact source/evidence: binary archive
2,581,466 B (SHA256 `1d2040e6f3499fcc4f63b080ec968422de55125061dc399910f96b03c294cd58`);
source kit 141,314,335 B (SHA256
`9de0b81c373679566979e6a040a866098de1b25f1fcb4281beb199acc35dde1a`).
The private copy and readback do not fulfill public distribution.

| Component / applicable review | Actual technical evidence | Remaining decision |
|---|---|---|
| HuGR-Lean original TypeScript and generated bridge C | MIT root LICENSE applies to original work, not linked third-party code; retained C/object/map and original source revision | Preserve MIT original contribution scope; ensure final package NOTICE accurately distinguishes components |
| GNU libc and glibc startup CRT | x64/ARM64 each link `crt1.o`, `crti.o`, `crtn.o`, `libc.a`, package `libc6-dev`, glibc 2.39-0ubuntu8.14. Per-arch exact copyright/license text, signed vendor sources/patches, original byte-exact relink and modified-library proof | Review applicable file-specific LGPL2.1-or-later/other terms and §6 conditions including any startup-file exception; no blanket claim all files same license |
| GCC runtime/startup | x64/ARM64 each link `crtbeginT.o`, `crtend.o`, `libgcc.a`, `libgcc_eh.a`, package `libgcc-13-dev`, GCC 13.3.0-6ubuntu2~24.04.2. Actual linked inputs and preserved copyright containing complete GCC Runtime Library Exception v3.1, GPL text and vendor source | Review exception eligibility (marked runtime objects, eligible compilation process, independent module); not permission for arbitrary GCC material, nor an exception to LGPL obligations |
| GCC compilation and GNU binutils utility chain | `cc`, `cc1` (GCC), `as`, `ld` (binutils 2.42-4ubuntu2.12) build-provenance hashes; tools are not listed as linked objects; ARM64 generated linker stubs distinguished | Review exact source license notices and whether any generated bits have separate terms. No automatic GPL conclusion from using GNU tools; no tool executables are in the binary package |
| Modified local combined helper | Q2 original/modified standalone recipe, actual modified libc member selected, ELF note recovered without mutating executable, matching review-approved Q4 private installed modified output, guards and exact recall | Proof is metadata-only change, not arbitrary source modification/full source rebuild. Preserve local owner replacement without publisher signature; no requirement to weaken security boundaries |
| Reproduction utility/material | Actual C/object/map, materializer, relink recipe, complete signed Ubuntu source packages, exact package names/versions/digests; 40 kit members, 10 source blobs | LGPL §6(a) includes any data/utilities needed for relinking, subject to ordinary OS-component exception. Counsel to confirm sufficiency. No perpetual binary-toolchain availability promised; exact recipe currently requires matching installed Noble packages. Source build/relink instructions and practical dependency availability must be maintained |

The deterministic component audit reads the actual qualified package's builder
records/notices and enumerates all 16 actual inputs (8 per arch), four tool
identities per arch, 16 notices and three source packages; no license
classification is inferred just from a package name. See the generated
`link-components.json` evidence in the rehearsal artifact. No additional
third-party executable is added or distributed here.

### LGPL 2.1 delivery route, independently for each channel

The official text in the [GNU libc 2.39 manual](https://sourceware.org/glibc/manual/2.39/html_mono/libc.html)
and [GNU LGPL 2.1](https://www.gnu.org/licenses/old-licenses/lgpl-2.1.html)
describes §6. Section 6(a) specifies the required corresponding library/source
and application object/source materials for relinking. §6(d) permits an
equivalent access method at the same distribution location. §6(c) specifies
a written offer valid at least three years for the recipient, at no greater
than the cost of performing distribution. Apply the overarching prominent
notice, license copy, own-use modification and reverse-engineering-for-debugging
conditions independently of delivery route. If the program displays copyright
notices at runtime, review the additional notice/reference obligation (not
proved present or absent by this rehearsal). [GCC exception](https://gcc.gnu.org/onlinedocs/gcc-13.4.0/libstdc%2B%2B/manual/manual/license.html)
is limited in scope as above.

| Channel | Proposed method | Required actual proof before distribution |
|---|---|---|
| GitHub release | §6(d) candidate: same **immutable** versioned release page, both exact binary and exact source/relink kit offered side by side, no extra log-in, quota or fee | Counsel accepts same-place method; approved notice/terms, both assets and their SHA256 and delivery record attached before publication, actual anonymous 200/readback and immutable release/asset attestation, durable retention and owner approval |
| npm public registry | Prominent same version direct source link in README, installed NOTICE and machine-readable manifest, public download free; **conservative additional §6(c) written offer** delivered with the npm binary | Counsel accepts exact distribution model; authorized party/contact and actual capacity to supply §6(a) materials free of charge for >=3 years (extend from last applicable distribution; do not promise without review), version-specific public source URL actually works, no forced account or request before direct download, retention/fulfillment process maintained. No assumption that cross-channel link alone satisfies §6(d) |
| Alternative npm direct same-place source | Separate versioned source package only if npm policy, ownership, size and no-cost technical feasibility establish genuinely equivalent same-place access; or include full materials in same binary archive under §6(a) | Not selected: extra package creation/ownership not authorized, npmjs size limit/terms for 141 MB not verified; full kit in normal binary undermines chosen small package design. Never infer npmjs capacity from GitHub Packages' different registry. Reconsider only if legal review rejects preferred route |

GitHub [release size and bandwidth quotas](https://docs.github.com/en/repositories/releasing-projects-on-github/about-releases)
permit assets under 2 GiB, far above this kit; [immutable releases](https://docs.github.com/en/code-security/concepts/supply-chain-security/immutable-releases)
protect attached assets and tag once published. No paid storage needed for
this intended public repository path. This is a capacity/feature finding, not
current settings or actual delivery. GitHub public repository read and connector
admin/push capability verified; settings requiring Administration read may not
be accessible via the read-only Actions token. The capability probe distinguishes
unknown from disabled; owner must verify immutability and protected deployment
approval settings. npm [public packages](https://docs.npmjs.com/about-public-packages/)
and [rendered README](https://docs.npmjs.com/about-package-readme-files/)
support a prominent link; normal npm registry access does not prove a cross-site
legal obligation. [Trusted publishing](https://docs.npmjs.com/trusted-publishers/)
supports GitHub-hosted runners and matching workflow filename/environment; actual
private npm publisher binding must be confirmed by maintainer, not inferred
from older provenance. [Protected environments](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments)
are supported for public repositories without a paid plan; a missing environment
may be implicitly created without protections, so explicitly verify existing
reviewer/tag rules before any release workflow references it.

### Proposed final text, deliberately NOT a live offer

The following is a review draft. Do not add the bracketed placeholders or a
promise to a shipped artifact. If approved, update README and NOTICE with
the version-specific direct URLs, not a moving "latest" link:

> HuGR-Lean original source is MIT; the Linux native static helpers also
> include GNU libc and GCC runtime/startup material under their applicable
> third-party licenses. See the per-architecture notices and license texts
> under licenses/native-launch/. You may modify the combined native helper
> for your own use and reverse engineer it to debug those modifications.
> Nothing in HuGR-Lean's terms restricts those LGPL rights.
>
> Corresponding sources, build inputs, relinkable objects and instructions for
> this version: https://github.com/gustavomhss/HuGR-Lean/releases/download/v0.16.3/hugr-lean-0.16.3-native-source-kit.tar.gz
> (public, no login or extra charge, **only assert after actual verification**).
> SHA256: same release asset suffixed .sha256 and installed
> licenses/native-launch/source-index.json; see source-delivery.json.
>
> [IF LEGALLY APPROVED, authorized distributor's exact written-offer wording:
> responsible distributor, verified contact/fulfillment channel, duration >=
> three years and terms no greater than distribution cost; recommend free
> digital fulfillment of the exact §6(a) materials. No legal commitment until
> responsible maintainer and qualified legal reviewer approve.]

Use a version-specific URL in tracked README/NOTICE. The source digest is
generated from the exact candidate during packaging; do not introduce a
self-referential commit hash by writing that generated digest into tracked
source before the build. Final shipped notice and source manifest must agree.
Current package manifest `SEE LICENSE IN NOTICE` and LICENSE stay provisional
until actual legal review. A final shipped-byte change (README/NOTICE/version
metadata) requires the ordinary exact notice hash gate update and complete
requalification. The old #340 package cannot be relabeled final merely because
the technical gate is green.

### Retention and practical relinking

The owner, not an automated job, must approve an appropriate obligation
period and a real fulfillment contact. Keep a version ledger (candidate/tag,
both public URLs and SHA256, final approved offer and approved date if applicable,
verification time and expiry/review date). No expiring CI artifact alone, no
private Library-only link, no variable-version URL. Preserve offline redundant
copies and test downloads and one complete materialization/relink periodically
during the approved period; repair a failed public link by approved procedure
without changing immutable asset identity, and stop new distribution if
availability or authorization fails.

Ubuntu [Snapshot Service](https://snapshot.ubuntu.com/) documents a target
retention of at least two years, not a guaranteed three-year offer lifetime.
The [archive integrity documentation](https://documentation.ubuntu.com/security/software-integrity/archive-verification/)
describes signed indexes and exact old package verification. The 0.16.3
source kit contains exact source packages, objects and recipe, not an installed
OS snapshot or full binary compiler supply chain. Preserve authenticated
package identities, hashes, and available snapshots, and maintain a lawful
rebuild/fulfillment route if binary packages age out; review the OS-component
exception and any needed additional utility data with counsel. Do not assert
a full hermetic compiler rebuild or perpetual Ubuntu snapshot availability
based on the existing proof.

## Implemented reversible gates

- Actual 0.16.3 archive and 40-member exact source kit read and re-staged into
  five assets (binary, source, both SHA files, source-delivery JSON). Linked
  component evidence emitted from the actual archive/kit.
- Read-only verifier `scripts/agent-tasks/lean-launch-distribution/release_readback.py`:
  five exact expected uploaded release assets, strict immutable/non-draft/tag
  identity, tag resolution including annotated chains, candidate commit, asset
  names/IDs/lengths/SHA256/API exact version URLs, independent anonymous
  bounded HTTPS GETs and constrained redirects, GitHub CLI immutable-release
  and each attached-asset attestation verification, metadata/ref readback
  after verification. Live mode is **not executed here**; even live evidence
  cannot grant legal or release approval.
- Rehearsal uses real staged payloads and explicitly synthetic metadata for
  release/tag and byte readback logic; no synthetic attestation deemed proof.
  Reject mutable/draft/incorrect release, moved tags, missing/duplicate assets,
  wrong sizes/digests, incorrect/moving/foreign URL, bad bytes, insecure redirect
  and duplicate JSON fields. Receipt explicitly records publication blocked.
- Read-only capability probe: candidate version, tag/release absence, public
  repo/version settings, pinned npm CLI metadata and GitHub CLI verification
  support. Record actual unknown policy/binding; could not legally or technically
  produce live attestation/readback until separately authorized actual release.

See [future-workflow.md](future-workflow.md) for the staged, inactive integration
sequence. Existing workflow cannot execute publication because the hold remains
unchanged. Any later change to enable release or actual public distribution
requires separate human authorization and technical/legal review.

### Independent review correction: all five assets are byte-bound

The first rehearsal passed its 24 controls, but independent review identified that only two of five staged assets had prior digest binding; the three sidecars could be semantically equivalent yet byte-different, and nested delivery flags needed archive binding. The corrected gate derives the canonical SHA sidecar and JSON bytes from the exact qualified archive/index/receipt, validates the nested plan with the original strict contract, compares all five files, freezes their exact byte facts plus the staging receipt SHA256, and requires this prior frozen inventory for subsequent readback. The test explicitly reproduces old acceptance of CRLF, alternate whitespace, duplicate-key manifest and nested false-public state and verifies restored bytes; corrected gate rejects these plus corrupted frozen inventory fields. Retain the frozen inventory as an exact artifact from the independently qualified final run, and record its digest in the independent human review; never derive fresh acceptance from post-approval staged bytes. No change to #340 package/source or publication hold.
