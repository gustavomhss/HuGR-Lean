# W05 V4 one-shot activation draft review

## Deliverable and current status

Inactive template: [W05-GRAPHQL-TASK-V4-ACTIVATION.yml](W05-GRAPHQL-TASK-V4-ACTIVATION.yml) in this documentation directory.
It is preserved for review and is not a live GitHub workflow. Nothing has been activated or executed.
After approval, render the parent placeholder from the reviewed branch head and add only the resulting file at `.github/workflows/dominance-w05-graphql-task-v4-once.yml`.
The only unresolved value is __APPROVED_PARENT_SHA__, appearing in the job
condition, environment and secret-bearing step condition. Use the later reviewed
result/documentation head, not the preparation source commit.

Preparation source: 0e63f92cfd560e1a2a5a0854f9dcdc9b73eac9ac.
Preparation run: 48916033147, attempt 1, job 150443136247.
Prepared artifact: 16589854153, 536,702 ZIP bytes.
ZIP SHA-256: 1e817ecfe8b2b086e6b3d20106bbe400fbbd47a0bee1686f0228f9662792e8f1.
Packet SHA-256: 43b208d81a0a34aa10578da17bf4382da095c9db6aca748e8fae52a0856c5e03.
Private-key SHA-256: 65c017ca925e565d2c7ba42a299506c9cb7348f3f497d319e375756f9babbf67.

The reviewed preparation/runtime/executor sources remain frozen. The new approval
would cover this packet once: 16 slots, at most three responses per slot and 48
model calls total, including all permitted recovery/repair continuations. The
executor also performs its single read-only free-quota check. The existing
zero-price/provider identity/no-retry policy stays inside the frozen executor.

## Activation and replay protection

The workflow listens only to a push of its own new workflow file on the exact
W05 branch. There is no dispatch, schedule, workflow-run trigger, matrix or retry
loop. Its first-attempt/parent pattern follows the prior W05 cycle workflow and
adds explicit repository/ref, non-creation, non-deletion and non-forced checks.

Before any provider credential is available, admission requires all of these:

- The event contains exactly one commit; its before/after values agree with the
  reviewed parent and checked-out SHA.
- The checked-out commit has exactly that one parent and changes only this new
  workflow path relative to the approved parent.
- Every tracked path agrees with the preparation commit except this workflow and
  the explicitly permitted W05 V4 result/documentation prefix.
- The dedicated execution workflow has exactly one recorded run: the current
  run. A previous run, including an incomplete run, stops admission. This extra
  read-only check prevents reuse on a fresh runner, where OUTPUT_ALREADY_EXISTS
  alone would provide no cross-run protection.

Normal later pushes and run attempts above one cannot reach the execution job.
The persistent run-list check also rejects a second run if the old parent is
restored. The fixed packet-specific concurrency group avoids overlapping jobs
and does not cancel a running campaign. It does not resume a partial campaign.
Administrative deletion of workflow history or deliberate changes to the guard
are outside this assurance; the job has no Actions write permission.

Because the workflow name must be unused, do not publish it as a disabled preview
first. Review this inactive template, finish the result commit, obtain the explicit
bounded approval, fill the parent pin, and make the single activation commit.
A failed first run is incomplete evidence; it is not a reason to rerun/resubmit.

## Source and execution boundary

Run from the activation checkout. The installed-package builder requires actual
git HEAD to equal GITHUB_SHA. Checking out the earlier preparation commit while
keeping the activation event's GITHUB_SHA would fail that invariant. The packet
continues to name the preparation candidate, while execution receipts name the
activation SHA and preserve inputCandidate separately.

The workflow pins Node 22.17.1, Ubuntu 24.04, package base ff7cb68c7c93f34333799517f0421d96b6913ece,
verified control 2a0d1b6648cd1f349827177f2febccacbfe6e104, GraphQL.js 16.11.0 and
@dqbd/tiktoken 1.0.22. It reuses the historical numeric artifact by exact ID,
run, candidate and ZIP hash. Both archive downloads verify source-run success,
attempt, artifact/run/candidate bindings, exact ZIP bytes/hash and safe extraction.
The packet/key hashes are checked again before the frozen validate-only entry.

No installed-capture or packet-preparation script is called. The execution entry
reconstructs the pinned installations and uses the archived raw/2 bytes with
their original IDs/timestamps. Actual installed CLI recall occurs only when the
model explicitly requests its one allowed recall. Expired input fails closed;
there is no refresh, new capture, new record ID or extended deadline.

OPENROUTER_API_KEY exists only in the one executor step. All code, artifact and
packet checks precede that step. The executor removes the key from its process
environment before installation/subprocess work and gives recall a separate
sanitized environment. The workflow's GitHub token is separately scoped to the
two read-only Actions API steps.

## Incomplete evidence and limits

The evidence directory is created at admission. The campaign output directory is
new and distinct from validate-only output. The frozen executor checkpoints all
16 slots, submitted request bytes and responses/usage as they arrive. The
workflow additionally retains the initial admission record, exact input ZIPs,
download receipts, executor log and exit status when available.

The upload step uses always() and includes the entire evidence directory, even
after a negative/incomplete executor result. A hard runner loss can still prevent
upload, and a forced termination can leave a last RUNNING/unknown-usage receipt.
Such evidence remains incomplete and is never treated as a safe resubmission.
No artifact mechanism can promise a final receipt after a destroyed runner.

The outer 300-minute job bound accommodates the executor's existing maximum
48 five-minute response waits plus build/recall overhead; it does not increase
the 48-call cap or add retries. The packet's original expiry remains binding.

## Local review performed

Only read-only source inspection and draft parsing were performed. YAML, each
shell block, inline JavaScript syntax and inline Python syntax parse successfully.
Static checks confirm one credential-bearing step, one execute invocation, no
capture/preparation invocation and an always-upload step. Packet/key pins match
the extracted preparation artifact. No provider, native, timing or CI execution
was performed, and no executable root source was changed.

