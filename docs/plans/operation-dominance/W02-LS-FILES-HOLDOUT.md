# W02-B — independent git ls-files holdout

Status: CONTRACT_FROZEN; no production activation.
Candidate: P5 from [W02 path feasibility](W02-PATH-FEASIBILITY.md), exact
successful source `3a5a13d987d0085a2578253bf501c1a3c7d09bc5`.
Use its unchanged P5 parser, encoder and decoder. Only the measurement harness
may change. Do not tune P5 against these holdouts and still call them unseen.

Four new repository commits selected for ecosystem diversity, not expected gains:

| Checkout ID | Repository | SHA | Source glob |
| --- | --- | --- | --- |
| datafusion | apache/datafusion | d97e368e5c5e33ef855a718db1dab3284c871732 | *.rs |
| kubernetes | kubernetes/kubernetes | 3884014a41b3ce9c736bec6831b1b711229e4b75 | *.go |
| junit | junit-team/junit-framework | c77327041996475e26c0ef225c9598d8cfeabba9 | *.java |
| fastapi | fastapi/fastapi | 23f37aecf66e23d027c0603f9f04b40a400b9f1b | *.py |

For each: plain git ls-files; git ls-files -- <source glob>; git ls-files -- '*.md';
git ls-files -- '__hugr_holdout_absent__'; git ls-files -z (negative machine-format
control); git ls-files --stage (negative alternate grammar). Literal argv, no shell
expansion, clean detached depth-one checkout, no source code execution, no network
or model calls during measurement. Record source identity, Git version, command,
stdout/stderr hashes, exit, exact inverse hash, tokens, and disposition. Treat
NUL and stage forms as unchanged preservation controls; report them separately
and include them in global holdout totals. All 24 observations must be accounted
for; nonzero and unknown behavior remain native.

The eligible development candidate is the single P5 representation, not the best
of several variants per case. Report weighted native and effective o200k_base
tokens for each repository, for 12 non-empty-intended plain/source/docs
observations and separately for the four deliberately empty cases. Report the
eight preservation controls and global denominator. A cohort miss remains a
miss; do not exclude a naturally concise case after seeing it. Verify each
replacement reconstructs the exact original bytes. Run the independent decoder
controls from the development pilot. No claim of agent comprehension, safe
native capture, installed-package reach or completed W02-B from this holdout.


## Result — unchanged P5, independent holdout

[Run 48199497361](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48199497361)
passed, exact workflow candidate `d96745b68f19a3e2aa8564e7369f21a859e9b690`.
The source-equivalence check confirmed the frozen P5 codec and controls were
unchanged. All 24 observations were accounted for, zero errors.
[Artifact 16234968322](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48199497361/artifacts/16234968322);
CI-reported ZIP SHA-256 `7be9475333dd7329030356ebb4848be526a7e6b1c607247db34d11a7f1a15692`.

| Repository / scope | Cases | Native tokens | Effective tokens | Reduction |
| --- | ---: | ---: | ---: | ---: |
| DataFusion eligible | 3 | 76,045 | 35,741 | 53.00% |
| Kubernetes eligible | 3 | 975,116 | 369,496 | 62.11% |
| JUnit eligible | 3 | 87,168 | 33,252 | 61.85% |
| FastAPI eligible | 3 | 66,461 | 41,238 | 37.95% |
| All eligible | 12 | 1,204,790 | 479,727 | 60.18% |
| Empty controls | 4 | 0 | 0 | n/a |
| Preservation controls | 8 | 2,752,169 | 2,752,169 | 0.00% |
| Global | 24 | 3,956,959 | 3,231,896 | 18.32% |

Disposition: aggregate numerical floor PASS; preferred target not reached.
FastAPI per-repository sensitivity remains below floor, explicitly retained.
The eligible cohort is Kubernetes-heavy; do not interpret its weighted mean as
a universal workload result. P5 remains a candidate: no production registration,
model utility evidence, or installed native process qualification. Do not
optimize this holdout and reuse it as unseen data. Move to the next families
while keeping W02-B pending the remaining gates.
