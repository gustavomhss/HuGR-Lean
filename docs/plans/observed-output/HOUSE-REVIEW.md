# Final implementation review — Dr. House agent

Status: **H1 closed after independent source re-review; fresh exact-SHA CI
required before the final technical verdict.** This record is separate from the
[completed plan review](REVIEW.md). The final published SHA, CI receipt and lead
agent verdict belong in [PR #192](https://github.com/gustavomhss/HuGR-Lean/pull/192).

The user explicitly requested Dr. House as an agent for the final review.
`plan_house_review` leads the adversarial review; `house_preservation_audit`
independently probes preservation and `house_evidence_audit` reviews scope,
evidence and evaluation claims. Dr. House is a fictional review lens, not a
human endorsement or GitHub approval. The root integrates corrections; the
lead reviewer does not author production changes.

## Initial final review

- Base: `29b7d343b2a5c68e615390ca90186220becadd2c`.
- Reviewed candidate: `fbb360965984b0f98f3dfac2ad34bc163bd4b780`.
- Verdict: **REQUEST_CHANGES**, one IMPORTANT/P2 finding, H1.
- No other concrete blocker was found for the experimental candidate. Real-model
  utility, competitive differentiation and W2 remain unpassed or held as
  recorded in [EVIDENCE.md](EVIDENCE.md).

### H1 — nested arguments can change during raw persistence

`src/opencode/automatic-mcp.ts` copied `args` only at the first level and
compared its properties with `Object.is` after `await save`. The new
`copy_message` reducer admits output using nested `args.items[]` values and
their order. Mutating that array or an item kept the same top-level reference,
so the hook could commit a transformation admitted against old arguments.

Both the preservation reviewer and Dr. House reproduced this on the frozen
native `case-1-versions` capture. The hook used lossless automatic mode with a
fake raw-store callback that changed the arguments during persistence. It did
not execute the producer or write a raw record.

| Change during save | Reducer using current arguments | Old hook result |
| --- | --- | --- |
| Change `items[0].destination_topic` | Declines | Commits stale 15,800-byte view |
| Change `items[0].source_offset` | Declines | Commits stale 15,800-byte view |
| Set `items[0].translate_schema = true` | Declines | Commits stale 15,800-byte view |
| Reverse `items` | Declines | Commits stale 15,800-byte view |
| Set top-level `confirm = false` | Declines | Preserves original 31,098 bytes |

The stale view still reconstructed the original output. This finding demonstrates
invalid post-save admission, not lexical data loss, an extra native call or an
observed occurrence in real OpenCode. The shallow comparison predates this PR;
the newly registered reducer exposes its reliance on nested argument semantics.
The installed native proof uses `raw: false`, so its eight passing cases did not
cover this asynchronous raw-save window.

## Correction and focused verification

After reporting the bug, the preservation specialist authored the adapter/test
fix in isolated branch `agent/house-mcp-args-fix`. Dr. House independently
reviewed it and reran the original probe without modifying production.

The adapter now takes an independent frozen snapshot of JSON arguments and
compares the entire structure after persistence. The snapshot allows depth 64,
25,000 nodes (values plus object keys), and UTF-8 bytes of keys/strings up to
`maxInputBytes`. This is a separate argument budget; it does not subtract from
the output budget. The 500-item admitted batch fits. Unsupported trees, cycles,
shared containers and exceeded limits decline. Host objects are never frozen.
The limits bound the copied tree and traversal, not the host's memory or the
temporary key inventory returned by reflection. The fix stays private to the
existing adapter, without new dependencies, public API or helper module.

The four nested-mutation regressions first failed on the old candidate with exit
status 1. Dr. House's rerun against the fix preserved all **31,098 original bytes**
in each of those cases; none committed the stale candidate. His eight focused
checks passed, including the unchanged native control, getter reads, owned-only
freezing, own `__proto__`, 500 items and depth/node/UTF-8 boundaries. The unchanged
native case still produces 15,800 bytes; its test also uses the independent copy
oracle to require exact reconstruction.

The specialist's broader focused suite passed all **75 tests**, covering both
Kafka reducers, automatic core, plugin and host boundaries. Typecheck, build and
structure passed; structure retained its pre-existing size warnings. After the
positive control gained its oracle assertion, its final H1 slice passed **6/6**
and typecheck passed again.

The required mutation probe removed only the post-save `sameArgs` comparison.
All four negative subtests failed (exit 1), while the positive control passed.
The source was restored byte-for-byte and the H1 slice passed 6/6 (exit 0).

| Reviewed file | SHA-256 |
| --- | --- |
| `src/opencode/automatic-mcp.ts` | `15ec17320210b8e4df85deea6bf4a193791f2696c9ce0ba48f2d5b8b26c657cc` |
| `tests/automatic-plugin.test.ts` | `2aafcb7aa763fb0ce18f1694b337332d20b049bade49037e950f51b2551d9440` |

The restored production hash in the mutation receipt matches the first row.
The new regression itself contains the reproduction; no private probe is needed
to repeat it. The root integrated these exact files and reran the full focused
set: **75/75 passed**, with typecheck, build and structure also passing. The fresh
full CI must validate the final published tree.

## Review coverage and limits

The lead reviewed the complete production diff, adapter guarantees, both
independent reconstruction oracles, captured inputs and the claims in the
qualification/evaluation documents. Additional preservation probes covered
500 copy operations, one/two/three-digit references, marker-like literal values,
Unicode, absent/empty/reordered fields, distinct lexical escapes and offsets near
the int64 limit. No second preservation defect was found. Corrupt references
and an initial-row search repeat marker were rejected by the independent oracles.

The evidence reviewer found no new actionable claim error: Kafka partitions are
not clusters; batch indices are not causal chronology; MCP activation is not
global shell activation; and the CDP, WebSocket and SSE investigations remain
separately held. The frozen grouped-query capture omits `event_id`; the corrected
protocol/rubric explicitly limits its answerability without editing the frozen
capture. Offline preparation is 34 distinct requests / 40 logical cells, not
40 independent model trials.

The evidence reviewer also identified one inherited P3 documentation error:
the adapter maintenance page said CI did not run installed OpenCode. It now
distinguishes mocked unit harness tests from the separate installed Linux native
job and points to that job's evidence. No test or admission gate was relaxed.

The previous exact-head [CI 152](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47493461272)
was green on `fbb3609`. Its eight native cases and complete syscall lifetimes
remain historical evidence, not validation of the H1 fix. Any production change
requires a new full run on the final published SHA. The final receipt must
include that identity, matrix results and installed-package evidence.

Technical approval as an experimental candidate does not promote either family.
No real utility trial has run because the legitimate model access preflight hit
`FreeUsageLimitError`. Token savings, model interpretation and competitive gain
are unproved; W2 is held. This review does not authorize merge, release or npm
publication.
