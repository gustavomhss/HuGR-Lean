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

## Successor: audited pure-JS bundle (2026-12-08)

The [qualified bundle run](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48203454185)
proved equal token IDs, exact twelve full structural display documents (six
actual and six controlled workloads) and cold one-shot worker completion
within the existing 1.5 s / 128 MiB old-generation limits. The repeated
4,096-character control hit the deadline, as expected for this bounded
candidate; no deadline is increased. Trial wall time: 523–591 ms. RSS in
that experiment included the benchmark parent's reference tokenizers and is
not an isolated product memory measurement. A separate installed-process
receipt measures that boundary.

The new normal-build candidate packages the exact deterministic bundle,
not the opaque historical WASM binary. SHA-256:
e9e4dbd9f7c2a9c82cb1dc9369d319db3f96c28489337a0ea2c0c28979f2ccff
(2,334,713 bytes; 1,136,423 bytes separately gzip-compressed). It contains
only the fixed entry and the following MIT code/data:

| Input | Exact SHA-256 |
| --- | --- |
| Generated fixed entry | 433d1e67dd8621668e2c85dc43d6eb5d3eefb3a3474a6e4708049ddd28669ed2 |
| base64-js 1.5.1 index.js | 829eadd8a1a441d25be0cb93b00e16a0d0c20fd294db95d8f2ed87e6954b7182 |
| js-tiktoken 1.0.21 dist/lite.cjs | e055861839442275fc6934696b102b3a5a09c34b5199b4e8d5ea8f4d3587e327 |
| js-tiktoken 1.0.21 dist/ranks/o200k_base.cjs | d2a4d9f263b2de045dcd98f347c50e38d71104141948918b6c30a92fb2411f42 |

Both npm packages and esbuild 0.28.2 are locked build-time dependencies.
The build validates all input identities, the entire bundler input/output
graph, both upstream MIT licenses and the exact output bundle hash, and
copies the bundle to dist. The package has zero external runtime
dependencies; the bundle carries both license texts verbatim.
The [base64-js upstream license](https://github.com/beatgammit/base64-js/blob/88957c9943c7e2a0f03cdf73e71d579e433627d3/LICENSE)
matches the npm copy. The tiktoken license is from the pinned upstream source.
Both are also in the shipped licenses directory. The normal build must
produce the same bytes, and the installed native routes must pass again.
No WASM assets are shipped. Final review and release acceptance remain pending.
