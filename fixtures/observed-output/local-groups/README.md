# Offline local-group evidence

This is one unregistered research prototype after the closed protocol-8 HOLD.
See the [frozen plan](../../../docs/plans/observed-output/LOCAL-GROUPS-FEASIBILITY-PLAN.md),
[complete results](../../../docs/plans/observed-output/LOCAL-GROUPS-FEASIBILITY-RESULTS.md)
and [independent reviews](../../../docs/plans/observed-output/LOCAL-GROUPS-FEASIBILITY-REVIEW.md).
There are zero new model sessions and zero new native Kafka executions here.

- `inputs.json` and `inputs.sha256`: frozen at public commit `73372771ad2eac5f4e577f6f2231176b1b88b92d` before prototype measurements. All eight retained inputs and exact source files/calls are included; native captures and seen synthetic diagnostics stay separate.
- `observed/`: the 26 original files from the first fixed measurement of code `a130d3366f76d6bad4304dbf7975075adfb1d13b`: eight inputs, sixteen views, a generated report and `SHA256SUMS`. All 26 match Linux CI byte for byte. Sizes include complete grammar overhead. No byte-to-token conversion or utility claim is made.
- `preservation/`: all five original author mutation records/logs. The deliberately corrupted occurrence identity failed; restoration to the original prototype hash passed. The recorded temporary path identifies the original log location; these copies retain the original bytes.
- `qualification/`: original GitHub CI ZIP for run 47667049201, plus run, jobs and artifact metadata. The ZIP contains all 32 original regular files, including the 26 replay files, identity receipt and five verification logs. SHA-256 `87c321409b0920e025a0b335f833c7d73deb859d30f16e87f039f27fb92587fe`, 22,497 bytes. No archive entries were excluded.
- `review/`: independent House and Lamport agent reports, copied without editing, and the root decision. These are agent reviews using the named reasoning lenses, not statements by the real people.
- `publication-index.json`: byte counts and hashes for the complete retained file inventory, excluding the index itself. The frozen plan, code, runner and oracle hashes are separately bound by the input manifest and generated report.

The full prototype is reproduced with:

```sh
node --import tsx scripts/observed-output/local-groups-feasibility.mjs --verify fixtures/observed-output/local-groups/observed
```

The offline workflow verifies production/history isolation and the published
inventory. This evidence does not qualify an installed production path, runtime
resource costs, token savings, or model comprehension. Earlier studies and their
acceptance criteria remain unchanged.
