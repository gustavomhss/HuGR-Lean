# Independent contextual v2 accounting audit

Prepared against product and executor commit
`bcf4b1f55cac321d2fc1f5cb48f9eea242947b3b`, collection run `48913354610`.
The auditor is an expanded standard-library implementation of the earlier
contextual raw accountant. It imports only its own `audit_inputs.py` helper;
it does not import or invoke the frozen harness, run the model, rebuild the
product, or modify the retained evidence.

## Current status

`readiness.json` records **PREPARED_NO_RUN**: 705 source/history assertions,
nine pinned source tasks and 163 unique generation IDs recovered directly from
four independently hash-pinned historical ZIPs. This is not a verdict on the
new collection. Only an actual complete CI artifact can produce `integrity.json`
with `status: PASS`.

## Checks

- Exact Git objects for the catalog, old five unchanged cases, source documents,
  evaluation scripts and reused transport modules.
- Original observations reconstructed independently from complete sources and
  the declared whole-step selection; prepared text and rubric hashes checked.
- Archived package bytes against its frozen hash, every distribution member
  against the manifest generated from the installed CI package, distribution
  hash and package manifest against the frozen source. No package rebuild is
  used as a substitute for the measured tarball.
- Raw request/response hashes, unique generation IDs, fixed provider parameters,
  input plus output and subset accounting, and independent agreement with task
  and collection totals.
- Exactly 54 scheduled tasks, first-final stopping, no answer retries, actual
  tool-result streams as the only conversation continuations, and no orphan
  calls. Full/ranged recovered bytes and find-range text are checked against
  retained originals. The frozen reconciler separately owns exhaustive CLI
  option validation and finder budget semantics.
- No new ID overlaps any of the 163 historical generations. The historical
  ledger is independently reconstructed, including the interrupted attempt once.

## Run

Preparation only:

```sh
python3 -B audit.py --repo /absolute/path/to/repository \
  --output /absolute/path/to/audit-output --source-only
```

Actual artifact, after obtaining its digest independently from GitHub:

```sh
python3 -B audit.py --repo /absolute/path/to/repository \
  --output /absolute/path/to/audit-output \
  --artifact /absolute/path/to/run-48913354610.zip \
  --artifact-sha256 SHA256_FROM_GITHUB \
  --run-id 48913354610
```

## Blinding and outputs

Standard output and `integrity.json` contain only integrity, counts and source
identity. **Do not open `private-accounting.json` until both blind reviews have
been sealed.** That file contains per-generation and per-task costs and arm
identities; it contains no semantic grades. `private-errors.json` is reserved
for the accountant if an integrity problem needs investigation.

`historical-ids.json` records only earlier collections. `package-audit.json`
contains package identity and file counts. A successful accounting audit does
not approve answer quality, the 70% compression target or general economics.
