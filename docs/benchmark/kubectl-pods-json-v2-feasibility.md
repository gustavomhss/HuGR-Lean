# Pod JSON v2: complete-view feasibility

The product target is 70–90% fewer tokens; 40% is only the admission floor.
The first JSON format missed both. V2 is a separate pure prototype exploring
readable shared JSON structures and exact differences, together with a compact
comparison index. Its installed recovery command is:

```sh
hugr-lean recover kubectl-pods-json-v2 < view.txt
```

Count the entire serialized view, including this instruction, all source evidence
and all data needed to reconstruct the original. No receipt, external original,
hidden payload or additional API response is used by recovery. The decoder
validates original bytes and regenerates the visible index before output.

V1 and its negative measurements remain intact. The native command remains the
explicit `kubectl get pods ... -o json`; describe remains native and Events are
unavailable in the Pod observation. Neither prototype is registered for `on`.

## What these measurements establish

The existing cart and fulfillment designs have already been exposed. New v2
measurements on their captured bytes or fresh executions are **development and
regression observations**, not new unseen cases. They can answer whether the
70–90% target is feasible for these native workloads. They cannot establish
unseen-case generalization, model correctness, faster answers or activation.

The measurement command records the exact candidate/source hashes, all eleven
construction timings, complete token counts, literal pointer/span ownership,
all-member equality and separate-process stdin-only recovery for LF and CRLF
view transports. Tokenizer: `@dqbd/tiktoken` 1.0.22 / `o200k_base`.

```sh
node --import tsx scripts/kubectl-pods-json-v2-benchmark.mjs \
  "$CAPTURES" "$FRESH_OUTPUT" "$TOKENIZER_DEPS"
```

The CI capture matrix retains the v1 measurements and adds v2 measurements on
the same native observation, with clean-installed package recovery for both.
Targets missed in any observation remain recorded. CI verifies implementation,
evidence and preservation; a green job does not grant K3 acceptance.

## Remaining qualification

Before a new reserved workload is revealed, freeze the complete v2 renderer,
codec and actual installed recovery instruction. Then perform a fresh K3
campaign with native output, fixed Nemotron 3 Ultra settings, correctness and
time-to-correct comparisons and the separate Warning workflow. Retain wrong
answers and timeouts and make no inference about absent Events. Only after
K3 passes can process integration and its K1/K4/K5/K6 requirements proceed.
No activation, merge, tag or release follows feasibility measurements alone.
