# Readable JSON packing: qualified source, incomplete model comparison

## Decision

**HOLD — the new comparison is incomplete.** The exact-source Linux
qualification passed, but the upstream service returned a timeout error on the
first Native request. No Pack request was attempted, no final answer was
recorded and no provider usage receipt was qualified. Semantic acceptance and
complete-workflow savings therefore remain **unknown**. Production activation
remains **false**.

The user requirement remains a minimum **40% reduction in complete workflow
input plus actual output**, with **70–90% as the target**, while preserving
integrity. Neither the earlier failed comparison nor this incomplete comparison
establishes that requirement. The existing first-round evidence and its HOLD
decision are preserved byte for byte.

The frozen prospectus is [JSON-PACK-READABLE-FOLLOWUP.md](JSON-PACK-READABLE-FOLLOWUP.md).
It describes the plan selected before execution; this document records the
subsequent observations. All evidence below is under
[`fixtures/observed-output/json-pack-readable/results-20261207`](../../../fixtures/observed-output/json-pack-readable/results-20261207).

## What changed and what was qualified

The treatment selects the already-existing `defaultFull` / `pack-7` view, with
all three codec options enabled. It opens supported canonical embedded JSON
and keeps the relevant revision/state scalars complete. Only the versions and
unrelated-equal case views change from the first campaign; the partial-fanout
and no-gain views remain byte-identical controls. No codec algorithm, producer
argument, production adapter, dependency or default registry was changed.

The runtime guard binds the four qualified views, all sixteen distinct full
Native/Pack request bodies, their input counts and the campaign identity. The
32 positions remain balanced across four known development cases, two
contracts, two representations and two trials. Native requests are unchanged;
Pack changes only the completed-result text. Exact-source and body checks
precede credential lookup and dispatch.

| Qualification evidence | Observed result |
|---|---|
| Linux run / job | `47845550269` / `146720265457`, success |
| Focused tests | **140 passed; 0 failed, cancelled or skipped** |
| Preservation mutations | Five rejected; baseline and restored suite both 27/27 |
| Frozen corpus | 12 original captures, all eight fixed modes, all controls retained |
| Result representations | 68 independently reconstructed transformations, 28 byte-exact passthroughs |
| Official tokenizer calibration | 32/32 historical inputs, 86,928 tokens; 16 predecessor inputs reproduced |
| Complete request bodies | 32 checked against the plan and independent body derivation |
| Owned loopbacks | Normal 32; unknown usage STOP at 2; duplicate identity STOP at 2; invalid final JSON retains all 32 and its structural failure |
| Artifact manifest / source pins | 606 files / 170 committed source pins verified |
| Delivered baseline | All 4,828 files, blobs and modes preserved |

The independent audit also compared all 168 retained native/current/Pack views
to the immutable earlier qualification. The 68/28 distinction above applies to
the 96 Pack result variants; passthroughs are not decoder tests. Loopback
counters are synthetic and do not establish model quality or provider usage.

The fresh campaign expected these **locally measured full inputs**:

| Contract, eight positions per arm | Native | Pack defaultFull |
|---|---:|---:|
| current | 25,106 | 11,684 |
| explicit | 25,986 | 12,564 |

These are input counts only. The additional 136 Pack tokens per contract
relative to the first campaign buy the selected complete-value presentation;
they are not a measured improvement in comprehension or complete cost.

## What the service returned

Live run **`47846864229`**, job **`146724840039`**, attempt 1, used the exact
qualified source and byte-identical plan. Public NVIDIA routing and zero-price
parameter checks passed before dispatch. The dedicated live branch was created
once; no retry, repair, replacement or additional availability inference was
performed.

The first request started at **2026-12-07 14:52:19.147 UTC** and its row closed
at **14:55:25.416 UTC**, approximately 186.3 seconds later. Its request body was
the unchanged Native body for `case-1-versions/current/trial-1`.

The HTTP transport returned **200 `text/event-stream`**, but the stream's only
JSON event contained:

```json
{
  "model": "unknown",
  "provider": "Nvidia",
  "choices": [],
  "error": {
    "code": 504,
    "message": "The operation was aborted",
    "metadata": {"error_type": "timeout"}
  }
}
```

The response ID was `gen-1796655139-WhYNXr7x70U8Nl7FxIdf`. There was no usage,
completion text, finish event or terminal `[DONE]`. The primary gateway capture
and local mirror were identical: **10,727 bytes**, SHA-256
`c4882b6f84d29f13ac4c4d1fefcfb328cd673851c111cb7de40ba734408ddfbe`.
The retained answer text is **zero bytes**.

This is an **upstream service-reported timeout**. It occurred before any Pack
request and before the local 300-second limit. The evidence does not attribute
it to the codec. The runner stopped and retained all positions:

| Observation | Count or value |
|---|---:|
| Planned positions | 32 |
| Dispatch attempts / forwarded requests | 1 / 1 |
| Rejected gateway requests | 0 |
| Qualified model responses | 0 |
| Known provider usage receipts | 0 |
| Unattempted positions | 31 |
| Pack requests attempted | 0 |
| Complete provider token total | `null` |
| Complete reduction, either contract | `null` |
| Semantic acceptance | `null` |
| Production activation | `false` |

The raw runner's zero **known-usage subtotal** denotes an empty set of known
receipts; it is not zero consumption or zero billing. Actual usage, independent
billing and hidden remote request counts remain unknown. Eight planned
positions remain in each condition; no missing position becomes a zero-cost
success. With no answer to grade, no new semantic reviewers or fabricated
judgments were produced.

The campaign-specific reconciliation helper was subsequently checked through
its real packet/seal/reconcile CLIs in **33 synthetic controls**: 15 diagnostic
reports and 18 expected refusals. Coverage includes old-campaign rejection,
missing answers/usage, disputed facts, unsupported claims, exact 40%/70%
boundaries and one token below each boundary. All real acceptance fields remain
`null` in these fixtures. The programmed judgments and constructed usage are
test inputs, not semantic evaluations or observed model savings. The complete
reproducible harness and retained inputs are in `reconciler-validation.zip`.

## Separation from the first campaign

PR #207 retained the completed smallest-byte comparison and its independently
reviewed negative result. That experiment measured:

| Contract | Fresh Native input + output | Pack input + output | Complete reduction | Pack critical facts |
|---|---:|---:|---:|---:|
| current | 32,463 | 18,700 | 42.40% | 39/50 |
| explicit | 33,594 | 20,420 | 39.22% | 39/50 |

Neither contract passed the common integrity gate; explicit also missed the
numeric 40% floor. The new timeout supplies no replacement denominator, output
or quality judgment. Earlier output lengths cannot be combined with new local
inputs and presented as a fresh complete measurement.

## Additional compression diagnostics

All diagnostics keep the original cases and failed/no-gain controls. None
changes the frozen defaultFull treatment or is installed in production.

- The retained typed pool found no additional P13 gain. It reduced one multihop
  Pack view, but an already-retained historical format was eight evidence tokens
  smaller. Its reversor has the same author as its encoder.
- The earlier key-prefix probe saved 48 full-input tokens per contract and
  increased or left unchanged other cases. It remains a separately retained
  input-only diagnostic.
- A new shorter complete legend and explicit ordinal-integer representation
  were measured together on all 12 cases/eight modes. Their composed P13 input
  totals are **11,496 current / 12,376 explicit**, **188 fewer tokens per
  contract** than defaultFull. These are local input counts, with their own
  rules/envelope included. They are not observed output savings, independent
  codec qualification or semantic acceptance.
- Candidate call-display packing has an earlier separate 348-token input
  diagnostic per contract. The current after-hook does not rewrite call
  presentation or actual arguments; this remains outside the installed path.

These gains overlap and must not be added without measuring the composition.
The new probe's same-author restoration followed by the older independent
oracle verifies restoration to a qualified old view; it does not make the new
notation independently qualified. New reference or ordinal syntax requires its
own reader, mutation controls and comprehension evidence before promotion.

The measurements do not establish globally optimal compression. They show
that the additional tested reductions are small relative to the complete
70–90% goal. Output and fixed task/call framing also consume that budget. Empty
evidence, missing answers, omitted error rows or changed denominators are not
valid compression strategies.

## Reproducibility and continuation

| Identity | Value |
|---|---|
| Baseline | `54b317de6e4137e100a25add570a3b53f364dd00` |
| Executed source | `2be297bd9a3f798b27a12ccae068671f21a13949` |
| Executed source tree | `5f45868bd9374d72347d56933ce8899a41ebee85` |
| Frozen plan SHA-256 | `2c4aca6b42abdc23ddfefbf2bf70f574d2421f301a23fab33c542cc62a8de709` |
| Qualification ZIP SHA-256 | `97cd2d2d835488fcf8f52289afe2170fff56fa860a935c93333f432bd7791228` |
| Live ZIP SHA-256 | `1fb10d31b53c3744f355ab548e66fdc3e1254923700eed425e4cda40f19a808d` |

The raw ZIPs, source/plan/receipt identities, independent audits, diagnostics and
reconciliation controls are retained with an evidence index. The qualified
source, prospectus and execution remain immutable. Later delivery changes only
add evidence and this result report, and adapt the workflow to verify that
retention; they are not the source executed by the model campaign.

Continuation starts from this HOLD: the readable representation is qualified
offline, its model comparison has no valid observation, and the smaller new
notations remain diagnostic. Do not rerun or recreate the frozen live branch,
relabel the STOP as success, or promote any representation using the prior
answers. A future evaluation must state its prospective treatment and protocol,
retain this STOP, use fresh matched Native responses under the same task and
answer contract, and preserve the original integrity and complete-cost gates.
Installed/native-host/producer integration also remains unproved.
