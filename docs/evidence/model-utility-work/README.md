# Real repair pilot evidence

**One independently verified source repair; all six attempts incomplete.**
Original presentation consumed 887,611 tokens; Lean consumed 1,243,566. The
observed +40.10% is a censored result, not cost per equally completed repair.
Read the [result and interpretation](../../benchmark/MODEL-UTILITY-WORK-RESULTS.md).

Measured source: `ef9ce87b873aaaa90c654058a7d6acea681fd675`.
[Collection run](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48925411826),
job `150474606395`, artifact `16594974468`. The package, task, model settings,
provider metadata and actual container preflight are frozen in the artifact.

## Retained material

- `raw/`: the complete original 11,102,131-byte CI ZIP in eleven ordered binary
  parts, its SHA-256/part manifest, GitHub artifact/job metadata and decoded job
  log. Concatenation reproduces the original ZIP exactly; it was not repacked.
- `collection/`: the five original CI recount outputs, copied byte for byte.
  Their three incorrect `finalTextPresent` flags remain visible as historical
  output. The corresponding answers are empty, not partial explanations.
- `review/`: both blind source reviews and an explicit ordering attestation.
  They agree on one general repair and five failed source outcomes.
- `independent/accounting.json`: separate calculation from every primary
  request/response/receipt, five historical archives, model/provider identities,
  generation uniqueness, tool dispatch and retained verification receipts.
- `independent/audit_accounting.py`: exact original independent auditor, including
  its local path bindings. `audit_accounting_portable.py` changes only path
  bindings and adds command-line arguments. The diff and `portability-proof.json`
  show identical primary calculation and unchanged original artifacts.
- `independent/recount-reproduction.json`: offline replay of the original frozen
  auditor, matching calls/tasks exactly and summary apart from fresh blind IDs.
- `independent/metadata-correction.json`: replay with the corrected auditor,
  showing only three final-text-presence changes and no token/verdict changes.
- `independent/method-review.md`: independent method review with portable source
  references. `method-review.original.md` retains the sealed original text.
- `independent/next-ci-task.md`: feasibility and proposed briefing for a retained
  CI incident. It contains verifier-only analysis, not model input or a completed
  new campaign. The original review is retained alongside it.
- [`independent/tap-preservation/`](independent/tap-preservation/README.md):
  diagnosis of omitted failure names, before/after installed-package receipts,
  the subsequently corrected package and its nine-test log. This separate
  engineering validation preserves the original pilot and makes no new model
  utility or economic claim.
- `preflight-48924364152/`: the earlier real container dependency-resolution
  failure, raw streams and provenance. It made zero model calls and is retained
  as a failed preparation attempt.

No extra model requests were made for accounting, source review or publication.
Opaque provider reasoning remains unchanged in the raw archive and is not quoted
or decoded in the analysis. The original and corrected recount outputs must not
be confused with new collections.

## Reconstruct the exact CI archive

From the repository root, choose a fresh output path:

```sh
python3 - /absolute/path/to/run-48925411826.zip <<'PY'
import hashlib, json, sys
from pathlib import Path
root = Path('docs/evidence/model-utility-work/raw')
manifest = json.loads((root / 'index.json').read_text())
chunks = []
for part in manifest['parts']:
    data = (root / part['path']).read_bytes()
    assert len(data) == part['bytes']
    assert hashlib.sha256(data).hexdigest() == part['sha256']
    chunks.append(data)
archive = b''.join(chunks)
assert len(archive) == manifest['archiveBytes']
assert hashlib.sha256(archive).hexdigest() == manifest['archiveSha256']
with open(sys.argv[1], 'xb') as output:
    output.write(archive)
print(manifest['archiveSha256'])
PY
```

Expected SHA-256:
`011155d8934fd787c47076a00a454b95dfc911b8a16097f2a844369c483aea15`.
Extract to a fresh directory with the original layout: `preflight/`,
`collection/`, `results/`, `packages/` and the two test logs.

## Independently recalculate usage

The measured checkout contains the five historical evidence ZIPs. The portable
auditor reads them, the exact current archive and its extracted members. It does
not import the executor and does not execute edited source:

```sh
python3 -B docs/evidence/model-utility-work/independent/audit_accounting_portable.py \
  --source /absolute/path/to/measured-checkout \
  --artifact /absolute/path/to/run-48925411826.zip \
  --contents /absolute/path/to/extracted \
  --output /absolute/path/to/new-accounting.json
```

Its `primaryCalculation.issues` must be empty and
`independentCalculationSha256` must equal
`3d207d793169a46c2f6439e974f1f3cbb766e51f0b1c3c3db00df20b4da8f0ec`.
The portable output reproduces the primary calculation. The sealed
`accounting.json` additionally retains the later 51 comparisons, diagnosis and
metadata finding; those were deliberately performed after primary arithmetic.

## Reproduce the frozen recount

Use the measured source checkout at `ef9ce87b873aaaa90c654058a7d6acea681fd675`
and a separate transport checkout at
`fc19ab2459ccaf0d40ac6f663a9174f25298563b`:

```sh
python3 -B scripts/model-utility-work/recount.py \
  --audit-root /absolute/path/to/transport-checkout \
  --plan /absolute/path/to/extracted/preflight/plan.json \
  --collection /absolute/path/to/extracted/collection \
  --output /absolute/path/to/fresh-recount
```

`calls.json` and `tasks.json` match the original CI bytes. Blind packet IDs are
fresh UUIDs; compare the summary after excluding only `blindPacketSha256` and
`blindMappingSha256`. Running the subsequently corrected auditor instead changes
the three documented presence flags and preserves the accounting and repairs.
Neither procedure sends requests to a model.

## Review ordering

Both reviewers saw the same packet with SHA-256
`22a1b2b7f024be26b29f31360dafa3a5d7c9f82b3cc62a9cd1af89d2e925bf1c`.
They used the pinned baseline and acceptance inputs but did not receive the
arm/cost mapping or each other's verdicts before returning their sealed files.
The root then opened the mapping. The later accounting/method reviews are
explicitly not blind; their independence is calculation from primary records.

Reviewer file SHA-256 values:

- `review-1.json`: `9e010adebe799dc1acdd6933acfb67b353fe18a5cda91d8b33dbb067f039a2f1`.
- `review-2.json`: `375ce9e184b3daabab7c15ad70ac91cd7b9d751cd6d4fbce91ef6fd62a9ed765`.

Historical collection criteria remain unchanged. This evidence supports the
specific installed explicit-API pilot and its limits, not native activation,
published-package general performance, or a broad savings claim.
