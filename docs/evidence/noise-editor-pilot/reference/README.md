# Known reference material — exclude from any agent input

This directory is for offline feasibility verification and evidence review. It is not part of `task-input.tar.gz`.

`historical-fix.patch` is exactly the production-file diff from `624da70d48e601b9e602790db987ecf7e57284d3` to `5364aa31ce0e8c52f0d0954b01f58408fc327458`, restricted to `src/profiles/json-references.ts`. The green source file matches that later commit byte-for-byte. No other production source was changed.

The five acceptance test bodies and helper originate in the latter commit's `tests/json-references.test.ts` and `tests/json-reference-proof.ts`, under the repository's MIT license. Source hashes and the selection/modification record are in `../preparation.json`. The input overlay contains the executable tests but no corrective commit identifier, known patch or corrective function.

`disabled-route.patch` is a deliberately incorrect negative control applied temporarily to the green copy. It inserts an unconditional `return undefined`; the positive controls reject it. The source was restored before typecheck/build and its hash was checked.

`source-and-build-identity.json` retains the before/after source inventory identities and built-file identities. It is evidence of the local source/build exercise, not proof of installed native-host activation or inference.
