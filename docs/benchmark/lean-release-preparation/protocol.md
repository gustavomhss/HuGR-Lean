# Native source delivery and release-version preparation (draft)

Base: approved #339 sealed head `5297995bad2f07a4d22f79f7d338f9fe4b21521d`. Exact prior Q4 package
candidate `7d453d21beff54495fefcc7608038e0966611bbc`, SHA256 379dcfb6421d144cdc18acd52a2aee7b0aa44a00cb0bbb7206ad864c3747e1f8.
Prior exact package, source kit, both helper provenance ZIPs and source
index have been privately preserved and SHA-256 verified on readback.
No existing PR, default branch, tag, public release, registry or source asset
will be altered in this preparation.

Provisional 0.16.3 is a new patch release candidate, subject to authenticated
read-only version/tag availability check. All runtime, guards, filters,
and product tests remain unchanged. Prove technical feasibility of
owner-controlled local relink: re-link exact Q4 object; create a local
metadata-only note on an actually linked libc archive member; verify
the new library and executable digest, original system libc untouched,
and the note actually linked. In a private installed copy only, the
owner installs the changed helper bytes with an honest local manifest
and exercises Bats, capture, exact recall and guard negatives. This is
not a general claim about arbitrary modified libraries. No signing key,
guard bypass, privilege or publication.

Target future delivery: stable exact-version GitHub Release asset with
source kit and checksums plus in-package NOTICE/index and reproducible
source materialization/relink instructions; do not include 141MB on every
npm installation. Actual public access, legal approval of the LGPL
delivery path for both channels (including a potential >=3-year written
offer), responsible contact and retention obligation require human
authorization. No legal compliance claim. The release workflow's
unconditional publication hold remains intact; future canonical version
qualification remains distinct from an actual release. No external
model inference or paid resources.
