# W03 — direct exact table representation (development)

Owner requires substantial improvement over lexical L2. Freeze T1 before
running against the two already inspected datasets; neither is an independent
holdout. Retain all 27 original reports, including nonzero and small controls,
and the earlier S2/JSON-v2/L2 results. Reuse the bounded original JSON parser
and layout recognizer, not the old nested encoders. One self-contained readable
representation with original SHA-256 and original byte length.

- Ordered object schemas preserve exact key lexemes; canonical keys only may
  be factored. Constant columns are exact JSON lexemes/subtrees. FullName may
  be derived only using the already proven exact ancestorTitles + title rule.
- Consecutive rows sharing the same ordered schema may become column tables.
  Table row count/order is explicit. Columns may be literal sequences, one
  repeated value, sparse exact exceptions, or exact nonnegative timestamp
  offsets from an integer base. No rounding, timestamp normalization or
  omitted unique source data. Decimal suffixes are copied literally.
- A shared dictionary of exact canonical strings/string arrays and repeated
  readable string fragments may be used, with explicit reference/concatenation
  syntax. No opaque binary compression, semantic equivalence heuristic or
  machine-only base64. Use actual tokenizer cost for alternative selection.
- Decoder must enforce document/definition/row/node/expansion limits before
  materializing expanded output, preserve order and reconstruct exact source
  layout and digest. Reject missing references, malformed column counts,
  changed digests and unsupported source layouts. No production activation.
- Evaluate frozen T1 alone, and compare to L2 without choosing the winning
  arm per fixture. Any non-smaller or refused candidate remains native;
  original nonzero controls unchanged, stderr untouched. All headings and
  reconstruction definitions count. Record per-case, per-family, eligible,
  retry, global and combined-stream metrics. Target 70–90%, floor 40%.
  A successful development result requires another new holdout, model utility,
  independent resource-budget review and installed native proof.


## T1 result

[Run 48210388638](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48210388638)
passed at `efdaa39a800885d31c985afeba935fb2de264ff5`. All 27 original
observations accounted for; zero errors. The frozen product tree stayed
unchanged. [Artifact 16240742543](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48210388638/artifacts/16240742543)
ZIP SHA-256 independently checked:
`121e8488924908a141ba82976737fe794c6ce9485d11b8a3f2f4e335bd0c3152`.

| Cohort | L2 | T1 |
| --- | ---: | ---: |
| Initial eligible aggregate | 67.07% | 81.29% |
| Initial Jest | 65.14% | 82.84% |
| Initial Vitest | 56.37% | 67.30% |
| Initial Playwright | 70.34% | 84.14% |
| Prior holdout eligible aggregate | 63.65% | 74.18% |
| Prior holdout Jest | 64.14% | 74.07% |
| Prior holdout Vitest | 58.28% | 65.25% |
| Prior holdout Playwright | 65.11% | 77.00% |
| Prior holdout retry aggregate | 53.85% | 59.77% |
| Prior holdout Jest retry | 53.68% | 54.94% |
| Prior holdout Vitest retry | 46.39% | 53.68% |
| Prior holdout Playwright retry | 56.02% | 63.40% |

The prior holdout aggregate including stderr is 73.33% eligible, 69.26%
global. Retry combined is 56.23%, Jest alone 43.37%. All numbers are
development replays. No fresh holdout or product qualification. Vitest and
retry target misses remain open.

## T2 follow-up — freeze before execution

Keep T1 and its receipts unchanged. Reuse its exact table grammar/inverse.
Extend only dictionary planning and selection: admit repeated exact
nontrivial compact object/array subtrees up to 8192 characters; use a literal
reference only when actual local token cost is smaller than the direct
representation. Prioritize exact multiline tails/prefixes and full contiguous
stack runs before the fragment cap. Compare selected fragment plans using
token costs rather than merely greedy earliest/longest ordering. Deduplicate
unused definitions and compact their IDs; no loss of data or abbreviation of
unique identifiers. Preserve exact original hashes and decoder tests. Report
T2 separately against T1 on the same 27 development inputs; no selecting
between T1/T2 per fixture. All prior misses retained. The target remains
70–90%, floor 40%, including a separately measured retry cohort. The research
decoder is not production-qualified.
