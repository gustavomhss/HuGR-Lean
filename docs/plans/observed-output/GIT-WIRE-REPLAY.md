# Controlled Git history replay (research)

Follow-up to PR #210. The new workload creates a local disposable Git repo with
200 common commits, seven release branches with unique tips and one disjoint old
archive branch. All eight commands are genuine native git log commands through
OpenCode 1.18.17, but the repo is synthetic, not a customer/production trace.
Every actual host request is captured and independently reconstructed before
freezing paired request bodies. The same final factual question is added to each
history; original system, assistant calls, native tool identities and schemas
are retained. The final user question and provider framing are identical across
arms; tool choice none means inference is a fixed-history replay, not an
autonomous live tool loop. All nine stages including zero/one result and
disjoint archive are included. Four exact facts per occurrence are graded
deterministically (ID, first/last SHA, job-0120 SHA or null).
No prior model answer is inserted into subsequent frozen history.

The qualification runs on Linux with no external model calls. Selected live
branch creation, attempt 1 only, uses the existing test secret and explicitly
zero-price NVIDIA-only Nemotron route, no fallback, at most 18 requests,
alternating arm order, no retries. Every raw response and unique usage receipt
is recorded; unknown or invalid transport/receipt stops rather than treating
usage as zero. The full input+actual-output total is accepted only for complete
coverage, all Pack factual checks and no quality regression against Native.
No release or production activation; 40% floor and 70–90% target unchanged.
