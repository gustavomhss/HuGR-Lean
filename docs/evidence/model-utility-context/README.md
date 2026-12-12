# Contextual work evidence

This directory preserves the corrected, context-rich five-task evaluation of
the unchanged candidate `215750db5e37893fa8c94079f6ced98116991acc`.
The evaluation was frozen at `6baa23286c1258851683db2bd8f802c68173e931` and
collected in [CI run 48902250965](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48902250965).

**Both blinded reviewers approved 30/30 first final answers. Complete-task totals
were 118,766 native and 128,257 Lean: +7.99% for this basket.** Two JSON decisions
and the shell replay used fewer tokens; the large code read used more; the small
read is an identical control. All numbers and limitations are in the
[results report](../../benchmark/MODEL-UTILITY-CONTEXT-RESULTS.md).

## Files

- [raw/index.json](raw/index.json): GitHub run, artifact, package and log provenance.
- [raw/run-48902250965.zip](raw/run-48902250965.zip): complete original artifact,
  1,443,273 bytes, SHA-256 `17c8880578e9082c98d4e55b0fdcec6c849ec8a6d7b3a70e5e9a52fc5134a0b8`.
  It includes the exact package, source/rendered cases, genuine recovery records,
  plan, request/response bytes, every CLI stream and CI result.
- [raw/job-150396011027.log](raw/job-150396011027.log): decoded GitHub job log,
  preserved byte for byte in UTF-8. Its hash is in the index.
- [collection/](collection/): six unmodified CI outputs. Their quality fields
  remain pending because CI did not judge answer semantics.
- [review/quality.json](review/quality.json): the two fixed blind reviews joined
  to the arm map afterward. The review-seal records the state at sealing;
  its `mappingReadAfterSeal:false` field was not rewritten after unblinding.
- [analysis/results.json](analysis/results.json): quality plus all paired and
  aggregate token totals, observations and historical consumption.
- [analysis/recovery-traces.json](analysis/recovery-traces.json): first-repeat
  read and shell call sequences, without quoting model reasoning text.
- [independent/](independent/): separate raw-usage audit, frozen-reconciler
  reproduction, historical ID comparison and whole-observation token proxy.

## Local reproduction without provider calls

Extract the archive into an empty directory and keep its member bytes intact.
Use this evidence checkout, whose runner, preparer, catalog and reconciler
remain byte-identical to the frozen evaluation commit
`6baa23286c1258851683db2bd8f802c68173e931`. Also provide the immutable audit
checkout `fc19ab2459ccaf0d40ac6f663a9174f25298563b`. From this checkout, run:

```bash
python3 scripts/model-utility-context/reconcile.py \
  --audit-root /absolute/path/to/audit \
  --cases /absolute/path/to/extracted/fixtures/cases.json \
  --execution /absolute/path/to/extracted/execution \
  --output /absolute/path/to/new-recount
```

The reader uses retained CLI outputs and raw responses; it does not invoke Muse,
repeat old answers, reset a RawStore expiry, or need an API key. The four outputs
without execution paths should match exactly. Only the absolute execution-root
prefix may differ in `calls.json` and `tasks.json`; see
[independent/reconciliation.json](independent/reconciliation.json).

The separate completed-run usage audit imports no harness code:

```bash
python3 docs/evidence/model-utility-context/independent/audit.py \
  /absolute/path/to/extracted /absolute/path/to/new-audit.json
```

Its optional prior-folder comparison covers prior extracted collections present
beside the input directory. The complete comparison against all three pinned
historical ZIPs is separately retained in
[independent/historical-ids.json](independent/historical-ids.json).

For the declared observation proxy, install `@dqbd/tiktoken@1.0.22` into a separate
dependency prefix, then use:

```bash
node docs/evidence/model-utility-context/independent/observation-tokens.mjs \
  /absolute/path/to/extracted/fixtures/cases.json \
  /absolute/path/to/dependency-prefix /absolute/path/to/new-observation-tokens.json
```

The probe includes every complete observation and product receipt; it does not
remove low-reduction controls. Actual provider usage is authoritative for total
task cost. This evidence is a contextual replay over real retained inputs,
including curated historical JSON and declared read wrappers. It does not add
native-delivery, full-session, current-artifact-availability or general-release
claims.
