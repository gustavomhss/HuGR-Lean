# Independent historical TAP audit

Offline reconstruction from the immutable CI archive; no model calls and no package execution.

Archive SHA-256: `ef1ee65b70a3bdeee6713a54f0f96ec5099a127712e5c7932034a4b0a552c789`. Evidence commit: `20f1208968cfc09f96b6bf7db2b072ff1b1cf26d`.

## Complete per-task accounting

| Task | First input | All input | Output | Cached input subset | Reasoning subset | Total | Requests | Recalls | Task seconds |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| r1-native | 4712 | 11643 | 3291 | 5096 | 2410 | 14934 | 2 | 1 | 21.764179 |
| r2-native | 4712 | 11643 | 3298 | 11496 | 2410 | 14941 | 2 | 1 | 20.029127 |
| r3-native | 4712 | 11643 | 3291 | 11496 | 2410 | 14934 | 2 | 1 | 20.467213 |
| r1-lean | 4656 | 19045 | 3829 | 11868 | 2767 | 22874 | 3 | 3 | 24.385215 |
| r2-lean | 4656 | 19045 | 3833 | 18140 | 2767 | 22878 | 3 | 3 | 26.827870 |
| r3-lean | 4656 | 18018 | 2817 | 15580 | 1876 | 20835 | 3 | 2 | 19.900400 |

## Every provider call

| Task/call | Input | Output | Cache subset | Reasoning subset | Total | Requested recall |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| r1-native/1 | 4712 | 2154 | 500 | 1949 | 6866 | find 'noncolliding reference-shaped' |
| r1-native/2 | 6931 | 1137 | 4596 | 461 | 8068 | final answer |
| r2-native/1 | 4712 | 2159 | 4596 | 1949 | 6871 | find 'noncolliding reference-shaped' |
| r2-native/2 | 6931 | 1139 | 6900 | 461 | 8070 | final answer |
| r3-native/1 | 4712 | 2154 | 4596 | 1949 | 6866 | find 'noncolliding reference-shaped' |
| r3-native/2 | 6931 | 1137 | 6900 | 461 | 8068 | final answer |
| r1-lean/1 | 4656 | 2144 | 500 | 1947 | 6800 | find 'ok 4' |
| r1-lean/2 | 6851 | 179 | 4596 | 15 | 7030 | find 'ok 5'; find 'Subtest:' |
| r1-lean/3 | 7538 | 1506 | 6772 | 805 | 9044 | final answer |
| r2-lean/1 | 4656 | 2154 | 4596 | 1947 | 6810 | find 'ok 4' |
| r2-lean/2 | 6851 | 179 | 6772 | 15 | 7030 | find 'ok 5'; find 'Subtest:' |
| r2-lean/3 | 7538 | 1500 | 6772 | 805 | 9038 | final answer |
| r3-lean/1 | 4656 | 1553 | 4596 | 1373 | 6209 | find 'ok ' |
| r3-lean/2 | 6514 | 130 | 4596 | 46 | 6644 | lines 220-243 |
| r3-lean/3 | 6848 | 1134 | 6388 | 457 | 7982 | final answer |

All 15 generation IDs are unique and agree between receipt and response. All calls used `meta/muse-ember-1.1:free` from Meta, reported zero cost, and returned HTTP 200. Requests retain Meta-only routing, zero price ceilings, no fallback, temperature 0, default reasoning and output cap 8192. All request/response hashes and 11 installed recall outputs verify. All literal results are exact original source spans; the range follows the existing CLI line-range join without a final LF.

## Mechanism and limits

The production display saved 280 of 10,895 UTF-8 bytes. First input fell 4,712 → 4,656 tokens (56 tokens, 1.19%). Original used two generations per task; Lean used three. Summed input rose 34,929 → 56,108, output 9,880 → 10,479, total 44,809 → 66,587 (+48.60%). Cached input is included and reasoning is already part of output.

The first two Lean calls total 40,523 tokens, 4,286 below the complete original tasks. The three additional third calls add 26,064 tokens: 21,924 input and 4,140 output. Their net contribution produces the 21,778-token regression. This is an accounting decomposition, not a valid proposal to stop Lean after two calls: no Lean final answer existed then.

In repetitions 1–2, Lean queried `ok 4`, then `ok 5` and `Subtest:`. In repetition 3 it queried `ok `, then lines 220–243. All original repetitions queried `noncolliding reference-shaped`. The initial full question/observation repeats unchanged on each continuation; previous assistant messages, reasoning summary, opaque reasoning details and tool results also remain. Additional investigation therefore resubmits the large diagnostic context. Some source rows returned by later searches were already in earlier searches; per-call JSON records their overlap.

The trace supports a plausible link between omitted passing-test context and additional investigation, but three pairs cannot establish causal or population effects. Reading the original is valid behavior. The response accounting does not isolate provider tokenization of individual message fields, so serialized byte sizes are reported separately. No new semantic judgments were performed by this audit.

## npm 0.10.2 identity

The actual npm archive downloaded from `https://registry.npmjs.org/hugr-lean/-/hugr-lean-0.10.2.tgz` has SHA-256 `d1303a0dbcc0c19de2b0f468387de41d1025c5dc3af6f908fb9341c7cdde54ec`. The archived source package has SHA-256 `b46238c5f2fee220ec49a130334ff3b30c00463768a6b64bbbe33bb89bfcccb8`. All 18 `dist/core/*.js` and two `dist/raw/*.js` entries match byte for byte. All 310 historical distribution inventory entries verify. Source diff between `fc5f8ef8` and `9cf600113` is empty for core, raw, summarize captures and types. `baseline-identity.json` lists every compared file and digest. Whole-package identity is explicitly not claimed.

## Reproduction

```sh
python3 audit_historical.py --archive ci-49034517783-1.zip --npm hugr-lean-0.10.2.tgz --repo /path/to/HuGR-Lean --output /path/to/new-audit
```

The script only reads JSON, ZIP/tar members and Git objects; writes derived audit files plus the already archived historical package; and asserts pinned hashes. It never executes research-branch or package code, contacts a model, or changes historical evidence.
