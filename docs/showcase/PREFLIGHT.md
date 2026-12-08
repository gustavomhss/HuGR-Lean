# Showcase evidence preflight — not a launch announcement

Status: preparation only. Source candidate `54681f88d23f7b9041d68251c3075917d15bb2ce`, containing the unmerged
GitHub Actions matrix-log candidate and draft release/doc corrections. Do not
record or publish a launch showcase until the final product scope, version and
exact published archive are accepted. The current published artifact remains
v0.7.0; this draft makes no claims about a new published release.

## Narrative

1. Coding agents repeatedly receive verbose tool results. Lean compacts admitted
   output locally before model delivery; it is not a model or a new coding agent.
2. One compatible shell activation; keep the normal producer commands. Explain
   which host route is actually being demonstrated and show that ordinary pipes,
   redirects, failures and unsupported forms retain their intended behavior.
3. Demonstrate concrete preservation and recovery, not just smaller text.
4. Report measured reductions with their original denominator and unit. Show
   actual observed views; do not recreate a more favorable output for a demo.

## Candidate scenes and evidence

| Scene | Proof source / reproduction | What the audience can verify | Claim boundary |
| --- | --- | --- | --- |
| Numbered ripgrep | [README example](../../README.md#what-the-agent-receives), [CLI manual](../../src/cli/MANUAL.md) | One file path, every matching line and its original line number | Illustrative example; no savings percentage |
| Docker tables | [Frozen Docker captures and expected views](../../fixtures/profiles/docker-ps), original receipt | Same seven fields, row order and empty ports; tabs replace padding | 472 → 348 and 686 → 485 **bytes**, 26.27–29.30%; no byte-exact padding recovery |
| Turborepo warning navigation | [Three-package fixture](../../fixtures/profiles/turbo/cases.json), [large replay report](../benchmark/turbo-warnings.md) | Representative warnings indexed before preserved task diagnostics | Large historical replay: 1,996,476 → 1,192,511 bytes (40.27%); first example median line 9,301 → 49. The small demo cannot inherit the large replay's reduction. Direct interactive Turbo stays native. |
| HTTP JSON | [Endpoint benchmark and original units](../benchmark/EXTENSION-RESULTS.md#http-json), [native guide](../EXTENSIONS.md#http-json-compact-repeated-values-and-row-structure) | Exact repeated values, row keys and lexical recipes; ordinary redirected output stays JSON | Six historical payloads: 67,281 → 16,381 local o200k_base tokens (75.65%). Missing historical full payloads mean a new run is a new observation. Not byte-exact original whitespace, not provider billing. |
| Kubernetes replicas | [Fixed study](../benchmark/kubectl-pods-json-v2-k3-r2-results-2026-12-07.md), [native guide](../EXTENSIONS.md#kubernetes-compare-observed-pod-replicas) | Exact observed pod/container differences, source pointers, full view and verified byte-exact recovery | v1.37.0 cart 39,161 → 9,269 first-view tokens (76.3310%); four cases 67.12–76.33%. Historical K3 timing gate did not pass; no universal speed or correctness claim. |
| GitHub Actions logs | [Candidate acceptance](../GH-ACTIONS-LOGS-ACCEPTANCE.md), [active PR #217](https://github.com/gustavomhss/HuGR-Lean/pull/217) | Only if final accepted: original failure and corresponding job lines, native step labels, verified exact recall | HOLD for release demo: active Codex empirical gate unresolved. Earlier first-view results cannot qualify the final archive. |

## Offline reproducible starter

Use a disposable Linux consumer with the **final checked tarball**, not the
published v0.7.0 package for unreleased features. Install locally without
lifecycle scripts. Set `LEAN` to its absolute installed executable. In a checkout
of the exact fixture source, use the saved producer facts from the receipt:

```sh
set -e
base=fixtures/profiles/docker-ps
for pair in 'ps|docker ps' 'ps-a|docker ps -a' 'ps-all|docker ps --all'; do
  name=${pair%%|*}
  cmd=${pair#*|}
  "$LEAN" filter --command "$cmd" --exit-code 0 --complete \
    < "$base/$name.stdout.txt" > "$DEMO_DIR/$name.lean.txt"
  cmp "$base/$name.expected.txt" "$DEMO_DIR/$name.lean.txt"
  wc -c "$base/$name.stdout.txt" "$DEMO_DIR/$name.lean.txt"
done
```

Pre-create a disposable `DEMO_DIR`; this is a captured-output replay, not native
shell interception. The final recorder must first validate the receipt SHA-256,
observed exit/completeness facts and the exact installed archive. The replay
must pass before recording. Record the separately qualified native route in an
isolated environment for the one-activation experience.

For the warning index, use the documented captured shell route or exact large
replay script; do not substitute a standalone conservative filter if it lacks
the index. For HTTP use a fresh approved public endpoint with an independently
captured same-payload lexical proof, or a controlled fixture, labelled accordingly.
For Kubernetes use a controlled fixture server/isolated cluster, not a production
cluster; save the complete compact view through the actual qualified capture
boundary, decode it, compare bytes and record the original SHA-256. Never redirect
the original kubectl invocation and then label its native JSON as a compact view.

## Release recording gate

- Final accepted product scope and package version, source SHA, canonical
  archive SHA-256, installed CLI version and recorded host/tool/platform pins.
- Successful release qualification on that exact artifact, including native
  proofs. No extrapolation across different harnesses or platforms.
- Record same-observation native and Lean comparisons, exact input hashes,
  unit and tokenizer, complete view and independent recovery/preservation
  checks. Do not reuse a historical percentage on another capture.
- Redact only display copies if needed and label them; retain original
  verification privately. No private logs, credentials or uncontrolled
  third-party data in public recordings or published assets.
- Owner-approved final claims and license/privacy review of assets. Keep
  Kafka/multi-hop, continuous event streams, complete-request and Git-context
  compression out of the product demo. The 71.89% guarded Git matched research
  result is not an enabled feature.

See [evidence availability](../benchmark/EVIDENCE-AVAILABILITY.md),
[delivery status](../DELIVERY.md), [feature ledger](../FEATURES.md) and
[release procedure](../RELEASE.md). This plan is not a new benchmark, acceptance
receipt, product launch or actual recorded showcase.
