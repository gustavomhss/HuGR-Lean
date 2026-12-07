# Corrected product qualification snapshot

Candidate `d7844c5a610cbee981953a0d89e87298a819f7bc`, tree
`72a12fb33b345cdbcc1834c0d22159f158964afc`, passed
[CI 47553209225](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47553209225):
**2,181 tests / 2,181 passed / 0 failed / 0 skipped**, typecheck, build, structure,
installed-package smoke, 44 process checks, 16 real-gh cases, native OpenCode model
consumption and six preservation mutants with exact restoration.

This snapshot includes the four product corrections from the follow-up review.
It predates the independent oracle's missing-body correction, subsequently
published as `5deb92a60818e26a50c2f3a31b3a93baf4933ccb`. The latest exact-head
qualification is linked in [draft PR #193](https://github.com/gustavomhss/HuGR-Lean/pull/193).
Receipts qualify their own candidate and do not silently inherit a later SHA.

The [manifest](manifest.json) records every retained file and digest. The downloaded
[artifact ZIP](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47553209225/artifacts/15946768199)
was **61,503 bytes**, SHA-256
`03908085046d9db7f4964894c4192c047da7865e3c524104bc3b11a28eebb49f`.
Only bounded views and receipts are retained. The native readability prefixes and
gh-bench response were byte-identical to the earlier inputs. Full raw logs, raw
records and syscall traces are excluded.

## Public ordinary stdout and exact raw round trip

Token counts use `@dqbd/tiktoken@1.0.22`, `o200k_base`. View latency is the median
of three constructions; fetch and save/readback are separate observations.

| Capture | Original bytes / tokens | Pure view bytes / tokens | View ms | Save/readback ms | Original = recovered SHA-256 |
| --- | ---: | ---: | ---: | ---: | --- |
| lean-large | 6,143,797 / 2,326,189 | 6,579 / 2,687 | 273.27 | 94.78 | `79f882f535b1de4534e85b9c94a8d475fd3c82b7da80261c89a99c080093e545` |
| lean-large-attempt1 | 6,143,797 / 2,326,189 | 6,579 / 2,687 | 256.60 | 91.38 | `79f882f535b1de4534e85b9c94a8d475fd3c82b7da80261c89a99c080093e545` |
| cli-pass | 464,232 / 186,994 | 4,523 / 1,669 | 17.33 | 10.18 | `ca23653c3f335a4c44c4ef7ab528771c3d418dbc72f9f8f32a0e8698c15e1063` |
| cli-mixed | 434,849 / 175,322 | 8,836 / 3,159 | 17.87 | 10.15 | `f977f0b7c154544179b8a9d702e59d6ede470995e1d5d8adfcabcd3b02e4fe6e` |
| cli-failed-only | 79,377 / 31,072 | 5,990 / 2,038 | 3.00 | 6.05 | `23010aa45f1f2fedcf35b710e83691cf5b077a37f22a2264016f3dc23568a3d6` |
| jq-holdout | 4,302,668 / 1,687,237 | 5,563 / 1,994 | 162.23 | 65.38 | `1cf4e4deb7959804b626dd0c3d592f3f3f1c3c7c2b175b9afd74f6b2155452ae` |

All six captures compare complete recovered buffers, not hashes alone. Excerpt
spans match their original physical lines. The independent rendered oracle also
verified the printed row bodies, labels, timestamps and inclusive ranges; its
later whole-body deletion regression is separately qualified by the later CI.

The 6,143,797-byte Lean capture now shows the complete 23-line TAP diagnostic for
each observed job: `L20975–L20997`, `L43104–L43126` and `L64173–L64195`. It retains
cause, `ERR_ASSERTION`, expected/actual, source location and stack. It preserves
`UNKNOWN STEP` and does not infer a job conclusion. The missing historical
7,198,130-byte `b8d5e477…` capture remains unrecovered.

## Installed same-invocation terminal recovery

These hashes include native progress controls. Each original is reconstructed
from the same invocation's independent Ruby PTY-master read stream through EOF,
then compared with the printed receipt's complete recall. A separate ordinary
stdout hash must not be substituted for this merged PTY hash.

| Case | Shell | Original bytes | Complete view bytes | Original = recovered SHA-256 |
| --- | --- | ---: | ---: | --- |
| cli-mixed | bash | 435,084 | 8,159 | `1bb16d2237a608bdbfedfbe0522770d46737e1d85136997153766069e52ba4e0` |
| lean-large | zsh | 6,144,015 | 6,859 | `4bd1ee49d3c6ac91be197913f3a7f75532037a58093f92265d7d288545d4e764` |
| cli-failed-only | bash | 79,612 | 6,132 | `08ba46f229b67517d187841a9ff950da20fc2a63f8d4eba007d82da578f9bc1f` |
| cli-pass | zsh | 464,484 | 4,802 | `b027d2651c666d9152bf0d30af4fdd3732613836f631ea61fcbda4469c4db898` |
| jq-holdout | bash | 4,303,005 | 5,843 | `811865aa2471be761e72c61d09d51bf041b47eae201a31a13dbefb2a47392aa2` |
| attempt-ordering | zsh | 435,084 | 8,159 | `1bb16d2237a608bdbfedfbe0522770d46737e1d85136997153766069e52ba4e0` |
| job-equals | bash | 79,629 | 6,185 | `7612584d4ca9d91bfd4d134c62144fba8c6301d691d7c442831fb55c8054c45b` |
| job-separate | zsh | 79,595 | 6,132 | `55e2299efbb3c4d77881a4ff8b00800fc35e0bcd756479c0bad0205f8a46cde0` |

The same native argv is executed once. Four additional Bash/Zsh pipe/file cases
and four unsupported forms remain native and byte-exact. The prompt-enabled
run-plus-job warning is present once and before log rows. Live interactive picker
selection is not automated. The 44 controlled process checks include three
Node-only SIGKILL stages, exact original release, signals, exit statuses, pipefail,
recovery failures and stalled readback. Ctrl-C byte proof uses echo off and NOFLSH.

The separately labeled 7,209,048-byte controlled log recovered exactly with SHA-256
`500f32523c4c89ad887ea1dcc547cd90263b18f58692def47282a72bad7cef89`.
Its complete view was **12,460 bytes**, with **932.27 ms** activated elapsed time.
It is not the missing historical public capture.

## Native harness and package

OpenCode 1.18.17 / `opencode/big-pickle` executed the unchanged native Bash tool
command after one activation, without a plugin, shell override or provider change:

```sh
gh run view --job 145738785274 --repo cli/cli --log
```

The observed same-PID chain was activated gh shim → installed global-run module →
native gh, once each with exact argv. Native output, tool output and exported tool
state were byte-identical: **19,565 bytes**, SHA-256
`64afdce89d70c4f90bb7052ba0d33c5ad2ed9cfa95405ea5abe8c2c9d3f7aaff`.
A distinct subsequent real model response returned `dispatch`, `UNKNOWN STEP`
and runner version `2.338.2`. Matched ordinary pipe and file redirection also
remained byte-exact. The proof observes harness export and the subsequent model
response; it does not capture provider wire payloads. Compact output inside
this non-PTY harness remains pending.

Installed package `hugr-lean-0.7.0.tgz`: **288,105 bytes**, SHA-256
`9b792c73b11392e5103515091648ea040e3b98c9b44063c264fcebb09a43e2cf`.
The package receipt binds its source/tree and SHA-512 integrity. Host versions:
Linux x86_64, Node 22.17.1, Bash 5.3.9, Zsh 5.9, Ruby 3.3.8, gh 2.79.0 and strace 6.19.
This does not qualify Lean on the operating systems named inside matrix job labels.
