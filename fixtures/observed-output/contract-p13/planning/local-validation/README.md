# Local component checks before P13 admission

These receipts are original local component checks performed while assembling the
prospective P13 source. They are not native-client qualification, a provider run,
an admission, or evidence of a scientific pass. The final published source and its
exact Linux CI must be verified separately.

`launcher/validation.json` retains the launcher/bootstrap tests and the mutation
that removed only the branch-creation gate. The mutated test failed; the source
was restored byte for byte and the tests passed. `launcher/index.json` binds every
copied log. Log suffixes changed from `.log` to `.txt`; their bytes did not change.
The original record applies to the component source before the integrated CI step
received an explicit 384 MiB Node heap bound. That later workflow revision is
covered by final-source validation and CI, not by a rewritten local receipt.

`gateway/validation.json` retains the loopback HTTP boundary tests, the mutation
that removed only the NVIDIA provider check, its expected failing result, exact
restoration and the subsequent passing suite. It also contains the serial
typecheck and structure results. No real key or external model was used.

`driver/report.json` and `driver/source-hashes.json` bind the final local driver
tests and 70 unchanged historical source pins. The mutation removed propagation
of a finalization failure; the negative test rejected it. The original source was
restored exactly and all 11 focused tests passed. The driver tests cover complete
and stopped ledgers, including a missing gateway, zero dispatch, partial known
usage and terminal transport failure after all 32 observations.

Two earlier local checks ended with exit code 137: the launcher's unbounded
structure check and the gateway's parallel typecheck. Their causes were not
established. They are not counted as successful checks or labeled as OOM. The
subsequent bounded/serial checks are distinct observations, retained alongside
the failures rather than replacing them.

Component file hashes in each receipt identify its scope. These files do not
claim that the final integration commit existed at the time of the component
tests. None of these local tests consumed a P13 real-provider position.
