# Exact-SHA protocol 4 Linux CI capture

These are the unchanged GitHub Actions artifact bytes from run 47556862665,
attempt 1, on source commit 434653ed9cb47e69fd2fbac1f64bfd3525fa89cb:
https://github.com/gustavomhss/HuGR-Lean/actions/runs/47556862665

The API receipt records the successful job and every step, and the artifact's
server-reported SHA-256. The local download has that same digest. Its twenty
original files include checkout/workflow identity, the 36-test log and eighteen
native fixture captures. The manifest indexes every member. The adjacent
identity.json and report.json are byte-exact readable copies of their members.

CI checked HEAD == GITHUB_SHA == workflow SHA, preserved production tree
e5a69c3cbfea67883664e379e33161c044b1f9fd, and passed structure, typecheck, build,
the complete frozen-bundle gate, all 36 focused tests and the deterministic
native fixture. Runtime: Ubuntu 24.04 / Node 22.17.1; unmodified OpenCode 1.18.17
binary 2fee0aef0b324aee38da52198a39bc344737996a4f0a9fc7926daafe9a0a28c2.

The fixture made one local completion request, observed one SDK attempt and its
outer span, reconciled the official event stream and real session export, and
counted 42 input + 7 output synthetic tokens exactly once. It made no real
provider request or frozen-corpus trial. Raw CLI streams remain literal. This
receipt qualifies the tooling at the source SHA above; it is not a CI run of
this later documentary checkpoint and not evidence of Big Pickle availability,
real savings, semantic grades or promotion.
