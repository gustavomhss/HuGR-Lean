# Source-first distribution preparation — completed reversible work

**Technical gate correction independently reviewed; actual publication still on
HOLD.** This is the preparation branch after #340. The original provisional
archive and its exact qualification remain intact. Nothing was merged, tagged,
released (including draft release), staged on npm, publicly uploaded as a release
source asset, or changed in settings.

- Qualified provisional binary remains #340 [`1d69bdaba9c41c0d09a9327df67d411f9bc99e09`](https://github.com/gustavomhss/HuGR-Lean/commit/1d69bdaba9c41c0d09a9327df67d411f9bc99e09),
  [30/30 canonical jobs](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52182525612).
- Corrected source-first gate [`684810b9e89a9dafd28f42826000aec96ec8cb32`](https://github.com/gustavomhss/HuGR-Lean/commit/684810b9e89a9dafd28f42826000aec96ec8cb32).
- [Legal technical evidence matrix](README.md) and [inactive future publication contract](future-workflow.md).
  Review distinguishes original MIT code, actual glibc/CRT and GCC runtime objects,
  binutils tools, per-component notices, source/relink obligations, and applicability
  of the GCC runtime exception. This is not a legal opinion or approved offer.

## Verified result and honest CI history

| Run / job | Verdict |
|---|---|
| [Initial rehearsal 52192155383](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52192155383) | 3/3 jobs green: scope/typecheck, real exact local five-asset stage/24 controls, live capability inventory |
| [Corrected rehearsal 52192523606](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52192523606) | Corrected gate and scope/typecheck green. 32/32 corrected controls rejected; exact stage also rejected its three controls. |
| [Corrected capability job](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52192523606/job/161395361236) | **Failed**, first anonymous GitHub repository GET HTTP 403 rate limit exceeded. No fresh version/settings result reached in this run. No reroute, blind rerun or rate-limit evasion. |

This is combined evidence (initial capability audit plus corrected gate
qualification), **not a single all-green corrected run**. The independent
reviewer confirmed the exact causal P2 correction and found no other concrete
P0–P2 gate defect. No live release/attestation check can pass now because the
candidate remains unpublished. The old hold is identical to #340.

## Actual assets and causal correction

The rehearsal reused and audited the actual Q2 40-member source kit with 10
source blobs, three authenticated Ubuntu source packages, actual C/object/map,
standalone relink recipe and exact matching packaged notices. It checked
eight actual linker inputs, four build utilities, eight notices per
architecture; binutils was recorded as toolchain, not a linked object.
Original/modified library relink evidence is in #340. No shipped byte changed.

| Frozen local file | Bytes | SHA256 |
|---|---:|---|
| `hugr-lean-0.16.3-native-source-kit.tar.gz` | 141314335 | `9de0b81c373679566979e6a040a866098de1b25f1fcb4281beb199acc35dde1a` |
| `hugr-lean-0.16.3-native-source-kit.tar.gz.sha256` | 108 | `e8b738e1364185af0194303aee84cd349943be2534f913214f2a899452b84d79` |
| `hugr-lean-0.16.3.tgz` | 2581466 | `1d2040e6f3499fcc4f63b080ec968422de55125061dc399910f96b03c294cd58` |
| `hugr-lean-0.16.3.tgz.sha256` | 87 | `6c03d4a62103bfad9295310e0a4572529d56a9119074aa177df2a1203546eb07` |
| `source-delivery.json` | 846 | `840f4ba08901d34ebee7fe093845892a328a72ae3eb242a96adb9ec475a18f24` |

[Exact staging receipt](evidence/staging.json) 2,142 B,
SHA256 `5eec724d2dd738ab6d2dcb5770d155a9cd9c1cc3678f6a45e67d7955f3c39e43`.
[Frozen inventory](evidence/frozen-inventory.json) 1,051 B,
SHA256 `d8c700da230c43f9ea6b101820135918526c5f30ad0b9608c6d6d8ede9b9bb1d`.
These receipts bind the exact rehearsal, not final future legal text or a
future tagged build. The final release review must separately bind the frozen
inventory digest from its own final canonical run, not recompute after approval.

Initial gate passed its controls but independent technical review identified
an exact-byte P2: old stage checking permitted alternate checksum/JSON
serialization and nested false-public flag. The corrected run reproduces all
four legacy admissions and restores staging exactly: checksum CRLF,
JSON whitespace, duplicate JSON key, nested false-public flag.
The new checker derives canonical sidecar bytes, verifies the strict
nested plan against the exact packaged index/manifest, freezes all five
hashes/sizes plus the prior stage receipt SHA, requires that frozen receipt for
later readback, and rejects all 32 controls including four frozen-inventory
mutations. Actual source and binary payloads remain unchanged. See
[legacy-admission](evidence/legacy-admission.json) and
[corrected readback proof](evidence/rehearsal.json).
The live public mode performs GETs and real attestation verification only
when an already published exact release exists; no synthetic metadata or self-
asserted approval is accepted as evidence of real public distribution.

All three Actions evidence ZIPs were downloaded and verified by exact byte count,
SHA256 and ZIP CRC; corrected staging and component receipts match initial
run's contents. The six sanitized raw JSON member texts are versioned
under [evidence/](evidence/) and the [evidence index](evidence-index.json)
records exact identities. No corresponding source or binary payload was
committed in this preparation; #340 private preservation retained the originals.

## Capability findings (as of 2026-12-28 00:04:14 UTC)

The [actual initial capability receipt](evidence/capabilities.json) found:
- Repository public, default `delivery/github-ready`. Version 0.16.2 still
  latest, 0.16.3 absent in npm and GitHub tag/release. This is a dated read,
  not a reservation; recheck immediately before eventual distribution.
- GitHub CLI 2.106.0 supports `release verify` and `verify-asset`; exact npm
  CLI 11.21.0 registry integrity present. Existing npm release provenance
  metadata present. This is not proof of future publisher credentials.
- Prior v0.16.2 release reported `immutable=false`. Current repo immutable
  policy endpoint returned HTTP 403 with a read-only token, **unknown** whether
  enabled now; seeing an older mutable release does not determine settings for
  a later one.
- npm trusted publisher binding and protected approval environments not
  verified. Owner must verify them in their own settings. No settings changed.

## Concrete remaining approvals and actions

1. **License/distribution decision** (maintainer + qualified legal reviewer):
   approve actual prominent notices, modification and debugging-reverse-
   engineering terms, corresponding materials/utility sufficiency, GCC
   runtime exception eligibility and explicit GitHub/npm delivery routes.
   Recommended GitHub same-release §6(d) access, plus versioned direct
   no-charge source link and approved §6(c) written offer for npm. No statement
   that different hosting locations are legally equivalent; no offer yet
   issued. Confirm responsible distributor/contact and actual no-cost
   fulfillment/retention (>=3 years if approved), including ability to
   continue relink if upstream package snapshots age out.
2. **Owner settings**: verify immutable releases enabled; real protected
   human review environments/tag restrictions; npm stage-only trusted publisher
   binding and 2FA account. Separate authorization is required for any
   settings change. GitHub source asset size is within documented no-cost
   public release capacity. No claim of indefinite provider retention.
3. **Final source tree and tagged candidate**: only after approval of final
   terms, update actual shipped README/NOTICE and exact metadata/hash gate,
   qualify final bytes and source kit, review separately and authorize tag and
   release workflow transition. Do not publish the provisional 0.16.3
   artifact unchanged. Review exact immutable inventory SHA from the final
   run; use the same actual closed archive for both channels.
4. **Actual release approval**, separate from this preparation: source and
   binary together in immutable GitHub release; independently verify public
   anonymous exact bytes, immutable release and attached asset attestations.
   Only then separately approve npm stage of exact same binary, maintainer
   personally approves with 2FA, verify npm byte/provenance readback and direct
   source access. MCP registry last, after both channels. Preserve real
   receipts and durable source availability for approved obligation period.

The currently installed workflow has no publication jobs or privileges.
The future publication workflow is intentionally an inactive, concrete
integration contract, to be implemented/activated only after the actual
legal and owner decision points above. No public delivery, written offer,
legal approval or actual attestation is asserted by this preparation.
