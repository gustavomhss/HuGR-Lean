# House addendum — prospective Protocol 10 runtime binding

## Decision

**GO to publish a new source candidate and run its qualification CI. Real inference remains blocked pending complete qualification, pins, bundle and final independent admission.** No new experimental-design blocker was found in the protocol/implementation-note deltas. This decision does not reinterpret the failed first source as qualified and does not resume a model matrix.

Reviewer: House, an independent AI-agent review lens. This was read-only review of source deltas, retained evidence and the cited public upstream issue/fix. I ran no native or loopback probe, official replay, provider call or test. I changed no repository or author file. This addendum is the only new file.

The prior memo `/tmp/l99-codemode-v10-house-method-review.md` remains byte-identical, SHA-256 `0e6802c5be2752e59494dfcf471dcd3f2cafe3d0baf5318a51410da20238ee31`. Its conditional method approval remains conditional; this addendum records the later runtime qualification block and prospective correction.

Root checkout at sealing: `5476f8e42f2ea954c69ecaafd05d1815f39b77dd`. The table below binds the actual inspected file snapshots, including pending working-tree changes; this HEAD alone is not final qualification of those changes.

## What the failed first qualification establishes

The original CI archive for source `11c0ea1b0ae95c85c70470f83211d543a7d99164`, run `47686092695`, remains retained. Its identity names Node v22.17.1. The raw `native/normal-a/report.json` records one synthetic request and an independently known subtotal of 49 synthetic tokens. Its owned SSE close did not settle within the configured allowance; the backend ended with forced SIGKILL. This is failed pre-inference qualification, not a model-utility observation.

The old aggregate `native/report.json` reports syntheticRequests=0 and stores report=null despite that saved raw report. I verified this discrepancy directly in the archive. Prospective retention now reads the saved case and ownership receipts before deciding whether worker exit was successful; a failed worker remains failed. Unknown attempted-case counts remain unknown, and later unattempted controls remain explicit. This corrects evidence retention without retrospectively editing the original failed artifact.

The SSE timestamp delta is also appropriate: eventsWaitFinishedAt records when the bounded wait finished, while eventsClosedAt is null unless closure was actually observed. Timeout is no longer labeled as a successful stream close. The unchanged hard-stop and cleanup gates still control admission.

## Controlled runtime evidence and its limits

I read the retained v2 probe source and all four result files. The same owned loopback stream was tested under each runtime with and without explicit garbage collection. The v2 observation bound is 800 ms; after that observation the server forcibly closes its own connections for cleanup. Results before that server cleanup were:

| Node | Explicit GC mode | Stream closed within the probe bound |
| --- | --- | ---: |
| v22.17.1 | none | 6/6 |
| v22.17.1 | gc | 0/6 |
| v24.22.3 | none | 6/6 |
| v24.22.3 | gc | 6/6 |

The Node 24 results identify executable SHA-256 `acbe4b8d9153b841ed0697cbfc4f93e767386620edb745ab9358306c0a6f31aa`. The retained Undici source blobs reproduce the hashes cited in the notes: Node 22 `b74ccf9deb837e54ff7c954c0ee6eab8783e2f1d`, Node 24 `2a63b5bd8aa2718952f49faf45252505aa96dc08`. The latter explicitly retains requestObject to prevent premature AbortController collection. The public [Undici issue 4627](https://github.com/nodejs/undici/issues/4627) and [fix 4750](https://github.com/nodejs/undici/pull/4750) support the relevant upstream mechanism.

This justifies selecting and pinning a runtime whose controlled cancellation behavior is compatible with the existing transport. It does not prove GC occurred in the failed CI, explain the backend's internal shutdown state, or establish the cause of Protocol 9's historical failure. Cross-version evidence also does not isolate the effect of one Undici patch from every other Node change. The revised protocol and notes appropriately limit the causal claim to a controlled runtime difference, and retain the separate dependency-installation/signal investigation as inconclusive.

The loopback observations do not replace canonical native qualification. In particular, the 800 ms probe result is not itself a proof of all production event, export, usage, process and shutdown gates.

## Prospective method and binding requirements

Node v24.22.3 and its exact executable are now declared within the second methodological change: qualified native observer lifecycle. This is acceptable before inference because the change is explicit, applies to every condition, and is not selected using new model answers. No new transport, model, client binary, prompt, corpus, grace interval or workflow cap is introduced by these deltas. The previously declared three changes are still not causally isolated from Protocol 9.

The Node pin belongs to the research observer/orchestrator and also affects the Node wrapper used around official execution. Therefore the final exact-head CI must rerun both the complete native controls and the nineteen official runtime proofs. Existing successful browser/manual replay results on the old runtime cannot alone qualify the new source. The product engine support declaration remains a separate unchanged matter.

At sealing, the inspected native-qualification validator still checks q.node and pins.nodeRuntime without directly checking q.nodeRuntime. Louis is assigned this known gap. It must be closed before the new source is qualified/admitted, with missing, wrong-version and wrong-executable negative cases. A version string alone cannot establish exact executable identity.

Before inference, CI bootstrap identity, native qualification identity, reviewed pins, manifest, preparation, native setup, each planned submission and official replay must all bind the same admitted version and executable. A mismatching runtime must fail before real submission; it is not a reason to weaken the identity check. Final review must reconcile the concrete qualified source and raw receipts with the prepared bundle. The usual observation/semantic/execution/cost gates, 24 workflows/32 planned submissions, no repair/resumption, and seen-data interpretation remain unchanged.

## Evidence archive identities verified

All archives are under `fixtures/observed-output/codemode/v10/qualification-blocks/source-11c0ea1/`. Their byte sizes and SHA-256 match their retained index records. Hash verification is not a claim that every archive member was substantively reviewed; the relevant raw CI receipts, v2 probe/results and Undici blobs were inspected as described above.

| Archive | Bytes | ZIP members | SHA-256 |
| --- | ---: | ---: | --- |
| `ci-proof.zip` | 223682 | 181 | `ecc344b45596536bbc566315cac1f0b631c32957d6ed6351c099a34969d2c493` |
| `runtime-investigation.zip` | 165630 | 101 | `81138bbf2d658aea5e8dae167d502e5887eb3d6cb724b65112bf8269f7c45087` |
| `node-binding-retention.zip` | 36266 | 22 | `cebbe813a556ec011983a9bbb7978f5b75a3b5095e392e08ec6f2c7bb6f793b1` |

## Reviewed source snapshots

| Path in root checkout | Bytes | SHA-256 |
| --- | ---: | --- |
| `docs/plans/observed-output/CLIENT-UTILITY-CODEMODE-V10-PROTOCOL.md` | 25223 | `99b703d27100327b614ffc22964faf8ade143bba92944c2fa43a470bd87dbf86` |
| `docs/plans/observed-output/CODEMODE-V10-IMPLEMENTATION-NOTES.md` | 8313 | `c06d2556939c10aad756ced6133f9d662c8de1dd8028ef604bcc254fe43e9e44` |
| `.github/workflows/codemode-followup.yml` | 7822 | `5c41e0b6f1fc4b0e0d4b58409db884a0ea4ab635e0e1a0b125988f22d0b02ae1` |
| `scripts/observed-output/utility-client-lifecycle.mjs` | 15146 | `c36f817d1c04c23910529f79743aed1ac98ef41da004f0cc918f75d6e42b2087` |
| `scripts/observed-output/codemode-followup-qualification.mjs` | 11520 | `465cfab46655370c2d243d7bc697d82cc5073c33be00553caf67f94d902c9e36` |
| `scripts/observed-output/utility-codemode-v10-plan.mjs` | 30872 | `be4b7b0c0fc7213614a76b15149a47223b887e5a75f97ecc84db9c9b0d5d7aeb` |
| `scripts/observed-output/utility-codemode-v10.mjs` | 16503 | `1a860a36fd186c2807233035d6b9e6168b5e7ffe8be18d622796ebd15d140b70` |

## Preserved boundary

The failed source qualification, original aggregate discrepancy and prior method memo stay intact. No real inference is authorized by this addendum. A separate final review will bind successful exact-head CI, reviewed pins, the concrete bundle and a new output directory before the first real submission. If that qualification fails again, preserve the failure; do not relabel it or spend the model budget through the failed gate.
