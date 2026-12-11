# Remaining native renderer semantic replay cases

These ten cases close a **semantic replay** gap in the proposed campaign. They do
not claim that a native producer or agent harness ran. All candidate views are
produced by compiled files inside the exact installed `hugr-lean@0.8.0` tarball,
whose SHA-256 is
`e48a79524644f3f4957059f84884a6fc3a59a442e1d2fe7626b61384abdd9687`.
The source baseline is `624da70d48e601b9e602790db987ecf7e57284d3`.

## Inputs and boundaries

| Case | Source of the original observation | Installed operation | UTF-8 bytes original → Lean |
| --- | --- | --- | ---: |
| `native-curl-json-lexemes` | Original controlled twelve-record HTTPS JSON fixture | `curlJsonTerminalReport(...).reduce` | 4,779 → 955 |
| `native-bun-install` | Retained Bun 1.3.14 Linux terminal capture with lockfile notice | `filterBunTerminal` | 228 → 224 |
| `native-bun-build` | Retained Bun 1.4.5 terminal build capture | `filterBunTerminal` | 148 → 135 |
| `native-bun-test` | Retained Bun 1.4.5 terminal test capture | `filterBunTerminal` | 866 → 826 |
| `native-tsgo-warm` | Retained tsgo preview terminal capture | `terminalCompilerReport(...).reduce` | 430 → 384 |
| `native-vite-build` | Exact controlled observation in the pinned terminal unit test | `viteTerminalReport(...).reduce` | 264 → 260 |
| `native-vitest-run` | Exact controlled observation in the pinned terminal unit test | `vitestTerminalReport(...).reduce` | 473 → 460 |
| `native-npm-run` | Controlled npm header plus retained Bun build | `npmRunTerminalReport(...).reduce` | 241 → 228 |
| `native-pnpm-run` | Controlled pnpm header plus retained Bun build | `pnpmRunTerminalReport(...).reduce` | 200 → 187 |
| `native-yarn-run` | Controlled Yarn Classic header/footer plus retained Bun build | `yarnRunTerminalReport(...).reduce` | 235 → 222 |

Each case in `native-extra-cases.json` contains exact `native` and `lean` UTF-8
strings, the same task for both arms, an independently raw-derived JSON oracle,
source path/commit/hash, installed module hash, generation recipe, and explicit
limitations. The `native-extra/*.native.txt` and `*.lean.txt` files preserve ANSI
and mixed line endings. Do not strip those bytes before the model sees them.

The wrapper factories read a local controlled package manifest and descriptor
files under `native-extra/renderer-context/`. These files are **data fixtures**;
their executable entries are never executed. They are not installations of npm,
pnpm or Yarn and provide no new producer identity evidence. No shell proxy, agent
hook, command rewrite, process activation or live network request is involved.

The Vite and Vitest synthetic observations target the renderer branches present
in v0.8.0: Vite 8.4.1 and Vitest 5.1.2. The older retained core-profile captures
are Vite 6 / Vitest 3 and are not substituted as evidence for these branches.

## Reproduce the generation before inference

Run the recipe using the pinned repository and installed package, writing into a
separate output directory if the existing campaign is already frozen:

```bash
node prepare_native_extra_cases.mjs REPO_AT_624da70 PACKAGE_ROOT OUTPUT_DIRECTORY
```

The script imports the actual published compiled functions. It derives answers
from the original observations with its own simple fact extraction; it never
uses the Lean view or a stored Lean golden to create an expected answer.
Assertions ensure every case actually changes the view, all expected wrapper
bytes are preserved, and the claimed equalities below are byte-exact.

For deterministic renderer-only context, the script temporarily removes
environment entries named `npm_config_*`, `pnpm_config_*`, `yarn_*`, `corepack_*`,
`BUN_OPTIONS`, `NODE_OPTIONS`, `PREFIX`, and `DESTDIR` from its own process. It
restores every entry afterwards and preserves `HOME` and `PATH`. No user or
system configuration file is changed. Opaque existing configuration can cause
factory refusal; such a refusal is a generation error, not evidence of semantic
failure or permission to bypass native admission in a real host.

No model API is called by this generator. Freeze the generated JSON and its hash
before any model calls. The parent campaign must retain every request, response,
tool invocation, usage record, error and retry for the paired model evaluation.

For the parent verifier, `replay-native-extra.mjs` exports
`await replayNativeCase(c, installedPackageRoot)`. It returns the exact installed
view and validates the compiled module hash. Manager cases use fresh temporary
context directories and restore both cwd and scoped environment in `finally`.
Invoke the helper serially because those factories inspect process cwd and env.
The frozen receipt in `native-extra-frozen.json` records a ten-case independent
helper replay with byte equality and manifest/generator/helper digests.

## Equality and avoiding duplicate model calls

`native-extra-reconciliation.json` records three verified same-observation
equalities. They support reusing the same semantic result only for those exact
payloads, while preserving the native delivery boundary as a separate question:

1. `tsc -b --verbose` and `tsgo -b --verbose` produce identical output for the
   retained preview-warm observation. Its actual recorded producer is tsgo.
2. `bun run build` and the modern plain pnpm frame produce identical bytes for
   the controlled `$ bun build ...` header plus retained child build output.
3. Yarn modern returns the direct child report, equal to the direct Bun build
   payload for this exact observation.

The script also compares the normal core `filter` route against each exact
terminal observation. All ten are passthrough on that core route and differ from
the corresponding native-renderer view. Thus an existing core-profile result
cannot close these terminal renderer cases by merely sharing a tool-family
name. The JSON contains the input/output hashes for audit.

## Recovery and lexical JSON

The curl view defines `@N`, `%N` and derived URL fields inline. Its task requires
resolving a repeated owner, a derived URL, a literal `"@1"`, escaped Unicode and
newline characters, and the original numeric tokens `900719925474099312345`,
`-0`, and `1e+03`. The oracle obtains the numeric strings from raw source tokens
before JSON number conversion.

The published curl renderer emits no RawStore footer and offers no curl-specific
public CLI decoder. Accordingly this case has no fabricated recovery tool. It
preserves JSON value tokens and structure inline; insignificant source layout
whitespace is not byte-recoverable from the compact view. None of the ten cases
requires RawStore files.

## Checks already completed

The recipe produced ten changed installed views and verified all three
same-byte aliases. Seven focused preservation controls passed: plain HTTP is
refused by the curl selector; both captured Bun versions preserve failed tests
and successful tests with user output; a Vite unknown warning is refused; and a
Vitest final-count mismatch is refused. These are deterministic renderer checks,
not model-quality or whole-task token results.

The final model verdict must report quality and total provider usage separately.
The small Bun and layout-only reductions make whole-task input-down/total-up
outcomes particularly possible; no economic success is inferred from the byte
counts in this document.
