# Protocol 7 tooling review and destructive regressions

This directory retains offline tests and agent review for entrypoint SHA-256
`c31e05847994a95a87e7449afd0e20c33e7e9f4a911d76aa4d0246f225e48644`,
authored in commit `5ae4bed771ab9a61afc5bf5ae542b9a3e7edf384`.
No OpenCode, provider or model ran in these tests. The original three protocol 6
observer/accounting modules remain byte-identical.

`mutation-receipt.json` and its four logs are original copies from the author's
isolated scratch mutation run. Six tests passed before and after. Removing the
qualified-manifest pin accepted an unqualified build and failed the regression;
removing the structural stop allowed known-cost invalid observation to continue
and also failed. Restoration was byte-exact. Do not trim TAP diagnostics.

`reviews/lamport-entry-findings.json` and `lamport-entry-before-fixes.mjs` preserve
the earlier diagnostic finding and source snapshot; that snapshot is never an
executable campaign entry. `lamport-entry-closure.json` records the independent
closure of both findings against the final entry and protocol SHA-256
`9bb4ef909a159ab96b9821ff58e67c8d447ec8e4f35a23e0b422359fe7a65f2f`.
The earlier source/method review is also retained separately. Its original method
hash predates the explicitly documented conservative stopping clarification.

The final bundle reviews accompany these records. Source, fixture and tooling
approval do not assign a semantic grade or override the first-round utility HOLD.
