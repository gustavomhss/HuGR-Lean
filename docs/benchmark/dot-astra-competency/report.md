# Native Dot Astra coding competency proof R01 (PR #323)

**Partial repair, not a full externally verified fix.** One native Dot Astra solver edited the actual source and passed 9/9 public tests. It passed 15/17 independent hidden/regression tests, up from 8/17 at baseline; the reference passes all 17. No scored arms. No new OpenRouter/third-party model, Codex CLI or API inference. GitHub Actions only executed deterministic tests, artifact replay and checksums.

## Design and result

The owner requested native Dot explicitly. One fresh `gpt-6.2-astra` native agent with requested high reasoning and `fork_turns=none` received an opaque bug and controlled broker actions, no previous conversation or hidden oracle material from the broker. The agent never received the real repository URL, commit IDs, historical patch or independent hidden test output. The genuine historical [Orchestra #2060](https://github.com/gustavomhss/hugr-orchestra/pull/2060) remains unchanged; this case was never started in #315. Base `28862868f160dfd9c077a0cd2cb0db4b1873c146`, fixed reference `c51905f036a3f3857d10fb8b71a55b2daa1acd15`, source-only scope `modules/atlas/harness/gates/genesis_prepare.py`. The native solver's three exact preimage replacements are applied by the broker only to a separate candidate; not the original source. Deterministic test runner evaluates that candidate in a pristine Git archive without live model credentials.

| Result | Public tests | Hidden/regression tests |
| --- | ---: | ---: |
| Frozen baseline | 8/9 | 8/17 |
| Source-only historical reference | 9/9 | 17/17 |
| Native Dot Astra candidate | 9/9 | 15/17 |
| Independent candidate replay | 9/9 | 15/17 |

[Offline qualification](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52001813026); [actual solver candidate public test](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52002696072); [external hidden grade after solver finished](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52002899394); [independent exact artifact audit and pristine regrade](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52003209687). Candidate SHA-256 `31517f0dfafc5ffae2d5b755fca3df1e974deda2aa47efefeae96377767b04c4`, patch hash `d30acd64b7753319adf83d8443639d5d0ad839c9a59bc21b801c2222a47b0338`, same in public and external grader. Public reproduced with exit 0; hidden grading exits 1. GitHub workflow success denotes the test instrument completed and does **not** mean the candidate passed.

## Why two hidden errors remained

The candidate correctly identifies documentary deletion, requires a regular baseline blob, validates literal path/commit and target absence, preserves the live refresh branch, and rejects deletion for runtime-bound references. Both observed hidden errors come from the same missing-Git-evidence test, also inherited by its literal-path variant. The independent replay reports `ValueError: missing Git deletion evidence removed.yml`. The hidden contract deliberately requires the original `subprocess.CalledProcessError` to propagate when Git evidence is unavailable. The candidate catches that exception and changes its type to ValueError. It did reject the missing evidence; no unjustified acceptance of deletion is shown by these errors. However, preserving the distinction/error contract is part of the test-verified task, so these are real failures, not tests to discard. The exact same candidate was replayed unchanged. No hidden feedback was returned, no solver reopened, no repair by the broker, and no reroll.

## Broker and measurement scope

One native Dot solver, six read requests (one repeated due to a delivery fault), three applied edits, one ordinary public-test request, one finish. No reviewer on R01. Elapsed 429.436 seconds from preregistered start to solver finish, including native turn sampling, broker interaction, manual transfer and GitHub public-test wait; original public runner command 4.170s including execution enclosure. This is elapsed workflow time, **not pure model/provider latency**. See [broker-ledger.json](results/broker-ledger.json) and [metrics.json](results/metrics.json). Initial prompt recorded 2,450 bytes. The broker reconstructs 33,810 UTF-8 bytes of outgoing action-result messages including a truncated transfer, its correction and supplemental correction. It does not independently observe the native provider ingress, tokenization, accumulated/replayed context, cached input, reasoning/output or subscription usage charges. Total actual model tokens, monetary charge, and actual per-turn latency are unavailable and are null, not zero. There are two malformed response suffixes with otherwise unambiguous single JSON broker actions, recorded rather than silently ignored.

Manual relay of one supporting read was truncated/corrupted and the same solver requested it again; a copied digest typo was corrected in an additional message. The broker records the delivery fault and corrections, not an invented byte-exact ingress proof. File source identities/frozen test fixture and patch are independently verified; actual native thread delivery is not independently readable in this interface. The native solver was instructed to use no tools except the broker's text protocol, but this native Dot runtime does not expose a capability filter or complete independently auditable tool trace for the subagent. We cannot prove that all possible uninstrumented native tool access or prior model knowledge was excluded. These caveats make R01 a meaningful **competency proof**, not a causal four-arm comparison. No Lean or RTK context-layer conclusion, no product claim.

## Evidence and next step

Original ZIPs independently inspected and hashed:

| Artifact | ID | ZIP SHA-256 | Expiry |
| --- | ---: | --- | --- |
| dot-astra-offline-52001813026 | 17932374115 | `489a364fd473e155298735ad0467c1d8d5f18593cf49d2973264c4af9d5068a6` | 2027-03-26T20:08:07Z |
| dot-astra-public-52002696072 | 17933069091 | `ba71353d0ebf0ec2b46773875c25f610c0e45cc674c8906490f0abffaf58eeea` | 2027-03-26T20:15:25Z |
| dot-astra-grade-52002899394 | 17933346917 | `6357eaa4f615eb826eaf70cdfa8bca8b86be2da2f1ad5f73380c84156a1d8c33` | 2027-03-26T20:17:07Z |

The committed [audit.json](results/audit.json), start, sanitized ledger, metrics and checksums persist in draft; ZIP re-verification depends on retention. The original native solver is sealed stopped and no raw private reasoning, personal credential, raw model transcript or hidden test source is included in the audit.

Recommended next independent native Dot competence pilot: a different untouched real defect, preferably a narrowly scoped typed board tool handoff contract, with a prospectively defined **second read-only native Astra review (Lucy role)** against the task/public source and candidate only before final handoff. Permit one bounded solver revision/public-test rerun after review, never feedback from hidden grade. This is an authorized improvement of the agent workflow, not a reroll or change to R01. Once a native workflow passes both public and independent hidden tests, define matched four-arm tasks with the same solver and reviewer protocol, explicit broker exposure and robust automated delivery checks, actual test-verified successes as denominator, all broker tool output bytes and elapsed time including failures. Until native token accounting and stronger access/delivery audit exist, compare those measured metrics only; no model-token cost-per-fix or claim of fully controlled equivalence.
