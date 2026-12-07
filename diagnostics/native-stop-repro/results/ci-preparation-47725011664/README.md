# CI preparation stopped before the native fixture

[Run 47725011664, attempt 1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47725011664)
tested candidate `2c135bfdb4f8f9ac19f48f37b9052c692f495ad8`, tree
`03f6362ad15175495bf6cd3fa78f4f000a2d1d8a`. Candidate identity, structure,
typecheck, 15 TypeScript process/lifecycle tests, three Python runtime guard tests,
build, and runtime/dependency/input verification passed.

The fixture step failed with the exact error:

```text
unshare: write failed /proc/self/uid_map: Operation not permitted
```

The only fixture receipts were `launch-intent.json` and
`runtime-preparation.json`. The controller, OpenCode, SDK request and outer
supervisor had not started. The independent result gate rejected the missing
`report.json`. This is a preparation failure, not a completed local qualification;
there were zero fixture model requests or real-provider calls in this attempt.
The observed error does not identify which host policy denied the mapping.

`artifact.zip` is the original 26-member GitHub artifact, retained byte for byte:
22,029 bytes; SHA-256
`5ded3a09de67c6d4704048d68e520f6f9a29fb49f049d642446e9bb3ecd37851`.
`manifest.json` records every member's length/hash and the retrieved GitHub job
and artifact metadata. The archive includes the upload exclusion manifest and
all retained logs; no artifact member was edited.

A later candidate may explicitly qualify a different network isolation
bootstrap. That is a prospective source change: it does not relabel this failure,
relax fixture acceptance, alter host security policy, or resume P12.
