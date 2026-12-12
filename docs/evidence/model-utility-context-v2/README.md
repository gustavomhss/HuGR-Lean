# Contextual product follow-up evidence

Measured product/executor: `bcf4b1f55cac321d2fc1f5cb48f9eea242947b3b`.
[PR #252](https://github.com/gustavomhss/HuGR-Lean/pull/252), based on #251.
[Collection CI](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48913354610),
job `150434060986`, artifact `16590377113`.

**Result: 51/54 completed quality passes; complete task cost +2.56%.** The three
Lean shell finals were truncated despite covering the required semantic facts.
The original five cases used 15.25% fewer tokens, while the four supplemental
cases used 34.41% more. These negatives are preserved. See the
[complete report](../../benchmark/MODEL-UTILITY-CONTEXT-V2-RESULTS.md) and
[frozen protocol](../../benchmark/MODEL-UTILITY-CONTEXT-V2-PROTOCOL.md).

## Contents

- `raw/`: complete CI artifact ZIP, full decoded job log and immutable hashes.
- `collection/`: the six unmodified CI reconciler outputs. Their semantic status
  intentionally remains pending; later quality judgments are separate records.
- `review/`: both original blind reviews, the immutable root seal and the later
  mapping of those judgments to the two arms. Seal booleans describe the moment
  it was created, before mapping/cost inspection; they are not changed afterward.
- `analysis/`: reproducible aggregate analysis and its derived result.
- `independent/`: separately frozen standard-library auditor, source/history
  checks, package and accounting receipts, complete recovery traces and token
  proxy. The formerly private accounting file is now readable because both
  blind reviews were sealed first. Its original filename preserves provenance.
- `local/`: development probes and combined local preflight. The JSON-only
  development tarball is explicitly separate from the measured combined package.
  Reviewer probe counts are attestations; repository tests and CI logs provide
  the reproducible automated gate.

The artifact includes the exact measured tarball, all prepared originals,
presentations, RawStore records, CLI stream receipts, provider requests/responses,
first finals and complete known usage. No new provider request was made to
produce this evidence report.

## Reproduce

Extract `raw/run-48913354610.zip` to a fresh directory. Read `raw/index.json` and
verify its SHA-256 against GitHub's recorded artifact digest. Use a checkout of
the measured commit plus the pinned transport source
`fc19ab2459ccaf0d40ac6f663a9174f25298563b` to run the retained v2 reconciler:

```sh
python3 -B scripts/model-utility-context-v2/reconcile.py \
  --audit-root /absolute/path/to/audit-checkout \
  --cases /absolute/path/to/extracted/fixtures/cases.json \
  --execution /absolute/path/to/extracted/execution \
  --output /absolute/path/to/recount
```

Independent validation, without importing the harness:

```sh
python3 -B docs/evidence/model-utility-context-v2/independent/audit.py \
  --repo /absolute/path/to/repository \
  --artifact /absolute/path/to/run-48913354610.zip \
  --artifact-sha256 29fd9332d0f36e4956fa258844e75640e7437c01f07d91f2c834969a74cc097e \
  --run-id 48913354610 \
  --output /absolute/path/to/independent-audit
```

The source/history check requires the four older evidence ZIPs already committed
in this repository. New IDs do not overlap their 163 unique IDs. Reading the
artifact directly avoids confusing a rebuilt package with the measured tarball.

The observation proxy requires `@dqbd/tiktoken@1.0.22` and `o200k_base`; run
`independent/observation-tokens.mjs` with the extracted `fixtures/cases.json`, a
dependency prefix and an output path. It includes product receipts but is not
provider-reported whole-task usage.

After validating the sealed reviews, regenerate the aggregate result:

```sh
python3 docs/evidence/model-utility-context-v2/analysis/analyze.py \
  docs/evidence/model-utility-context-v2 \
  docs/evidence/model-utility-context \
  /absolute/path/to/results.json
```

This source view preserves complete files and one whole historical CI step.
Constructed read wrappers, curated CI JSON and archived test-page/registry data
are labeled as such. The results do not qualify every live native route, current
service state or the published npm release.
