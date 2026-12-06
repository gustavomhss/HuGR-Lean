# Frozen Nemotron corpus: original native captures

One execution of protocol 6 completed on source commit
`ee8fec5a933ef9da86520079b20ad332b3435e76`, after exact-SHA Linux CI run
[47564892789, attempt 1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47564892789).
The runner exited 0. All 34 physical sessions were attempted once, in the frozen
order, with 40 logical cells. Six task cells reuse identical native sessions;
they are not additional provider calls. No repair turn or runner retry occurred.

The executable bundle manifest remains
`dee2a3dedfee0ae64b8607478da3de07480c795e63eb6aa0c8d1856fc5440e25`.
Its original prompts, question/rubric, two trials, conditions, no-gain controls,
model, provider and request controls were unchanged during this execution.
The retained production implementation is `3e9dc5ef99213efc9616e58ea1674d3b85b990d4`,
source tree `e5a69c3cbfea67883664e379e33161c044b1f9fd`.

## Original files and readable copies

`native-corpus.tar.gz` contains all **584 explicitly emitted capture files**,
4,540,057 uncompressed bytes, under `native-corpus/`. `capture-manifest.json`
indexes every original path, byte length and SHA-256. Runtime databases, caches
and temporary working files are excluded; they are not declared observation
artifacts. The archive uses sorted regular files and zero owner/timestamp metadata.
Its SHA-256 is
`163d056bd9cea0b54c7d66178869cd1adf84dfccdde8b9b14e0dfff34213fa5d`.

Adjacent `report.json`, `run.json`, `configuration-validation.json`,
`client-model.json` and `results/*.json` are byte-exact readable copies of indexed
members. The generated report intentionally remains unpromoted and ungraded.
`execution-receipt.json` and `session-costs.csv` are derived summaries; subsequent
agent grades and the final assessment are separate from the original captures.

The archive includes each native session's original event stream and decoded
ledger, literal CLI stdout/stderr, native export, SDK spans, process/owner receipts,
setup/telemetry status, start timestamp and final analysis. The native stream has
**1,355,933 bytes / 4,761 events** in total. CLI stdout totals 8,500 bytes; stderr
totals 0 bytes. Empty or partial native CLI output remains exactly as captured;
it is never reconstructed from the other observations. All CLI exits were 0,
all owned backends ended through requested SIGTERM without timeout or force,
and no stream reconnect or unexpected ending occurred.

## Identity, accounting and limits

All 34 sessions have complete structural/accounting observations. There are
34 SDK attempts, no native retries and 34 unique native session IDs. Every
response reports `nvidia/nemotron-3-ultra-550b-a55b:free` and provider `Nvidia`.
The primary sum is **65,718 input + 9,956 output = 75,674 tokens**. It includes
native client overhead and all output. Enclosing parent spans and inclusive
cache/reasoning details are not added a second time. Reported monetary cost is
0; this does not make token use zero or attest an account billing statement.
Actual provider HTTP request count remains unknown. The separate neutral
preflight used another 244 tokens and is not a corpus cell.

The first session started at 2026-12-05T20:27:58.073Z and the final owned backend
closed at 2026-12-05T20:37:25.338Z. The minimum interval between physical session
starts was 12.539 seconds, exceeding the frozen four-second minimum. The
authorized credential was inherited only through the process environment;
no credential is present in the command, configuration, captures or CI.

This is completed-result interpretation through the pinned native OpenCode
client. It repeats no producer query or copy/write. The separate installed
MCP proof in CI155 establishes hook transport, original operation count and
before/after model-visible bytes. Neither this replay nor its SSE observer
establishes global terminal interception or a new CDP/WS/SSE product feature.
Byte preservation and structural success do not establish semantic correctness.
The independent House/Lamport grades govern that separate decision.

## Offline inspection

```sh
sha256sum --check archive.sha256
mkdir /absolute/new-review-directory
tar -xzf native-corpus.tar.gz -C /absolute/new-review-directory
```

All links and timestamps describe this observed run, not a later CI revision or
a model rerun. Do not selectively resume or overwrite these results.
