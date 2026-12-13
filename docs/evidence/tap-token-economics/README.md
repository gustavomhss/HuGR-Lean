# TAP token economics investigation and revalidation

This directory is the separate research record for the
[TAP economics briefing](https://github.com/gustavomhss/HuGR-Lean/pull/270).
The product implementation belongs to its own PR. Research files, archives and
receipts are not part of the shipped package.

## Completed collection — partial improvement

The single frozen collection is complete. **A: 23,771 tokens; B: 65,872;
C: 23,796**, with 3/3 correct answers in every arm. C used 42,076 fewer tokens
than published B (63.8754%) and 25 more than A (0.1052%). The unchanged frozen
rule classifies this as **partial improvement**, not regression removed.
No second collection or tolerance was introduced.

- [Final results, acceptance status, limitations and reproduction](RESULTS.md).
- [Machine-readable joined results](results/results.json), [all 15 calls](results/calls.csv)
  and [all six original recoveries](results/recalls.json).
- [Independent product CI and package identity audit](ci/CI-PRODUCT-VALIDATION.md).
- [Original live archive](ci/ci-49119891683-1-live.zip) and [artifact manifest](ARTIFACTS.json).
- [Product PR #271](https://github.com/gustavomhss/HuGR-Lean/pull/271) and
  [research PR #272](https://github.com/gustavomhss/HuGR-Lean/pull/272).

The commands below document the retained tooling. The completed live cohort must
not be repeated. Use the final report's **offline** replay instructions to
reproduce the accounting and decision from the preserved archive.

- [Protocol and frozen decision rule](PROTOCOL.md).
- [MIT provenance and exact reused paths](PROVENANCE.md).
- [Historical per-call audit and mechanism](historical/HISTORICAL-AUDIT.md).
- [Machine-readable historical accounting](historical/historical-audit.json).
- [Actual npm 0.10.2 identity bridge](historical/baseline-identity.json).

The historical sample is preserved: original **44,809 tokens**, published
equivalent Lean **66,587 tokens**, **48.60% more**, both 3/3 correct. Most of the
difference was repeated input context across an additional generation in each
Lean task. The displayed saving was only 280 bytes. The trace is consistent with
additional investigation of omitted passing-test identities; it does not prove
causation from three pairs. Original recovery is useful, normal behavior.

## Freeze and prepare without inference

Build and install the selected product candidate in its isolated worktree. Copy
the exact tested archive to `packages/candidate.tgz`; the actual published npm
archive is `packages/published.tgz`. Both remain pinned by SHA-256. Then run from
the research checkout, replacing the absolute installed-package paths and the
candidate SHA with the qualified source:

```sh
node scripts/tap-token-economics/prepare.mjs \
  --mode freeze --source "$PWD" \
  --published /absolute/published/node_modules/hugr-lean \
  --candidate /absolute/candidate/node_modules/hugr-lean \
  --published-archive docs/evidence/tap-token-economics/packages/published.tgz \
  --candidate-archive docs/evidence/tap-token-economics/packages/candidate.tgz \
  --candidate-source QUALIFIED_40_CHARACTER_SOURCE_SHA \
  --freeze-file docs/evidence/tap-token-economics/freeze.json \
  --reviewed-file docs/evidence/tap-token-economics/reviewed-cases.json \
  --output /absolute/fresh-local-preparation
```

`--mode freeze` refuses to overwrite existing freeze files and is forbidden in
CI. Review and commit `freeze.json`, `reviewed-cases.json`, archives, protocol and
harness before the single live trigger. `--mode verify` uses the same arguments
without `--candidate-source`; it checks every frozen field, permitting only a
fresh opaque RawStore ID. It makes zero model calls.

The original context/question/rubric is fixed. The request templates in the
preparation prove A/C byte identity. `run.py --check-only` additionally verifies
installed distribution files, archive hashes, expiry, system/tool settings and
the complete freeze before exposing any provider credential.

```sh
PYTHONDONTWRITEBYTECODE=1 python3 scripts/tap-token-economics/test_protocol.py
```

Those tests use synthetic responses only. They verify first-final stopping even
for incorrect/truncated replies, provider failure retention, task fanout bounds,
conversation/receipt/recovery mutations and the decision rule.

## Reproduce historical arithmetic offline

Fetch the historical objects if absent, then materialize the pinned archive:

```sh
git fetch origin refs/pull/262/head
git show 20f1208968cfc09f96b6bf7db2b072ff1b1cf26d:docs/evidence/model-utility-residual/ci-49034517783-1.zip > /tmp/tap-historical-ci.zip
python3 scripts/tap-token-economics/audit_historical.py \
  --archive /tmp/tap-historical-ci.zip \
  --npm docs/evidence/tap-token-economics/packages/published.tgz \
  --repo "$PWD" --output /absolute/fresh-historical-audit
```

This reads JSON, ZIP/tar members and Git objects only. It checks request/response
and recall hashes, raw source ranges, generation uniqueness, model/provider/cost,
every turn and package identities. It does not call a model or execute the old
package.

## Reconcile the new retained collection offline

Extract the immutable CI artifact to a new directory. Keep its `prepared` and
`execution` directories together. The package archives are inside `prepared`.

```sh
python3 scripts/tap-token-economics/reconcile.py \
  --prepared /absolute/collection/prepared \
  --execution /absolute/collection/execution \
  --output /absolute/fresh-reconciliation
```

This produces `summary.json`, `blind-review.json` and a separate `blind-key.json`.
Give each independent semantic reviewer **only** `blind-review.json`. Each review
must bind its SHA-256 and contain `answers` with `blindId`, `verdict`
(`PASS`, `FAIL` or `INCOMPLETE`) and `reason`. Preserve both reviews before joining.
Any disagreement requires `adjudication.json` containing exactly its resolutions,
each with `blindId`, `verdict` and `reason`.

```sh
python3 scripts/tap-token-economics/finalize.py \
  --reconciled /absolute/fresh-reconciliation \
  --review-a /absolute/review-a.json --review-b /absolute/review-b.json \
  --adjudication /absolute/adjudication.json --output /absolute/new-results.json
```

The finalizer reports every planned slot and all attempted consumption. It can
also run without reviews to record a blocked/incomplete collection, which remains
inconclusive. An incomplete control or an incorrect candidate cannot be promoted
by favorable token counts. If C is byte-identical to A, the result describes an
avoided transformation and actual totals, never compression savings from model
variance. No retry, merge, release, npm publication or website update follows
automatically.
