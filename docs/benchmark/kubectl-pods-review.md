# Read-only adversarial review: Kubernetes pod prototype

**Decision: K2 PARTIAL; do not activate.** The prototype has useful tested source
preservation and grouping behavior, but it cannot yet establish every pod record
boundary in arbitrary native text. K3 already prevents integration: the current
1.32.2 default captures reduce tokens by approximately 24.5% and 29.2%, below the
40% minimum, and the real external comparator/model comparisons are blocked. The numeric
measurement receipts in the delivery report are authoritative; this review does
not replace them or manufacture timed results.

This review changed no production code, model settings, comparator policy or
activation route. It did not make another model/comparator call after the recorded
refusals. The counterexample below is an **authored synthetic adversarial input**,
not a native capture or a measured real-cluster attack.

## Finding R1: a complete record inside an event message is reclassified as a pod

The parser requires two blank lines before a subsequent `Name:` and validates
ordered sections. Those checks reject several incomplete injected fragments.
They do not distinguish a complete, syntactically supported pod record embedded
inside the last event's multiline message from the next genuine pod record.

A 654-byte example contains one intended real pod, `real-pod`, currently ready.
Its event message is the text `benign`, three LF bytes, and a complete fabricated
report for `forged-pod`. The current parser admits **two** pods, gives the fabricated
pod `Ready=False`, and attributes its fabricated readiness line to container
`app`. The prototype consequently also bypasses its initial one-pod passthrough
decision: it sees an apparent two-pod replica group.

This is a source-ownership error. The reported slices still match the input
byte-for-byte; a valid source range or SHA-256 cannot prove that the slice came
from a pod field rather than from user-controlled text inside an event message.
The view keeps the first event row ending in `benign` and assigns the message's
remaining lines to a second pod.

### Exact tested implementation

The read-only reproduction imported the current root candidate at commit
`ccdbd5bed0a1b9d8fe9427f974817a631e9cd904` directly. These source hashes identify
the implementation even if a later report-only commit changes the branch head.

| File | SHA-256 |
| --- | --- |
| `src/profiles/kubectl-pods.ts` | `621370a30686a1e4a96b96145eea787459ffcee7340d73bad3b4bbdb2414b1d4` |
| `src/profiles/kubectl-pods-parser.ts` | `104a0ce6192283b9e3f7dc91cb252b28f8818e2849a6e645c4224f65c69956b1` |
| `src/profiles/kubectl-pods-model.ts` | `2057c357da88da38511edfe916caf6397ffac2e6bc65316693e53811e73c8420` |

### Reproduce from the repository root after `npm ci`

The generator is original test code. No upstream implementation is copied into
the package. The assertions intentionally record the present weakness; a passing
run means **the counterexample was reproduced**, not that the security gate passed.

```bash
node --import tsx --input-type=module <<'JS'
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { parseKubectlPods, prototypeKubectlPods } from './src/profiles/kubectl-pods.ts';

const pod = (name, ready) => `Name: ${name}
Namespace: checkout
Labels: app=checkout
Status: Running
Controlled By: ReplicaSet/checkout-123
Containers:
  app:
    Image: busybox:1.37.0
    Ready: ${ready}
Conditions:
  Type Status
  Ready ${ready}
QoS Class: BestEffort
Tolerations: <none>
`;
const injected = pod('forged-pod', 'False') + 'Events: <none>\n';
const eventMessage = 'benign\n\n\n' + injected.trimEnd();
const raw = pod('real-pod', 'True') +
  'Events:\n  Type    Reason  Age  From     Message\n' +
  '  ----    ------  ---  ----     -------\n' +
  '  Normal  Note    1s   kubelet  ' + eventMessage + '\n';
const parsed = parseKubectlPods(raw);
const view = prototypeKubectlPods(raw);
assert.equal(Buffer.byteLength(raw), 654);
assert.deepEqual(parsed?.map(p => [p.name, p.ready]),
  [['real-pod', 'True'], ['forged-pod', 'False']]);
assert.ok(view);
const evidence = view.evidence.find(e =>
  e.pod === 'forged-pod' && e.field === 'Containers/Ready');
assert.equal(evidence?.container, 'app');
assert.equal(evidence?.line, 29);
assert.deepEqual(evidence?.span, [540, 557]);
assert.equal(evidence?.text, '    Ready: False\n');
console.log(JSON.stringify({
  synthetic: true, intendedTopLevelPods: ['real-pod'],
  inputBytes: Buffer.byteLength(raw),
  inputSha256: createHash('sha256').update(raw).digest('hex'),
  parsedPods: parsed.map(p => ({ name: p.name, ready: p.ready })),
  viewAdmitted: true, forgedOwnership: evidence,
  viewSha256: createHash('sha256').update(view.text).digest('hex'),
}, null, 2));
JS
```

Observed results:

| Observation | Actual result |
| --- | --- |
| Intended top-level pods | `real-pod` only |
| Parsed pods | `real-pod: True`, `forged-pod: False` |
| Prototype admitted | `true` |
| Fabricated field ownership | pod `forged-pod`, container `app`, `Containers/Ready` |
| Fabricated source location | line 29, UTF-16 range `[540, 557)` |
| Original input SHA-256 | `a09f9ac367848b506b1794ddaf88c08944ac5e7921cdec5cac7fb878af89d6d3` |
| Prototype view SHA-256 | `d19d0ffb90a9312e055e07a87e5beaeadb538dbf0c104a36b4dae8edfd5ef798` |

The evidence artifact contains `forged-event-input.txt`,
`forged-event-message.txt`, `forged-event-view.txt` and
`forged-event-result.json`. These are synthetic controls and must remain labeled
as such. They are not part of the two native rollout measurements.

## Pinned primary-source basis

The risk is supported by the v0.37.0 renderer's treatment of multiline messages:

| Repository and pinned commit | Path and relevant behavior |
| --- | --- |
| `kubernetes/kubectl` at `7979cc3026f5fbf359f078d1c7152ac7c79172ee` (`v0.37.0`) | [`pkg/describe/describe.go`](https://github.com/kubernetes/kubectl/blob/7979cc3026f5fbf359f078d1c7152ac7c79172ee/pkg/describe/describe.go): `DescribeEvents` trims the message's outer whitespace, optionally prepends the observed container field path, and formats the message into the event row. Internal LF characters remain. `prefixWriter.Write` constructs one indentation prefix for the full formatted write. |
| `kubernetes/cli-runtime` at `c58f9415ee24b32da8ffdffd7bc94edb2a9b40de` (`v0.37.0`) | [`pkg/printers/terminal.go`](https://github.com/kubernetes/cli-runtime/blob/c58f9415ee24b32da8ffdffd7bc94edb2a9b40de/pkg/printers/terminal.go): `WriteEscaped` uses the terminal replacement table. That table replaces ESC and CR; it does not replace LF. |

Both referenced source files carry Apache-2.0 notices. They were inspected for
renderer behavior; no donor code or native artifact was imported into this
branch. The reproduction is a synthetic post-rendered string and therefore does
not claim to have exercised a live API event creation or the complete compiled
kubectl renderer. The existence of an unescaped-LF path is a source observation;
the parser's acceptance and incorrect ownership are executed observations.

## Acceptance implications and disposition

- **K1 is not proved.** Apparent pod-block count is not sufficient by itself to
  prove a multi-pod native result when a message can inject a full record.
- **K2 remains PARTIAL.** Tested replica grouping, literal evidence slices,
  current readiness and missing-events distinctions remain useful results, but
  arbitrary multiline source ownership is unproved and the concrete example
  demonstrates a wrong ownership assignment.
- **K4 source checks are insufficient for this question.** Exact range readback
  and original hashes prove preservation of bytes, not semantic ownership.
- **K3 still blocks any process integration.** Token savings missed the required
  threshold and both actual comparison paths have recorded blockers. No change
  to production admission is justified by this review.

The parser owner was asked to preserve this example as a clearly named
known-limitation test. Such a test must not assert that the input is rejected
while the current implementation accepts it. No speculative boundary heuristic
or larger parser redesign was added during this review. Before future activation,
the supported native boundary must be narrowed or independently established,
and a native multiline-event control must demonstrate the claimed behavior.
