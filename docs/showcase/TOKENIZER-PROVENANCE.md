# Structural candidate tokenizer: exact package provenance and release boundary

The structural candidate uses the four byte-pinned lite assets from
@dqbd/tiktoken 1.0.22. The reference is local o200k_base token accounting,
not the provider tokenizer and not a claim of billed usage. Candidate-only CI
staging is not a permanent package-distribution decision.

- npm integrity: sha512-RYhO8xeHkMNX5Ixqf4M1Ve3siCYJY/dI0yLnlX4M4oIEDOvjMIQ+E+3OUpAaZcWTaMtQJzGcDAghYfllpx3i/w==
- npm gitHead: 4c8b748e07992c00386f3180af5c574b27b65139
- [Exact upstream MIT license](https://github.com/dqbd/tiktoken/blob/4c8b748e07992c00386f3180af5c574b27b65139/LICENSE), Git blob 83ed1036f70d4f419307e8a044a35e163cc35201. Its verbatim text is retained in this document's adjacent tiktoken-license.txt as provenance only.
- [Pinned WASM manifest](https://github.com/dqbd/tiktoken/blob/4c8b748e07992c00386f3180af5c574b27b65139/wasm/Cargo.toml) and [core manifest](https://github.com/dqbd/tiktoken/blob/4c8b748e07992c00386f3180af5c574b27b65139/core/Cargo.toml) enumerate source dependency constraints. Neither root Cargo.lock nor wasm/Cargo.lock exists at that commit. The upstream publish workflow builds with wasm-pack and does not retain an exact Rust dependency resolution in the checked-in tree. The npm archives do not include a LICENSE file despite declaring MIT.

[Alternative qualification](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48202297410)
compared the frozen twelve real-workload request texts and three controls.
js-tiktoken 1.0.21 and the existing WASM reference returned identical token IDs
in all fifteen observations. The pure-JS implementation uses base64-js 1.5.1
(MIT license present in that package), with the same upstream gitHead for
js-tiktoken. On that single Linux runner, full-reference WASM initialization
took 202 ms, pure-JS initialization 566 ms. A 4,096-character repeated-string
control took 21 ms with WASM and 1,369 ms with pure JS. These are single-run
measurements, not general p95 or platform guarantees. Do not switch the
runtime based solely on the easier dependency graph: the pathological input
may exceed the existing 1.5-second deadline after initialization.

## Disposition

Keep the exact WASM-lite candidate for qualification. Its four package files
and fixed token IDs are already bound by hash and regression evidence. Do not
ship the candidate-only bundle yet: upstream MIT text alone does not settle
the notices for linked Rust dependencies. A complete applicable notice review
requires the exact resolved build graph or a separately reproducible pinned
source build with retained license inventory and full requalification. Do not
invent a historical Cargo.lock or treat a current resolution as proof of the
published binary's dependency closure. The alternative pure-JS dependency
path remains a fallback engineering option, subject to its own bounded
runtime and latency qualification.

No dependency, package publication, or native route is changed by this record.
