# Inactive source-first release implementation — technical closeout

**Preparation complete and independently technically reviewed. Publication
remains blocked.** This is a new isolated draft over #341, preserving #339–341,
the exact qualified provisional archive #340 and the existing release workflow
hold. No final legal terms have been approved or entered. No tag, release
(including draft release), public corresponding source upload, npm
publish/stage, settings change, default merge or registry update occurred.

## Verification

| Exact run | Result |
|---|---|
| [Initial 52198274262](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52198274262), head [c51ebfdf](https://github.com/gustavomhss/HuGR-Lean/commit/c51ebfdfef164396f616747bafd3c6b7abeb3e0d) | Single read-only job success; 7/7 deterministic test groups; scope, structure and typecheck green. |
| [Corrected 52198788304](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52198788304), head [4c66eb5ae7bb](https://github.com/gustavomhss/HuGR-Lean/commit/4c66eb5ae7bb70fd8d0c852d168ff077d1769ca1) | Single read-only job success; 8/8 deterministic groups; scope, structure and typecheck green. |

Both runs used existing sanitized #341/Q2 frozen receipts (not a new binary
build or live publication). They tested exact actor/manual tag/candidate
bindings, approved term/file hashes, artifact and successful prepare run
identity, expired/ambiguous artifact refusal, exact staged inventory/receipt,
draft and public readback identity, synthetic state negatives, and parsed the
inactive YAML and syntax-checked every shell snippet. The tests do not
establish live GitHub Actions semantics or actual tag/publish success.

Independent static reviewer identified two P2 future-template issues in the
initial version: missing current immutable policy proof immediately before
irreversible draft publication, and insufficient exact reviewed title/body
and public release ID binding. Both were corrected in the tested head.
The final independent review found **no further concrete P0–P2 blocker in
inactive scope**. Actual legal review remains separate.

- Pre-PATCH authoritative policy GET requires 200/true; 200/false stops. If
  admin read unavailable (403/404), require precise owner-provided external
  observation receipt bound to release ID/tag/commit/approval/inventory
  SHA, UTC freshness within 15 minutes and SHA of actual privately retained
  Settings/admin observation. No setting writes or admin-token probing.
  This is distinct from machine-verified policy. No atomic API eliminates
  the residual race; owner must keep policy unchanged during authorized
  dispatch. Actual immutable release/attestation verifies before npm.
- Exact name and full tagged release note body checked at draft creation,
  immediately pre-PATCH, and twice around fresh public readback; the actual
  public receipt must identify the previously reviewed release ID. Title/body
  may be edited even on immutable releases, so reverify before npm. The
  corrected suite includes policy, stale/future/wrong-binding, notes/title
  and release ID negatives.

## Implementation delivered

- [Inactive release.yml template](release.yml.inactive), outside
  .github/workflows, unconditional resolver hold, three real write stages
  explicitly `if: false`. No approval file exists; the
  [public invalid example](approval-record.example.json) is not an offer and
  intentionally cannot pass.
- [Source-first implementation contract](README.md): separate owner-only
  manual tagged dispatches for prepare, exact GitHub draft, reviewed GitHub
  publish, direct npm publish, and independent post-readback; only restore
  same successful final prepare run/attempt and reviewed frozen inventory.
- Read-only transition/restore helpers under
  scripts/agent-tasks/lean-launch-distribution. They preserve existing
  release-tag/archive/source-kit/readback verifiers. Existing canonical full
  qualification/native/seven mutation gates reused in future final prepare.
- Previous v0.16.2's verified OIDC direct publication identity is preserved
  (same path/repository/workflow filename, npm 11.21.0, existing direct publish
  flow, no new binding or npm secret). The source-first switch affects order,
  not existing authentication. The actual old trusted publisher settings
  remain nonpublic; owner confirms they are unchanged. Optional staged npm
  approval is not mandatory and is not introduced.

Only a later separately approved actual final release integration may move
the inactive reference into release.yml and activate it. The inactive
template's actual live tagged preparation run, GitHub draft note rendering
semantics, artifact hydration via authenticated Actions API, live policy
availability, actual public immutable attestation and npm OIDC/provenance
remain unqualified until real approved operations. If actual observed API
behavior differs, stop rather than relax gates. Artifact expiry, or external
policy observation expiring during queue/work, also fails closed. The npm
readback step gathers cryptographically verified registry attestation proof;
actual exact identity content must be independently reviewed before MCP.

## Remaining human inputs / approval boundary

1. Confirm exact public fulfillment contact and authorized legal
   distributor, and approve the actual no-cost offer/retention capability.
   No incomplete or personal contact is committed here. The proposed terms
   and disclosure language are private review material, not an offer.
2. Qualified license review of exact LGPL 2.1 §6(a/c/d) route and corresponding
   source/relink utility sufficiency, per-component notices and GCC exception
   applicability, modification + debugging reverse-engineering terms, and
   explicit prior owner authorization. GitHub same-release access plus
   separate written offer for npm remains proposed, not legally certified.
   Approve a real retention/fulfillment plan (at least three years if chosen;
   don't rely solely on upstream snapshot time guarantees).
3. Then produce the actual reviewed final NOTICE/README, package/version and
   exact notice-hash admission, private approval packet digest and actual
   corresponding materials. Only after final shipped bytes fixed perform
   full final qualification and independent review. Do not relabel #340's
   provisional candidate.
4. Owner confirms existing npm binding unchanged and immutability enabled,
   authorizes final tag/workflow integration separately. Review prior final
   preparation run and freeze SHA. Actual phase-specific human
   authorizations precede each externally visible action. Verify public
   sources/binary and immutable attestation before any npm publication;
   actual npm readback/provenance review before MCP.

See #341 [source-first legal/technical preparation](../lean-source-publication/report.md)
and #340 [canonical 30/30 qualification](../lean-release-preparation/report.md)
for the already verified source and binary evidence. Nothing needs rebuilding
until the final legal/shipped terms are resolved.
