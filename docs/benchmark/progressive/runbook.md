# Running the controlled progressive study

The study uses only GitHub-hosted `ubuntu-24.04` runners in this repository. The two workflows and controller do not change the product. Ordinary source pushes run **offline only**. There is no manual dispatch of the collection workflow and no paid provider fallback.

## Input qualification and sequence

Before any scored start, the authorized model amendment dated 2026-12-24 records the unavailable Nemotron Ultra, GLM-5.3 (Decart FP4), Particle-1 and INTELLECT-4 gates. The final selected fixed candidate is NVIDIA Nemotron 3.5 Lightning free (version 20260807, Nvidia NVFP4) after the successful isolated [candidate tool exchange](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51674300181). See [model amendment](model-amendment.md) for eligibility, prior diagnostic and frozen settings. Old secretless proofs are retained as history but not reused as qualification for the amended driver. The pack, schedule, keys, adapters, budgets and judgment rules are unchanged.

- Source `15ddf6902977f17af616e0771efe8302eb81b218`; Actions run `51665289906`, artifact ID `17800352292`, ZIP SHA-256 `84d5cda6a9491408fc25880263b5abb8d45d09939c376602c4a041911a946a8e`, and independently pinned manifest SHA-256 `ec252fc8c085369e278678b5dad2df79c7da4b0f280340d34be3cf00694ec471`. Never rebuild the pack for a scored trial. Freeze the tested driver before spending any request.
- [Offline workflow](../../../.github/workflows/lean-progressive.yml) verifies the manifest, schedules, released binaries and native adapters, tests forbidden and missing receipts, recovery, mutation, UTF-8/page behavior, response/route checks, budget handling and deterministic seeded decisions. It rehearses regression first in all arms and then every scheduled slot. Its `offline-qualification` is simulated evidence only.
- [Collection workflow](../../../.github/workflows/lean-progressive-collect.yml) runs **one** assignment per new request commit. Do not queue requests or rerun a failed GitHub run. A changed ordinary file, different repo/branch, unqualified driver, multi-commit push, changed driver file, replayed nonce, conflicting history, or attempted reroll must not start scoring. The checkout has no persisted git credentials.
- Wait for the offline run of the exact driver SHA to succeed. Read its `EMPTY LEDGER` line. Make one commit changing only `scripts/agent-tasks/progressive/batch-request.json` on `codex/lean-dot-four-arm` with these exact keys. Use a normal authenticated GitHub integration capable of triggering push workflows, **not** a push from a workflow's built-in token:

```json
{
  "study": "progressive-four-arm-v1",
  "manifest": "ec252fc8c085369e278678b5dad2df79c7da4b0f280340d34be3cf00694ec471",
  "driver": "<40-hex SHA with successful matching offline workflow>",
  "mode": "fake",
  "slot": "<next ID printed by runner>",
  "previous": "<64-hex previous checkpoint printed by runner>",
  "nonce": "<fresh 16–64 lowercase hex digits>"
}
```

1. First `fake` request: verify plan and start upload and readback, then intentionally fail without an outcome. The slot is interrupted, not retried.
2. Read the runner's `NEXT fake` slot and digest. Submit a second, separate `fake` request. The new runner reconstructs the earlier durable orphan and uses the next untouched slot. This is required for **this driver** before any access to the inference secret.
3. `diagnostic` uses the `NEXT scored` slot and digest solely as a checkpoint assertion. It does not reserve or score it. The trusted transport checks free endpoint metadata, account quota, authentication, tool calling, reported usage and a minimal, separately labeled tool exchange; if the route reports zero five- and thirty-minute uptime it stops before sending model requests. A failed gate never spends a scored slot. Metadata may change; a catalog entry isn't a functional endpoint.
4. `scored` requires the same cross-run proof, a new preflight in its own run and enough headroom for the diagnostic and the maximum trial. It persists and verifies its unique start **before** making a scored call, runs the worker with a secret-free allowlist, and saves outcome, ledger, traces of actual public observations, token receipts and a report. All errors and partial blocks are retained. A started slot is never repeated. Each next request must use the previous report's digest. Read all run statuses and quota before proceeding; no automatic retries. Maintain a single driver for scored data. Stop for reviewer decision on any unresolved integrity or equivalence issue.

## Audit and scope

- Stable output IDs, exact offsets, result hashes, call/phase boundaries, args, response hash, prompt/completion totals and usage subsets support replay. The common 16,384-byte text cap includes its cutoff marker; status and receipts are a separate visible envelope. Provider usage includes the serialized envelope and real MCP schema. Identical general tools are available to all arms. CLI supports the actual native selectors; no hidden recovery is performed inside a timed trial. The independent preflight qualifies full byte recovery instead. Only the published fixture evidence is eligible for transmission. Neither local-state files nor a model-generated shell command are accepted.
- A Node spec timing line is not a TAP `duration_ms` record. Grounding accepts both complete observed individual spec timings and genuine native top-N rankings with verified top rows. Selector arguments, the answer itself, unseen buffers, and later events cannot independently ground a phase. The strict judge still compares frozen typed answers after the last phase. The conservative evidence validator may need independent human audit of unusual valid representations; do not silently change it after collection.
- `report.json` has the full scored ledger, per-scenario/arm breakdowns, coverage, tool routes, wait and provider time, per-phase context curves, known versus unknown usage, and paired-block exclusions and medians. `report.md` provides a readable summary. No diagnostic/simulated calls are pooled with scored observations. Unstarted is not a wrong answer and missing usage isn't zero.
- The journal checks every prior first-parent request commit against the corresponding GitHub run and artifact digests. An interrupted trial is permanent. Missing or expired artifacts, rewritten history, a new scored driver, or unverifiable starts stop the study. Preserve artifacts for the study lifetime. Branch owners able to replace workflows are part of the repository trust boundary; these guards do not replace GitHub access control.
- This replay cannot show automatic wrapper activation, production billing savings, or performance across all agents/workloads. A native recovery proof or smaller first response is not competitive evidence.
