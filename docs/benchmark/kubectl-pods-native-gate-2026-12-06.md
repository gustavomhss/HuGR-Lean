# Native comparison gate after the approved K3 amendment

## Decision and scope

On 2026-12-06 the user explicitly approved removing only the mandatory external
comparison from K3. The amended [brief](../KUBECTL-PODS-BRIEF.md) retains the 40%
per-case token reduction, equal-or-better diagnostic correctness, faster observed
median than native, fixed Nemotron 3 Ultra settings and five fresh sessions per
renderer/case. Native Warning events remain a measured alternative. K1, K2, K4,
K5 and K6 are unchanged. There is no merge, tag or release authorization.

**The recorded prototype satisfies that revised quantitative gate.** This is a
re-evaluation of the immutable experiment at
`774ea01c72c90e3f495926a49c2a8480c5996cad`, not a new campaign. The current prototype
at `7819f5741ed6346783f7ed845c62ce8ba880cae1` produces exactly the same measured
first views, including their original recovery hints. No model calls were made
for this audit. Historical reports retain their original criteria and outcomes.

This finding permits continued engineering of the prototype. It does not prove
native source ownership, authorize unsafe admission or accept a different first
view containing a new recovery format. Those changes need their own evidence.

## Recomputed measurements

Tokenizer: `@dqbd/tiktoken` 1.0.22, `o200k_base`. Model:
`nvidia/nemotron-3-ultra-550b-a55b:free`, provider Nvidia only, temperature 0,
maximum 4096 output tokens, reasoning disabled, no provider fallback and no
client retry. Five independent two-message requests were submitted per arm/case;
each contains only its fixed system instruction and the question plus observation.

| Case | Native tokens | Candidate tokens, including hint | Reduction | Native / candidate correct | Native median | Candidate median |
| --- | ---: | ---: | ---: | --- | ---: | ---: |
| billing | 22,584 | 11,374 | 49.6369% | 5/5 / 5/5 | 9,078.122743 ms | 8,385.019865 ms |
| checkout | 15,374 | 9,011 | 41.3881% | 5/5 / 5/5 | 10,716.636255 ms | 10,362.317575 ms |

The observed median improvements are 7.6349% and 3.3062%, respectively. The
Warning-events inputs contain 284 billing tokens and 312 checkout tokens. Each
achieved 5/5 correct abstentions, with medians 6,729.888172 ms and 6,600.023142 ms.
An abstention correctly recognizes that this alternate listing does not establish
current pod/container readiness; it is not counted as a successful diagnosis.

## Audit and immutable records

The separately delivered `kubectl-explicit-identities-evidence.tar.gz` is 657,400
bytes, SHA-256
`2afef8a70c1e9dba30c96c52032751d3ec3f2fc62ce3f0f29562cad355584c9a`.
Raw captures and requests remain outside the Git tree.

| Record inside the archive | SHA-256 |
| --- | --- |
| `authorized-run/plan.json` | `6bb2690f889a4c4c8c979d86ee48bce52f9b2d9a46101aa60ffe4a03d0a61b20` |
| `authorized-run/results.json` | `3e75f60993899d161803e536cabc0711b46ef9a5f16de32a3dcd7a3fa75498da` |
| Fixed question | `65a5806586657367f1c5174918000140ff74bec75e0fa4850a7977a093d899fd` |
| Submitted billing view | `34c54bb9fa348f8a7050d281fa8ed1fa2fec0e21b0b40e3f4ee13fdd9eebe07b` |
| Submitted checkout view | `7e81220d81557578775e6bcc2d56410bb13be91ca48fb8257f9a684df9f900e3` |

The independent audit checked 120 individual request/response/answer/result
files. All request payloads match reconstruction from the frozen question,
settings and submitted observation. All 30 responses are HTTP 200, contain
distinct generation IDs and identify the required model/provider. Request,
response and answer hashes agree with the receipts. The submitted plan and
published pre-run plan are byte identical.

The audit rebuilt each oracle from the native original and independent truth,
rejudged all 30 answers without changing the criteria, and recomputed the
medians. It confirmed 20 correct diagnoses and 10 correct Warning abstentions.
The relevant historical and current request, response-validation, trial, oracle,
judge and summary functions have identical ASTs.

The following source files are byte identical between the measured commit and
the audited current prototype:

| Source | SHA-256 |
| --- | --- |
| `src/profiles/kubectl-pods-model.ts` | `2057c357da88da38511edfe916caf6397ffac2e6bc65316693e53811e73c8420` |
| `src/profiles/kubectl-pods-parser.ts` | `104a0ce6192283b9e3f7dc91cb252b28f8818e2849a6e645c4224f65c69956b1` |
| `src/profiles/kubectl-pods.ts` | `f7e235ddf0e83080fb493121be8da50d91f932938fa64fa77b94fbb9194f7c01` |

Replaying the current renderer over `captures/{billing,checkout}/pods-events.txt`
and appending the exact historical hint reproduced the submitted view hashes.
The independent observation decoder verified all 1,400 billing and 937 checkout
observation lines. Recounting those same strings reproduced the table above.

## Practical limits

- Five samples per arm/case establish the observed contract result, not a general
  statistical speed advantage. Checkout's candidate mean and worst observed time
  are worse than native, despite its better median.
- Sixteen of 30 responses report positive provider-cache usage. This is not a
  cold-cache experiment.
- Timing covers the complete HTTP response, excluding kubectl execution and
  prototype rendering. It is not installed end-to-end harness latency.
- Billing started as the separate workload in the first prototype round; this
  experiment reused both designs. It is not a new unseen holdout.
- A new self-contained first view changes the actual model input. Its complete
  token count and answer-quality/time comparison must be assessed separately;
  it cannot inherit these view hashes or timings.

## Independent boundary before activation

The [second-round investigation](kubectl-pods-round-2-2026-12-05.md#k2-ownership-investigation-and-limits)
already recorded a source-ownership ambiguity. Native free-form text can resemble
another pod record while all copied source slices still match their input bytes.
The controlled-capture parser does not authenticate those boundaries. Its
research-only status remains necessary; the K3 amendment does not change K2.

The official [kubectl v0.37.0 renderer](https://github.com/kubernetes/kubectl/blob/v0.37.0/pkg/describe/describe.go)
formats event messages through `PrefixWriter`, while
[cli-runtime's terminal writer](https://github.com/kubernetes/cli-runtime/blob/v0.37.0/pkg/printers/terminal.go)
escapes ESC and carriage return without escaping line feed. Reading these sources
does not establish real-server acceptance of the older constructed fixture.
That real-server experiment remains NOT_RUN; previously stopped generator work
is not being retried through another transport.

Lossless reconstruction can establish byte preservation. It cannot establish
that a generated pod/container ownership claim is true. Keep activation disabled
until the admitted boundary is justified under the unchanged command/output
contract. K5/K6 installed proofs must follow that admission decision.

### Why disabling Events is not a demonstrated admission fix

The same official renderer writes `container.Image` in one `PrefixWriter` call.
The consulted [Kubernetes v1.37.0 validation source](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go)
requires a nonempty image in `validateContainerCommon` and rejects leading or
trailing whitespace in `validateContainerOnlyForPod`; those checks do not forbid
internal LF. The source blob is `629c052f71e3e0349afaa65cb6fe8e00c82b1e23`.
The kubectl renderer and terminal-writer blobs are
`761771d237d28ce89f3c4178033a0001f2897ff5` and
`6d920af9530a235282d3c96593407f0138dff4c8`, respectively.

This static inspection does not claim a new real-server reproduction. It shows
that the premise needed for an Events-free admission proof is absent from the
consulted validation. Checking an already parsed Image for extra lines is circular
when the disputed interpretation has assigned those lines to another field.
Command/Args and literal Environment values do prefix their individual lines;
they must not be described as having the same rendering behavior as Events.

For the required class of outputs, no justified semantic admission is established
under the unchanged stdout-only contract. A future proposal could use an explicitly
structured native command such as `kubectl get pods -n checkout -l app=checkout -o json`.
That changes the command and evidence format and omits Events, so it requires a
separate user decision and fresh measurements. It is not a silent implementation
substitution. This continuation does not make that contract change.

## Self-contained recovery continuation

The new research wrapper `prototypeKubectlPodsWithRecovery` retains the unchanged
prototype view and appends its actual recovery command, format version, original
line/byte counts, SHA-256 and only the original lines not already displayed.
The footer carries literal identities, section headings and separators with
global source-line positions. No opaque compressed payload or raw-storage file
is required. The encoder emits a view only after an exact decode/roundtrip and
only when the complete result is smaller than its input.

The standalone repository helper is real and needs the repository's locked
development dependencies:

```sh
node scripts/kubectl-pods-recover.mjs < view.txt > original.txt
```

It receives only the serialized document on stdin. It never opens a captured
original. It validates the entire result before writing the first output byte.
The pure decoder bounds both input and expansion at 1 MiB and rejects incomplete
documents, unsupported versions, invalid encoding, unsafe ranges, repeated or
conflicting positions, holes, byte-count discrepancies and hash mismatches.
It also regenerates the visible prototype to check its generated index against
the recovered text. Consequently **codec v1 is bound to this renderer layout**;
a later layout change needs a new version or a retained v1 renderer.

### Fixed-capture local measurements

These results reuse the twelve benign captures from
[run 47708360597](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47708360597).
The complete serialized view includes the real command above. Every output was
decoded by a fresh process receiving only that view, and its resulting Buffer
matched the captured original. No new model inference was performed.

| Client | Events option | billing: native to self-contained tokens | checkout: native to self-contained tokens |
| --- | --- | ---: | ---: |
| 1.32.2 | default | 21,760 to 11,046; 49.2371% | 15,006 to 8,476; 43.5159% |
| 1.32.2 | true | 21,760 to 11,046; 49.2371% | 15,006 to 8,476; 43.5159% |
| 1.32.2 | false | 16,237 to 8,458; 47.9091% | 10,461 to 5,220; 50.1004% |
| 1.37.0 | default | 16,263 to 8,320; 48.8409% | 10,380 to 5,247; 49.4509% |
| 1.37.0 | true | 22,675 to 11,401; 49.7199% | 15,448 to 9,264; 40.0311% |
| 1.37.0 | false | 16,263 to 8,320; 48.8409% | 10,380 to 5,247; 49.4509% |

All twelve fixed captures cross 40%, but the worst case has less than five tokens
of margin. New captures may miss the threshold and must be reported separately.
The hosted prototype workflow generates new native captures and checks recovery
through the same separate-process helper; its artifacts retain token outcomes
even when the numerical threshold is missed. A green codec check is not K3 for
this changed first view. Answer-quality/time is **NOT_RUN** for the new format.

Eleven focused tests cover literal bytes, LF/CRLF, Unicode, group-local identifiers,
unsupported/nonshrinking inputs, corruption, bounds and no partial CLI output.
Removing the SHA guard fails the altered-literal regression; restoring the exact
decoder returns it to green. Local typecheck of the affected closure, structure
and build pass. The [draft PR](https://github.com/gustavomhss/HuGR-Lean/pull/195)
records the final exact-SHA hosted verification separately.

### Current acceptance boundary

| Requirement | Current outcome |
| --- | --- |
| K1 | Not accepted; no kubectl process route was activated. |
| K2 | Controlled evidence verified; arbitrary source ownership remains unproved and blocks semantic activation. |
| K3 | Revised native gate passes for the unchanged, historically measured prototype. The new self-contained first view has token measurements only, with no new answer timings. |
| K4 | Pure self-contained codec and separate-process byte recovery verified on controlled captures; installed/default process acceptance remains pending. |
| K5 | Kubectl streams, signals, status and collector-death integration are NOT_RUN. |
| K6 | One-activation terminal/native-harness proof is NOT_RUN. |

The dispatcher, activation hooks, process broker, RawStore and package exports
remain unchanged. The independent Actions expansion was not imported. The PR
stays draft for review; no merge, tag or release is performed.
