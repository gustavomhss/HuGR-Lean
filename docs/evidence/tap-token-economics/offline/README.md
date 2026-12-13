# Offline qualification before inference

`package-provenance.json`, `installed-smoke.json` and `qualification.json`
are the retained receipts for the exact candidate archive from source
`2ac7108cf94bd1f1c394aa0100e6a793a398954f`. The installed smoke and 23-case
qualification against the real published npm archive passed. Full product CI
evidence is retained separately when the Linux workflow finishes.

The two earlier unsuccessful **qualification harness preflights** remain under
`negative-preflights/`. The first made an incorrect assumption that the direct
core rendering and the installed consumer profile had the same presentation;
the second referenced the baseline path before the package had been extracted.
They made zero model calls and did not change the product candidate. Their
receipts are preserved without rewriting their errors. The subsequent corrected
preflight and the qualified source/archive above are the applicable evidence.

`tap-harness-typecheck.log` and `tap-harness-structure.log` record the research
checkout checks. Structure warnings describe existing large repository files;
the check completed successfully. Protocol mutation/stopping probes are in
`../protocol-tests.log`, and their aggregate receipt is `../PREFLIGHT.json`.
