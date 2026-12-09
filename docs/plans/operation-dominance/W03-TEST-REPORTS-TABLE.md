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
