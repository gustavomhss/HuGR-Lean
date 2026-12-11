# W05 GraphQL — frozen V3 semantic task-cycle result

**Disposition: SYNTHETIC_CYCLE_PASS_FIRST_SCREEN_HOLD. Native promotion remains HOLD.** [PR #245](https://github.com/gustavomhss/HuGR-Lean/pull/245), evaluated commit 70e9afc80f5a947fb4073d2065e5bffd03023472. This supplements, never supersedes, the [engineering decision](W05-GRAPHQL-DECISION.md) and [V3 protocol](W05-GRAPHQL-TASKCYCLE.md). Historical V2 FIRST_SCREEN_HOLD remains binding. No installed route, production dependency, publication or ledger change.

## Reconciled result

[One-shot run 48676726996](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48676726996) completed offline admission, 16/16 first-attempt responses, repair planning, 2/2 planned repair responses and final reconciliation. All provider receipts accounted for; USD 0 known cost, zero unknown cost requests, no transport retry or provider stop. Final CI deliberately fails the predeclared first-screen regression gate. Do not treat the failure as a harness defect or rerun it for a lucky result.

| Measure | Native | Verified direct SDL |
| --- | ---: | ---: |
| Planned tasks | 8 | 8 |
| Correct first attempt | 7 | 7 |
| Repairs submitted and completed | 1 | 1 |
| Correct final task | 8 | 8 |
| Provider prompt tokens, including repair | 101,175 | 32,038 |
| Provider completion tokens, including repair | 8,208 | 6,512 |
| Total provider tokens | 109,383 | 38,550 |
| Sum of provider request latency, ms | 143,304.57 | 103,575.54 |

All eight matched cycles complete, candidate final task success 8/8, no paired final regression, 70,833 tokens saved (64.7569%). Every passing final query produced the requested result on all three local synthetic worlds. Candidate repair used exactly the archived full original schema (26,464 bytes; 6,581 local output tokens) as part of its provider prompt. Those tokens are not added again to the actual usage receipt. This is a bounded synthetic task cycle; it does not measure installed recall, native process overhead, real application execution, or total wall-clock session latency. The latency values above are summed request times, not parallel wall-clock time.

| Predeclared layout | Native total | Candidate total | Cycle savings | Candidate first / final | Native first / final |
| --- | ---: | ---: | ---: | ---: | ---: |
| Compact (4 pairs) | 36,216 | 24,459 | 32.46% | 3/4 / 4/4 | 4/4 / 4/4 |
| Pretty (4 pairs) | 73,167 | 14,091 | 80.74% | 4/4 / 4/4 | 3/4 / 4/4 |
| All (8 pairs) | 109,383 | 38,550 | 64.76% | 7/8 / 8/8 | 7/8 / 8/8 |

Do not hide the compact task-cycle result: it falls below 40% on this small matched corpus including the repair. The original 40% floor for each predeclared compressible output cohort is separately satisfied by the frozen preflight (65.19% compact; 78.23% pretty; 73.21% weighted). These are distinct measurements, not interchangeable gates. No broader net-cost target or competitive superiority is established.

## Exact gate interpretation

- Original festival-program first attempt: DOCUMENT_SYNTAX; after the sole allowed repair PASS, three worlds.
- Candidate gallery-exhibits first attempt: DOCUMENT_SYNTAX; after the sole allowed repair PASS, three worlds.
- Equal aggregate first-attempt success does not imply no paired regression: the candidate fails one task whose native arm succeeds. The original arm also fails a different task. There is one first-screen regression and zero final regressions. The exact syntax defect was not inspected in this handoff; do not claim it was caused by the renderer or that it is merely a harmless format issue.
- Final gate PASS for the prospectively defined synthetic cycle: all receipts complete, all candidate final tasks pass, zero paired final regressions, positive observed total token savings. First-screen gate HOLD, deliberately non-green final job. No native promotion on this result.
- Existing output integrity, exact local recovery, latency target miss, query identity and native stream-admission limitations remain unchanged. The synthetic repair reads archived bytes, not an installed recall command.

## Immutable artifacts

All V3 preparation evidence is pinned to run 48673919235 and commit 2a8211e164370660ceffe39e41b073684e22f094. All new receipts are pinned to run 48676726996 and commit 70e9afc80f5a947fb4073d2065e5bffd03023472:

| Artifact | ID | SHA-256 |
| --- | --- | --- |
| Admission | 16470406626 | db0531f68c27d66fcc77545f22b24031da81e40dae5076685036ffa7205dbf07 |
| Initial raw receipts | 16469468818 | e4fd0c22bc6c455cd945bacf06e0e0a80191ce3a6ad7e6e16220a98b0adf2dc1 |
| First report | 16470555925 | 909bc37e8514531131a837629b758ecd155366cb48b654136161734162f42540 |
| Repair packet | 16471031153 | 8aa91e3999ed7270da09505da8de478178ea88e472056febd1819f7ed31b6959 |
| Repair raw receipts | 16470785805 | d8af00697c2330957d293d6cd3c8296624433ff51c7471397e43da66981fb3e2 |
| Final report | 16470750570 | fce914e2dc42a207d70215f5fc4a5f126b0f7760713c9628edff80c13d385133 |

## Lead handoff

Stop this one-shot evaluation after the 18 completed requests. No additional provider trials, retrospective scoring changes, cohort exclusions or repeated runs. Maintain the independently verified direct renderer/inverse and its frozen evidence. The only promotion-worthy next work is owner-directed native contract qualification and shared recovery performance, independent bounded grammar review, or a prospectively distinct utility protocol with sufficient independent tasks. The previous decision's blockers remain; the V3 evidence does not authorize merge, release, new native routing, source or shared storage edits. Keep the PR draft, seek lead disposition and leave #236, #237, #239 and #243 untouched.
