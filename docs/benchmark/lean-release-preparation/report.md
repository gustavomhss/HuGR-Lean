# Provisional 0.16.3 — candidate qualification and source-delivery rehearsal

**Status: technically qualified, unpublished; legal/publication HOLD remains.**  
This is NOT an authorized release, a legal compliance opinion, a written offer, or proof of durable public access. The exact tested candidate is [`1d69bdaba9c41c0d09a9327df67d411f9bc99e09`](https://github.com/gustavomhss/HuGR-Lean/commit/1d69bdaba9c41c0d09a9327df67d411f9bc99e09), [PR #340](https://github.com/gustavomhss/HuGR-Lean/pull/340), based on approved #339. No product source, product test or release workflow was modified relative to #339. The documentation seal does not replace that qualified artifact identity.

## One canonical successful run

[Actions 52182525612](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52182525612), attempt 1, completed **30/30 jobs green**, including the source-kit builders, packaging, all six archive consumers, three general suites, retained suite, all eight native lanes, seven independent mutation jobs, freeze and local asset staging. The [MCP Registry PR validation](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52182530572) also completed successfully (validate success, publish skipped). Zero inference or paid model requests.

| General suite | Passed | Failed | Skipped | Total |
|---|---:|---:|---:|---:|
| Linux x64 / Ubuntu 24.04 | 3290 | 0 | 8 | 3298 |
| macOS Intel | 3240 | 0 | 59 | 3299 |
| Windows x64 | 3040 | 0 | 249 | 3289 |
| Retained | 78 | 0 | 0 | 78 |

All reported skips are retained and are not successes; the tested platform scopes differ. Seven mutation jobs passed their red-then-restore checks. Pack stage also rejected 15 native security mutations, seven archive mutations and seven new delivery-state mutations. Staging rejected three additional local asset mutators (wrong checksum, absent source, false ready state) and verified the restored staged bytes.

Exact archive (inner, not Actions ZIP):
- `hugr-lean-0.16.3.tgz`: **2581466 bytes** compressed, 6802525 unpacked, 477 file members. SHA256 `1d2040e6f3499fcc4f63b080ec968422de55125061dc399910f96b03c294cd58`. npm integrity `sha512-p5dhdmIJxYRSH2Tf1MacL0ASRceIzPjKWVfaqM9c0/dgCDJPthRyT2+yzDSNtOrmW2QgVZ9pQP+rbR0TFlUYww==`.
- Both native helpers remain identical to Q4: x64 799552 B, `3926b51153edf62b4bbc03ad08382a6401f43cbe4527c0feeb147b66ba169c63`; arm64 709328 B, `16aaae1ea4d4ba035e587144a0f62b6d11e3b090885a87e3d3ad53c0a968f747`.
- All six installed consumers' receipts record the same candidate and exact archive SHA256; no per-platform rebuild or runtime overlays.

| Installed consumer | Verified scope |
|---|---|
| Linux x64 and arm64 (glibc 2.39) | positive capture 119→72 B, byte-exact recall and receipt; Bats 488 B identical streams/exit, 7 fallback + 3 cross-arch controls and 25/25 reviewer cases per arch |
| macOS Intel and arm64 | existing active path positive capture and recall, 119→72 B, receipt; shipped Linux helpers not exercised as macOS binaries |
| Windows x64 | standalone smoke/path; native launch/capture N/A |
| Alpine x64 / musl | native passthrough identical bytes with zero receipt; no glibc helper activation |

Eight additional native lanes on the identical archive: four v1.32.2/v1.37.0 × Bash/zsh kubectl lanes with 33 offline tests each, deterministic replay of 26 stream cases each, real pinned client against controlled local APIs (6 stream cases each, not a real cluster); terminal curl native status 0/22/137 and four exact stream scenarios; 49 GH synthetic capture checks and two red/restore mutations; both pinned public GH captures 5,079,086→8,631 bytes with exact original recovery (2,034,193→3,293 output-proxy tokens each; not total model cost); retained readable suite 44 archived cases, 125 invocations and 34 verified recalls; Docker replica (11 cases, 2 cancellation cases) and grouped Turbo (7 cases), all green. Scope is bounded to exercised conditions; no universal arbitrary caller/privilege, platform, cluster or arbitrary modified-library claim.

## Source/relink provenance and staging

[Source builder](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52182525612/job/161363813030) authenticated, downloaded, reconstructed and extracted **three exact Ubuntu source packages**: glibc `2.39-0ubuntu8.14`, GCC-13 `13.3.0-6ubuntu2~24.04.2`, binutils `2.42-4ubuntu2.12`. Actual linked input packages, generated C, retained object, linker map and package notices are bound to builders. Both native compiler lanes authenticated and reinstalled pinned exact versions, original helper relink SHA256 matched. Actual standalone `user_relink.py` was exercised against the original and a privately modified ABI-compatible archive; checks verified the modified linked object's note while preserving the executed helper digest. User relink SHA256 `9447bb1a4da675c2bd873ded3ba037e4eaf578f7ca5b5d45c15bb90b4d360c94`. The private installed modified-bridge proof ran separately against the retained Q4 package (same original helper hashes), and validated the exact modified helper SHA256 values again produced by Q2. The original system libc and canonical archive were unchanged. This establishes an exercised local relinking mechanism, not arbitrary compatible modification or complete licensing judgment.

Inner source kit `native-source-kit.tar.gz`: **141314335 bytes**, SHA256 `9de0b81c373679566979e6a040a866098de1b25f1fcb4281beb199acc35dde1a`. All 40 regular members checked, including 10 unique source blobs and the exact standalone relink recipe. Each builder's generated source/object/map/notices/proof and each signed source file match the manifest. The package contains 22 native license/provenance/delivery files; consumer smoke's established 21-file check was unchanged, plus the independently verified new delivery manifest. The actual GCC exception text markers, LGPL and GPL texts are present in the proven notices. Root package is still MIT for original work; metadata `SEE LICENSE IN NOTICE` records multiple shipped components, with the candidate's exact notice gate. That metadata is provisional until a license review.

[Staging receipt](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52182525612/job/161376042026) independently binds inner binary archive and source kit exact hashes/bytes. It staged five local files: binary, source kit, both corresponding SHA256 files and source-delivery JSON. The delivery record intentionally sets `public_access_verified=false`, `written_offer_approved=false`, `license_review_approved=false`, `publication_blocked=true`. No actual release, tag, registry update or setting change. The intended versioned release asset location is a **plan**, not a working public URL.

## Preserved failure and correction

[First full wave 52178360146](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52178360146) finished 12 success / 2 failed / 5 skipped. Both builders on the old checker succeeded in exact original relink but failed manifest comparison because `objcopy --dump-section` with no output operand altered the executable bytes in place. [Focal 52179103045](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52179103045) reproduced that precise failure/changed SHA in both architectures; using a separate inspection output preserved the helper digest and the original digest guard. The actual modified recipe output then passed installed Q4 Bats, exact recall, fallback and review controls. No product or runtime change was needed. Earlier read-only version/pinned relink [preflight](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52176986075) and metadata/source extraction [preflight](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52177817486) were green.

## Exact artifact audit and preservation

All 22 Actions ZIPs were retrieved, SHA256/size/ZIP CRC and inventory independently checked; the inner canonical archive's npm integrity, 477 members, two helpers, notices, index/delivery plan and source kit's 40 members matched. Six consumer receipts, both standalone relink receipts, package-bound native reports and asset staging receipt were inspected. The owner-authorized **private** backup contains the original source ZIP, original binary ZIP, an archive of the other 20 unmodified Actions ZIPs and a SHA256 manifest. All four private files were independently read back and matched their SHA256 and sizes. It protects the technical evidence from CI expiry but **is not durable public fulfillment of any license obligation**. No private Library IDs or links are committed here.

| Actions artifact | ID | ZIP bytes | ZIP SHA256 | Actions expiry UTC |
|---|---:|---:|---|---|
| source-delivery-receipt-1d69bdaba9c41c0d09a9327df67d411f9bc99e09 | [18007276062](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52182525612/artifacts/18007276062) | 985 | `13d01c65254cf254af4685a14b2e7420ab4f034a3dab3a34241ad981c04a54a6` | 2027-01-26T23:14:06Z |
| lean-release-1d69bdaba9c41c0d09a9327df67d411f9bc99e09-1 | [18007270621](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52182525612/artifacts/18007270621) | 2578771 | `1c7fd87cfca14e46ee16935db5b172169651dd3f4f0c8f317ed713eed12cd7a3` | 2027-01-03T23:12:20Z |
| native-closed-readable-reports-52182525612-1 | [18007041034](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52182525612/artifacts/18007041034) | 3000553 | `91536bdf0dbe27a7eb1ba84fb1d22b7928b80af57e81f524d382ef86aeec3264` | 2027-01-26T23:14:31Z |
| native-consumer-linux-arm64-1 | [18006507194](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52182525612/artifacts/18006507194) | 3216 | `38e28928b79c1826b39f45994f2f94326bea2b95b756d2717ec974e848acfe96` | 2027-01-03T23:12:51Z |
| native-consumer-linux-x64-1 | [18006336916](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52182525612/artifacts/18006336916) | 3208 | `78d241cfba579f35a8d043757ea420d5c6bcee92d663b317cba14e358769ece2` | 2027-01-03T23:13:01Z |
| native-closed-kubectl-v1.32.2-bash-52182525612-1 | [18006258745](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52182525612/artifacts/18006258745) | 33767 | `0342d11ed5fb02dd52de273f37cbfb9a0a16a5ab25f296be3bd2dccd8cbf775b` | 2027-01-26T23:14:58Z |
| native-consumer-macos-intel-1 | [18006258586](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52182525612/artifacts/18006258586) | 565 | `ac2493f617cf78274d0c7f2bbcb15d714f72411997eb2a7e00fdc2d043163d45` | 2027-01-03T23:13:15Z |
| native-consumer-macos-arm64-1 | [18006212512](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52182525612/artifacts/18006212512) | 567 | `77a1f696601ef36f691f54f64c8095106dd07d0597f023028596e7d9b972c9fd` | 2027-01-03T23:12:47Z |
| native-closed-kubectl-v1.32.2-zsh-52182525612-1 | [18006208442](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52182525612/artifacts/18006208442) | 12241 | `1b11ae33e8a4e5aa481eb25a7a04d24b2e32610e15735fa70a05396f2bb0f3c5` | 2027-01-26T23:15:20Z |
| native-closed-kubectl-v1.37.0-zsh-52182525612-1 | [18006187335](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52182525612/artifacts/18006187335) | 12244 | `8cb7951ce03de83f302df3542e8d10840f8d7cb183c0a70b9f58cd8741cb1f05` | 2027-01-26T23:14:55Z |
| native-closed-readable-noise-52182525612-1 | [18006013182](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52182525612/artifacts/18006013182) | 5197509 | `ec1ec501d96afcd05306bbc513081ff33b7a6020407d9bb0b60705e4f11766cb` | 2027-01-26T23:14:17Z |
| native-consumer-alpine-x64-1 | [18005752996](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52182525612/artifacts/18005752996) | 557 | `7244cde71fd0730402045a3e425f0169b22f2dd99813f975643d1102bafcf418` | 2027-01-03T23:12:43Z |
| native-closed-kubectl-v1.37.0-bash-52182525612-1 | [18005748996](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52182525612/artifacts/18005748996) | 34498 | `fb345f9b854a671999ddcb6690df830c638606addde77a8e85850d183b73c689` | 2027-01-26T23:19:30Z |
| native-closed-terminal-none-bash-52182525612-1 | [18005738935](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52182525612/artifacts/18005738935) | 4717 | `42b0c9e8bac408ff0382e0e0d4fef666bc9cae66b0933afb3517624d18e681ad` | 2027-01-26T23:17:11Z |
| native-consumer-windows-x64-1 | [18005604696](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52182525612/artifacts/18005604696) | 532 | `f8abec90c8a11a60780c890db8bb589143cecdf94eb63601ccf5d886b85dff69` | 2027-01-03T23:13:27Z |
| native-closed-gh-generic-v2.79.0-bash-52182525612-1 | [18005549242](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52182525612/artifacts/18005549242) | 4076 | `dd5ffd774431cc383e8309a82007a6de681d829ccb1cbc3b8d676ff5ce3005c4` | 2027-01-26T23:15:35Z |
| native-launch-source-kit-1 | [18005087770](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52182525612/artifacts/18005087770) | 141314497 | `dffc68edcc6e098f6506241310d2e5f60f064f94d2413edcda7037565bc2dec1` | 2027-01-03T22:41:47Z |
| native-launch-helper-arm64-1 | [18004824132](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52182525612/artifacts/18004824132) | 1333012 | `9e6d88d45548ccd40f918e994787655275d560e6648d0348dbffd081c2d86120` | 2027-01-03T22:40:31Z |
| native-relink-recipe-arm64-1 | [18004819092](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52182525612/artifacts/18004819092) | 896 | `ec784603fd8d627047a01e10e703577aaca24a10b9c363d89aa7eff9659597f7` | 2027-01-03T22:40:30Z |
| native-launch-source-index-1 | [18004354521](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52182525612/artifacts/18004354521) | 1307 | `0b3e395a48988d0b7fd30cdb8fd6a14b3fb87101f3c82c377a80be48c741ed60` | 2027-01-03T22:41:45Z |
| native-launch-helper-x64-1 | [18003958872](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52182525612/artifacts/18003958872) | 1575689 | `bea16feea8cacd5c2fd4df0b111c98b9d1b592313a587fd4fcb7c10a7caf332b` | 2027-01-03T22:41:11Z |
| native-relink-recipe-x64-1 | [18003849959](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52182525612/artifacts/18003849959) | 895 | `147c897dbdc8bdaff7da37dc72db53e4c2ffdc2a6c2f58033ee388bdcab87deb` | 2027-01-03T22:41:10Z |

## Remaining explicit gates before authorized publication

1. Independent technical review of this exact qualified candidate and evidence. Choose final license/source-access approach under qualified legal review, including LGPL 2.1 §6 rights and exact applicable GCC runtime exception/other notices. If a written offer route is chosen, the responsible distributor, approved contact and fulfillment duration/cost terms must be real and authorized; no offer has been issued. Verify the source materials actually satisfy required corresponding-source/relink obligations for both GitHub and npm channels.
2. Confirm availability/immutability of the intended release version and repository settings with owner authority. npm/version tag absence was verified at preflight, not reserved. Any final notice/license/README or other shipped byte change requires exact final requalification; no new version may be published from this provisional candidate as-is.
3. Under separate authorization, make source access genuinely durable and versioned, attach exact source+binary and checksums to the same immutable GitHub release, independently read back from public unauthenticated access and verify hashes/attestation; explicitly review equivalence to the npm distribution channel (cross-channel access is not assumed sufficient). No release/tag creation or public source upload in this draft.
4. Only with approved, reviewed final release workflow and human authorization publish the same binary archive to npm via trusted publishing and verify registry readback; MCP registry afterward. Present release.yml's existing unconditional publication hold remains unchanged. No default merge, tag, npm publish, release or license approval claimed.

See [protocol.md](protocol.md), [qualification.json](qualification.json) and [relink-inspection-proof.json](relink-inspection-proof.json) for exact evidence and constraints. The final seal is documentation-only; the binary tested is bound to the earlier candidate commit, not rebuilt from this report commit.
