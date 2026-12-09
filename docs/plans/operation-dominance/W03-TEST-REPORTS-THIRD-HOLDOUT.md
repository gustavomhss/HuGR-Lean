# W03 — third independent controlled reporter cohort

Status: CONTRACT_FROZEN before capture. No tuning of T3/T4/T5 against this
cohort is allowed while it is called independent. This is independent in the
sense of previously unmeasured inputs designed after codec freeze, not an
external reviewer or customer workload. Keep the historical development results.

Arms: T3 at 25d8a5fb0f5f7c8324123bc757780d0ac692d17d; T4 at
06e813b5bcb16adfd2693f06a064e5d8d7973ef7 (definition factoring only, exact
T3 fallback if not smaller); T5 at c2d929af02808c27f7e80a408d179bbda4ec01b1.
The report heading and original tokenizer are unchanged. All arms are
evaluated over the same single observation per command, without rerunning
producers to recover. No per-observation selection between arms.

Use exact previous runner lock, Node 22.17.1 Linux, Jest 30.2.0, Vitest 3.2.4,
Playwright 1.56.1. Only controlled test code, no browser installation, external
project execution or provider calls. Tests exercise a shared in-memory
inventory reconciliation function, including deterministic numeric totals,
deduplication, validation, Unicode and order preservation. The test workload
is deliberately constructed, not a production usage distribution.

| Scenario | Files | Tests per file | Total | Skips | Flaky | Permanent failures |
|---|---:|---:|---:|---:|---:|---:|
| small | 1 | 5 | 5 | 0 | 0 | 0 |
| mixed | 5 | 20 | 100 | 10 | 0 | 0 |
| retry-dense | 4 | 16 | 64 | 4 | 8 | 0 |
| failure | 1 | 5 | 5 | 0 | 0 | 1 |

Each file has two nested business-oriented suites, varied nonsequential
test names and literal test inputs. Retry-dense includes two actual first-
attempt failures per file, one skipped test, and genuine retry success.
Verify identities, suite hierarchy, total/skip/failure counts and retry
evidence where actually present (Jest invocations, Vitest failure messages,
Playwright attempt order). No assumption that every reporter exposes the
same fields. Measure small and nonzero controls separately; include them in
global totals. The eligible cohorts are mixed and retry-dense (all refusals
included). The retry-dense cohort must be reported separately.

Capture exact stdout/stderr/status, through EOF, once. Verify source and
view SHA-256, exact inverse and heading facts, local token counts including
all visible notation, and byte reduction. Retain the captured views and
original report; record timings and exact runner resolution. Preserve failure
and unsupported output; no stderr transformation. A successful CI is not
the numerical gate: 40% floor and 70–90% target per eligible family and retry
cohort. Select arms by separately measured quality, simplicity and cost,
not by a mixed per-fixture winner. No runtime integration, model utility
claim, release or merge authorization. The existing production process
contract and outstanding resource-bound reviews remain binding.
