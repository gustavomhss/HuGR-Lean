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

## Confirmed preflight and provisional candidate

[52176986075](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52176986075) passed
all three lanes. Read-only npm view confirms latest 0.16.2 and no 0.16.3;
the exact v0.16.3 tag was absent. Both native architectures re-linked the
actual retained Q4 object exactly, then linked a privately copied libc.a
with a harmless metadata-only note on the actually selected libc-start.o
member. The resulting helpers were distinct, original system library and
canonical archive unchanged, and private local installed copies passed
Bats/positive capture and exact recall plus all 25 review controls,
seven fallback and three cross-architecture controls per arch. This
demonstrates an owner can use an ABI-compatible local relink without
a publisher key, not certification of arbitrary modified libc.

Provisional version 0.16.3 synchronizes package/lock/server, candidate
release notes and the README's versioned examples, explicitly unpublished.
Registry metadata uses `SEE LICENSE IN NOTICE` rather than a blanket MIT
claim for embedded native objects. The original MIT LICENSE and per-component
notice texts remain unchanged. The prospective frozen manifest gate admits
only this exact new version and NOTICE digest, matching installed notice and
lock root license; all historical manifest/codec pins remain enforced.
This is a draft, not a human legal determination or license regrant.

The source kit includes the standalone user relink recipe, versioned
authenticated source packages/DSC checks, actual vendor source extraction
and exact bridge object/map. Both native builders must exercise the actual
recipe in original and modified-library modes. The closed archive embeds a
source-delivery plan bound to candidate/version/kit SHA and size; seven
negative metadata controls reject false public/license/offer claims or
moving/wrong URL/digest/version. A private local staging job re-reads all
source kit members and stages the proposed versioned asset plus SHA256
checksum; it uploads only a sanitized receipt, not a public source asset.
The existing release.yml unconditional hold is unchanged.

Before actual publication a legal reviewer and authorized owner must choose
and fulfill the correct LGPL2.1 §6 route for both npm and GitHub users.
A stable immutable GitHub release asset is technically viable (<2 GiB);
whether equivalent access (§6(d)) suffices for npm distribution is not
assumed, and a §6(c) written offer would require authorized responsible
party/contact, at least three years, actual source/object fulfillment, and
approved terms. No offer is made by this draft. See official [LGPL](https://www.gnu.org/licenses/old-licenses/lgpl-2.1.html),
[GCC runtime exception](https://gcc.gnu.org/onlinedocs/libstdc++/manual/license.html),
[npm package license metadata](https://docs.npmjs.com/files/package.json/),
[GitHub release limits](https://docs.github.com/en/repositories/releasing-projects-on-github/about-releases),
and [immutable releases](https://docs.github.com/en/code-security/concepts/supply-chain-security/immutable-releases).
Do not enable publication via a self-asserted receipt; actual authenticated
or anonymous public readback, exact asset digest, legal approval and
separate human release authorization must be verified before an explicitly
reviewed future gate change. The 0.16.3 candidate may require new qualification
if final license/offer/notice content changes.

## Future authorized publication sequence (not executed)

The existing npm-first `release.yml` method cannot establish durable source
availability before npm distribution. Do not remove its unconditional hold
merely because private staging passes. After legal and owner approval of the
final offer/notice, choose the exact tagged release candidate and requalify
its complete canonical archive/source kit. The future workflow must use the
same verified artifacts, not rebuild after acceptance:

1. Confirm repository immutability capability and policy with the owner.
   The connector reports admin/push access on public HuGR-Lean, but the
   immutable-release setting itself is not verified; do not change it here.
2. Only with separate explicit tag/release authorization, create a draft
   release for the exact candidate. Attach the checked binary tgz, exact
   source/relink kit, both SHA256 files and delivery metadata **before** any
   immutable publication. The local staging rehearsal exercises this asset
   set and rejects missing/wrong checksum/false readiness controls.
3. With human authorization publish source and binary together on the
   immutable versioned GitHub release; verify public/no-auth downloads,
   SHA256 and immutable release/asset attestation from the exact version.
   Confirm the final legally approved npm source access/offer is effective.
4. Only then authorize the trusted npm publication of the *same* binary
   archive and verify registry readback; update the official MCP registry
   only after those verified receipts. Do not publish a registry version
   already in use. Update the distribution ledger only after actual receipts.

The future release order and real public readback/approval gate require
independent review and explicit authorization; this preparation intentionally
contains no command that creates a tag, release, changes settings or publishes.

## First full candidate and relink inspection regression

Run [52178360146](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52178360146) on `349d3dd5f0398ea16a90c900780820f12eb13168` failed both native builder standalone modified-recipe verification steps after the authenticated build and byte-exact original link passed. The check compared the recipe's manifest after invoking objcopy with no output operand. The causal focal experiment confirmed section dumping rewrote the inspected executable in place when no output operand was provided. A focused two-architecture regression replays that exact failed checker over retained Q4 builder bytes, demonstrates the digest change, then directs section inspection to a distinct disposable output, asserts the recipe binary itself did not change, and validates the installed actual recipe output with the previous Q4 package under the same guard/recall fixtures. The failing run is preserved. No product or guard changes; the recipe and its exact digest check remain unchanged.

The exact focal job pair [52179103045](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52179103045), on `12cf2696ff727ad0de20d4837997a65115a37411`, is green and the two result ZIPs were downloaded and validated against GitHub's exact ZIP byte counts/digests. Same-file legacy section extraction changed the actual helper digest without changing its length; the corrected separate-output inspection retained the digest:

| arch | bytes | standalone helper and corrected inspection SHA256 | legacy in-place inspection SHA256 | verified proof artifact ID |
|---|---:|---|---|---:|
| x64 | 799704 | `435d34c6c54c13ef9c51ce5a807cfb83ae71660edc4f37f74044a9730db6cbd6` | `c0202438b751bcb7b0ca9a4e36100d5978bb515fa6fbbafb72590998fef45927` | 18004411053 |
| arm64 | 709496 | `806f9bd26a1717175ef55b3c66f1e7c0078bef94a6ae3ed3b2ccf99215b6d7c0` | `43708a915583c5b4114a6678910812fa20dd0719265d067815db35eba3dfe85e` | 18002933077 |

Both original relinks were byte-exact and the actual modified recipe helpers were installed only into disposable Q4 consumers. Bats raw/launch were equal at 488 bytes; each passed seven fallback and three cross-architecture checks, 25/25 review controls and positive exact recall. The Q4 original installed archive/system library was unchanged. This is a focused proof, not yet qualification of the new 0.16.3 archive. No original recipe bytes, runtime, or guard were modified to make the test pass.

The first full run then finished with 19 jobs: 12 green, 2 failed at the two known checker failures, 5 skipped downstream. All three general lanes, retained suite and seven mutation jobs passed. No competing full wave was started before its terminal state.
