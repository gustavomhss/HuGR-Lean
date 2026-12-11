# Supplemental ten-case oracle review

Cold review of `audit-k8s-capture/native-extra-cases.json`, SHA256 `5169c9d98b6fffbcf57305e65606af19f523437b0c8743f316f28bf212748ba3`, ten cases. No case edits; no model calls. Expected answers checked only against `native` RAW, without consulting Lean output. No wrong answer or blocking ambiguity found.

- Curl JSON: independently decoded with number-token-preserving JSON hooks (`parse_int=str`, `parse_float=str`). Entire expected object matches. Note contains one decoded tab and one decoded newline, not the two-character backslash sequences. Owner team is café/ops; item literal @1 is explicitly distinct from owner.literal. Exact numeric strings are `900719925474099312345`, `-0`, `1e+03`; Unicode tag decodes to café🔥.
- Bun install: ANSI-stripped RAW gives local-a@a then local-b@b, two packages, Saved lockfile, duration 4.00ms.
- Bun build: three modules in 48ms, main.js 66 bytes then short.js 32 bytes.
- Bun test: totals 10 pass / 0 fail / 10 expect calls / one file, total 163.00ms; case 0 takes 4.32ms, case 9 takes 0.01ms. Per-case and total units remain milliseconds.
- tsgo: listed projects lib, app, root; reported states lib then app. Exact newest input and output paths match; both states are up to date.
- Vite: 7 final modules, dist/café-🔥.js, decimal kB strings 2.21 and 1.10, elapsed 0.21s, version 8.4.1.
- Vitest: final 2 files / 3 tests, not early redraw zeros; total 1.25s; quick.test.ts one test 12ms, other.test.ts two tests 16ms; workspace and version match.
- npm/pnpm/yarn wrappers: script is `bun build src/main.ts src/short.ts --outdir dist`; inner Bun build 48ms is the explicitly requested duration. Yarn wrapper's Done in 0.18s is not the child duration. All three artifacts and module counts match RAW.

Automated independent extraction confirmed Curl, Bun, tsgo, and wrapper values; Vite/Vitest checked directly against terminal text. Arrays retain the specified original display order.
