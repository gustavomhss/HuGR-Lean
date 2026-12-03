# Native compiler campaign captures

Original MIT fixture workspace with four independent composite projects named a through d.
Each project has one TypeScript file exporting a number, and the root tsconfig.json
has an empty files list and references those four projects. This fixture contains no copied donor material.

- Platform: macOS x86_64 with Node 22.17.1 and redirected streams.
- tsc: npm typescript@7.0.2. tsgo: npm @typescript/native-preview@7.0.0-dev.20260707.2.
- Build captures: compiler -b tsconfig.json --verbose --pretty false --force.
- Implicit captures: compiler -b --verbose --pretty false --force.
- Failure controls: compiler --noEmit --pretty false --ignoreConfig broken.ts with
  `const observableFailure: string = 42;` in broken.ts.
- Build exit 0 and empty stderr. Failure exit 1 and empty stderr.
- Original mixed line endings are kept. Expected build goldens retain the first
  timestamp and remove the eight repetitions from the four state and four action
  rows. All paths, fields, line endings and blank lines are kept.
- `scripts/typescript-campaign-smoke.mjs` regenerates equivalent native reports and
  checks the actual installed shell against native controls. Timestamps vary.

## Capture hashes

| File | SHA-256 |
| --- | --- |
| `tsc-build.stdout` | `8a72258a799ae410e5dfcf2a5cc4026c9fdaf31bbccbc6b46fb8684e1df4004c` |
| `tsc-error.stdout` | `676d1897e8050112547cb7f76148bb3caa913c7cbfa52e476c44167155290a77` |
| `tsc-implicit.stdout` | `dde7d5a04e7d5264e15d0a9f3e3f92a9bc36ddb730723a059b2b54bc554f942f` |
| `tsgo-build.stdout` | `539e7abd5705282855e243d076da6edaa153264ea17428dcc1f38b818a730088` |
| `tsgo-error.stdout` | `676d1897e8050112547cb7f76148bb3caa913c7cbfa52e476c44167155290a77` |
| `tsgo-implicit.stdout` | `5470e2f7a0ac4c30e3b0a6c2704c9943950754ffb99080aa86e68812decb5f0e` |
