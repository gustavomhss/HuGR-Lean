# Codex ordinary direct route — fail-closed disposition

Date: 8 December 2026  
Product candidate: `28c54590f83046041fb45e9efc2090247926d59c`  
Qualified package before this documentation-only closeout: 416,979 bytes, SHA-256 `d0d35466dc42d7a4a992a8c4ce863010a0a1c9a33fd7b7fa0cb32a27ea7886d5`

## Decision

Ordinary non-TTY Codex `unified_exec` is **not an admitted compact-output route** for the GitHub Actions matrix-log candidate. It remains exact native passthrough. This is a scope boundary, not a successful compact qualification and not a reclassification of any failed model observation.

The supported candidate remains the conservative foreground terminal route: one literal admitted `gh run view ... --log` or `--log-failed` invocation, complete successful producer output, verified save/readback before replacement, bounded view, executable receipt and byte-exact recovery. Pipelines, files, unsupported grammar, failed or incomplete fetches and unqualified hosts remain native.

## Why local inference cannot authorize the direct route

The investigation preserved every negative result and progressively falsified the available local heuristics:

1. `47965663610/1` observed that the official Codex host read all 5,079,086 direct stdout bytes, while pipeline and redirect followed different sink paths. Syscall counts and descriptor identities were useful diagnostics but not semantic authorization.
2. `47968920538/1` showed that the sandbox-local reader inventory was incomplete. An ordinary process could reproduce the observed local facts.
3. `47971102216/1` confirmed an exact collision across all 21 local report fields between direct Codex and an ordinary namespace consumer.
4. `47974454379/1` established a private host-side witness with `SO_PEERCRED`, exact registered-host identity, ancestry and matching host reader descriptors for direct and nested-direct cases.
5. `47980354177/1` bound a single-use request to the actual retained stdout/stderr handles with `SCM_RIGHTS`, per-message credentials, pidfd liveness, descriptor rechecks and replay rejection.
6. `47982102868/1` then falsified descriptor authority: last-stage pipeline, explicit stdout duplication, explicit stdin redirection and a compound shell command all shared the direct command's validated host output endpoints. Its independently verified artifact is `16133835305`, 2,486 bytes, SHA-256 `af35c5dd0b3339643630a8bc9404cd40566c51774ed7f98775bdff01fba0052c`. The receipt records `descriptorWitnessAloneFalsified=true`, `literalInvocationAuthorityEstablished=false`, `runtimeAdmissionEstablished=false` and `compactQualified=false`.

Mutable argv, environment markers, process names, pipe shape, local namespace metadata, ancestry and descriptor identity therefore cannot serve as the missing host-owned per-request semantic capability. No further variants of these heuristics are authorized.

## Preserved product behavior

The product source on `28c54590` already fails closed for ordinary direct `gh`: non-TTY direct program execution is replaced by the real executable with the original argv and descriptors. The matrix-log renderer is reached only through the separately admitted foreground terminal route. Existing regression coverage requires:

- one native invocation with unchanged argument values and order;
- pipe and file-redirection passthrough;
- native nonzero status and diagnostic bytes;
- exact saved-original readback before any reduced view;
- bounded view and executable recovery receipt;
- native behavior for ambiguous run+job, picker, JSON and unsupported forms.

This closeout adds no production daemon, remote execution service, sandbox relaxation, command adapter, provider call or new compact admission path.

## Integration rule

A final merge candidate may claim only the routes demonstrated on its exact package and verifier. It must retain the direct-Codex negative receipts and deterministic passthrough, while requalifying the foreground terminal route, genuine public named-source evidence, package integrity, preservation mutations, installed recovery and any model-consumption claim actually advertised.

Changing Codex ordinary direct support in the future requires an explicit host-owned per-request capability exposed before truncation, with a threat model and independent proof of command authority, descriptor lifetime, signal/status preservation, crash-safe recovery and actual model consumption. Without that capability, passthrough is the final correct behavior.

No version bump, tag, release or publication is authorized by this record.
