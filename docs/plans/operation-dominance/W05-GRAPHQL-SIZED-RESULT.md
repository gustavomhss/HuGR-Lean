# W05 GraphQL — bounded sized-read result and restoration

## Disposition: reject the candidate and restore the verified control

**The sized reader preserved the tested recovery and native contracts but did not improve performance. It is rejected for adoption.** The current branch restores the RawStore implementation, its documentation and affected test mocks exactly to the pre-experiment control, retaining `putVerified`. The eight candidate-only reader tests remain available at the evaluated commit. Production qualification remains **HOLD**.

Evaluated source and first compiling published commit: [`1ebbb5aadb623570d3aee897a7d0600db1affe84`](https://github.com/gustavomhss/HuGR-Lean/commit/1ebbb5aadb623570d3aee897a7d0600db1affe84). Frozen measured control: `2a0d1b6648cd1f349827177f2febccacbfe6e104`, byte-identical to the restored runtime at `31d7468897e174ea72bddfae28971d4ec3485c8e`. [Prospective protocol](W05-GRAPHQL-SIZED.md). [Linux run 48875948288](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48875948288).

One prospective run completed, without a source correction or rerun. Typecheck, regression, mutations, repository contracts, all three builds, paired correctness, native controls and the trailing diagnostic passed. The final numerical gate correctly failed both latency scenarios and both holdout token cohorts. Artifact upload succeeded.

## Same-run paired performance

All **176 admitted calls per arm and scenario** contribute to the original nearest-rank quantiles; no observations were removed.

| Scenario | Arm | p50 ms | p95 ms | Maximum ms | Calls at least 10 ms |
| --- | --- | ---: | ---: | ---: | ---: |
| Fresh store | Verified control | 6.186342 | 13.529007 | 54.193934 | 14 |
| Fresh store | Sized reader | 6.242346 | 15.238537 | 40.824943 | 15 |
| Growing store | Verified control | 29.966796 | 47.363285 | 58.029460 | 163 |
| Growing store | Sized reader | 31.392767 | 47.841460 | 51.296710 | 164 |

Fresh-store p95 rises **12.6360%**. The candidate is faster in **77/176** pairs, with nearest-rank median paired difference **+0.050956 ms** and median paired ratio **1.007766**. Wins split **30/88** when control runs first and **47/88** when candidate runs first.

Growing-store p95 rises **1.0096%**. The candidate is faster in **69/176** pairs, with nearest-rank median paired difference **+0.368365 ms** and median paired ratio **1.021329**. Wins split **43/88** control-first and **26/88** candidate-first. Both stores finish with **176 records / 9,074,840 serialized bytes**.

Both arms miss the strict **p95 <10 ms** gate in both scenarios. The runner here reports AMD EPYC/Azure; the earlier rolling experiment reported Intel Xeon/AWS. Earlier timings are not substituted for this run's control. A single run does not establish a universal regression, but it supplies no consistent benefit that justifies adopting the candidate.

## What the candidate changed

A non-exported `readSized` helper replaced one `FileHandle.readFile` call in the raw-record reader. It reused the validated descriptor size, accumulated partial reads through actual zero-byte EOF and rejected growth/shrinkage. It retained the Node reader's signed-32-bit byte ceiling before allocating one extra byte to witness growth. A normal immutable record still required a data read and an EOF read; removing the internal stat did not guarantee fewer asynchronous operations.

Source preflight removed the helper and restored the call, obtaining exact control source bytes. Public declarations, scan/cache behavior, permissions, identity checks, locking, publication, TTL, eviction, UTF-8/JSON/schema checks and recovery overlay were otherwise unchanged. The extra length-consistency behavior was an explicit strengthening, not a claim of equivalence with every Node `readFile` race. It is not retained as an unrelated feature after this negative performance decision.

## Correctness, recovery and unchanged token gates

- **138/138 RawStore/plugin tests PASS**, no failures or skips, including eight new reader witnesses.
- **14/14 architecture/documentation tests PASS**; semantic typecheck, repository checks, source preflight and all three builds PASS.
- All four isolated preservation mutations failed their intended single witness: skipped verified readback, skipped EOF, accepted shrinkage and short-positive-read-as-EOF. No unrelated loader/parser failure; candidate source/test hashes stayed intact.
- **608 matched pairs / 1,216 actual installed reducer calls**, retaining all 38 cases, 24 original eligible cases and 22 admitted cases.
- **704 distinct installed CLI recoveries**, with persisted full bytes matching original source hashes and lengths. All 704 persisted record texts agree with those bytes; both arm histories and occupancies reconcile.
- **512 exact native refusals**, with no new refusal record. Case rotation and the **88/88** admitted first-arm balance in each scenario are unchanged.

Both arms pass **64/96** original cohort decisions and fail **32/96**, entirely the two holdout cohorts. Complete visible outputs include each actual recovery footer. The exact rule remains `after * 10 <= before * 3`.

| Candidate cohort | Native tokens | Visible-token range across 16 decisions | Passing decisions |
| --- | ---: | ---: | ---: |
| Development compact | 31,854 | 7,705–7,715 | 16/16 |
| Development pretty | 51,480 | 7,694–7,715 | 16/16 |
| Holdout compact | 33,154 | 14,262–14,276 | 0/16 |
| Holdout pretty | 53,548 | 19,321–19,338 | 0/16 |
| V3 compact | 26,646 | 7,291–7,307 | 16/16 |
| V3 pretty | 42,568 | 7,288–7,304 | 16/16 |

An independent audit recalculated paired quantiles, ordering, complete view/source/record hashes, all recoveries and token arithmetic. It also re-tokenized all **1,216 persisted full views** locally using `js-tiktoken` 1.0.21 / `o200k_base`; every count matched the CI's pinned `@dqbd/tiktoken` 1.0.22 receipts. This observed cross-check does not assert universal identity between tokenizer implementations.

## Bounded native evidence

The evaluated candidate passes **67/67 foreground** and **8/8 lifecycle** controls, with **102 + 12** actual local HTTPS request receipts. Their installation proofs equal the paired proof and all final inventories agree.

Independent review checked all **39 persisted native visible outputs**, 16 exact foreground refusals, pinned bodies/footer bindings and 23 native recall digest receipts against corresponding original paired bytes. Truncation preserves exit **18** and identical **16,446-byte** output receipts. Signal controls retain **130/143**; prefix SIGTERM retains exit **143**, identical **15,371-byte** output receipts and the exact **8,190-byte** observed source prefix.

Ambiguous-lock fallback returns the complete **26,464-byte** original with exit zero after **1,041.561 ms**, within the frozen bound. The idle prefix is observed at **516.270 ms**, before suffix release at **616.612 ms**. Post-native controls preserve their native-reaped/wrapper-alive witnesses.

Native eligible cohorts contain the same two token failures: holdout compact **14,277/33,154** visible/native tokens and pretty **19,328/53,548**. The other four native eligible cohorts pass their original 70% gates.

These controls qualify the exercised loopback HTTPS GET foreground PTY route. Native recall byte files are not persisted: their fresh in-run assertions and digest receipts are consistent with the original paired bytes, but this audit does not claim an offline replay of missing native recall files. Original POST transport, every process/stream boundary, model utility and release integration remain outside this qualification.

## Storage attribution: the full scan dominates populated stores

The diagnostic runs only after all paired and native measurements. It copies the fresh baseline records into separate stores and creates a new RawStore for every direct `putVerified` call. Four repeats per arm at each occupancy produce **24 calls**. All recorded exact-recovery, preservation, count and source/proof checks pass.

| Preexisting records | Arm | Median instrumented publication ms | Median scan ms | Median per-call scan fraction | Record reads per publication |
| --- | --- | ---: | ---: | ---: | ---: |
| 0 | Control | 3.050777 | 0.187965 | 6.369% | 1 |
| 0 | Candidate | 3.047463 | 0.188500 | 6.185% | 1 |
| 88 | Control | 19.180130 | 16.005582 | 84.029% | 89 |
| 88 | Candidate | 20.370548 | 17.240753 | 84.251% | 89 |
| 176 | Control | 34.476768 | 31.329104 | 90.693% | 177 |
| 176 | Candidate | 34.595024 | 31.495792 | 91.230% | 177 |

These are instrumented direct-storage timings, not installed reducer latency gates. Fractions are medians of per-call ratios, not ratios of displayed medians. Concurrent record-read durations overlap and cannot be added to elapsed scan time. Wrappers add overhead; these timings cannot be subtracted from primary measurements or used as a causal speedup estimate. Diagnostic temporary stores are not persisted; their fresh in-run checks, provenance and report arithmetic were audited.

The results support addressing the amount of historical-record validation work. Another scheduling or small reader substitution has not demonstrated a solution. A cache that only helps a reused in-process instance cannot be represented as a fix for fresh native invocations.

## Independent holdout feasibility finding

The separate [literal-description bound](W05-GRAPHQL-HOLDOUT-BOUND.md) explains why small presentation changes are also insufficient under the current representation. After retaining the laboratory refusal, the three admitted outputs have budgets of **1,677 tokens compact / 2,737 pretty**. The current canonical description contents alone require at least **2,726 tokens** under an optimistic complete-vocabulary bound. The descriptions plus each actual recorded footer require **2,945–2,955 compact / 2,943–2,952 pretty**.

This conditional proof is independently reviewed and reproduced from the prior frozen artifact. It rules out rearranging layout around those same literal contents; the pretty combined bound additionally preserves the recorded footer bytes. It does not rule out a different self-contained description encoding. No new format, reduction or model-utility approval is claimed.

## Installation, audit and restoration boundary

Both arms install the same common tarball SHA-256 `073cd0605750f59b292acee740a439901e5090e9be5c1c746b7c61e8721d6717` from package base `ff7cb68c7c93f34333799517f0421d96b6913ece`, then the frozen historical GraphQL and verified-publication overlays. The final inventories differ only at `dist/raw/index.js`: **266 compiled files / 402 installed files**. Declarations and the recovery overlay remain identical.

The candidate RawStore source SHA-256 is `daccdb3304ed7314fd5c7d4a1b9e769dbcab9d73daea040307f7a129390cb2b7`; compiled hash is `eedcb3846007afd22494338f644cecb76305385bf008e9da4d80d87a379b4ac1`. The control's source hash is `fd91d1de941a69be23d563d4928a0a7b1e19c7375a3a6a87a1a2ee0573b8c7b4`, and its compiled hash is `dc9a7ee348ac96c7d7e8b748a5b622f5f507568840e55df082c5599659299b5b`. The actual installed trees are not archived; complete in-run inventory assertions and persisted digests are not an independent offline reinstall.

The current restoration is a normal forward commit, with no history rewrite. The following return to their exact `31d7468` bytes: `src/raw/index.ts`, RawStore README/MANUAL/MAINTENANCE/BLAST_RADIUS, `tests/raw-read-faults.test.ts` and `tests/raw-verified.test.ts`. The eight candidate reader tests are removed from current HEAD and remain at the evaluated commit. All runtime source and tests again match the pre-experiment control.

The experiment scripts/protocol and negative result remain. Only the workflow's push trigger is removed; its permissions and job body stay unchanged. **The preserved job expects a sized-reader candidate and intentionally fails its source proof on restored HEAD. Replay refers to the evaluated commit and recorded run.** The restored runtime has its earlier 130-test evidence plus this run's fresh control-arm measurements. The candidate's 138-test and native results are not relabeled as a newly executed restored-HEAD qualification.

## Immutable evidence and remaining work

Run **48875948288**, job **150304562396**, artifact **16568264596**, name `dominance-w05-graphql-sized-1ebbb5aadb623570d3aee897a7d0600db1affe84`: **10,227,346 ZIP bytes / 2,692 entries**. ZIP SHA-256 `560e5271a8761903f93773c394596107388c0267477a7d36d24160d354527e8b`. Exact size, hash and safe extraction paths were checked.

| Evidence | SHA-256 |
| --- | --- |
| `paired/report.json` | `e612b553052da07774056784b63f10fed4da22fa33a32485b206b2ced0432047` |
| `qualification.json` | `48fddc4e82116ce6e93c366a3fa79ce394f1f724beb2a573941282e8e2897268` |
| `preflight.json` | `c9c03142be5e93835e3feb07534cba073e92d789855e326dda0f1a156be78af1` |
| `paired/installation-proof.json` | `4537559bc438abdf57016d416dc669fa9e81823162bfbba38574621efe9460db` |
| `paired/pair-schedule.jsonl` | `b06b59dfdbc9361f47268eda95c727d43e2712393f56e776f74e60cb6432c324` |
| `foreground/report.json` | `3c59a40dc17eaf1971946df999c52ebb12b2e527249c3eb06889a363430e57a8` |
| `lifecycle/report.json` | `4b2e17d0422a146ab0f9d4d5fe064a91e45eb58db2e1340fbacb44fd6dff4396` |
| `storage-diagnostic/report.json` | `b283a2482c425cccd9c66f8d5ca3ed5840300700d0a58573dd78d32e8c9b63ef` |
| `sized-mutations/report.json` | `774fab9039c0cadd01ba7a63a05c92b0ae10d8d5a4365a19a90fd62abb4f5fbe` |
| `mutation/report.json` | `99a90597197ac1246934af3641996b9489556ae127b6c91e384bd098292ebb64` |

Environment: Ubuntu 24.04, Node v22.17.1, Linux x64 `7.0.0-1020-azure`, reported AMD EPYC 9V74, four logical CPUs, 16,760,320,000 bytes memory. Primary timing covers the actual installed reducer/storage/readback and excludes producer/capture, imports/decode, IPC, independent inventories, CLI recall and tokenization. Validation warms the filesystem; no cold-cache or universal performance claim is made. There were zero provider/model calls.

The remaining work is substantive storage design that reduces full historical validation while preserving recovery behavior, and a different description representation with complete facts and fresh model-utility evidence. Both holdout floors, original POST transport and production/release integration remain open. Keep [PR #245](https://github.com/gustavomhss/HuGR-Lean/pull/245) draft for lead review under `AGENTS.md`; no merge or release.
