# Retained CI preparation failure — TAP token economics

## Identity and outcome

- Repository: `gustavomhss/HuGR-Lean`.
- Product source: `2ac7108cf94bd1f1c394aa0100e6a793a398954f`.
- Workflow: [TAP token economics product, run 49118675001, attempt 1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49118675001).
- Observed outcome: **failure** on 2026-12-13. This run performed no model collection.
- [Qualify job 151094738919](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49118675001/job/151094738919): structure and typecheck passed; general partition failed; mutations, build and installed-package qualification were not reached.
- General partition: **3,230 tests; 3,222 passed; 1 failed; 7 skipped; 0 cancelled**, duration 499,454.482974 ms.
- [Retained research job 151094738665](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49118675001/job/151094738665): **78 tests; 78 passed; 0 failed; 0 skipped**, duration 31,404.297254 ms. Its separate artifact is `16678470709`, SHA-256 `449d05e52a65e8cda658246f094a18e79563ded66a42fef45c94a7bb76ad3057`.

## Preserved negative artifact

Downloaded through the GitHub artifact endpoint and checked against GitHub's advertised digest, without modifying its bytes:

| Item | Bytes | SHA-256 |
| --- | ---: | --- |
| [Artifact 16677723921](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49118675001/artifacts/16677723921), local `tap-ci/ci-49118675001-1-negative.zip` | 125,714 | `43da2872828a335ab43b04227dbf2dc17ced71b91d52230a8465793c4df96194` |
| Its only member, `general.tap` | 713,068 | `c599ee2f4e798f43ee6954c9b5f589d0a5aa7d73d1308b81c8557cfb1c8ddac4` |

The artifact includes the complete failing general-partition output. The failure starts at `general.tap` line 5872; final counts are at lines 19554–19561. These are artifact line references, not source-code revisions.

## Failure and diagnosis

The sole failure was test 925, **“lean on compacts the same interactive curl and bypasses pipes, files, errors and unsupported calls”**, in `tests/json-references.test.ts`. The smoke subprocess failed at:

```text
scripts/curl-terminal-sigkill-smoke.py:193
broker, = children(terminal.job)
ValueError: not enough values to unpack (expected 1, got 0)
```

The trace is retained both in the artifact and the qualify job's logs at 14:03:37 UTC. The missing child is consistent with native passthrough, which replaces the wrapper process with curl and therefore has no Ruby broker child.

The diagnostic conclusion is an **invocation/environment error in the new workflow**, supported by these pinned sources:

1. [New workflow at source 2ac7108](https://github.com/gustavomhss/HuGR-Lean/blob/2ac7108cf94bd1f1c394aa0100e6a793a398954f/.github/workflows/tap-economics-product.yml) calls `npm test` for the general partition. The repository's [canonical CI workflow](https://github.com/gustavomhss/HuGR-Lean/blob/2ac7108cf94bd1f1c394aa0100e6a793a398954f/.github/workflows/ci.yml) invokes `node scripts/ci-test-partition.mjs general` directly.
2. npm supplies `npm_lifecycle_event`, `npm_package_json` and `npm_lifecycle_script` to its test subprocess. [The smoke fixture](https://github.com/gustavomhss/HuGR-Lean/blob/2ac7108cf94bd1f1c394aa0100e6a793a398954f/scripts/curl-terminal-sigkill-smoke.py), lines 165–168, constructs its environment from `os.environ`, preserving these fields.
3. [The production lifecycle guard](https://github.com/gustavomhss/HuGR-Lean/blob/2ac7108cf94bd1f1c394aa0100e6a793a398954f/src/cli/package-script.ts), lines 22–36, recognizes that combination as an enclosing package script.
4. [The foreground admission condition](https://github.com/gustavomhss/HuGR-Lean/blob/2ac7108cf94bd1f1c394aa0100e6a793a398954f/src/cli/global-run.ts), line 93, requires `!inPackageScript(process.env)` before creating a broker. The test's inherited npm lifecycle context therefore disables the broker it is trying to prove.

This diagnosis is inferred from the trace and pinned control flow; no extra model inference, quality retry, criteria change or test removal was performed to diagnose it. The infrastructure correction should use the canonical direct partition invocation. Its later CI outcome must be recorded separately, preserving this failed run.

## Missing Zsh coverage

The failed run also exposed a separate preparation omission: the new workflow did not ensure `/bin/zsh`, while canonical Linux CI installs it before the general partition. Two explicit skips in the retained log confirm this omission affected coverage:

- `general.tap:2676`: “Zsh preserves managed Bun end status and existing precmd hooks after Docker cleanup”.
- `general.tap:5360`: “the configured Zsh entry keeps its absolute shell identity and native declines”.

Other shell matrices filter their cases by executable availability, so those two skips are not an exhaustive count of absent Zsh cases. Installing Zsh restores the intended matrix; suppressing these tests would weaken qualification. The other five skips concern a Windows-only handle proof, three separately supplied supervised dependency/npm inputs, and a qualified Node 24 SSE proof while this job uses Node 22.

## Product identity boundary

At source `2ac7108cf94bd1f1c394aa0100e6a793a398954f`, Git object identities are:

| Source path | Git object SHA-1 |
| --- | --- |
| `src` tree | `dffcbfcd8e89a80d4274f7aac7fd24ba0bf2c305` |
| `src/core/summarize.ts` | `2176ed206064d7c4fc5d80dc396a8b12f34ce20b` |
| `src/cli/global-run.ts` | `1ac37c466478e2ff75a7eb8bd80971ca2781369b` |
| `src/cli/package-script.ts` | `2378ca8721b04cb8f62d3081257f15259fb8f45d` |
| `scripts/curl-terminal-sigkill-smoke.py` | `91f4c3491ac4f0e1acdee6413124a481dde8e332` |
| `tests/json-references.test.ts` | `fa64925e141dd59e07a696667decb851b69fec87` |
| `.github/workflows/tap-economics-product.yml` | `53ad36ab9f614099b1da7409bce7f48d28741c7b` |

For a subsequent workflow-only correction, compare these product/source objects and the packed candidate archive rather than assuming the package is unchanged. The corrected run must prove the same tests, mutation probes and installed-package controls. This report does **not** declare CI approval or economic acceptance.

## Reproduction

```sh
sha256sum tap-ci/ci-49118675001-1-negative.zip
unzip -p tap-ci/ci-49118675001-1-negative.zip general.tap | sha256sum
unzip -p tap-ci/ci-49118675001-1-negative.zip general.tap | rg -n '^not ok |^# (tests|pass|fail|skipped|cancelled|duration_ms)|# SKIP'
git rev-parse 2ac7108cf94bd1f1c394aa0100e6a793a398954f:src
```

Prepared by an independent read-only reviewer from the pinned product source, GitHub run metadata, job logs and the unmodified downloaded artifact. No model outputs were viewed.
