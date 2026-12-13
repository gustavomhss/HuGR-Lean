# TAP triage · total task tokens

Implementation brief for Astra · 13 December 2026 · proposed experiment

Can Lean preserve the information needed to triage a short, diagnostic-heavy
Node TAP failure without making the model spend more tokens than reading the
original? Deliver the smallest general product change supported by the evidence,
a reproducible comparison and a reviewable PR. Keep noisy suites useful.

## Start with the evidence

Read [PLAN](../../PLAN.md), [types](../../src/types.ts) and [working rules](../../AGENTS.md).
Start from current `origin/delivery/github-ready` in your own worktree. At handoff
the head is `9cf600113cab9a8693077e5eb8a35202c3bd0716`. Check newer commits,
open and closed PRs, research branches and CI artifacts for `tap-mixed-triage`,
the capture hash below and related summaries or recall changes. Record the
latest applicable proof. Reuse any equivalent completed validation. If a fix
already exists, verify the missing evidence before changing code.

- [Original capture](../../fixtures/summarize/SOURCES.md) and [test log](../../fixtures/summarize/node-tap-real-failure.txt).
  Five tests, three failures, two silent successes, exit 1, complete stdout,
  empty stderr. SHA-256 `4c590a20881ca871fc798547801eec593c79a50acb97d726da6faf33ed9f254b`.
- [Shipped repair](LEAN-NOISE-EDITOR-DELIVERY.md) and [before/after](https://github.com/gustavomhss/HuGR-Lean/blob/ec87ed8b9418d63dfebc65ba379e3149038aef30/docs/evidence/noise-editor-tap/README.md).
  The JSON collision and dropped failure names were fixed. The log deliberately
  retains the old failures. The installed summary saved 280 bytes including
  recovery (10,895 → 10,615). This follow-up concerns **task consumption**.
- [Protocol](https://github.com/gustavomhss/HuGR-Lean/blob/20f1208968cfc09f96b6bf7db2b072ff1b1cf26d/docs/evidence/model-utility-residual/PROTOCOL.md),
  [question and independent oracle](https://github.com/gustavomhss/HuGR-Lean/blob/20f1208968cfc09f96b6bf7db2b072ff1b1cf26d/scripts/model-utility-residual/prepare-tap.mjs),
  [research executor](https://github.com/gustavomhss/HuGR-Lean/tree/20f1208968cfc09f96b6bf7db2b072ff1b1cf26d/scripts/model-utility-residual),
  [complete archive](https://github.com/gustavomhss/HuGR-Lean/blob/20f1208968cfc09f96b6bf7db2b072ff1b1cf26d/docs/evidence/model-utility-residual/ci-49034517783-1.zip)
  and [results](https://github.com/gustavomhss/HuGR-Lean/blob/20f1208968cfc09f96b6bf7db2b072ff1b1cf26d/docs/evidence/model-utility-residual/RESULTS.md).
  Preserve [the closed census](../evidence/MODEL-UTILITY-CLOSEOUT-20261212.md).
  No other presentation needs a new model run for this work.
- The study installed source `fc5f8ef8`. Its 18 core and two raw JavaScript
  files match the [published 0.10.2 archive](https://registry.npmjs.org/hugr-lean/-/hugr-lean-0.10.2.tgz)
  byte for byte. Verify again against the [release record](../benchmark/READABLE-REPORTS-REDUCTION.md).
  The npm archive SHA-256 is `d1303a0dbcc0c19de2b0f468387de41d1025c5dc3af6f908fb9341c7cdde54ec`.
  The [1,000-test pilot](https://github.com/gustavomhss/HuGR-Lean/pull/253)
  and the 0.10.2 report floor measured bytes on other inputs.

## Reconcile the baseline before implementation

| Three repetitions | Correct | First input | All input | Output | Total | Requests | Recalls |
|---|---:|---:|---:|---:|---:|---:|---:|
| Original | 3/3 | 14,136 | 34,929 | 9,880 | 44,809 | 6 | 3 |
| Lean | 3/3 | 13,968 | 56,108 | 10,479 | 66,587 | 9 | 8 |

The initial input fell 1.19%. Across all turns, 21,179 of 21,778 extra
tokens were input. In two Lean repetitions the model looked up `ok 4`,
`ok 5` and `Subtest:`. In the third it searched for `ok ` and read lines
220–243. Inspect the actual messages, tool results and repeated context.
The trace suggests missing passing-test context can prompt more investigation.
It cannot establish causation from three pairs. Original access is useful.

Recompute locally from a clone with access to GitHub. This reads existing
receipts only. It runs no code from the research branch.

```sh
git fetch origin refs/pull/262/head
python3 - <<'PY'
import hashlib, io, json, subprocess, zipfile
rev = "20f1208968cfc09f96b6bf7db2b072ff1b1cf26d"
path = "docs/evidence/model-utility-residual/ci-49034517783-1.zip"
data = subprocess.check_output(["git", "show", rev + ":" + path])
assert hashlib.sha256(data).hexdigest() == "ef1ee65b70a3bdeee6713a54f0f96ec5099a127712e5c7932034a4b0a552c789"
z = zipfile.ZipFile(io.BytesIO(data))
for arm, expected in [("native", [14934,14941,14934]), ("lean", [22874,22878,20835])]:
    totals = []
    for r in range(1,4):
        prefix = f"execution/tasks/tap-mixed-triage/r{r}-{arm}/"
        files = [f for f in z.namelist() if f.startswith(prefix)]
        calls = [f for f in files if f.endswith("/receipt.json")]
        usage = [json.loads(z.read(f))["providerUsage"] for f in calls]
        inp, out = [sum(u[k] for u in usage) for k in ("input","output")]
        totals.append(inp + out)
        print(arm, r, inp, out, inp + out, len(calls),
              sum(f.endswith("/tool-receipt.json") for f in files))
    assert totals == expected
PY
```

## Design and qualify the product

1. Inspect [TAP parser](../../src/core/tap-summary.ts), [summary dispatch](../../src/core/summarize.ts),
   [preservation](../../tests/summarize-preservation.test.ts) and
   [installed smoke](../../scripts/package-smoke.mjs). This is the explicit
   summary API. Keep native admission, process behavior and CLI semantics intact.
2. Compare deterministic renderings offline. Possibilities include retaining
   compact identities of silent passes when informative, or returning the exact
   original if the useful space reclaimed after the real receipt is marginal.
   Choose on evidence. Avoid fixture-specific cutoffs, names, answer cues,
   new model calls in production or instructions discouraging recall.
3. Keep failure blocks, numbering, order, counters, diagnostics and line endings
   exact. Preserve unsupported, uncertain or truncated input and storage failures.
   Check the actual displayed UTF-8 size including recovery. Keep UTF-16 spans.
   Prove exact full, range and literal recovery on real stored summaries. An
   unchanged result must follow the normal original path with no invented receipt.
4. Test the pinned capture, unseen variants with different names and failure
   positions, sparse and dense failures, a noisy large mixed suite, all-pass,
   all-fail, nested, skip/TODO, stderr, malformed and CRLF inputs. Preserve
   existing useful large-suite reduction and report displayed bytes per case.
   Reject a blanket bypass. Keep the old tests as controls. If a legitimate
   unchanged result supersedes a forced-summary assertion, document why and
   retain equally strong omitted-success and recovery checks on an eligible case.

Run repository checks on the candidate, including an installed packed consumer.
Mutation-probe failure preservation and exact recovery, show failures, restore
and rerun. Include source SHA, archive digest and CI links. Suggested local start:

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run structure && npm run typecheck && npm run build
node --import tsx --test tests/tap-summary.test.ts tests/summarize-preservation.test.ts tests/json-references.test.ts tests/plugin-summary-composition.test.ts tests/recall-find.test.ts tests/cli-recall-find.test.ts
```

## Freeze a single comparison before inference

Use a separate research branch for the harness and receipts. Keep it out of
the shipped package. Document MIT provenance, exact paths, commits and changes
for reused code. The old prepare script asserts a transformed view. Preserve
that check for the published baseline. Explicitly accommodate a real unchanged
candidate in the new harness. Never edit the frozen archives or golden answers.

- Freeze the task, raw-derived rubric, request templates, package hashes, order,
  budgets and decision rule before any live call. Compare A original, B installed
  npm 0.10.2 and C installed candidate on the same capture. Rotate ABC, BCA, CAB
  with fresh conversations. Three repetitions per arm give nine tasks. Use a
  single candidate selected offline. Keep the complete production display, the
  original question, identical tool opportunity and voluntary investigation.
  Distinguish benchmark tool instructions from real product receipts.
- Use the pinned protocol and existing authorized CI credentials only. Meta
  `meta/muse-ember-1.1:free`, default reasoning, zero price ceiling, no fallback,
  8,192 output cap, three generations per task, later calls only for requested
  recall. Stop at first final. Up to 27 requests, serial, at least 3.1 seconds
  apart, 90-second timeout each. Retain the original global time and token
  ceilings. No HTTP retries, feedback, forced retrieval, paid substitution
  or repeat collection to chase a pass. If unavailable, preserve the blocker
  and finish offline proof. Do not expose secrets in artifacts.
- Blind the semantic review before joining usage. Require a correct disposition
  of the historical change, the collision failure pattern and a justified next
  investigation. No invented successful repair. Keep partial and failed attempts.
  Report every pair, total, median, input including cached tokens, output including
  reasoning once, first input, provider requests, recalls by kind, time and cost.
  Include every turn. Keep machine-readable receipts, safe logs, hashes and
  reproduction instructions accessible from GitHub.

## Proposed decision rule for this one task

Preservation, exact recovery where applicable and all three correct candidate
answers are mandatory. Require complete comparable controls and account for
every attempt. If controls fail semantic review, report the comparison as
inconclusive. Compare summed total tokens against both simultaneous controls.

| Observation | Conclusion |
|---|---|
| C below B and at or below A | Regression removed in this sample. Claim savings only for C strictly below A with a distinct presentation. |
| C below B but above A | Partial improvement. Report the remaining overhead. |
| C at or above B | No demonstrated improvement over the published baseline. |
| C returns the original byte for byte | Report avoided transformation and actual totals. Identical inputs cannot establish compression savings from model variance. |
| Missing evidence or changed model | Mark the historical comparison inconclusive and state the missing proof. |

If B no longer exceeds A, disclose that the historical regression did not
reproduce. Keep observed differences separate from any causal claim. Three
repetitions cannot establish a population effect. No universal reduction target.

Return the product PR, pinned research evidence, test and mutation receipts,
per-arm table, limitations and recommendation. Stop for lead review. No merge,
release, npm publication or website changes.
