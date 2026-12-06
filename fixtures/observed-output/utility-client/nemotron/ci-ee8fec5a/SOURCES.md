# Exact-SHA protocol 6 Linux CI capture

These are the unchanged GitHub Actions artifact bytes from run 47564892789,
attempt 1, on source commit ee8fec5a933ef9da86520079b20ad332b3435e76:
https://github.com/gustavomhss/HuGR-Lean/actions/runs/47564892789

The API receipt records the successful job, every step and the server-reported
artifact SHA-256. The local archive has the same digest. Its twenty original files
include checkout/workflow identity, the 40-test log and eighteen native fixture
captures. The manifest indexes every ZIP member. Adjacent identity.json and
report.json are byte-exact readable copies.

CI verified HEAD == GITHUB_SHA == workflow SHA, retained production source tree
e5a69c3cbfea67883664e379e33161c044b1f9fd, and passed structure, typecheck, build,
all three frozen-bundle gates, all 40 focused tests with no skips and the native
local fixture. Runtime: Ubuntu 24.04 / Node 22.17.1; unmodified OpenCode 1.18.17
binary 2fee0aef0b324aee38da52198a39bc344737996a4f0a9fc7926daafe9a0a28c2.

The fixture used the native OpenRouter adapter and the Nemotron request controls.
It made one local request, observed one SDK attempt and its parent, reconciled
14,843 original SSE bytes / 72 events with the session export and counted
42 input + 7 output = 49 synthetic tokens exactly once. Raw CLI streams are empty.
It used no real provider credential and made no real-model or corpus call.

This receipt qualified tooling before the first real Nemotron corpus session.
It does not measure utility or prove CI for a later documentary commit. Separate
corpus captures and agent grades provide the subsequent evaluation evidence.
