# Original native Nemotron Kafka revision captures

This is the sole protocol 7 campaign, executed after the frozen bundle passed
[CI 47572017622](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47572017622)
on exact published SHA `50a0f1459644ac783e4db239701c57b03656d268`.
The successful launch gate is retained in `../kafka-revision-ci-50a0f14/`.
Both agents approved the entry and bundle before any revised answer. The
original complete protocol 6 round and its grades remain in `../corpus-v6/`.

Model and route remained exactly
`openrouter/nvidia/nemotron-3-ultra-550b-a55b:free` / response provider `Nvidia`,
with pinned OpenCode 1.18.17 and unchanged request controls. The 18 physical
sessions cover all four Kafka cases and two trials, expanding to 24 logical
cells through six declared task/native reuses. No model answer from round one
was reused. No repair turn or additional campaign followed this matrix.

## Full original capture, including failure

`native-corpus.tar.gz` contains all **312 explicitly emitted files**, totaling
**2,105,602 uncompressed bytes**. The archive is 278,230 bytes; SHA-256
`9280d8fbd50c4f6c12d5a58926607ccc8945a24e2f1ea56fb9be900b02da9a1e`.
It uses sorted regular entries, zero timestamps/owner IDs and a zero gzip
timestamp. Every member was compared byte-for-byte with the completed run.
`capture-manifest.json` indexes every original path, byte count and hash.
Only the operational `runtime/` database/cache/config directory is excluded.
No emitted capture was omitted, reconstructed, trimmed or normalized.

Readable top-level files and all 18 `results/` are exact copies. The original
generated `report.json` remains ungraded and unpromoted, SHA-256
`7c89380f9add1174882bf4e22ed6724e3a4fd05e1cfca0b1da55734eb254a675`.
Its active manifest is
`9303c025ee4ea82ae450d28ee90e01bfcee0b4eb11d973015406e90d182a841d`.
All files were scanned for credential-shaped values before retention; none were
found. The temporary credential was supplied through the launcher environment.

## Exact accounting boundary

The independent [accounting audit](accounting-review/final-v7/README.md) reproduces
all 18 analyses and the generated aggregate report. It retains the auditor's
scripts, full per-session audit, independent file inventory and three CSVs.
The scripts preserve their original workspace paths; they are historical audit
artifacts, not package runtime entrypoints. Their copied bytes were not modified.

There are 18 distinct native sessions, 18 SDK attempt spans, 18 outer spans and
zero native retries. The accepted primary subtotal is **20,341 tokens across
17 qualified sessions**. The last session's **507 observed tokens** remain
separate because its primary accounting is unknown. The full campaign primary
total and candidate savings are therefore unknown. Logical totals are native
10,975, task 7,519 and candidate unknown (known subtotal 7,974).

The inclusive counters in all SDK leaves contain 15,892 input and 4,956 output
tokens (20,848 observed). This diagnostic sum is not substituted for the unknown
qualified campaign total. Reported SDK monetary cost is zero; it is not a billing
receipt. Provider HTTP request count remains unknown. Six reused logical cells
are not billed or counted as six new physical attempts.

The native event captures total **657,642 SSE bytes / 2,544 events**; they reconcile
with NDJSON and session export. Literal CLI stdout totals 4,500 bytes, one actual
`step_start` per session. Those CLI streams alone are incomplete answer
transcripts. Full observation uses the native SSE, export and SDK evidence; no
CLI event was synthesized.

## Final lifecycle failure

`kafka-no-gain-candidate-2` returned a reconciled answer, complete SSE frame and
one complete SDK leaf with 363 input + 144 output tokens. Its CLI exited 0.
After the evidence barrier and intentional close at `21:43:52.813Z`, the backend
needed SIGKILL and exited at `21:43:54.351Z`, 1,538 ms later. The configured
SIGTERM grace was 1,500 ms. Its close receipt is `forced: true`; the SSE
termination is `expected: false` despite `frameComplete: true`.

The frozen guard consequently classified cleanup as unsuccessful and retained
`structuralSuccess: false` and `primaryTokens: null`. This is a forced-owner
cleanup failure, not a truncated SSE frame. The captures do not establish why
the backend failed to exit within the grace. They contain no access block or
five-minute timeout. `result.error` is absent because this fault arrived during
final cleanup; the explicit structural and accounting problems remain present.
The final failure receipts are copied in `failed-final-lifecycle/` and retained
in the full archive. No retry or post-outcome accounting relaxation was made.

Independent semantic reviews are retained separately from the original generated
report. The [final revision decision](../../../../../docs/plans/observed-output/NEMOTRON-KAFKA-REVISION-RESULTS.md)
records both those findings and this mandatory lifecycle/cost HOLD.
