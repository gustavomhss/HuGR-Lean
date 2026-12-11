# W05 GraphQL — rolling scan and template diagnostic result

## Disposition: reject both candidates and restore the control

**Rolling scheduling did not establish a consistent improvement, and the separate description-template format increased tokens. Both proposals are rejected for adoption.** The current PR restores the runtime, scan tests and RawStore module documentation exactly to verified-publication control `2a0d1b6648cd1f349827177f2febccacbfe6e104`, retaining `putVerified` and all earlier work. Production qualification remains **HOLD**.

Evaluated experiment: [`0da699a448bb08c6b4030ee9b938e5435b5b6f10`](https://github.com/gustavomhss/HuGR-Lean/commit/0da699a448bb08c6b4030ee9b938e5435b5b6f10). Frozen control: [`2a0d1b6648cd1f349827177f2febccacbfe6e104`](https://github.com/gustavomhss/HuGR-Lean/commit/2a0d1b6648cd1f349827177f2febccacbfe6e104). The [prospective protocol](W05-GRAPHQL-ROLLING.md) remains preserved with an execution pointer.

One prospective [Linux CI run, 48854328412](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854328412), completed without a source correction or rerun. Typecheck, regression, builds, mutations, paired correctness, diagnostic integrity and bounded native controls passed. The final strict numerical gate correctly failed growing-store latency and the holdout token floors; artifact upload succeeded.

The **134-test and fresh 67 + 8 native candidate results below bind the evaluated rolling source**. The restored source returns to the original 130-test suite and the earlier [verified-publication evidence](W05-GRAPHQL-VERIFIED-RESULT.md), evaluated at `48b45e7be59794eec0b4a650a4ff69732e36543a` in [run 48847631453](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48847631453). This experiment also freshly measures that exact restored implementation as its baseline arm. Neither fact is a newly executed restored-HEAD qualification.

## What was tested

The rolling candidate replaced fixed groups of four record validations with four workers that refill when a slot finishes. It preserved the literal per-record validation, existing reader, complete enumeration, input-order result staging, final cache publication and sort. An explicit stop flag prevented assignment after an observed rejection, including falsy rejection reasons; all launched workers drained before the original lowest-input-index rejection was propagated.

All source outside `scan` remained identical to the control, including `putVerified`, the reader, expiry, eviction, permissions and lock/crash recovery. Public declarations did not change. Indexed settled-result metadata added overhead proportional to the bounded record count, with at most four active record validations. This was a scheduling hypothesis; it did not remove the full historical-record validation work.

## Same-run paired latency

All **176 admitted calls per arm and scenario** are included. Quantiles use the original nearest-rank method; no observations were removed.

| Scenario | Arm | p50 ms | p95 ms | Maximum ms | Calls at least 10 ms |
| --- | --- | ---: | ---: | ---: | ---: |
| Fresh store | Verified batch-four control | 5.727549 | 8.117540 | 24.571161 | 4 |
| Fresh store | Rolling four | 5.680170 | 7.692774 | 16.492058 | 2 |
| Growing store | Verified batch-four control | 26.860713 | 39.003914 | 46.649925 | 161 |
| Growing store | Rolling four | 26.023035 | 40.316120 | 46.545899 | 157 |

Growing-store p50 falls 3.1186%, but **p95 rises 3.3643%**. The candidate is faster in only **87/176 pairs**. Median paired difference is **+0.080106 ms**, with median paired ratio **1.002337**. Wins are 44/88 when the baseline runs first and 43/88 when the candidate runs first. Both stores finish with **176 records / 9,074,840 serialized bytes**.

Fresh-store p95 falls 5.2327%, but the candidate wins only **88/176 pairs**, with median paired difference **−0.014299 ms**. Order-specific wins are 33/88 baseline-first and 55/88 candidate-first. These observations do not establish a consistent speedup. Both fresh-store p95 values already meet 10 ms; both growing-store values fail it.

The prior run's 39.475089 ms is not this experiment's control. This single run does not establish a universal regression, but it provides no adequate benefit to justify adopting the additional scheduling machinery. The original gate remains **p95 <10 ms in each scenario across all admitted calls**.

## Correctness and primary token gates

- **134/134 raw/plugin tests PASS**, zero failures/skips, including four additional rolling scan cases.
- **14/14 architecture/documentation tests PASS**; semantic typecheck, source preflight, repository checks and all three builds PASS.
- The existing skipped verified-readback mutation and both new rolling mutations fail their intended assertions in isolated copies. Disabling stop causes seven reads where six are expected; premature rejection settles while readers remain held. Each scan mutant produces exactly one intended failed test, exit 1, no signal or loader/type error. Actual source hashes remain unchanged.
- **608 matched pairs / 1,216 actual reducer calls**, retaining all 38 original cases, 24 eligible and 22 admitted.
- **704 distinct actual CLI recall IDs and full byte-exact recall files**; **512 exact native refusals**, with no refusal record created.
- Complete record-set histories, serialized occupancies and lock absence verified; **616 grouped evidence checks per arm PASS**.
- All four workers exit zero, with no signal/stderr and 609 IPC messages each. Eight rounds balance every case first in each arm four times per scenario, with admitted first order 88/88. Only one measured reducer call is active; 152 trailing pure diagnostics remain separate.

Full visible outputs, including each actual recovery footer, are tokenized. The following rolling-candidate ranges contain 16 decisions per original four-case cohort.

| Cohort | Native tokens | Visible-token range | Reduction range | Passing decisions |
| --- | ---: | ---: | ---: | ---: |
| Development compact | 31,854 | 7,703–7,714 | 75.7833–75.8178% | 16/16 |
| Development pretty | 51,480 | 7,704–7,717 | 85.0097–85.0350% | 16/16 |
| Holdout compact | 33,154 | 14,265–14,278 | 56.9343–56.9735% | 0/16 |
| Holdout pretty | 53,548 | 19,323–19,333 | 63.8959–63.9146% | 0/16 |
| V3 compact | 26,646 | 7,290–7,311 | 72.5625–72.6413% | 16/16 |
| V3 pretty | 42,568 | 7,286–7,304 | 82.8416–82.8839% | 16/16 |

Both arms pass 64/96 decisions and fail **32/96**, entirely the two holdout cohorts. Membership, denominators and the exact integer gate `after * 10 <= before * 3` remain unchanged. No admission or semantic guarantee was weakened to cross a floor.

## Measured negative template diagnostic

The separate prototype replaces repeated description wording with a self-contained inline legend derived from each visible body and its names. Exact reconstruction passed. Actual tokenization with pinned **`@dqbd/tiktoken` 1.0.22 / `o200k_base`**, using the original special-token options and including the legend and unchanged actual footer, shows a worse result:

**Every admitted view saves 164 bytes but adds 83 tokens. Every four-case cohort adds 249 tokens.**

The diagnostic checks 128 eligible holdout observations: **96 transformed admitted views and 32 unchanged laboratory refusals**, covering 32 hypothetical cohort decisions. All 32 decisions worsen numerically, with zero improvements or ties. All already failed and all still fail.

| Layout | Current visible tokens | Hypothetical visible tokens | Current reduction | Hypothetical reduction |
| --- | ---: | ---: | ---: | ---: |
| Compact | 14,265–14,278 | 14,514–14,527 | 56.9343–56.9735% | 56.1833–56.2225% |
| Pretty | 19,323–19,333 | 19,572–19,582 | 63.8959–63.9146% | 63.4309–63.4496% |

Compact reduction loses 0.751041 percentage points per decision; pretty loses 0.465003. Across all 128 observations the prototype adds **7,968 tokens**. The three unique body sizes change from 8,866 to 8,702 bytes, 8,671 to 8,507 bytes and 8,659 to 8,495 bytes. These byte savings therefore do not justify the representation.

The diagnostic persists six case/layout bodies and all 96 hypothetical full views. Primary inputs and outputs remain unchanged, all source/body/footer bindings pass, and no producer, reducer or model is invoked by this diagnostic. Its disposition is `DIAGNOSTIC_ONLY_NO_PROMOTION`; it never replaces a primary gate. Model utility and production qualification remain false.

Author verification checked all receipts and arithmetic. Root separately decoded all 96 persisted hypothetical bodies with an independent Python decoder, compared exact original body and footer bytes, checked the 32 unchanged refusals and recomputed all 32 cohort decisions. This uses actual CI token receipts; no independent local tokenizer rerun is claimed.

## Fresh bounded native evidence

The evaluated rolling installation passes **67/67 foreground and 8/8 lifecycle controls**, with **102 + 12 actual local HTTPS request receipts**. All 38 original cases, 24 eligible and 22 admitted are preserved.

An independent native audit passed **3,183 assertions on its first execution**. It compared 39 persisted visible outputs, including 16 exact native refusals and 23 pinned compact bodies, and checked 23 actual CLI recall receipts. Both native installation proofs equal the paired proof; final inventory digests agree.

| Native cohort | Native tokens | Visible tokens | Reduction | 70% floor |
| --- | ---: | ---: | ---: | --- |
| Development compact | 31,854 | 7,705 | 75.811515% | PASS |
| Development pretty | 51,480 | 7,705 | 85.033023% | PASS |
| Holdout compact | 33,154 | 14,268 | 56.964469% | FAIL |
| Holdout pretty | 53,548 | 19,328 | 63.905281% | FAIL |
| V3 compact | 26,646 | 7,311 | 72.562486% | PASS |
| V3 pretty | 42,568 | 7,298 | 82.855666% | PASS |

Truncation retains exit 18 and identical 16,446-byte output receipts. SIGINT/SIGTERM before body preserve the expected statuses; SIGTERM after an independently observed prefix retains exit 143 and identical 15,371-byte output receipts, with the exact 8,190-byte source prefix. Post-native signal controls retain 130/143 with native reaping and wrapper survival witnesses.

Ambiguous storage lock returns the original 26,464-byte body with exit zero, **1,036.918413 ms after send**, within the frozen 700–4,000 ms bound. The foreground idle witness observes 8,190 source-prefix bytes at 516.674362 ms, before suffix release at 617.040548 ms.

These controls qualify the exercised loopback **HTTPS GET foreground PTY route**. They do not qualify the original archived POST transport, arbitrary consumer closure, producer hard kill, every stream/process contract, model utility or production integration.

## Installation, audit and restoration boundary

Both lanes actually install the same common package from `ff7cb68c7c93f34333799517f0421d96b6913ece`, tarball SHA-256 `073cd0605750f59b292acee740a439901e5090e9be5c1c746b7c61e8721d6717`. The historical nine-file GraphQL overlay is explicitly the base stage. Both lanes then receive the same three verified-publication overlays: compiled RawStore, its declaration and the recovery overlay. Only the candidate receives the rolling RawStore.

Complete final inventories differ **only at `dist/raw/index.js`**, with 266 compiled files and 402 installed files. The control's build and installed digests match the previous verified candidate: `58f5b64def2d16d18c809012c9a07339968915c8dd14d128f4113ab2f26006bd` and `2a2b69254acf1c15d643abf5404d0cfc7689aa365bbac3d06641af94e8e12187`. The rolling installed digest is `3e1fd9286658f9821815b54c2b591105091a5b0bd67c7e311126a6890569bda1`.

Independent paired and native reviewers audited the downloaded artifact. Root independently recalculated primary quantiles and cohort decisions, inspected CI logs and checked the diagnostic with a separate decoder. No product source or CI evidence was changed during these audits.

The restoration returns these six paths byte-for-byte to control `2a0d1b6648cd1f349827177f2febccacbfe6e104`:

| Restored path | SHA-256 |
| --- | --- |
| `src/raw/index.ts` | `fd91d1de941a69be23d563d4928a0a7b1e19c7375a3a6a87a1a2ee0573b8c7b4` |
| `tests/raw-scan.test.ts` | `bd73c616bc8d52a33bedb50cfc74a84702c024a2e1bbe57f49bfd74d1fdc62a4` |
| `src/raw/README.md` | `e8fcdf9aa2195de98ec6553fd0806d4fdeadef08b351f740bc183db2369b1555` |
| `src/raw/MANUAL.md` | `0e7ee414ae569ff82645a70a4314482b015db3f4e79d4ee5cb10d6b5a3057e90` |
| `src/raw/MAINTENANCE.md` | `c66517cc24d6e15742442aadebb1e9c4ab26f5b25df6f16f1427e21796ee063c` |
| `src/raw/BLAST_RADIUS.md` | `54c4c475fa7f8d6aadcba2f065482ea3a996ee94906e5598be24b55b26c0e505` |

The evaluated commit, scripts, protocol and negative results remain available. Only the rolling workflow's push trigger is removed; its permissions and entire job body remain unchanged. This makes the historical experiment manual-only. **The preserved job expects a rolling candidate different from its frozen control; running it on the restored HEAD intentionally fails its source/installation proof.** Replay refers to the evaluated commit and recorded run, not current-HEAD qualification.

This is a normal forward restoration commit, with no history rewrite or unrelated source change. No extra benchmark run is needed to establish exact identity with the already exercised control. The current runtime and original 130-test suite use their earlier evidence, plus this run's fresh baseline measurements, as explicitly distinguished above.

## Immutable evidence

Run **48854328412**, job **150227886114**, artifact **16558959132**: `dominance-w05-graphql-rolling-0da699a448bb08c6b4030ee9b938e5435b5b6f10`, **10,594,394 bytes / 2,793 entries**. Downloaded ZIP SHA-256 is `4cc0b15eeaf5211663442b2e236708004839a3b9cde9c3e72964c2b87563b3c0`; exact size, digest and extraction paths were checked.

| Evidence | SHA-256 |
| --- | --- |
| Evaluated RawStore source | `36db32b44b026840ce8839376618d8ddd8a21c691ea930adc36ec39687d6bfb7` |
| Evaluated compiled RawStore | `49b26d6fffa5eede1372b5cb0f51576167f293dab8210da3f9df7e6abbae4577` |
| `paired/report.json` | `d2da947bea9ae41adf08256b323e6a1a574ea3c1915bc37932a00d1e857134f0` |
| `qualification.json` | `5294775a52ca29c7b9ab1a1ce95ba4e957be90efef750159c75b9b486fbb8347` |
| `paired/installation-proof.json` | `ebba73f87e8b0788a06f16623b5feca8008ea3b27a4b3fc6c4e7f61ab9681bb4` |
| `paired/pair-schedule.jsonl` | `b06b59dfdbc9361f47268eda95c727d43e2712393f56e776f74e60cb6432c324` |
| `mutation/report.json` | `2f82e5d8afcad9abc88a00814c909c81d497487456644bf80ea0ffe6cc12ccfa` |
| `rolling-mutations/report.json` | `41afd858bc532dba5f9aab22ce13cc3a64cf155c73473c3bd0196e08e0eb40ac` |
| `foreground/report.json` | `d5912449ca5995b4c3a73db12521c86ce6cbdb940571133cb7b959d5549da1ae` |
| `lifecycle/report.json` | `29db95a3e2d9023fdb7d43748e4d22005712fe0f7e929a0a84a737811cec1faf` |
| `preflight.json` | `a4110d06a2e74e4ca6f685c0a12eab8296bc11f6c2c6feb017284e336ecebc9f` |
| `holdout-name-templates/report.json` | `7154cf69a6c89038c26cc608c58781ad93085b19501142b42c09189ee744f4d9` |

## Limits and remaining blockers

Environment: Ubuntu 24.04, Node v22.17.1, Linux x64 7.0.0-1018-aws, reported Intel Xeon 6975P-C, four logical CPUs and 16,464,277,504 bytes of memory. The timer covers the actual installed reducer, storage and readback, excluding producer/capture, imports/decode, IPC, external inventory scans, CLI recalls and tokenization. Same-worker caches are possible; no cold-cache, universal-performance or storage-stage decomposition claim is made.

The artifact includes all 704 paired recall files. Some native outputs/recalls and the installed package trees are supported by fresh in-run byte/inventory assertions and persisted digest receipts, rather than a second offline replay of absent files. Independent audits recompute token arithmetic from actual CI receipts; local `o200k_base` retokenization was not performed. There were zero provider/model calls and 114 local native-study requests.

Growing-store latency, both holdout token floors, current-display model utility and production/release integration remain open. A future storage hypothesis must account for the full record-validation work and receive its own prospective qualification. The description-template experiment is measured negative evidence and must not be presented as token savings.

Keep [PR #245](https://github.com/gustavomhss/HuGR-Lean/pull/245) draft for lead review under the repository instructions. No merge or release.
