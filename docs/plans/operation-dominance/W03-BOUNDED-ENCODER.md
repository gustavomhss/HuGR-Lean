# W03 — bounded encoder parity and cost packet

Status: CONTRACT_FROZEN before evaluation. Depends on [bounded inverse](W03-BOUNDED-INVERSE.md).
Keep the frozen T3/T4 representation, candidate ordering and local token-count
policy. No production registration or dependency changes. Reuse the same
existing parser, layout and exact inverse. The separate bounded encoder is
research code; #237 still owns the shared tokenizer/worker/process interfaces.

## Planning policy

Use a fresh deterministic logical budget per source report, shared by T3
and its optional T4 refinement. Maximum UTF-8 input/output: 1 MiB (existing
research codec limit). Maximum cumulative planning work: 64 Mi logical units;
maximum actual local tokenizer calls: 50,000; maximum cumulative tokenizer
input: 16 MiB. Budget exhaustion refuses T3 entirely; an optional T4 refusal
retains the already verified T3 view when smaller. Never publish partial
representation or rerun the producer. These are logical accounting limits,
not CPU-cycle, RSS, provider-token, or wall-clock guarantees.

Charge input preflight, source tree and compact-literal processing, candidate
construction, fragment mining, search attempts, schema/column planning,
reference scans, definition selection, actual tokenizer inputs and inverse
validation reservation. Charge generated string work before bounded joins
where practical and cap retained candidate strings and input sizes.
Preserve deterministic tie-breaking and exact serialized output for admitted
cases. Uninstrumented library internals remain separately bounded by their
input sizes; this is not a proof of all internal allocation costs.

## Fixed parity cohort

Use exactly the three already archived cohorts: 12 initial, 15 complex,
12 independent third captures. Replay both selected arms (78 observations)
using the original full heading, including its cost; preserve failure controls
and unprofitable inputs. For every previously reduced case, verify original
and archived-view SHA-256, reproduce the exact archived view, and recover the
original via the bounded inverse. No silent exclusions. Report budget refusals,
unsupported inputs, unexpected byte/token changes and all errors separately.
A refused case remains native (or verified T3 for the optional T4 step) and
counts in the effective denominator. Compare full-view token counts, not
estimated savings. Preserve all previous negative evidence.

Run a valid-input forced work-cap and tokenizer-cap refusal, invalid tokenizer
return, oversized input, and optional-stage budget exhaustion controls.
Retain per-stage logical counters and exploratory timing. Acceptance requires
all prior views/dispositions to remain exact under the frozen limits and zero
incorrect recoveries. Any deviation is a failure of this parity packet, even
if compression looks better. No live runner reruns.

The larger Playwright captures exceed the current #237 structural 128 KiB
admission cap. Their offline evidence does not establish a supported native
route. Encoder deadline/cancellation and installed package costs, independent
resource review, model utility and representative project coverage remain
separate gates. No provider requests, merge or release authorized.
