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


## T5 disposition

[Run 48212895586](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48212895586)
passed at `c2d929af02808c27f7e80a408d179bbda4ec01b1`: all 27
observations, zero errors. The four new inverse grammar controls and
invalid partition/category controls passed. Production tree unchanged.
[Artifact 16241082429](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48212895586/artifacts/16241082429),
CI-reported ZIP digest
`3eb32056073a91eaea3eb1e3442b6a03f62ea5e2ec2b1843b9cf80876fd8e7e7`.

| Cohort | T3 | T4 | T5 |
| --- | ---: | ---: | ---: |
| Initial eligible aggregate | 83.07% | 83.07% | 83.14% |
| Initial Jest | 85.29% | 85.29% | 85.91% |
| Initial Vitest | 73.42% | 73.42% | 73.05% |
| Initial Playwright | 84.63% | 84.63% | 84.61% |
| Complex eligible aggregate | 75.08% | 75.41% | 76.14% |
| Complex Jest | 76.01% | 76.46% | 77.31% |
| Complex Vitest | 68.91% | 69.04% | 68.43% |
| Complex Playwright | 76.60% | 76.95% | 78.05% |
| Complex retry aggregate | 62.98% | 64.99% | 63.22% |
| Complex Jest retry | 65.37% | 68.17% | 65.11% |
| Complex Vitest retry | 59.08% | 59.94% | 58.06% |
| Complex Playwright retry | 63.14% | 65.16% | 63.93% |

T5 improves complex eligible volume by 1,131 tokens over T4 (0.73 percentage
points) but increases retry output by 455 tokens. Complex combined-stream
eligible 75.27%, global 71.07%, retry 59.48%. No target waiver. Do not
select historical winners per observation or adopt T5 solely for its
marginal aggregate advantage. All three remain research-only.
Stop tuning these same two development datasets. Freeze T3, its T4
definition-only optional fallback policy, and T5 as separate comparison
arms for a third controlled cohort; select at family/arm level only after
independent measurements, complexity and utility review. No runtime
registration, merge, new provider requests or release.
