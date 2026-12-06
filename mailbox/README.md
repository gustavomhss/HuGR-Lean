# Temporary kubectl benchmark MCP transport mailbox

This branch stores only bounded response envelopes for the disposable CI benchmark, separate from the product branch and the Actions feature branch.

Transport probes use the synthetic choice `ack`; they do not execute LeanCTX, kubectl or a model and do not authorize anything.

A future human response must be bound to the actual pending MCP request, run, attempt, candidate, session, nonce and complete request hash. A repository commit establishes transport provenance only; it does not itself prove human origin. No credentials, kubeconfig, environment dump or raw cluster data belongs here.

No response extends a deadline, changes a security policy or applies to another call.
