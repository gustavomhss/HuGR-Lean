# Invoice repair task — offline fixture

This is the next bounded fixture for the [TAP noise editor pilot](NOISE-EDITOR-TAP-PILOT.md). It does not change the published runtime or the existing reducer.

A small synthetic billing module contains a genuine, repairable boundary defect. The public suite contains 997 distinct non-boundary amounts and three threshold cases. A separate acceptance suite checks exact tier boundaries, neighboring values, rounding and invalid input. The defect and reference repair are fixed before any agent evaluation. The public task is to investigate the failure, change only the implementation, and verify the result with the actual test suite.

The offline runner executes the checked-in source and one fixed reference repair through native Node TAP, captures both stdout and stderr, checks exit codes and counts, verifies that tests were not altered, and compares the public-suite presentations with exact raw readback. Both the original and the reference must satisfy their predeclared outcomes. No external inference, model-written code execution, new live task harness or provider usage is included in this commit.

The eventual same-task comparison must measure successful source repair and actual test verification in addition to total model tokens, and must allow ordinary original-output inspection. This is one generated project, not a representative production sample. The reference repair is authored by the benchmark developer, not a model answer. This preparation does not establish agent utility or promotion readiness.

Run: npm ci; npm run build; node scripts/noise-editor/repair-offline.mjs NEW_OUTPUT_DIRECTORY.
