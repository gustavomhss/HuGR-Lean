# Independent product CI validation

[Run 49119817394, attempt 1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49119817394) completed **successfully** at source `3e5c93bddbc405eab094830e57e8823b348a3308`. This audit inspected product CI artifacts only; no live model responses or usage were inspected.

## Checks and retained limits

| Check | Observed result |
| --- | --- |
| General partition, Node 22.17.1/Linux | 3,234 tests; 3,229 pass; 0 fail; 5 conditional skips |
| Retained research partition, pinned Node 24.22.3 | 78 tests; 78 pass; 0 fail; 0 skips |
| Combined partitions | **3,307 passed; 0 failed; 5 skipped** |
| Structure, typecheck, build | Passed |
| Mutation probes | **5/5 killed** by assertions, then exact source restoration and positive tests passed |
| Installed package fixtures | **856**: 123 reductions and 733 exact passthrough cases |
| Installed TAP qualification | **23 cases passed**, with the real published control |

The five general skips retain their existing platform/input/runtime requirements: one Windows native-handle proof, three supervised dependency/npm installation proofs and one qualified Node 24 SSE proof. Zsh coverage was restored: the corrected run discovered four additional tests and executed the two previously skipped Zsh tests. The previous curl terminal failure also passed after removing the inherited npm lifecycle context from the workflow invocation. The complete failed run remains preserved; see `CI-PREPARATION-FAILURE.md`.

Mutations cover dropping the first failure, truncating stored originals, shifting range recovery, normalizing literal-recovery CRLF and accepting the marginal TAP transformation. For every probe, the mutated command exited 1 with an assertion failure, the restored command exited 0, and its restored source SHA-256 matched both the original receipt and pinned Git source.

## Exact candidate identity

The corrected source differs from frozen candidate source `2ac7108cf94bd1f1c394aa0100e6a793a398954f` in **only** `.github/workflows/tap-economics-product.yml`. Their `src` tree is identical: `dffcbfcd8e89a80d4274f7aac7fd24ba0bf2c305`.

The CI archive `package/hugr-lean-0.10.2.tgz` was compared byte for byte to the committed frozen `packages/candidate.tgz`, not merely by version:

| Identity | Verified value |
| --- | --- |
| Archive size | 478,653 bytes |
| Archive SHA-256 | `c905bedd60022c7777a23edcb2a4a4b9fbb51383e5122789ab5fb4b1339167dd` |
| Manifest SHA-256 | `af4809dc41bff437022a7107deb5fb484754bfa13d103cdecc361b47c995c284` |
| Distribution inventory | All **318 files** match the frozen paths, lengths and digests |
| Distribution inventory SHA-256 | `a1d52d7768fcdfeb6ee02c3e7676f58b4d4811e5b0b302a20ad5d108469fd852` |

`package-provenance.json` binds this archive to source/workflow `3e5c93b…`, repository tree `95265a912a575e4a319878e1e2bb83c9f16b1bba`, run `49119817394`, attempt 1. Installed smoke and qualification consumed that same archive. Therefore this green CI qualifies the exact package frozen for arm C at source `2ac7108…`; the two source identities remain explicitly distinguished.

## Representative installed controls

| Case | Original bytes | Published display | Candidate display |
| --- | ---: | ---: | ---: |
| Historical pinned capture | 10,895 | 10,615 | **10,895**, unchanged; no receipt or stored record |
| Pinned capture plus 100 passes | 23,107 | 10,623 | 10,623 |
| Unseen sparse failures | 9,250 | 972 | 972 |
| Mixed suite of 1,000 tests | 110,805 | 2,788 | 2,788 |
| All pass | 11,916 | 120 | 120, existing profile |

Every stored candidate case passed full, range and literal recovery. The noisy 1,000-test case retains a **97.48% byte reduction**. These are presentation and preservation measurements, not model-token savings. The installed smoke reports `partial proof` because OpenCode host activation was not requested; CLI, package/plugin, raw and fixture checks were exercised. No release qualification or publication is claimed.

## Downloaded artifacts

Both archives were downloaded without modification and checked against GitHub's advertised SHA-256:

| Artifact | Local filename | Bytes | SHA-256 |
| --- | --- | ---: | --- |
| [Product 16679280200](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49119817394/artifacts/16679280200) | `ci-49119817394-1-product.zip` | 1,209,331 | `189c744db7572372185684ea8bde235bf6e31448f6ee758049572dd23b71198c` |
| [Retained 16677999653](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49119817394/artifacts/16677999653) | `ci-49119817394-1-retained.zip` | 3,605 | `7b319c42f57dd0b707cfc20dd4354087af946c99911bddd1608a0e9597c0e86e` |

`CI-PRODUCT-VALIDATION.json` records the complete artifact-member digest inventory, package provenance, mutation receipts, skipped-test names and all 23 case results. The negative artifact `ci-49118675001-1-negative.zip` remains separate with SHA-256 `43da2872828a335ab43b04227dbf2dc17ced71b91d52230a8465793c4df96194`.
