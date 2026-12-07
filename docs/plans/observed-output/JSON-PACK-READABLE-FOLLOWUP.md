# Prospective readable defaultFull comparison

## Status and hypothesis

This is a separately identified comparison of the **existing `defaultFull`
representation (`pack-7`)**, with all three codec features enabled. It changes
selection only. No codec, grammar, alias-generation algorithm, JSON cuts,
production profile, dependency or installed adapter is changed. Preparation and
owned loopback qualification perform no external model calls. No new semantic
acceptance or complete token saving is claimed by this prospectus.

The previous comparison motivated a specific readability hypothesis: factoring
an opaque payload JSON string can place a state in a partial fragment whose
shared suffix must be restored. The already qualified default mode opens
canonical payload JSON strings and leaves the relevant revision/state scalars
complete. This study tests that presentation prospectively; it does not revise,
replace or remove the previous campaign's retained HOLD result.

`openJsonStrings:true` is a guarded permission, not a universal opening promise.
The unchanged codec still checks canonical outer quoting, exact minified inner
JSON, UTF-8 roundtrip, supported structure and cumulative resource budgets.
Existing joins for other strings and warning arrays remain. The concrete
selected views below are frozen; no new abbreviations or cuts are introduced.

## Immutable baseline and sources

The closed baseline is `54b317de6e4137e100a25add570a3b53f364dd00`, tree
`d5eb40f91efc1447fae7ca11042091de7b163263`, with **4828 tracked file entries**.
Every baseline file and mode must remain unchanged, including the entire first
campaign. Production identities remain:

| Path | Git identity |
|---|---|
| `src` | `af7d9732e7d5cc8890c848cff57591f463bd7b37` |
| `package.json` | `6681e692f0b8a1a835b75890e7eed7e1ecf88154` |
| `package-lock.json` | `637909ed9795759f427a0587eab62de2ac72c554` |

The source executed by the first campaign was
`7c53ae0d4d6ae74faba9a646c2ab896208026cf8`. Its qualified views and unchanged
codec/oracle remain donors, not newly observed provider results. The offline
qualification archive (run `47829600819`, attempt 1) has SHA-256
`e76231d00709d1576e0f8dddd02f1daed5a6d928f197680bcdf3de7a7a289e49`.
Its manifest pins `benchmark/report.json` at
`ef0fd76164fe83e63b24c83c525d50b1107f051cd0e8e6979afa2ae0f9eeb9ff` and
`tokens.json` at
`7461ad40456b044925a48f1de7673556f6931928190613fc710eb4d9edcd1175`.
See [SOURCES.md](../../../fixtures/observed-output/json-pack-readable/SOURCES.md)
for MIT donor paths and adaptation records.

The workflow permits exactly ten new regular files: the new workflow, this
prospectus, the source record and separate pool archive, five `readable-*`
entry/helper files, and one focused test file. It rejects modifications or
removals of any baseline entry and rejects unrelated additions. The planner
pins the new sources, provenance assets and transitive local `.mjs` imports;
all pins must equal committed blobs at the selected HEAD.

## Frozen treatment

`defaultFull` means `openJsonStrings:true`, `factorStrings:true`, and
`shareEqualSlots:true`. The existing benchmark explicitly checks that calling
`encodeJsonPack(input)` is identical to `pack-7`. The new planner and selection
helper require the following complete result views, including their rules:

| Case | Bytes | Evidence tokens, local | SHA-256 of `result/pack-7.txt` |
|---|---:|---:|---|
| `case-1-versions` | 4044 | 1219 | `cb9c05b17d1ef8906ad14be30bee07f7247929f249589ddb70a9caba875207c5` |
| `case-2-partial-fanout` | 3146 | 874 | `cd33a8aa97fb820d49c7d624a4d47cf0375d213fa3d317fa48b194ed3a7535c1` |
| `case-3-unrelated-equal` | 3339 | 920 | `cba828ef70ebf34b099fea5764bd489541036a60930bc09c227182aa77d59be0` |
| `case-4-no-gain` | 2101 | 618 | `b358c4ce8db955b90c3986198d88c2d6317f81515170e5592a4c5d79c6f1197d` |

Paths are `views/p13-copy/<case>/result/pack-7.txt` relative to the benchmark.
All four selected views have an independent byte-exact lexical reconstruction.
The complete 12-case/eight-mode qualification retained 68 transformed views
with independent reconstruction and 28 byte-exact passthroughs; that is not a
claim of 96 independent decoding tests.

Only versions and unrelated-equal change from the smallest-byte selection.
Versions has complete nominal revision/state values in its records;
unrelated-equal has complete constant revision/state scalars in its opened
payload template. Partial-fanout and no-gain are byte-identical to the earlier
selected views and remain controls. The extra evidence is 39 and 29 tokens in
the changed cases, hence 136 additional input tokens per contract across two
trials. The mode is fixed before inference, without selecting on new answers.

| Contract, eight slots per arm | Native expected input | Pack expected input | Difference from previous Pack input |
|---|---:|---:|---:|
| current | 25106 | **11684** | +136 |
| explicit | 25986 | **12564** | +136 |

These are full-prompt local counts, including system/user framing, original call
display and complete result rules. The official tokenizer historically matched
32/32 inputs exactly (86928 local and provider-reported tokens), and the 16
predecessor inputs were reproduced. The new plan requires per-slot agreement
with that calibrated measurement and the fixed totals above. New provider
inputs, outputs, quality and complete savings remain unobserved until a
separately retained campaign has completed.

## Separate experiment identity

- Campaign: `JSON-PACK-20261207-readable-defaultfull-1`.
- Slots: `jpr1-<case>-<native|pack>-<current|explicit>-<1|2>`.
- Qualification branch: `codex/lean-json-pack-readable-20261207`.
- Dedicated live branch: `codex/lean-json-pack-readable-live-20261207`.
- Workflow: `.github/workflows/json-pack-readable.yml`.
- Output: `/tmp/lean-json-pack-readable-<run_id>-<run_attempt>`.
- Artifact: `json-pack-readable-<sha>-<run_id>-<run_attempt>`.

The internal directories remain `replay-plan`, `replay-qualification` and
`replay-live`, with the existing transport/report schemas. The campaign ID,
branch, output root, archive and later judgments are separate. Reusing the
schema does not permit consuming the old campaign as this experiment.

Exactly 32 planned positions preserve the original balanced order: four known
cases × two contracts × Native/Pack × two trials. All 16 Native bodies are the
original bodies byte for byte; they require **fresh responses**. All 16 Pack
bodies change only the tool-result text. The native call display, system and
user instructions, content-block shape, model, route, temperature, reasoning,
streaming and output cap remain unchanged. Restoring the Native result must
recover the complete paired Native request. No OpenCode execution, Kafka
producer execution or installed integration is claimed.

## Qualification and live guards

The workflow first verifies checkout/event/workflow/requested SHA equality,
commit ancestry, the 4828-file baseline and exact additions. It runs the same
focused baseline suite (128 prior checks), plus
`tests/observed-json-pack-readable.test.ts`, type/structure checks, the existing
five preservation mutations, all 12 captures/eight modes and official tokenizer
calibration. Those are required gates, not a claim that a new CI run has passed.

The planner requires the four hard-pinned `pack-7` views, all options true,
independent lexical preservation, unchanged Native bodies, full input counts
and balanced coverage. The new runner additionally binds each Pack slot's
variant, options, bytes and result hash to that benchmark; Native body hashes
and expected inputs are independently fixed in the selection helper. Wrong
campaign, selection, view, request or source identity fails before dispatch.
A different result is never substituted to keep the experiment running.

The owned qualifier preserves four scenarios: normal completes 32 positions;
unknown usage stops after position 2; duplicate identity stops after position 2;
invalid final-answer JSON still accounts for all 32 synthetic responses while
recording the structural failure separately. Synthetic counters cannot become
provider usage. All positions, including unattempted positions after STOP,
remain in the receipts.

Live requires the dedicated branch, a `push` with `created:true`, and
`run_attempt:1`, both in the identity step and in the two live-only conditions.
Manual dispatch and rerun cannot enable live. This is an observed creation-event
guard, not proof that a branch name has never existed; deleting/recreating a
branch or replacing a stopped run is outside this protocol.

Before the sole step receiving the API credential, a public endpoint GET checks
Nvidia identity and explicitly numeric zero prompt/completion pricing and zero
request pricing when that field is present, without a model request. The unchanged body requires only Nvidia, no provider
fallback, zero price ceilings, temperature zero, reasoning disabled and a 4096
token output cap. There are at most 32 local dispatch attempts, at most one per
slot, no retry, repair, availability inference, replacement or best-trial choice.

The unchanged gateway/SSE accounting retains upstream captures and separate
mirrors, binds usage to captured bytes, rejects conflicting identity/usage and
stops on input drift or other qualification failure. Known usage is retained;
unknown totals remain null. Source pins are rechecked at closure. Manifest and
artifact upload use `always()`, including failure evidence. Reported usage is
not independent billing or proof of hidden remote request counts.

## Evaluation fixed before inference

Keep the four original rubrics and all cases/trials. Each condition has eight
answers and 50 critical judgments. Two separately instructed semantic reviewers
receive a new administratively blinded public packet, without costs or condition
mapping. Preserve both sealed judgments and every disagreement; use explicit
adjudication for unresolved factual decisions. Seals do not prove independence,
and administrative blinding does not conceal all clues in the evidence itself.

For each contract, the common gate requires Pack 50/50 critical facts, no
unsupported factual extras, whole-answer correctness at least the **fresh**
Native count, complete reconciled usage and at least **40% reduction in total
input+output**. Native errors do not lower Pack's critical floor. The target is
at least 70%; 90% is an aspirational milestone, not an upper bound. Both contracts
must pass; an aggregate average cannot hide failure in one contract.

Report Native/Pack input, output and input+output separately. The denominator is
all eight fresh Native responses of the same contract. No old outputs, missing
response, unresolved dispute or unknown usage may be silently substituted,
dropped, converted to zero or used to shrink a denominator.

`contractCompliant` by condition and `strictContractAcceptance` remain separate
from the common gate. Common acceptance does not authorize an installed promotion
if the explicit contract fails. Structural JSON validity is not semantic quality.
The campaign-specific `readable-reconcile.py` preserves the old reconciliation
rules but accepts only the new campaign ID; it does not rewrite prior analysis.
These are four known development cases, not 32 independent cases or a holdout.
All installed/native-host/producer/activation scope flags remain false and
semantic/complete-saving decisions remain null until independently established.

## Separate retained pool diagnostic

`fixtures/observed-output/json-pack-readable/pool-probe.zip` is an independent
offline diagnostic, not part of the defaultFull treatment or a CI-executed step.
It showed **no P13 gain**. Its pool reversor has the same author as its encoder;
the pool is not independently qualified and is not activated. Keeping its notes,
source, reports and views does not change any body, codec, campaign or selection
policy above.
