# Installed native MCP proof retained from CI155

These are original artifacts from implementation commit
`3e9dc5ef99213efc9616e58ea1674d3b85b990d4`, source tree
`e5a69c3cbfea67883664e379e33161c044b1f9fd`, in
[CI run 47535084432](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47535084432).
The original 3,640,098-byte GitHub artifact ZIP has SHA-256
`12f71bdb8c48a6e3dcc48b8ca3d589fdbd51fb03f754cebd636df943400e73d8`.
Every retained file was compared byte for byte with that original ZIP.

`native-proof.tar.gz` preserves the entire `observed-native/proof/` subtree:
155 regular files, 8,446,414 uncompressed bytes, archived under `native-proof/`.
`capture-manifest.json` indexes all original paths, lengths and hashes. The
deterministic archive has SHA-256
`af713c6f48fd64eeeaf0e57e9d197d0ac1cc5bed60d5ac41e1353dde98262049`.
Adjacent `report.json` and `readable/*` files are byte-exact copies of members.
Report SHA-256:
`44e282051e6c096d6a3214c5536435eb93aa5686268b3df365aeb26a4539557b`.

## Model-visible UTF-8 bytes in the installed proof

| Native case | Before hook | After hook | Next request |
| --- | ---: | ---: | ---: |
| search-difference | 5684 | 2103 | 2103 |
| search-limited | 1541 | 1078 | 1078 |
| search-no-gain | 154 | 154 | 154 |
| search-disabled | 5684 | 5684 | 5684 |
| copy-versions | 31212 | 15914 | 15914 |
| copy-partial | 5449 | 3348 | 3348 |
| copy-no-gain | 1410 | 1410 | 1410 |
| copy-disabled | 31212 | 31212 | 31212 |

For all eight cases, an independent audit confirmed one native MCP `tools/call`,
original parameters, a matching producer packet and byte-exact equality of
`after.txt` with `next-model.txt`. Only the selected text block changed;
`structuredContent` and the rest of the packet remained intact. The four
reductions reconstruct the original observations, and the four no-gain/disabled
controls remain exact. Syscall receipts record one producer execution and a
complete observed lifetime. They do not enumerate internal Kafka broker requests.

The proof uses the installed package (tarball SHA-256
`d5b794223910e9805b5a52208257ca862f6598f0b8c9309037f58e4b0ce06357`), OpenCode
1.18.17 and kafka-mcp 0.2.8 source
`0988c0c220d909d40643632ef875c4a568a0f089`. Its existing plugin configuration is
`mode:lossless`, `automatic:true`, `raw:false`. The local completion controller
is a deterministic integration fixture, not a real-model utility result.

This proves the existing installed OpenCode MCP hook. It does not establish
global shell activation, terminal Kafka interception, multiple clusters,
cross-call causal reconstruction or a CDP/WS/SSE product feature. Kafka source
units here are partitions within a returned topic/endpoint. Copy results retain
explicit relationships within one batch; equal payloads do not create a relation.

These live native executions have their own timestamps, destinations and offsets.
Their byte sizes must not replace the distinct frozen-corpus sizes used in the
Nemotron utility replay. Retention and offline audit made no new producer call,
copy/write or model invocation. Production source was unchanged between this
implementation and the first Nemotron execution at ee8fec5a933ef9da86520079b20ad332b3435e76.
The later Kafka notation revision has separate source and qualification records.
