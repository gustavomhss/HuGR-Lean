# Independent checks

`audit.py` reads raw provider response bytes without importing the execution
harness. Its retained result is `audit.json`: 716 checks passed, covering unique
IDs, response/receipt digests, provider/model parameters, input+output arithmetic,
reasoning/cache subsets, first-final stopping and tool-only continuations.
The audit explicitly permits a retained task-budget negative; it does not
convert a missing answer into an infrastructure or quality PASS.

`reconciliation.json` records 6/6 reproduced CI outputs. Four are byte-identical;
only absolute execution paths in calls/tasks needed normalization. Every global
and per-task usage component agreed with the separate standard-library audit.

`historical-ids.json` compares the 42 new generation IDs to the union of 121 IDs
from the three pinned historical archives. There are no overlaps. Hashes identify
all archives and the ID sets.

`observation-tokens.mjs` / `.json` use the fixed local tokenizer proxy and retain
all five cases, including identity and reductions below 70%. They are separate
from provider-reported full-task costs and from semantic grading.

Quality is in `../review/`; the two reviewers' files were fixed before costs and
arm labels were opened. No new model calls occurred in these checks.
