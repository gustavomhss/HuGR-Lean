# Native launch single-archive distribution qualification

Stacked review follow-up to frozen #336 final `44e53dff5ae2c856fc014070f2296b013c82a563`. No changes to that PR, core filters, recovery, curl, production, release/tag/npm publication or model inference. Native Dot engineering; GitHub Actions deterministic tests only.

## Admission and stopping rules

- One package, one canonical archive. Build each qualified Linux helper natively and independently (x64 + arm64, Ubuntu 24.04 standard free runners). Bind source commit, architecture, complete libc/toolchain provenance, generated C source and exact relinkable object/recipe, binary/manifest SHA-256, and explicit source/license material. Assemble only validated artifacts at one canonical pack point. No cross-architecture substitution or runtime compiler.
- Runtime launch activation on Linux requires actual matching architecture plus qualified libc family/version, ELF and helper integrity. Unidentified/mismatching/musl hosts retain original invocation with no new launch activation, no receipt; unknown configuration conservative. Existing macOS shell routes and Windows standalone CLI/library unchanged. No change to C8r process preservation or capture admission.
- Install **the same exact tarball digest** (no source build/repack/install scripts) on Linux x64 and arm64; prove actual activation and Bats parity, 25+ review controls, capture/exact recall, fallback and architecture/libc integrity. Install same archive on macOS Intel/ARM64 and Windows; verify existing routes and expected platform boundaries. Pin Alpine/musl image and qualify fallback without a helper or runtime compiler. If a runner cannot allocate or a platform cannot qualify, N/A/blocker; do not substitute architecture or claim broad release readiness.
- Static libc material is a release prerequisite independent of MIT project source. Inventory actual linked archives/startup objects, originating Ubuntu package and source versions, copyright/license texts, corresponding source including vendor patches, generated C/object/link map, deterministic relink and delivery instructions. Temporary Actions source evidence alone is not durable distribution compliance. Do not publish a release until source availability and legal review resolved; no legal certainty asserted.
- Validate canonical archive inventory, digest, provenance, wrong/missing manifest/helper/libc negative controls, and use installed-package smoke. Retain prior #336 evidence. Curl failure reproduced on exact base/C8r remains a separate investigation, not modified here. No general/canonical gate waiver.
- Source, artifact and runner identity recorded; no provider secrets, no external inference, no paid runner. Actions build/setup may fetch pinned official public dependencies and sources, tests isolated where supported. Stop on missing source/provenance or unsupported native path; report exact evidence and limits. Rehearsal only; no publication job or release workflow/tag.

## Planned matrix

| Runner | Proof |
|---|---|
| ubuntu-24.04 x64 | build/provenance, same artifact native path/installed tests |
| ubuntu-24.04-arm | build/provenance, same artifact native path/installed tests |
| macos-15-intel | same artifact existing shell/CLI path |
| macos-15 ARM64 | same artifact existing shell/CLI path (capacity N/A if unavailable) |
| windows-2025 x64 | same artifact standalone CLI/library |
| ubuntu-24.04 + pinned Node Alpine | same artifact musl native passthrough, no activation/receipt |

Qualification is bounded to tested architectures/libc/platforms, not universal or a release approval. Parallel deterministic jobs limited to standard runners; no substitute or paid runner.

## Frozen admission inputs

[Toolchain and Alpine preflight 52161298715](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52161298715) passed x64 and native ARM64 plus official pinned `node@sha256:5539840ce9d013fa13e3b9814c9353024be7ac75aca5db6d039504a56c04ea59` x64 image, Node v22.17.1, no glibc header; live builder preflight observed Ubuntu glibc source 2.39-0ubuntu8.12 on x64 and 8.13 on ARM64 (not assumed constant across future runners). [Focused native source qualification 52161795907](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52161795907) passed on both arches; this is not the final same-archive proof. Each final builder records actual versions and static inputs again. Corresponding-source retrieval prefers authenticated Ubuntu APT current/snapshot repositories; if unavailable, exact official Launchpad publication and DSC SHA256 verification is labeled separately, not represented as signed archive-index verification. Source kit is bounded (200 MiB), deduplicated by exact source/version and retained as temporary CI evidence only. The shared canonical pack/consumer workflows are used by the non-publishing rehearsal, while the actual release publication path is explicitly held pending reviewed durable LGPL/source delivery and other release gates.
