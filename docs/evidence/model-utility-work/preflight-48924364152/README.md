# Preliminary container failure, before model collection

[CI 48924364152](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48924364152) passed the 32 executor/workspace tests and eight installed-presentation tests, then stopped at the actual container rehearsal. No model request ran.

The original dependency mount renamed `node_modules` to `/deps`. Node loaded `tsx` from `/deps/tsx/dist/loader.mjs` but could not locate its sibling `esbuild` package through normal module resolution. This produced one loader-level failure rather than the expected five acceptance tests. The preflight rejected that output instead of sending a broken environment to Muse.

The correction retains the directory name at `/deps/node_modules`, with a read-only mount and the existing `/workspace/node_modules` link. A local regression uses Node's builtin path resolver over inert package files to reproduce the old failure and verify the corrected layout; it does not execute project code. The actual container must still pass the following CI preflight before inference.

`initial-capture.json`, `receipt.json`, `stdout.bin` and `stderr.bin` retain the exact downloaded bytes. `provenance.json` records their hashes and the original ZIP identity. This is infrastructure evidence, not a product or model-quality result.
