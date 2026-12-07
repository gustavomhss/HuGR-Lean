# Native pod JSON integration qualification

This qualification follows the user's [acceptance of the observed reduction](kubectl-pods-native-acceptance-2026-12-07.json).
It checks the installed process route for the unchanged v2 view. It does not
reopen either K3 campaign, change their scores, introduce a new workload for
model evaluation or measure a new speedup.

## Fixed input and implementation boundaries

The reference is `4e0e8755857bfd28c5ff0d43704a90ff0cc1c14f`, whose parent
implementation passed [Linux run 47850119363](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47850119363).
The view, codecs, recovery decoder and their parser dependencies retain the
bytes used by the r2 runtime `a79d75608d3a4906b4dfadc7e620946e2541bbec`.
New admission and process integration are qualified on their own exact commit.
Verify all source hashes in the historical v2 freeze record and retain the
observed installed JavaScript hashes with the package provenance. The production
tree as a whole changes for integration; the measured representation does not.

Fixtures are extracted from the original r2 artifacts. No original pod JSON is
copied into Git. Downloads and extracted observations must match their recorded
hashes before use.

| Client | Original artifact | ZIP SHA-256 |
| --- | --- | --- |
| v1.32.2 | 16069476232 | `b5dbddff183de61c1ba31be288f3117eb15c3096ab1cf6e378f2f7fe91652981` |
| v1.37.0 | 16068164557 | `33ce92c87e64b142029eac0ae083f09fe381ef2ed67ba45e85231496b9134a46` |

## Distinct observations

**Native client against a controlled API.** Official pinned kubectl binaries
read a loopback API serving the recorded pod objects. Discovery and the PodList
wire envelope are supplied by the test server. This is a real client/process
test against a controlled API, not a new Kubernetes cluster or independent
rollout observation. The server records request paths, queries, discovery and
relevant non-secret headers. Compare baseline and activated requests under
equivalent discovery-cache state, preserving multiplicity and observed order.
The test does not store Authorization values.

The first PodList response can be held while the test observes the producer's
real executable, argv, PID generation and binary hash through Linux `/proc`.
That snapshot establishes the identified live producer. It does not claim a
kernel trace of every transient executable. Additional feature API requests
or changed argv prevent qualification.

The pinned client's partial-response error can include a klog timestamp and PID.
Keep both complete raw outputs. Bind the seven-column PID field to that
invocation's observed producer, and the UTC timestamp to a recorded start/end
window at microsecond precision. Require exactly one recognized header and
compare every remaining byte, including severity, source location, message and
payload. Record the two field offsets and original bytes. This is scoped live
error equivalence, not byte equality between invocations; all other native
error/warning cases retain exact raw comparison. Earlier failed runs without
the required time window remain failed. The deterministic replay below supplies
the separate exact-byte check for partial output.

**Deterministic producer replay.** A controlled producer emits the frozen source
bytes and specifically induced warnings, errors, partial data and signals.
Its invocation and writes are retained separately. These cases isolate process
preservation and are not described as real Kubernetes failures.

## Installed behavior

Use a clean-installed package and one activation in each isolated shell
environment. Observe Bash and Zsh foreground sessions. Qualify only command
spellings actually exercised with each pinned client. Keep the producer's
executable, argv, kubeconfig and access behavior unchanged.

The new Linux entry uses a small native bootstrap compiled in a private
activation directory. The compiler is optional: an unavailable or failed build
leaves the relevant route native. Validate inherited functions/options, ignored
and blocked signals, argv, environment and descriptors before Node admission,
including standard descriptors that were already closed. These checks must use
the installed entry; a synthetic interpreter experiment is not qualification.

The view is eligible only for a complete supported successful PodList, at least
two pods in the requested explicit namespace, an admitted literal selector and
explicit JSON output. Recover the original through the installed CLI from the
bytes actually displayed, not from a separately rendered expected file.

Preservation cases cover unsupported commands/options, aliases and functions,
ordinary and nested pipelines, redirections, `pipefail`, descriptor ambiguity,
invalid encoding, unknown/partial output, native warning, nonzero exit and
interruptions. Process-death cases identify the collector they kill and check
that the original reaches the live terminal exactly once. A truncated
replacement frame must not replace the original. Existing document size and
idle limits remain unchanged.

The normal-tool route is initially narrower: Linux, the configured Bash shell
entry, a literal `-c` command, no startup/function ambiguity, separate captured
output streams and the resolved real OpenCode binary as the verified direct
parent. Generic Node/Python callers, wrapper layouts, login shells,
noninteractive Zsh, unknown parents and ordinary nested shell pipelines stay
native. This restriction does not broaden existing Docker or other routes.

The first compiling implementation admitted generic interpreter parents. One
retained control closed the consumer after admission and before the producer's
first write: native execution returned EPIPE/status 1, while buffering returned
status 0. Removing generic-host admission makes that caller use native execution;
the corresponding control must then witness no relay and matching native bytes
and status. This is a refusal proof, not a repair or pass of arbitrary downstream
closure in the relay. The OpenCode proof qualifies complete normal delivery;
status preservation under arbitrary consumer closure remains outside its tested
scope and must not be reported as a passed K5 control.

## Real harness, local model transport

The official OpenCode 1.18.17 host is pinned to source
[`02546dfc2e4515a4f90aaf9ceb3890df2ac2b479`](https://github.com/anomalyco/opencode/tree/02546dfc2e4515a4f90aaf9ceb3890df2ac2b479).
Its Linux archive must match SHA-256
`3f14a4c61c7f6b0d3b6d933d1d212e64e19683eba6fa453ad98e46303afe144a`.
The harness inherits the environment advertised by the same activation and
uses its normal `bash` tool, without a plugin, adapter, command prefix or shell
configuration override.

A loopback deterministic provider requests that tool once and records the
subsequent request sent by the real host. It never executes the command or
substitutes the tool result. Require exact equality between the completed tool
output, the complete model-bound content and the expected unchanged view, then
recover those model-bound bytes with the installed CLI. The host's default
[clipping limits](https://github.com/anomalyco/opencode/blob/02546dfc2e4515a4f90aaf9ceb3890df2ac2b479/packages/opencode/src/tool/truncate.ts)
remain active; a truncated result fails the complete-delivery check.

Each cart/dispatch session has exactly two local transport requests and one
normal shell-tool invocation. External model requests are zero. This proves
delivery to the model boundary, not new model reasoning or K3 accuracy.
The runner binds the helper's declared candidate and activation count to its
package, activation, observed environment and client provenance.

## Result recording

Keep original observations, failures, final package identity, source commit,
shell/client/host versions, request journals, recovery hashes and process
receipts in the CI artifact. Publish derived outcomes and limits in Git.
Focused preservation controls, typecheck and the exact-candidate Linux workflow
must pass before reporting the candidate as qualified. Merge, tagging and
release remain outside this qualification.
