# Guarded Git composition: integration proof, not production activation

Owner direction in PR #211: ~65% local input reduction is sufficient. No new
compression optimization or new external inference. Compose the existing
qualified research codec at #212's actual provider fetch boundary; preserve
the previous live failures and source refs. Base 8af1a6208864c02bd2164378139cb5128a8269f0.

Scope: one isolated process/session/provider, owned loopback only, known
OpenCode 1.18.17 OpenAI-compatible route. Before/after hooks and completed
message history must bind every Git tool ID, exact arguments, output, success,
non-truncation and session identity. A history lease is single-use. Ambiguous
session or execution, missing/changed evidence, unsupported commands or
request shapes, clipped history, invalid JSON and no gain preserve the full
original body. Only canonical complete requests and the exact admitted
git log grammar are supported. The wrapper reuses #212's header/body admission
(export only), does not replace global fetch, and verifies strict outside-slot
identity and full reconstruction before forwarding once. The candidate adds
visible labels and composes the same anchor and range encodings from #211; the
fixture prompt explains their semantics, not a general model guarantee.
Recorder failure sends original once; transport failure is never retried.
No credential capture; the local harness uses synthetic fixture credentials
and a loopback-only network namespace.

Donors: same repository MIT at 8af1a6208864c02bd2164378139cb5128a8269f0: request-context/boundary.ts (export
captureInit), context-wire/{git-host,codec,restore,git-visible-plan,
git-anchor-bench,git-anchor-rows}.mjs (imports unchanged except the copied
controlled host harness moves compression from a second gateway to the installed
provider fetch). Independent Python receiver inverse uses neither encoder nor
its decoder. Tests cover malformed shapes, mismatched arguments, failures,
unknown/truncated status, session mix, clipping, missing/consumed leases, no
retries, cancellation and signed/foreign/stream passthrough.

No production files, registry or default behavior change. The proof does not
qualify arbitrary sessions, other providers, OAuth/custom fetch, natural
workloads, model interpretation, or actual complete token savings. The 40%
minimum complete input+output with semantic integrity remains pending. No
separate-agent review is represented by the deterministic reader. No release.
