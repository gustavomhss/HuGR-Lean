# Research reuse and changes

All reused files come from the same MIT-licensed HuGR-Lean repository. The
historical evidence and golden answers are read as immutable source material;
none of them is overwritten.

| New path under `scripts/tap-token-economics/` | Pinned source | Changes |
| --- | --- | --- |
| `transport-248.py` | `scripts/model-utility-residual/transport-248.py` at `20f1208968cfc09f96b6bf7db2b072ff1b1cf26d`; originally `scripts/model-utility-080/run-muse-r2.py` at `fc19ab2459ccaf0d40ac6f663a9174f25298563b` | None. SHA-256 `c6abda864245a5de1dc1ca76cfd32a92a140d1fc07d50ff6ad2f6691aa1507b5`; trailing blank line preserved. Only request/usage/deadline functions are loaded. Legacy `main` is never run. |
| `oracle.mjs` | `scripts/model-utility-residual/prepare-tap.mjs` at `20f1208968cfc09f96b6bf7db2b072ff1b1cf26d` | Raw oracle function copied unchanged; exported from its own module. |
| `task.json` | Same commit's `docs/evidence/model-utility-residual/reviewed-cases.json`, TAP entry | Context, question, ID, family, surface and source selected unchanged. No summaries or golden answers used to derive the oracle. |
| `policy.json` | Same commit's `prepare.mjs`, `run.py`, `PROTOCOL.md`; new briefing at `11915286f30f4043f609a5238d962a17cd5568c2` | Preserved system/tool/provider policy and global budgets. One TAP task, three arms, ABC/BCA/CAB and maximum 27 calls. New decision rule copied into explicit fields. |
| `prepare.mjs` | Same commit's `prepare.mjs` and `prepare-tap.mjs` | Exact installed npm/candidate archives, unchanged-candidate path, common benchmark access, archive/distribution/harness freeze, both CLIs' recovery preflight. |
| `run.py` | Same commit's `scripts/model-utility-residual/run.py` | Three arms/one case, both installed CLIs, exact package/freeze binding, CI-only attempt 1, request-window receipts. Preserved first-final stopping, optional recall and no retry. |
| `reconcile.py` | Same commit's `scripts/model-utility-residual/reconcile.py` | Nine slots, three arms, recall kinds, timing checks, original-source recovery checks and binding to both archives. |
| `finalize.py` | Same commit's `scripts/model-utility-residual/finalize.py` | Three arms, incomplete attempts retained, medians, explicit new decision rule and no savings claim for identity controls. |
| `audit_inputs.py`, `test_protocol.py`, `audit_historical.py` | New code for this campaign; provider/receipt schema from the pinned sources above | Independent offline archive/source checks, synthetic protocol probes, full historical receipt arithmetic. No live inference. |

The new workflow follows
`.github/workflows/model-utility-residual.yml` at the same historical commit:
Ubuntu 24.04, Node 22.17.1, credentials only at the inference step, one-shot
creation/attempt gate and always-upload retention. It installs the reviewed
archives instead of rebuilding a nominal source version.

## Exact candidate archive

Candidate source is `2ac7108cf94bd1f1c394aa0100e6a793a398954f`, archive SHA-256
`c905bedd60022c7777a23edcb2a4a4b9fbb51383e5122789ab5fb4b1339167dd`,
478,653 bytes. The source/pack receipt is
[`packages/candidate-provenance.json`](packages/candidate-provenance.json).
It was built with Node 24.24.0/npm 11.21.3 and qualified as an installed packed
consumer before this freeze. The model workflow uses Node 22.17.1 and installs
these exact archive bytes; it does not rebuild the candidate.

Against the 438,561-byte published archive, the candidate has 30 additional
fixture README/LICENSE files from npm's packaging behavior. The 20 core/raw
JavaScript file inventory is identical; only `dist/core/summarize.js` differs in
content. Whole-package identity is not claimed, and extra documentation is not a
runtime change. Research harness files are absent from both package archives.

The original 45-request six-presentation archive remains pinned at
`docs/evidence/model-utility-residual/ci-49034517783-1.zip` in
`20f1208968cfc09f96b6bf7db2b072ff1b1cf26d`, SHA-256
`ef1ee65b70a3bdeee6713a54f0f96ec5099a127712e5c7932034a4b0a552c789`.
The new historical audit reads its 15 TAP requests and 11 TAP recall outputs;
it does not execute any historical package or research code.
