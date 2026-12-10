# Native hybrid promotion — isolated successor

Base: frozen V38 research executor `135093ade072602c264e7ca158bd61971240653d`, PR #237. This branch is an implementation candidate, not the reviewed executor or a release. The frozen V37/V38 live-admission identities remain on the base branch; do not use this changed build for that approved research plan.

## Contract

- Docker native family: literal `docker ps`, `docker ps -a`, `docker ps --all`. Noncanonical or unsupported shell invocations remain native; the producer argv is never rewritten. Explicit historical core/terminal-rendered API remains unchanged. The native automatic filter reserves the recognized Docker family, including missing assets and ineligible observations.
- Every substituted complete view must use the actual exact tokenizer, satisfy the integer 70% observation floor, verify full strict inverse or independently verified partial fields, and recover the same captured original. Refusal is byte-exact native output, never legacy compression. Turbo remains on its separate portable path.
- Computation worker cannot own storage locks. It requests one publication/readback via a separately owned local process. On deadline or cancellation the controller closes IPC, terminates only the compute worker, emits the original, and discards any late decision. Storage process finishes owned-lock cleanup cooperatively. Cancellation is checked before lock acquisition and before beginning atomic publication; an entered write/link transaction is allowed to finish safely. Unreferenced records remain subject to the existing TTL. No arbitrary lock deletion, extension of the 1.5s display budget, or process re-execution.
- A separate Node child is a deliberate lifecycle boundary, not a producer, model call, external dependency, or harness hook. It has no inherited output descriptors. There is a cost in process startup and potentially brief cleanup after display timeout; measure actual deadline/latency and retain refusals. This does not promise recovery from arbitrary external kill, power loss, or filesystem stalls beyond the original store contract.

## Qualification

Run the new Linux installed-package workflow: exact V37 corpus extraction, independent token count and recall, controlled shell producer argv/exit/pipes/redirections, asset absence/corruption, deterministic owned-lock cancellation of both namespaces, real same-invocation Docker observer and separate Turbo regression. Retain all native fallbacks and hashes; require at least one actual real Docker admission. General regression remains independent. Do not claim green or promote before the exact-head evidence passes and a fresh independent reviewer accepts it. Live matched model utility, economics, and release gates remain separate.

Previous independent findings: PR #237 comments 7599137815, 7599224226, 7599695788, 7599853866. No change to frozen research requests or acceptance criteria.
