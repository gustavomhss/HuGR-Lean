# Qualified Kafka notation candidate: original CI captures

These are original artifacts from [run 47568794086, attempt 1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47568794086),
which succeeded on the published commit `fdc8252ba9b10cbbada55083a9bbc90b30a32297`.
Checkout, workflow and event SHA agree; production tree is
`cc96242d24a44fc9551daf9163ad0c600f330541`. The event was an actual push.
`CI-RECEIPT.json` is a readable API summary; `ci-run.json` retains the original
successful run response. No real provider inference occurred in this CI.

`native.zip` and `tooling.zip` retain the downloaded GitHub artifact bytes;
`archives.sha256` fixes both archives. `capture-manifest.json` indexes all 1,487
native and 20 tooling files, including their original paths, lengths and hashes.
The archive contains installed-package, broker, host, syscall, model-fixture and
resource measurements; the workflow exclusions for broker data, dependency trees
and cache are explicit in the retained workflow. No downloaded member was edited.

`candidate-package.tgz` is the exact installed tarball also present inside the
native ZIP. Its SHA-256 is
`0efcbbb0fb2902b73e892551338b3827614cf2560b46e4d54c93f09ce47d7cee`.
All 97 built JavaScript files match `utility-manifest.json`. That manifest and
`identity.json`, `native-report.json`, `ci-run.json` are copied in their original
bytes: protocol 7 hard-pins all four before parsing receipts or importing a build.

## Observed native boundary

The eight readable directories copy before/after/next-request bytes, host report
and native execution receipt from the ZIP. All eight record one producer exec,
one `tools/call`, one native completion, intact original argv/arguments and
metadata, and exact equality between filtered completion and next model request.
Four reductions pass independent inverse reconstruction; no-gain and disabled
controls are byte-identical.

| Case | Before bytes | After = next-request bytes |
| --- | ---: | ---: |
| search-difference | 5681 | 2277 |
| search-limited | 1542 | 1256 |
| search-no-gain | 154 | 154 |
| search-disabled | 5681 | 5681 |
| copy-versions | 31214 | 15916 |
| copy-partial | 5449 | 3348 |
| copy-no-gain | 1409 | 1409 |
| copy-disabled | 31214 | 31214 |

This proves the existing MCP plugin boundary in OpenCode 1.18.17. It does not
prove global shell activation for Kafka or model interpretation. The controlled
model fixture is explicitly marked synthetic. Broker timestamps and written
offsets belong to this real disposable-broker run; do not substitute these bytes
for the separate frozen semantic corpus.

## Tooling, resources and independent review

Tooling passed 40 tests, structure, typecheck, build and three original frozen
bundle gates. Its local observer fixture retained 14,843 SSE bytes, 72 events and
49 synthetic tokens. These are instrumentation checks, not model utility.

All ten paired resource limits passed. At 4 MiB the largest measured incremental
p95 was 7.187 ms and RSS increase 26.707 MiB, below 250 ms / 64 MiB. At 16 MiB the
largest was 27.273 ms and 204.926 MiB, below 1,000 ms / 256 MiB. Measurements use
30 pairs after five warmups. Large synthetic payloads were not uploaded; their
hashes are CI-reported values. The over-limit control preserved the input.

`house-audit.json` is the independent Dr. House agent's exact audit receipt,
SHA-256 `ff1c875192b575d700b806c3b6efcfd2fa47cbe57eab4bc9bd7df6cf2cc8a328`.
He replayed only saved decoders and recomputed archived measurements; he did not
rerun the producer, OpenCode, model or CI. Original producer and license provenance
remain in the Kafka and multi-hop corpus source records.
