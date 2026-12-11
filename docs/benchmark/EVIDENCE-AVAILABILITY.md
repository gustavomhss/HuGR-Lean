# Evidence availability and reproduction boundaries

Read this page with the [extension results](EXTENSION-RESULTS.md) and the
[feature ledger](../FEATURES.md). Audit of the delivered snapshot
[af309f03](https://github.com/gustavomhss/HuGR-Lean/commit/af309f03ecb9a9b549a0d7edbdaf05b13bd99fb7),
7 December 2026. It is an inventory of accessible evidence, not a fresh
benchmark, new model campaign, or verification of future release bytes.

For the published 0.8.0 task-level model and token audit, see the
[validation brief](LEAN-080-MODEL-UTILITY-BRIEF.md) and
[evidence matrix](LEAN-080-MODEL-UTILITY-MATRIX.md).

The completed audit is recorded in the [final validation report](LEAN-080-MODEL-UTILITY-FINAL.md),
[final feature matrix](../evidence/model-utility-080/final-matrix.md) and
[receipt index](../evidence/model-utility-080/README.md). New provider request/response
archives are retained unchanged in Git, with SHA-256, CRC, Actions provenance and
an offline reconciler. Reused historical artifacts retain their original links,
digests and explicit transfer limits. Unknown usage and interrupted attempts are
preserved, including the user-requested change from Nemotron to Muse Ember.

| Measurement | Evidence retained in Git | External evidence and replay boundary |
| --- | --- | --- |
| Docker default tables | [Raw and expected captures](../../fixtures/profiles/docker-ps) and native receipt with SHA-256 | Offline byte comparison is possible without live Docker. Fresh native testing exercises a different observation. |
| Turborepo 32-task report | [Report and input hash](turbo-warnings.md), replay script, smaller [fixture cases](../../fixtures/profiles/turbo) | Large raw input comes from [Hexclave run 47321529831](https://github.com/hexclave/hexclave/actions/runs/47321529831). Log retention/access is controlled by the source repository. Validate the extracted report hash before calling a replay identical. |
| HTTP JSON original six and two holdouts | [PR #191](https://github.com/gustavomhss/HuGR-Lean/pull/191) has the original comparison table, source pins, and recorded outcomes; [script](../../scripts/http-json-benchmark.mjs) and independent parser tests are tracked | The original eight complete payload/view pairs were not found in the delivered Git tree or in the two cited CI runs' artifact inventories. A fresh endpoint request is a new observation, not recovery of the historical response. |
| Kubernetes Pod JSON v2 | [Structured R2 summary](kubectl-pods-json-v2-k3-r2-summary-2026-12-07.json) includes counts, exact file hashes, artifact identities and negative K3 timing result; native qualification reports retained | Original capture artifacts [16069476232](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47840848045/artifacts/16069476232), [16068164557](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47840848045/artifacts/16068164557) and [model evidence 16071390979](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47842958783/artifacts/16071390979) depend on Actions retention. The [final installed matrix](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47898120360#artifacts) is a separate qualification, not a second real-model study. |
| Guarded Git matched replay | [Original frozen ZIPs](../../fixtures/observed-output/git-guarded-matched/20261207) and [terminal result](../plans/observed-output/GIT-GUARDED-MATCHED-RESULTS.md) | Research only. The saved receipts make the fixed accounting auditable; another model response would be another trial. |

## Public-facing evidence rules

- Say which values were measured, by which tokenizer or byte count, on which
  frozen input and at which boundary. Do not convert bytes into tokens or imply
  that a first-view reduction is a complete-workflow saving.
- Distinguish an offline exact replay of retained input, a replay requiring an
  external artifact, a newly captured live run, and an original historical
  observation whose full input was not recovered. A pinned executable alone does
  not pin the data it received.
- Where an artifact has an expiry or is hosted elsewhere, preserve the original
  digest and provenance. Before mirroring data publicly, check third-party
  license, privacy, credential exposure and data-sharing permissions; retain only
  necessary approved original bytes. Do not replace missing data with newly
  generated look-alikes or silently rewrite the measured denominator.
- Reproduce each feature demo on its actual final-release route. A small
  reproducible fixture may illustrate behavior but may not inherit a different
  benchmark's percentage. Preserve the original failed and unqualified cases.

## What the documentation regression checks

The regression reads the Docker native and expected bytes and verifies the
original receipt hash, compares the Kubernetes table with the structured R2
summary, and recalculates the documented HTTP and Turborepo arithmetic from
recorded values. It does not independently tokenize missing raw inputs, rerun a
live model, fetch external evidence or certify task quality.
