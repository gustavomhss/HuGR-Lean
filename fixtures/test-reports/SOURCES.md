# Readable test-report fixtures

These are unchanged outputs from one existing controlled reporter capture.
No runner was invoked to create this delivery's fixture set. The archived
workloads exercise inventory reconciliation, nested suite names, Unicode,
skips, first-attempt failures followed by successful retries, and permanent
failures. They are not a sample of customer or production workloads.

## Source identity

- Repository: <https://github.com/gustavomhss/HuGR-Lean>, MIT.
- Producer commit: `cc15cd65dddce92e35d68240273332b06010d893`.
- Generator: [`scripts/dominance/w03-third-holdout.mjs`](https://github.com/gustavomhss/HuGR-Lean/blob/cc15cd65dddce92e35d68240273332b06010d893/scripts/dominance/w03-third-holdout.mjs).
- Existing Linux / Node 22.17.1 run: [48213436840](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48213436840).
- Existing archive: [artifact 16240893953](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48213436840/artifacts/16240893953).
- Downloaded ZIP SHA-256: `f18425e589e721c53ade29891ef8427c78cb5fb83d00a4dead08e72501f85926`.

`source-report.json` is the exact archived `third-holdout.json`, including
its original producer receipts, workload source hashes, expected test
identities and historical research results. The retained report and all
24 stdout/stderr files are byte-for-byte originals. Their hashes and byte
counts are recorded in `manifest.json`; every stream also reconciles to
its original capture receipt. The runner lock's hash is retained in the
manifest. Historical encoded views and the tokenizer are not used here.

The archive was captured with Jest 30.2.0, Vitest 3.2.4 and Playwright
1.56.1. Each capture receipt records one native producer invocation,
original argument order, exit status, stream hashes and runner version.
The producer script used each installed runner's absolute executable path.
The new manifest's `argv` names the same runner for a local replay and
retains its original arguments; it does not claim that the historical
capture exercised the installed shell wrapper.

## Finite delivery disposition

The two report selectors recognize only these literal commands:

```text
vitest run --reporter=json --config vitest.config.mjs
playwright test --reporter=json --config playwright.config.cjs
```

They use the existing complete successful Linux captured-shell stdout
boundary with empty stderr. The original stream is saved through the
default verified raw store before any summary can be published. Original
stderr and nonzero exits remain native; no reporter, argument or producer
is changed to make a case eligible.

| Captured case | Exit | Original stderr | New disposition |
| --- | ---: | ---: | --- |
| Jest small | 0 | 133 bytes | Native |
| Jest mixed | 0 | 259 bytes | Native |
| Jest retry-dense | 0 | 16,644 bytes | Native |
| Jest failure | 1 | 1,759 bytes | Native |
| Vitest small | 0 | Empty | Native: summary body grows |
| Vitest mixed | 0 | Empty | Summary |
| Vitest retry-dense | 0 | Empty | Summary |
| Vitest failure | 1 | Empty | Native |
| Playwright small | 0 | Empty | Summary |
| Playwright mixed | 0 | Empty | Summary |
| Playwright retry-dense | 0 | Empty | Summary |
| Playwright failure | 1 | Empty | Native |

The new `expected` field describes this readable delivery, independently
of the historical research receipt's `eligible` flag. In particular,
Playwright small is now summarized because the complete visible view
including its recall footer is smaller. No percentage floor is imposed.

## Preserved evidence and test oracle

The summaries abbreviate only recognized passed records with no populated
diagnostic fields. Vitest's record does not expose every possible retry
history, so an abbreviated pass makes no claim that there was one attempt.
Its eight retry-dense `passed` records containing `failureMessages` remain
complete original objects, as do its four skipped records. The Playwright
retry-dense report contains eight `flaky` specs with `failed` then `passed`
results, retry ordinals 0 and 1, and four skipped specs. Each remains one
complete original spec object, preserving results, diagnostics and identity.

Unknown assertion/spec/test/result fields, nonempty logs, annotations,
attachments, retry indicators and unusual known values prevent abbreviation
of that record. Report and suite fields outside the test arrays are emitted
with their original quoted keys and exact value spans, including unknown
fields. Unknown envelope structures, inconsistent counts, duplicate decoded
JSON keys, unsafe text and resource-limit excesses remain native.

The unit oracle independently pairs source braces while skipping JSON
string tokens, uses the platform JSON parser for identity and hierarchy,
and associates each original record with its suite/test source pointer.
It does not call the production source parser or projection to construct
expected diagnostic fragments. Lexical adversarial cases add CRLF,
escaped Unicode/control text, large integers, negative zero and exponent
notation to complete retained records, with explicit assertion messages
for the supported Node 22 failure-reporting path. Synthetic mutations are
tests only; the archived fixture bytes remain unchanged.

The exact per-test timing and empty success metadata omitted by the short
passed lines remain in full raw. Root counts stay reporter-owned: Vitest's
suite totals include nested suites and are never replaced with the number
of file result objects.
