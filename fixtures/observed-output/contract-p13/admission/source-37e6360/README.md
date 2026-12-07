# P13 exact-source qualification and prospective admission

Qualified source: `37e636076609d6274d9b4edcfa7e4b56fd7197af`.
Source tree: `6512e09f7bc4faaaab1b5f7e60f7b5bdb58a7e89`.
Production source tree remains `af7d9732e7d5cc8890c848cff57591f463bd7b37`.

GitHub Actions run `47736516807`, attempt 1, job `146357719898`, succeeded.
Its 64 JS/TS tests and 27 Python tests passed. Two native synthetic controls
exercised the actual P13 driver, gateway, observation and cleanup: the current and
explicit systems each produced the fixed synthetic answer and 42 input / 7 output
synthetic tokens. These are fixture observations, not real-model performance or
billing evidence. The fixture recorded two loopback forwarding attempts and zero
real-provider inference requests.

`ci-artifact.zip` is the original 254,076-byte GitHub artifact, SHA-256
`3dd3e052ac5b782dc6257f43e1ca0909a6ca90840ed6a094d9ad0313b2c60e83`.
The job log is preserved in `ci-job.zip`, member `job.txt`, without editing its
bytes. The retrieved Actions run, job and artifact records are adjacent.

`qualification/` contains the original 108 fixture files, including
`qualification.json` and its 107 declared artifacts. The qualification hash is
`ece68d25c49303ff0d86f0d1e9451301e854f26bc3907314fe09cad31d241374`.
Raw SSE and response-body files retain their exact framing, including final empty
lines, as byte data. Other receipts remain ordinary reviewable JSON/text.

The current installation report in the fixture is byte-identical to the report
produced by this CI's installer. Its hash is
`72df890bb7caaf26f47ea3199663161146e4dab009fd7ae81801e178387e01bf`.
Both the current-process network evidence and current installation binding are
recomputed during retained-evidence verification. The two previous failed
qualifications are preserved separately under `preparation/`.

`authorization.json` and `campaign.json` are byte-identical copies of the original
prospective records. Actual independent method receipts must bind this exact
source, qualification, authorization, campaign, policy and output directory.
The prospective admission and execution-plan records are finalized only after
those reviews. They authorize the separate single live branch creation; no result
from this synthetic qualification is imported as a real campaign observation.
