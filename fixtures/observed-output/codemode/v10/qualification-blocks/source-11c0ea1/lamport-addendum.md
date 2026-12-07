# Protocol 10 technical addendum: failed first canonical native control

Reviewer: `/root/leslie_lamport_continuation_review`.  
Date: 2026-12-06.  
Decision: **qualification blocked; no inference admission** for published candidate `11c0ea1b0ae95c85c70470f83211d543a7d99164`.

This addendum records new evidence after the conditional source review. It does not edit or replace `/tmp/l99-codemode-v10-lamport-source-review.md`, SHA-256 `7295188e72baf819d4c24ffc6022f8ede4e9f50e239c1686136f16609bc209ab`. That memo approved proceeding to exact-head qualification and explicitly withheld inference admission. The required canonical qualification has now failed. No real inference campaign was started, and no historical Protocol 9 observation or verdict is revised.

I inspected source and retained artifacts read-only. I did not run native or model probes, access a credential, change implementation files, or alter any failed result. Native diagnostic probes remain the separate author's responsibility.

## Canonical evidence and disposition

The retained identity names GitHub Actions run `47686092695`, attempt 1, Linux, Node `v22.17.1`, with source and workflow SHA both equal to the published candidate. Its product source tree remains `78ee9ba04ac329c27ca20937eb1373f949d84be1`.

Artifact `/tmp/l99-codemode-v10-ci-11c0ea1/proof.zip` has SHA-256 `ecc344b45596536bbc566315cac1f0b631c32957d6ed6351c099a34969d2c493` and 223682 bytes. I compared all 181 non-directory archive entries with the extracted files; every entry matched byte-for-byte. The extracted root is `/tmp/l99-codemode-v10-ci-11c0ea1/unpacked`.

The source test log reports 48 passed. The official runtime report contains all nineteen passing controls, divided 4 reconstruction identities, 9 reader/runtime negatives, 5 delivery controls and 1 external-preemption control. Its source identity matches. Those successes do not qualify the subsequent native stage: the first expected-normal native case, `normal-a`, failed. Later native cases were not executed by this qualification driver.

## What the failed normal control actually shows

Times below are UTC on 2026-12-06, taken from the raw receipts.

| Event | Time | Meaning |
| --- | --- | --- |
| Completed native/export/SDK barrier | 18:35:50.214 | One completed synthetic SDK attempt and the completed transcript/export were available |
| Owned SSE close requested | 18:35:50.295 | The subscriber called its local AbortController |
| SSE cancellation allowance expired | 18:35:51.297 | The 1000 ms wait did not settle; a lifecycle error was retained |
| Backend SIGTERM requested | 18:35:51.346 | The actual worker was still owned by its subreaper |
| Another SSE heartbeat received | 18:35:55.227 | Reading continued after the requested cancellation |
| Backend SIGKILL requested | 18:35:56.350 | The 5000 ms grace elapsed; force remained disqualifying |
| SSE finally terminated | 18:35:56.483 | `TypeError`, `UND_ERR_SOCKET`, other side closed; complete frame but `expected=false` |
| Backend receipt returned | 18:35:56.527 | Worker killed/reaped; no remaining owned children or process group |
| Receiver closed | 18:35:56.528 | No forced socket drain, collector error or access block |

The lifecycle field named `eventsClosedAt` is 18:35:51.297, but here it records return from the bounded wait after its error, not actual stream closure. The raw stream's termination timestamp and the later heartbeat establish the actual distinction. This erroneous-success interpretation is prevented by the retained lifecycle error and failed observation; future receipts should keep wait completion distinguishable from transport closure.

The backend was PID 4916, parent/supervisor PID 4915, PGID 4916, starttime 40849. The attached client and read-only export exited normally with no force and complete ownership cleanup. The backend required SIGKILL; its supervisor records `killedPids:[4916]`, `reapedPids:[4916]`, no remaining children/group and `cleanupComplete:true`. Complete cleanup after forced killing does not mean normal termination. The outer fixture wrapper performed no additional kill and had no surviving child; it exited unsuccessfully because the normal-case assertion correctly rejected the observation.

The raw case report contains one synthetic provider request, one SDK attempt and independently reconciled synthetic usage of 42 input plus 7 output units. Its qualified phase usage is null. These known 49 units were not lost. The invalidation is justified by SSE cancellation and forced backend cleanup, irrespective of complete framing or known usage.

## Additional concrete reporting defect

The outer `native/report.json` declares `syntheticRequests:0` and retains a null case report, although `native/normal-a/report.json` was already written and proves one request and 49 known units. Source inspection explains the discrepancy: the aggregator checks successful worker exit before loading that raw report and ownership receipt. Once the smoke exits 1, that read is skipped and the aggregate substitutes zero for a missing report.

Keep both original files unchanged and document their discrepancy. A prospective aggregator should load already produced raw report/ownership evidence independently of process success, retain the process failure and overall failed status, and report the known request/usage. If a started worker leaves no readable report, complete request count must remain unknown rather than become zero. The regression can use the preserved failed bytes without another native execution. This correction must never turn a failed control into qualification.

## Signal observations: corrected interpretation

I initially sent an overbroad summary that did not account for a short interval in the full snapshot series. After the native author pointed it out, I independently processed all 116 snapshots and corrected the parent immediately.

The SIGTERM bit is present in `SigCgt` at 18:35:51.268, 51.376, 51.469 and 51.589. That interval includes the SIGTERM request at 51.346. The retained snapshots do not show SIGTERM in `SigPnd`, `ShdPnd`, `SigBlk` or `SigIgn`. Therefore the evidence supports a handler being installed around delivery, and does not support an assertion that SIGTERM was blocked or ignored. It does not identify the handler, prove what it did, or establish the backend's internal failure cause.

The snapshots also identify 28 distinct non-loopback TCP socket inodes, all to four IPv4 addresses on port 443, beginning at 18:35:45.426. Their logical hostnames, application requests and causal relationship to shutdown are not established by socket metadata. They must not be described as additional model calls. Plugin/catalog or installation activity is a separate investigable hypothesis, not an established cause.

## Node runtime and the concrete cancellation hypothesis

The canonical job used Node 22.17.1, whereas the parent reports that local development used Node 24.22.3. The original prospective admission did not bind the observer's actual Node executable to its qualified Node runtime. This difference is material because fetch/AbortSignal implementation is inside that runtime. Future admission needs an explicit runtime identity guard before native work; version alone should not conceal an unreviewed executable or environment choice.

I fetched the official pinned Node sources. Node 22.17.1 vendors Undici 6.21.2. Its Request stores a strong controller on the Request object, while the link from the caller's signal uses a weak reference and a finalizer removes that listener. Its fetch implementation does not carry the Request object in the long-lived fetch parameters. Node 24.22.3 vendors Undici 7.30.2 and explicitly retains that object there to prevent early controller collection. The upstream fix specifically addresses an SSE stream continuing after abort with `redirect:'error'`, which is also the reviewed subscriber's setting.

Primary references:

- [Node 22.17.1 Request](https://github.com/nodejs/node/blob/v22.17.1/deps/undici/src/lib/web/fetch/request.js), Git blob `ee3ce488774c5e39868998226d4a37a5a287274c`.
- [Node 22.17.1 fetch](https://github.com/nodejs/node/blob/v22.17.1/deps/undici/src/lib/web/fetch/index.js), Git blob `b74ccf9deb837e54ff7c954c0ee6eab8783e2f1d`.
- [Node 24.22.3 fetch](https://github.com/nodejs/node/blob/v24.22.3/deps/undici/src/lib/web/fetch/index.js), Git blob `2a63b5bd8aa2718952f49faf45252505aa96dc08`; retention is passed into `fetching` and stored in its parameters.
- [Upstream Undici issue 4627](https://github.com/nodejs/undici/issues/4627), linked to fix 4750.

This source comparison supplies a concrete mechanism compatible with the failed subscriber and the native author's reported forced-GC diagnostic. At sealing, I have not independently examined the corrected diagnostic receipts, and this memo does not claim to have run or independently reproduced that probe. Neither the source nor the failed CI receipt establishes that GC occurred in that CI process. They also do not establish the cause of the native backend's SIGTERM failure or the historical Protocol 9 stop.

## Bounded next step

A narrow corrective option is to pin Node 24.22.3 explicitly in both exact-head CI and the admitted execution path, retain its executable identity, and requalify the same subscriber and all controls. That option uses the upstream retention correction already present in the local runtime rather than immediately introducing another event transport. It remains conditional on canonical evidence; changing a version declaration is not qualification.

If an independently owned HTTP subscriber is selected instead, it must preserve the exact loopback/readiness URL, directory/auth parameters, one connection with no redirects/reconnects, raw bytes and event order, strict UTF-8/SSE framing, size limit and native transcript reconciliation. It should own the request/response/socket exclusively, destroy only those resources, distinguish local close from external abort/deadline/premature EOF, and await actual closure. A timer expiring must not certify closure. Backend normal termination remains an independent guard under either implementation.

After a reviewed correction, use a new source candidate and new qualification artifact. Preserve this failed run. Require the nineteen official controls and four native controls against the actual pinned Node/source, accurate failed-observation accounting, new pins and complete frozen bundle, and a final independent binding review before any model request. The failed first qualification must not be resumed as if its normal control had passed, and no historical verdict may be rewritten to make the new path appear qualified.

## Inspected artifact hashes

All paths in this table are relative to the extracted root above.

| File | SHA-256 |
| --- | --- |
| `identity.json` | `3d4e3a6cbb7b1831b22abe607551c26f5adba8a8629e855a10a2d86d42cbd5d0` |
| `tests.log` | `dc70cfb170aadd4da729d297e4473b66dd0b399243a653485c626c688339b079` |
| `replay/report.json` | `eb4d267b3e49f1044fe717dd9ea7cb00e4f5411bdacddc5fdf8170a4bc1fbf29` |
| `native/report.json` | `65fc6e33707ac91456f6817e2649c65c3eb5e129c59ae0075f128d21332388ca` |
| `native/normal-a/report.json` | `4d35fa25f3161e56bf71ba9f5aee9d9865c5a62d7b70a923fd5bfd7261b20306` |
| `native/normal-a/native-evidence-barrier.json` | `63f692f6f50a162b0fcfa0bc85a19171d5c93a64165b43257d288fc1bcc27dc6` |
| `native/normal-a/native-lifecycle.json` | `6022d20df441dd00fe43deb18af20b6ab03efb3bd5d60d76c9b60626ed91f7f1` |
| `native/normal-a/native-events-status.json` | `39e9a5a8db89015b63ac02ecd61ccaf17a62ecd74c5e91ecc77d92603de583bd` |
| `native/normal-a/backend-process.json` | `f68b45e8d6d484a6782337f3b515fd6dd1cefe505017053979f39fc77e11f9fc` |
| `native/normal-a/process.json` | `ec41e3686262063006391561c52bdbe8d95bc561c72b06a61458c8a7a5eb2d6d` |
| `native/normal-a/export-process.json` | `557a871c306fd940ae5663208f3b3a086aa3602c8e47d95524808c8df48ef387` |
| `native/normal-a/owned-process-snapshots.json` | `fc7fdf36d6fd8e716d1d6430b0e83b8a9b4a23094eeaee9d1c26c07dbb83f96f` |
| `native/normal-a-supervision/descendants.json` | `5e61fcd35e5834ec9f3070c553710deac2e6cf551c0f018bbf1310c2564ccd0b` |
