# Second P13 qualification: retained installation-provenance failure

GitHub Actions run `47734866251`, attempt 1, tested source
`750289175ab6dbd6218ef8f1bde46566575e0458` and failed before reserving the fixture
output or launching its gateway or OpenCode. The original artifact ZIP, complete
job log (`job.zip`, member `job.txt`) and retrieved Actions records are retained
without changing their content. `verification.json` binds these bytes and the
independently checked upload inventory.

The current-network correction passed its gate. The subsequent dependency check
incorrectly supplied the **historical** installation receipt from the frozen
bundle to `validateNativeDependencySource()` together with the **current** CI
installation's validation. The unchanged strict helper rejected the mismatch:

- Historical directory: `/tmp/l99-native-dependency-installer-source-20261206-r2`.
- Current directory: `/tmp/louis100-p13-dependencies-47734866251-1`.

The actual current installation report is retained inside the ZIP at
`ci/native-dependency-installation/report.json`. It must be passed and validated
as a separate current observation. The historical receipt and bundle remain
byte-identical; their path or timestamps must not be edited to resemble a new
installation. Directory equality, dependency specification, installer-source
hashes, package contents and temporal validation remain requirements.

This failed preparation does not qualify the source or attempt the real campaign.
The launcher records no credential transport, timeout, forced kill or relaunch;
live admission and execution were skipped. The later missing-qualification error
is a consequence of the earlier stop. No native model workflow or real-provider
inference started, and historical unknown usage remains unknown.

The prospective correction must preserve the current installation report and its
association with the actual validated root in both execution and retained-evidence
verification. It requires a new published source, exact-source synthetic CI and
independent reviews before real admission. Both failed qualification attempts
remain in the record.
