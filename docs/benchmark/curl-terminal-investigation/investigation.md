# Curl terminal SIGKILL proof investigation

Independent draft on frozen base `d0518999bdf4c6414a072c5cf52c20af04e8bb92`, not the launcher packaging or other benchmark PRs. The sole general-suite failure reproduced on the exact base in [run 52156430025](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52156430025): `broker, = children(terminal.job)` saw zero children; targeted direct Node test runs passed.

**Hypothesis, not conclusion yet:** the full suite enters from `npm test`, so the Python smoke copies npm lifecycle metadata (`dict(os.environ)`, smoke line 165). In `src/cli/global-run.ts:89`, interactive terminal capture is intentionally declined if `inPackageScript(process.env)`; the inherited modern npm lifecycle keys satisfy `src/cli/package-script.ts:20-35`. In that state curl may run directly and legitimately trigger the TLS server's transfer gate without a broker. This predicts deterministic clean-vs-lifecycle outcome divergence even when there is no extra load.

Freeze the base and run the original smoke unchanged, then instrument only the test's process-child observations (names and counts, no command arguments, environment values, or credentials). Compare synthetic npm keys, real npm script context, leave-one-key-out witnesses, native passthrough output and two concurrent independent PTY/HTTPS proofs. The local TLS service is loopback-only, with no external inference. Do not change product admission, timeout, retry, test assertion or signal behavior based on a hypothesis. If confirmed, qualify the smallest fixture isolation correction and a deliberate negative control for true package-lifecycle passthrough, then rerun the general suite and preservation mutations.

## Causal finding

[Exact-base diagnostic 52160937578](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52160937578), commit `080622da862bbe3486c09828713390ea45e748a8`, artifact 17995379061 (ZIP SHA-256 `32bd0992ab5ec425859002cf26a1d25c8298363c2a6a1c2f366e2a650abdc49b`). Unchanged smoke and product on the frozen base. The diagnostic preserved only process names/counts and lifecycle-key presence; no environment values or credentials.

- Original uninstrumented proof: clean exit 0; synthetic npm lifecycle exit 1 at the exact historical error.
- Synthetic and actual npm script contexts: `inPackageScript=true`, first transfer gate observed native `curl` itself as foreground PID, **zero children**, original line 193 unpack failure. Clean context: `inPackageScript=false`, both kill cases observed Node → Ruby broker → curl and complete proof.
- Removing each of the three modern npm lifecycle keys, independently and with the other two retained, restored both proof phases. Two concurrent independent HTTPS/PTY proofs passed without lifecycle metadata and failed identically with it. These are representative two-process controls; not a claim to reproduce every suite timing condition.
- Genuine package-lifecycle passthrough: direct native curl, zero children, 68,927 bytes received before release, entire original body exact, exit 0. The product is doing the correct conservative thing. This failure is an invalid fixture admission assumption, not a reason to weaken native policy or increase timeouts.

Smallest correction: remove only the necessary `npm_lifecycle_event` marker from the environment of the standalone interactive PTY fixture. Make the enclosing TypeScript proof explicitly inject synthetic modern npm lifecycle keys in its child environment so a direct focal test also has to prove isolation. No change to actual product source, timing, signal assertions, output comparison, recovery or package lifecycle admission. The final jobs must demonstrate the full focal regression, true package-lifecycle bypass, a red mutation removing only the isolation line with exact-byte restoration, then the original full Linux npm-driven check. The base diagnostic JSON is retained in `causal-evidence.json`.

## Final qualification — test fixture only

[Candidate run 52161238926](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52161238926), exact candidate `af5d582ab035705580fb83641dc4b98ae1e1d416`, **all three jobs green** on Linux x64 Node 22.17.1. Execution used isolated network namespaces with loopback only. No external model or runtime change.

| Gate | Result |
|---|---|
| Focused JSON-reference file | 13/13 pass, including explicit inherited npm context |
| Unchanged product negative control | Direct curl, 0 children, original exact, exit 0 |
| Single-line mutation | Original unpack failure on red; restore SHA-256 `e6d30684a93b6ce878ed11c88d1508c796120d501e6e1e57a73d6a41028b5626`, 1/1 green |
| Full original `npm run check` | Structure, TypeScript, full general partition, build all pass |
| General comparison | Frozen base 3,292 tests (3,286 pass / 5 skip / 1 fail); candidate same 3,292 (3,287 pass / 5 skip / 0 fail), no cancellation |

The restored foreground proof produced 324,501 original UTF-8 bytes, SHA-256 `0b20c70e67a495849655f98445fda240ced078380c1fb745cdd010da70afdffe`, native success 0, native HTTP-error status 22, killed collector status 137, exact output for both kill timings, pipe and redirect. The candidate's full npm-driven test passed at #957. No retries, sleeps, larger timeouts, test suppression, changed signal timing or weakened product admission. All historical failing observations remain. The report's structured [qualification record](qualification.json) binds final runs to their exact tested source tree.

The diagnostic demonstrates why the old fixture failed even in a solo process with actual npm lifecycle metadata. Two concurrent controls distinguish the environmental cause from generic timing pressure; the successful full suite verifies the intended actual entry point. It does not establish a universal absence of unrelated timing bugs or portability beyond this Linux run. The old and corrected tests still require a real admitted broker when claiming its kill/recovery contract. Product-level genuine npm passthrough remains tested separately and unchanged.

**Disposition:** test-only draft for independent human review. Do not retroactively call #336's original red runs green. Its launcher/package work and this fixture fix remain independent; a human can combine the approved trees and requalify their integrated candidate. No merge, release, or prior PR alteration.
