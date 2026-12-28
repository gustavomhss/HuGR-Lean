# Source-first release implementation — inactive handoff

**This is not an activated release workflow.** The actual release.yml
and its unconditional publication hold, product/runtime, version metadata
and prior drafts #339–341 remain unchanged. The contained
[release.yml.inactive](release.yml.inactive) is a concrete workflow template,
outside .github/workflows, with an unconditional resolver exit and all three
write jobs hard-disabled. No actual approved final terms file exists. The
owner approved preparation and separate source distribution, not publication,
a binding written offer or exposure of an unconfirmed contact.

## Minimal deployment change, once separately approved

Keep the existing trusted publisher identity and `.github/workflows/release.yml`
filename. Version 0.16.2 [release run 51503054834](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51503054834)
was 15/15 green, including [publish job 159181051366](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51503054834/job/159181051366):
npm 11.21.0 published with signed GitHub provenance and verified the
478,185-byte registry archive (SHA256
`4b413a1fd3480ac5d3eb74b82c118cd52abf6fca339060472dd7b46119ada994`).
The released [workflow](https://github.com/gustavomhss/HuGR-Lean/blob/6bed8a3b48b596cb2071c9c533a148cc8a9d9716/.github/workflows/release.yml)
uses id-token:write and no explicit npm secret. Evidence supports preserving
the existing direct OIDC path, not creating a new npm binding or additional
environment. Current private binding is not independently verified; owner
need only confirm no change. Optional stage-only and new environment binding
would be separate user choices, not required for source-first delivery.
See [official npm trusted publishing](https://docs.npmjs.com/trusted-publishers/).

The owner reports immutability enabled, not independently verified (prior
read-only policy endpoint returned 403). Before actual GitHub publication the
future job must make an authoritative read-only policy GET. A verified 200
with enabled=true is machine evidence; 200 false stops. If 403/404 means
admin read is unavailable, the job requires the dispatching owner to provide
a fresh exact redacted observation receipt (see
[owner receipt example](owner-immutable-receipt.example.json)), with the
candidate/tag/version, approved release ID, frozen inventory and approval
SHA, UTC time within 15 minutes, and SHA of private observation evidence
(actual authenticated Settings/admin API read). The owner retains the actual
observation privately, and must confirm the exact approved draft and receipt
digest in this specific dispatch. No raw settings credential, screenshot,
public contact or sensitive setting data is put in the input. The receipt is
owner-reported, not independently machine-verified. A report from an earlier
phase, stale/future timestamp, wrong ID/digest, unknown policy without a
receipt, or authoritative enabled=false fails closed. There is no known
atomic API binding repo policy to PATCH; owner must not change policy during
the authorized dispatch, and the last policy check occurs immediately before
publication. The actual immutable release and each asset must still verify
afterward or npm is blocked.
A protected environment could add another human gate, but changing the
existing binding is unnecessary for this plan. Instead use separate
**owner-only, first-attempt manual dispatches** of the same workflow on the
exact tag, after independently reviewed prior evidence. No tag-push
publication trigger, no npm secret or changed provider.

| Manual phase | Operations, only after actual owner/legal activation | Fail-closed result |
|---|---|---|
| prepare | Canonical reusable release checks, eight native lanes and seven mutation jobs, stage exact binary+source+both SHA files+manifest; freeze approval, run ID/attempt, all five file facts and stage receipt SHA | Entire run must be successful. Owner reviews final candidate and freeze SHA before any write. |
| github-draft | Restore exact retained prepare run, check run/repo/tag/metadata/artifact IDs, re-stage byte-identically, check no previous release/draft and npm version absent; create a single draft using existing reviewed tag, attach five exact assets. | No existing draft/release allowed; partial action means stop/reconcile exact draft ID, never clobber or delete. Actual draft's five metadata digests and ID re-read. |
| github-publish | From fresh owner dispatch, restore same exact preparation, verify exact draft ID, title/body generated from the tagged notes, the five asset digests and tag plus fresh policy evidence; publish only that reviewed draft. | Source and binary become available together; actual immutable metadata, anonymous bytes and all five release asset attestations must verify. If any readback fails, do not publish npm. |
| npm-publish | Separately owner-dispatched on the same tag; restore same artifacts and perform **fresh** real source-first public/immutable/attestation readback, verify exact previously approved release ID/title/body, confirm npm version not present, recheck tag/hash and publish exactly that tgz once using existing OIDC. | No fallback stage or new credentials. Uncertain result: inspect/reconcile registry; never blindly retry. Existing byte-exact npm readback. |
| post-readback | Separate read-only verify both channels, exact npm bytes, registry signatures, verified provenance bundles and metadata in disposable install, no lifecycle scripts. | Independent reviewer checks actual attested package/digest/candidate/ref/workflow identity before any MCP release; no MCP job or publication here. |

A fresh manual dispatch has its own run ID. npm provenance identifies the
actual same-tag **publishing** workflow/run; the exact earlier build and
qualification run, artifact names/IDs/digests, approval and inventory SHA
remain bound separately. Do not claim the later publication run rebuilt the
archive. A later phase always requires prior successful qualification
`path=.github/workflows/release.yml`, event workflow_dispatch, exact head
tag/commit, run attempt, nonexpired unambiguous artifacts and the independently
reviewed frozen inventory SHA. If a prior artifact expires before authorized
write, stop; require new final qualification/approval rather than substituting
or rebuilding in a publish step. Existing proof of #340 is for a provisional
candidate, not a future approval or finalized version.

## Implemented reference gates

- `source_first_contract.py` checks repository/owner/manual dispatch/exact
  ref/candidate, first attempts, approved notice/README byte identity,
  final approval/terms digest, prior preparation run, unique unexpired
  artifact names/IDs, frozen exact five-asset inventory and staging receipt,
  verified exact draft identity and actual public readback/attestation
  receipt. Approval digests **bind** a separately reviewed private decision;
  a JSON flag never establishes legal review or authority.
- `source_first_hydrate.py` only makes read-only GitHub metadata and
  artifact download calls and recreates local stage, verifies exact bytes
  and frozen receipts. Checks no existing release/draft, exact draft ID,
  actual immutable-source public readback from #341, and current npm version
  absence before direct publish. Real readback is executed with a new receipt
  in the same future publication job, not accepted from an input. No command
  in this helper publishes or modifies repository/registry settings.
- The inactive workflow uses existing canonical/native/retained checks and
  seven known mutation jobs, same tag checks, pinned actions, actual source
  stage and corrected #341 five-asset freeze/verification. No secret npm
  tokens. Only the disabled GitHub write stages have contents:write; only
  the disabled direct npm publication stage has id-token:write.
- Deterministic contract tests use already-versioned actual #341/Q2 frozen
  staging bytes and explicitly synthetic state metadata/approval examples.
  They check valid interface shape and fail-closed negatives (owner/ref/actor,
  approval/hash/notice/terms, mismatching run and expired/ambiguous artifacts,
  prior receipts, wrong draft/assets, verified public proof prerequisites).
  Parse the inactive YAML and syntax-check shell fragments without executing
  them; test exact sequencing and scope. No fresh source binary build,
  no actual gh write commands, no live release gate or npm publishing.

## Actual approval packet — missing inputs, not a legal offer

The [invalid public example](approval-record.example.json) is intentionally
not usable: no private contact, identity or approval digests are supplied,
and status pending. The real file `.github/native-source-release-approval.json`
must remain absent until the owner and qualified review approve the final
terms. The owner should keep the detailed approval materials private; a
future committed record binds their digest, final shipped NOTICE/README bytes,
version, authorized public contact and distributor (only once confirmed for
public use), and retention plan digest. Apply final approved language, actual
version-specific URL/checksum, LGPL own-use modification and applicable reverse
engineering rights, and third-party notices as described in
[#341's technical license review packet](../lean-source-publication/README.md).
The recommended GitHub same-release direct access plus npm written-offer
route still needs a qualified actual license decision, not an AI legal opinion.
The owner must supply/approve exact legally responsible name, confirmed
public fulfillment contact, actual free delivery/retention of required
materials for the applicable at-least-three-year period, including as needed
a durable toolchain/relink path beyond current Ubuntu snapshot guarantees.
No offer is issued here.

After those terms are fixed, change shipped README/NOTICE and precise
prospective notice hash admission, perform full exact final release
qualification and fresh independent review. Only under separate explicit
authorization integrate/activate this template and create exact tag. The
resolver hold and three disabled write guards must not be removed merely for
a successful rehearsal. Actual template deployment, tag dispatch, live
artifact hydration from a final successful tag workflow, GitHub draft and
immutable attestation, npm publication/signature proof and MCP remain
unexecuted and require real stage-specific authorization.

Independent review correction: the initial inactive template did not require a fresh current immutable-policy observation or bind mutable release title/body and the actual public release ID. The corrected template requires exact tagged notes/title at draft creation, draft publication and both public/npm checks; live readback receipt must report the exact owner-approved release ID. The title/body can be edited even on an immutable release, so recheck immediately before npm. Draft-policy checks and notes/ID mutations are included in offline tests. No setting or release is probed or modified during these tests. An external owner receipt is a human trust decision; no claim of machine verification in that branch.
