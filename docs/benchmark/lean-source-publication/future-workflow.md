# Future source-first publication workflow — inactive design

**Do not execute this document as a script.** The actual
`.github/workflows/release.yml` remains blocked, and no publishing job is
installed by this draft. This is a concrete reviewed integration handoff,
not an authority token. The existing #340 Q2 proves mechanics for a
provisional archive, not the eventual legally reviewed final archive.
No release, draft release, tag, npm stage or setting change is made here.

## Sequence and fail-closed state machine

| Order | Stage / job | Authority and dependency | Required evidence and continuation |
|---:|---|---|---|
| 0 | Owner/license decision | Human; separate explicit gate | Final approved notice/terms, corresponding materials and source route for **both** channels, approved responsible party/contact and actual retention/fulfillment if offer chosen, exact reviewed tree. A JSON flag or generated text is not approval. |
| 1 | Owner settings / version check | Human admin, read only until separately authorized | Immutable releases enabled, protected tag-specific release environments with actual required reviewers/no bypass, independently confirm npm trusted `release.yml` binding, preferably stage-only plus human 2FA; exact version absent on npm and GitHub; no charge. Unknown means stop. |
| 2 | Final qualification | Read-only workflow token, exact candidate | Rebuild only because final shipped terms changed; update exact prospective notice/metadata hash gate and validate with negative controls, 30 canonical jobs and native source/relink evidence as #340. Freeze and review the actual candidate, kit, package and final legal notice. |
| 3 | Explicit tag authorization and workflow dispatch on exact reviewed tag | Owner; no automatic tag push publish | Replace old npm-first workflow **only after reviewed final legal/publication approval**. Proposed trigger is `workflow_dispatch` on existing tag, not arbitrary branch or tag push. Verify tag/commit/ref before any irreversible step. Match npm provenance to tagged build workflow, not a checkout masquerading as source. |
| 4 | Canonical release run | Read-only jobs | One final closed archive and source kit in same run, all checks including exact package/native and source stage. Actual tagged final build/receipt, not #340's provisional package or alternate rebuild after acceptance. |
| 5 | Authorized GitHub draft asset preparation | Verified protected environment, contents:write only | Revalidate tag, immutable policy, registry absence and final approve receipt from independent actor. Attach exact five files before publishing (both payloads, both SHA256 files, exact source delivery manifest). Check draft asset inventory/IDs/digests; no replacement/clobber or different version. |
| 6 | Explicit GitHub publication approval | Protected human approval; contents:write | Publish same draft with exact assets, tag and legal notices, no changes to assets thereafter. Source and binary become available together; no npm stage/publish yet. |
| 7 | Public readback / release attestation | Read-only job + independent anonymous GET | Real `release_readback.py --mode public-readback` with exact staged local assets/receipt; require five anonymous exact-byte downloads, immutable tag/commit, API asset hashes, real `gh release verify` and each `gh release verify-asset`. Verify public package-facing final notice/URL terms; no synthetic/mock receipt acceptable. |
| 8 | Separately approved npm stage | Verified stage-only trusted publisher, id-token:write only plus necessary read | After source/GitHub readback evidence and final license approval, recheck version and tag and stage **the same tgz**, no fallback publish, no direct secret. Existing npm trusted binding must match final workflow/environment. Owner verifies exact staged bytes/attestation before manual approval. |
| 9 | npm human approval and readback | Maintainer personally approves exact staged version with 2FA; independent read-only audit | Only after explicit human authorization actual npm publish occurs. Verify exact-version npm bytes/integrity vs same tgz, provenance and final package README/NOTICE plus source URL availability; use bounded read-only reconciliation. If async publish result unknown, query state, never blindly restage or publish. |
| 10 | MCP registry and delivery ledger | Separate human-approved actual publication step | Only after both channels verified. Preserve exact tag, release canonical asset and registry readback/source path evidence. Update versioned ledger from actual receipts. |

No step can use an earlier rehearsal to stand in for approval. The committed
`source-delivery.json` and verifier output deliberately always preserve the
publication hold; even live readback is evidence only. The final review must
explicitly approve the actual separate workflow transition, not change a
self-asserted boolean. Do not enable publish merely to exercise a test.

## Inactive implementation contract for future reviewed release.yml

The final workflow must keep the existing release-tag verification
(`scripts/release-tag.mjs`, `scripts/release-assert-tag.sh`) and canonical
reusable workflows. This job map is **not installed**; the read-only rehearsal
uses a different path. In the later owner-approved change, keep filename
`release.yml` for the trusted publisher binding, confirm environment
protection rules already exist (a missing environment is unsafe), and do not
grant write or id-token privileges to build/verification jobs.

```yaml
# FUTURE REFERENCE ONLY; INACTIVE, not a deployable workflow.
on: workflow_dispatch   # existing exact tag ref only
permissions:
  contents: read
jobs:
  resolve:               # existing exact tag/ref/SHA verification; no publish
  check:                 # existing release-checks.yml (all platforms)
  native:                # existing release-native-checks.yml (same archive)
  stage_assets:          # source_delivery_stage + readback freeze; all five byte facts
  review_gate:           # authorized manual review of actual candidate/content
  github_draft:          # protected environment, contents:write, no id-token
  github_publish:        # distinct protected approval, same draft and assets
  public_readback:       # contents:read, actual anonymous GET+gh attestations
  npm_stage:             # separate protected approval, id-token:write, exact archive
  # Maintainer personally approves npm stage; next manual readonly workflow
  # verifies exact npm readback and provenance, then separate MCP authorization.
```

The future write stages must be implemented and independently reviewed against
this contract after human/legal approval; not silently enabled now. Use
existing pinned checkout/setup-node/download actions, no credential
persistence, verify exact SHA at every boundary. A single canonical archive
must be retained through human approval, not rebuilt in a publication stage.
Artifact expiration blocks publication and requires new qualification. Before
GitHub publication, re-read draft exact version/tag/asset metadata; if any
upload or mutation result uncertain, inspect current state before further
writes; no clobber, retag, delete immutable release, or alternate version
without separate authorization. If source-public readback fails, **never stage
npm**; contact owner about specific failure.

### Implemented read-only commands (future execution conditions)

Local rehearsal command is already exercised by the dedicated Actions
workflow. With exact final staged assets/receipt in a future authorized tagged
run, after actual immutable publication the verifier would run:

```sh
python3 -B scripts/agent-tasks/lean-launch-distribution/release_readback.py \
  --mode public-readback --stage "$STAGE_DIR" --receipt "$STAGING_RECEIPT" \
  --inventory "$FROZEN_INVENTORY" --out "$RUNNER_TEMP/verified-public-release.json"
```

This performs GETs only, no credentials for public payload bytes, and actual
GitHub release and asset CLI verification on each exact file. Real published
release metadata is read and the associated tag resolved; compare SHA256
and lengths to the pre-qualified stage; never trust an arbitrary external
asserted receipt. This command cannot and does not create a release, grant
authority or issue an offer.

For npm, [staged publish](https://docs.npmjs.com/cli/v11/commands/npm-stage/)
and [trusted publishing](https://docs.npmjs.com/trusted-publishers/) allow a
stage-only trust binding and human approval with 2FA. Owner must verify the
existing binding, stage visibility and exact stage absence in the authenticated
npm package settings/CLI. A read-only public 404 doesn't prove no privately
staged version. After independent authorization and public source-readback
proof, the future npm stage runner would feed the exact file path to
`npm stage publish` (pinned supported npm CLI, stage-only OIDC, no long-lived
token, explicit regular-release tag, no lifecycle scripts). This is not
executed by the preparation. The authorized human should verify staged bytes
via `npm stage view` / `npm stage download` and approve personally, no automated
2FA. If an unchanged legal review chooses direct npm publish instead, that is
a distinct decision not a fallback for stage errors.

The existing `scripts/npm-registry-readback.sh "$VERSION" "$ARCHIVE_SHA" "$TGZ"`
is a read-only actual post-publication verifier with bounded propagation
retry; verify npm metadata and exact archive bytes, not simply installability.
The future post-npm readback run should also install the exact public version
into a fresh disposable directory with `--ignore-scripts` and audited lock,
then verify registry signatures/provenance using the officially documented
`npm audit signatures --json --include-attestations` (pinned supported npm
CLI). Require actual verified attestation for hugr-lean exact version and
candidate/source/ref identity, not merely a green command or the presence of
metadata. That proof cannot be rehearsed against a version that does not
exist, and is not claimed here. Published-version readback plus actual direct
public source-access proof must precede any MCP registry update.

## No-cost and human decision boundary

The public GitHub asset size/capacity is adequate. The current draft prepares
all locally reversible gates; actual legal terms, protected environment/owner
settings and npm binding, exact final tagged candidate, GitHub publish,
npm stage+human approval, and MCP release require separate explicit authority.
If legal review accepts cross-channel equivalent access alone, document its
basis; otherwise preferred conservative npm written offer remains pending.
No external attorney engaged, no promise or cost incurred, no actual public
source or binary distribution.

The final job must preserve and separately bind the **frozen five-asset inventory** (including exact staging receipt SHA and both checksum/JSON byte identities) as qualification output. At each later gate verify stage bytes against that prior receipt. An altered checksum line ending, reserialized JSON/duplicate field, or newly calculated digest after approval is not accepted. The owner review binds the actual frozen receipt digest; this local script never confers approval by itself.
