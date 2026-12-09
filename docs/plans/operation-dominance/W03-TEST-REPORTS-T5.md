# W03 T5 — ragged array and mixed-schema column study

Development only. Freeze before scoring. Use the same 27 exact original
reports and T4 receipts; these are known development inputs, not holdouts.
Keep T1–T4 unchanged. T5 directly extends T3 (no second dictionary layer).

- A([lengths],column): flatten adjacent arrays into one column, retaining every
  array length, including zero. Reconstruct array boundaries in order.
- G([positions],column,...): split a mixed column into exact groups by ordered
  schema, with original zero-based row positions. Require a complete disjoint
  partition; every value and order remains recoverable. Group size and depth
  are bounded. Ordinary columns remain alternatives.
- Q(n,column): express a finite JSON array using a column representation
  when smaller. This permits grouping even when skipped or retried records
  interrupt runs of identical shape.
- K([values],"indices"): exact local categorical dictionary. Index characters
  0–9, a–z select a value in that list, one per row, preserving all occurrences.
  The dictionary is readable and contains original values, never a binary
  encoding of source data. Only use 2–36 categories and count all notation.
- Improve constant handling only through existing exact lexical comparisons.
  No synthetic fields, assertion identity removal, abbreviated identifiers,
  numeric rounding, or changed reporter invocation. All alternative costs
  are actual tokenizer counts. Bound recursion, row count, expansion and
  cumulative encoder planning work; refuse unsupported inputs.

Separate versioned decoder validates every grouping, count, position, and
reference, exact source layout, byte count and SHA-256. Independent controls
exercise mixed schemas, empty arrays, altered partition, out-of-range category
and truncation. Preserve nonzero controls, stderr and all native fallbacks.
T5 is scored alone against T4 effective tokens; no selecting historical
winner per fixture. Floor 40%, target 70–90% including retry cohorts.
Production source, activation and dependency manifests remain unchanged.
After this bounded development experiment, freeze an arm for a fresh
independently designed third cohort; do not tune indefinitely on known reports.
