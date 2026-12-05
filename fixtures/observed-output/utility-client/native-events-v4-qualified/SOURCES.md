# Protocol 4 qualified local observation

The third distinct local proof used the pinned unmodified OpenCode 1.18.17
binary and the shared observer used by the real-client runner. It made exactly
one completion request to the deterministic loopback fixture. It did not call
Big Pickle, another real model, or any frozen corpus question.

All eighteen capture files here are original bytes. The native CLI exited zero;
its stdout and stderr are both empty and remain empty. The observer captured the
official server event stream separately: 14,836 bytes, 72 events. It reconciled
that ledger with the real read-only session export and two SDK spans (one outer
streamText span, one doStream attempt), with no observation or accounting error.
The answer is the fixture JSON and its 42 input plus 7 output tokens are synthetic.
They qualify collection and accounting behavior, not model utility or savings.

Readiness preceded creation of the fresh empty session and the single attached
CLI submission. The owner stayed alive until the transcript and SDK evidence
barrier. Its requested SIGTERM then closed the backend normally. The final SSE
frame was complete; the literal socket termination cause and its position after
cleanup intent remain in native-events-status.json. There was no reconnect,
external abort, timeout, truncation or forced kill.

The manifest indexes original file sizes and SHA-256 values and the exact source
files in this commit. It omits runtime directories, inherited environment,
credentials and unrelated telemetry. The local fixture's placeholder API key is
not a provider credential. No upstream implementation was copied; the client is
OpenCode MIT, source pin 02546dfc2e4515a4f90aaf9ceb3890df2ac2b479, with primary
source references in CLIENT-UTILITY-PROTOCOL.md.

The first two protocol 4 attempts remain failed in their separate archives.
This proof is local Linux/Node 24.22.3 evidence; exact-SHA CI and real-client
availability are separate gates recorded in the PR and follow-up receipts.
