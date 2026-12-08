#!/usr/bin/env python3
from pathlib import Path
import re


def read(path: str) -> str:
    return Path(path).read_text(encoding="utf-8")


def write(path: str, body: str) -> None:
    Path(path).write_text(body, encoding="utf-8")


def replace_once(path: str, old: str, new: str) -> None:
    body = read(path)
    count = body.count(old)
    if count != 1:
        raise SystemExit(f"expected one match in {path}: {old[:80]!r}, got {count}")
    write(path, body.replace(old, new))


def sub_once(path: str, pattern: str, replacement: str) -> None:
    body = read(path)
    body2, count = re.subn(pattern, replacement, body, count=1, flags=re.S)
    if count != 1:
        raise SystemExit(f"expected one regex match in {path}: {pattern!r}, got {count}")
    write(path, body2)


replace_once(
    "CHANGELOG.md",
    "## Unreleased — integrated delivery source\n\nThis section records changes after v0.7.0, not an npm release or a new version.\n",
    "## 0.8.0 — 2026-12-08\n\nThis release adds conservative native extensions, exact recovery where the route supports it,\nand fail-closed release and process-boundary hardening.\n",
)
replace_once(
    "CHANGELOG.md",
    "  bounded OpenCode/Bash host qualification; `describe` stays native (PR #195).\n",
    "  bounded OpenCode/Bash host qualification; `describe` stays native (PR #195).\n- Foreground Bash/Zsh GitHub Actions matrix-log compaction with evidence-first views,\n  verified local storage and byte-exact recall. Ordinary non-TTY and ambiguous routes\n  remain native (PR #217).\n",
)
replace_once(
    "CHANGELOG.md",
    "  one wrapper, no agent-specific interception or command rewrite; unqualified GH\n  routes explicitly delegate natively. Preserve the legacy explicit API separately.\n",
    "  one wrapper, no agent-specific interception or command rewrite; unqualified GH\n  routes explicitly delegate natively. Preserve the legacy explicit API separately.\n- Harden release delivery with closed package staging, general checks on Linux/macOS/Windows,\n  pinned retained-research validation, five native Linux lanes, exact transfer admission and\n  npm registry byte-readback before GitHub Release creation (PR #226).\n",
)

sub_once(
    "docs/RELEASE.md",
    r"## Next release preparation \(unversioned, not published\)\n.*?\n### Final publication gate",
    """## Current 0.8.0 candidate status (not published)

The `release/v0.8.0-rc-20261208` branch prepares `hugr-lean@0.8.0` from the
qualified delivery tree after #231. The latest public npm/GitHub release remains
[v0.7.0](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.7.0) until an
explicitly authorized `v0.8.0` tag runs the complete release workflow, registry
readback and GitHub Release creation.

The candidate includes Docker tables, Turborepo warning navigation, foreground
HTTP JSON, Kubernetes Pod JSON v2 and the supported foreground-terminal GitHub
Actions matrix-log route. Ordinary non-TTY/ambiguous hosts remain native. Kafka,
complete-request/Git-context, event-stream and structural-encoder research are
not active product capabilities. See the [0.8.0 changelog](../CHANGELOG.md#080--2026-12-08),
[extension guide](EXTENSIONS.md), [qualification index](benchmark/EXTENSION-RESULTS.md),
[feature ledger](FEATURES.md) and [showcase claim sheet](SHOWCASE-0.8.0.md).

No tag, npm publication or GitHub Release is authorized by candidate preparation.

### Final publication gate""",
)
release_section = """## 0.8.0 — 2026-12-08

```sh
npm install -g hugr-lean@0.8.0
hugr-lean on
```

This release adds conservative route-specific compaction for Docker container
tables, captured Turborepo reports, foreground HTTP JSON, Kubernetes Pod JSON v2
and foreground Bash/Zsh GitHub Actions matrix logs. Kubernetes and GitHub Actions
views provide verified local recovery; unsupported, failed, redirected, piped or
ambiguous forms preserve native output according to each route's contract.

The release pipeline now packs one closed archive, validates the general suite on
Linux, macOS and Windows, runs the pinned retained-research partition, reuses the
same archive across five native Linux lanes, rejects archive mutation and verifies
the bytes read back from npm before creating the GitHub Release. The native process
contract forbids harness-specific hooks, command rewrites and permission-policy
workarounds; ordinary non-TTY GitHub CLI routes remain native.

Measured results are workload-specific: Docker 26.27–29.30% fewer stdout bytes;
Turborepo 40.27% fewer bytes in one 32-task replay; HTTP JSON 75.65% fewer local
tokens across the original six payloads; Kubernetes 67.12–76.33% fewer first-view
tokens across four fixed cases; and the qualified OpenHands GitHub Actions case
reduced 5,079,389 to 8,703 bytes with exact original recovery. These units and
capture boundaries are not interchangeable or universal speed/accuracy claims.

Structural encoders, guarded Git-context compression, Kafka/multi-hop and event
streams remain research-only and are not activated by this release.

"""
replace_once(
    "docs/RELEASE.md",
    "## 0.7.0 — 2026-12-03\n",
    release_section + "## 0.7.0 — 2026-12-03\n",
)

sub_once(
    "docs/DELIVERY.md",
    r"## Current delivery snapshot — 2026-12-08\n.*?\nThe following sections",
    """## Release candidate 0.8.0 — 2026-12-08

- **Published:** [v0.7.0](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.7.0) remains the latest public npm/GitHub artifact.
- **Candidate:** `release/v0.8.0-rc-20261208` declares `0.8.0` in the manifest and lockfile. It is based on the qualified `delivery/github-ready` tree after #231 and is not published.
- **Included product routes:** Docker (#189), Turborepo (#190), HTTP JSON (#191), native Kubernetes Pod JSON v2 (#195), foreground-terminal GitHub Actions matrix logs (#217), release hardening (#226), and the native process-boundary contract (#231). Ordinary non-TTY/ambiguous GH routes remain byte-exact native passthrough.
- **Research/HOLD:** Kafka, JSON packing, guarded Git-context, structural encoders, request-level compression and event streams are not activated by this candidate.
- **Release boundary:** no tag, npm publication or GitHub Release exists for 0.8.0 until the exact candidate passes the final workflow and the owner explicitly authorizes publication.

The following sections""",
)

sub_once(
    "docs/DISTRIBUTION.md",
    r"## Current version and delivery source\n\n.*?\n## Published 0.7.0 — artifact identity",
    """## Current version and delivery source

The latest versioned publication remains [v0.7.0](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.7.0). The isolated 0.8.0 release-candidate branch declares `0.8.0`, but that manifest version does not identify a published npm or GitHub artifact. The candidate must retain its source SHA, archive digest and workflow receipts; do not transfer the v0.7.0 attestation, registry metadata or release evidence to it. See [delivery status](DELIVERY.md), [release gate](RELEASE.md), [extension guide](EXTENSIONS.md) and [showcase claim sheet](SHOWCASE-0.8.0.md).

## Published 0.7.0 — artifact identity""",
)

replace_once(
    "README.md",
    "### New extensions in the delivery branch (not yet published)\n\nThe published version above is **v0.7.0**. The following source integrations were\nmerged after that release; installing v0.7.0 from npm does not install them.\n",
    "### Version 0.8.0\n\nVersion 0.8.0 adds the following route-specific integrations. Unsupported, failed,\nredirected and ambiguous forms keep native output; the table is not a universal\nhost, workload or savings claim.\n",
)
replace_once(
    "README.md",
    "The delivery source includes GitHub Actions matrix-log support, but the published\nv0.7.0 package does not. Its compact product surface is the foreground Bash/Zsh\nterminal route; ordinary non-TTY Codex and OpenCode routes stay native.",
    "Version 0.8.0 includes GitHub Actions matrix-log support. Its compact product\nsurface is the foreground Bash/Zsh terminal route; ordinary non-TTY Codex,\nOpenCode and other unqualified routes stay native.",
)
replace_once(
    "README.md",
    "The integrated, unreleased [GitHub Actions matrix-log route]",
    "The [GitHub Actions matrix-log route]",
)
replace_once(
    "README.md",
    "records the individual dispositions without promoting experimental results.",
    "records the individual dispositions without promoting experimental results.\nStructural encoder work remains research-only and is not shipped in 0.8.0.",
)

replace_once(
    "docs/FEATURES.md",
    "Published package: **v0.7.0**; later integrated changes are not a new release.",
    "Release-candidate manifest: **v0.8.0**. The latest public artifact remains **v0.7.0** until the authorized tag, npm publication, registry readback and GitHub Release complete.",
)

replace_once(
    "SECURITY.md",
    "distinguishes the current published version from historical limitations of 0.4.0 and later unreleased source.",
    "distinguishes the current published version from historical limitations of 0.4.0 and the unpublished 0.8.0 candidate.",
)
replace_once(
    "SECURITY.md",
    "### Separate GitHub Actions log storage (unreleased candidate)",
    "### Separate GitHub Actions log storage (0.8.0 route)",
)
replace_once(
    "SECURITY.md",
    "The matrix-log candidate (#217) is not part of published v0.7.0. On its",
    "The matrix-log route begins in 0.8.0. On its",
)
replace_once(
    "SECURITY.md",
    "On the candidate's\nsupported POSIX route",
    "On the supported POSIX route",
)
replace_once(
    "SECURITY.md",
    "See the [candidate's recovery contract]",
    "See the [recovery contract]",
)

replace_once(
    "docs/EXTENSIONS.md",
    "**Delivery snapshot: 7 December 2026.** [Published v0.7.0](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.7.0) is distinct from the [integrated source baseline](https://github.com/gustavomhss/HuGR-Lean/commit/1604bab6e47cb1b3db82fb2ecfdba9a33024cdb4). The extensions marked **Integrated** are in that delivery tree, not a claim that the npm artifact contains them.",
    "**0.8.0 release-candidate snapshot: 8 December 2026.** [Published v0.7.0](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.7.0) remains the latest public artifact until 0.8.0 is explicitly tagged and published. The extensions marked **Integrated** are selected for 0.8.0, subject to the final exact-artifact release gate.",
)
replace_once(
    "docs/EXTENSIONS.md",
    "npm install -g hugr-lean@0.7.0",
    "npm install -g hugr-lean@0.8.0",
)
sub_once(
    "docs/EXTENSIONS.md",
    r"To evaluate the unreleased integrated source,.*?The development tarball still declares version 0.7.0; it is \*\*not\*\* the released v0.7.0 artifact\.\n",
    """To evaluate the release candidate before publication, use a fresh disposable Linux VM,
container with a compatible interactive shell, or dedicated test account. Do not mount or reuse
your normal home, shell configuration, Lean activation or npm global prefix. Checkout the exact
candidate SHA named by the rehearsal, run `npm ci`, `npm run build` and the closed pack workflow,
then install the retained `hugr-lean-0.8.0.tgz` by its recorded digest. A candidate tarball is not
a published artifact; record the full source SHA and archive SHA-256 and never reuse v0.7.0
provenance or registry evidence.
""",
)
replace_once(
    "docs/EXTENSIONS.md",
    "| Kubernetes replicas | `kubectl get pods -n checkout -l app=checkout -o json` | Linux Bash/Zsh foreground; narrow actual OpenCode/Bash normal-tool route | Replica comparisons, original JSON pointers and self-contained byte-exact recovery |\n",
    "| Kubernetes replicas | `kubectl get pods -n checkout -l app=checkout -o json` | Linux Bash/Zsh foreground; narrow actual OpenCode/Bash normal-tool route | Replica comparisons, original JSON pointers and self-contained byte-exact recovery |\n| GitHub Actions matrix logs | `gh run view … --log` / `--log-failed` | Qualified foreground Bash/Zsh terminal only | Evidence-first failure view plus verified local byte-exact recall |\n",
)
replace_once(
    "docs/EXTENSIONS.md",
    "## Not yet product coverage",
    "## Research and excluded coverage",
)
replace_once(
    "docs/EXTENSIONS.md",
    "The post-snapshot delivery #217 integrated [GitHub Actions matrix logs](GH-ACTIONS-LOGS-SUPPORTED-SCOPE.md) for the qualified foreground terminal route, not the published v0.7.0 package. Ordinary non-TTY routes stay native.\n\n",
    "GitHub Actions foreground-terminal support is part of 0.8.0; ordinary non-TTY and unqualified routes stay native.\n\n",
)

replace_once(
    "skills/hugr-lean/SKILL.md",
    "This example uses\nthe published 0.7.0",
    "This example targets\n0.8.0",
)
replace_once(
    "skills/hugr-lean/SKILL.md",
    '"hugr-lean@0.7.0"',
    '"hugr-lean@0.8.0"',
)
replace_once(
    "skills/hugr-lean/SKILL.md",
    "- GitHub Actions foreground-terminal support is integrated but unreleased;\n  do not infer compaction for ordinary non-TTY calls.",
    "- GitHub Actions foreground-terminal support begins in 0.8.0; older versions do not include it.\n  Do not infer compaction for ordinary non-TTY calls.",
)
replace_once(
    "src/cli/MANUAL.md",
    "npm install -g hugr-lean@0.7.0",
    "npm install -g hugr-lean@0.8.0",
)

replace_once(
    "scripts/check-documentation.mjs",
    '  "docs/NATIVE-PROCESS-CONTRACT.md", "docs/GH-ACTIONS-LOGS-SUPPORTED-SCOPE.md",',
    '  "docs/NATIVE-PROCESS-CONTRACT.md", "docs/SHOWCASE-0.8.0.md", "docs/GH-ACTIONS-LOGS-SUPPORTED-SCOPE.md",',
)

showcase = """# HuGR-Lean 0.8.0 showcase claim sheet

**Status:** release-candidate communication contract. It is not a release receipt and does not
authorize a tag, npm publication or GitHub Release. Every recording must use the exact retained
candidate archive and preserve the stated unit, workload, route and negative controls.

## Narrative

HuGR-Lean is a local deterministic process-boundary wrapper and library. Developers keep their
normal commands. Lean replaces output only on a qualified route and keeps native output when the
producer, grammar, completion, destination, storage or recovery contract is uncertain.

## Recommended scenes

| Scene | Qualified result | Required boundary |
| --- | --- | --- |
| GitHub Actions matrix logs | 5,079,389 → 8,703 UTF-8 bytes in the qualified OpenHands case, with exact original recovery | Foreground Bash/Zsh terminal only; ordinary non-TTY Codex/OpenCode and pipes/files stay native |
| HTTP JSON | 67,281 → 16,381 local o200k_base tokens across the original six fixed payloads (75.65%) | Six-payload aggregate; individual cases range from 3.31% to 86.10%; view is lexical notation, not ordinary JSON or original whitespace |
| Kubernetes Pod JSON v2 | 67.12–76.33% fewer full first-view tokens in four fixed cases; 10/10 Lean and 10/10 native answers correct under the unchanged judge | Fixed clients/workloads; exact recovery included; latency gate did not pass and two cases are below 70% |
| Turborepo | 1,996,476 → 1,192,511 bytes (40.27%) in one 32-task replay; all 522 warning-signal lines retained | Byte metric, replay rather than live model comparison; generated inventory compaction is not a byte-exact archive |
| Docker tables | 26.27–29.30% fewer stdout bytes in three captures; every displayed field and order preserved | Field-preservation demonstration, not a performance headline and not a token claim |

## Recording rules

1. Record the candidate source SHA, package version, tarball SHA-256, installed CLI version,
   platform, shell, producer version, command, input hash and output hash.
2. Show native and Lean views from the same fixed observation. Never substitute a shortened mock
   or transfer a percentage to another capture, tokenizer or route.
3. Demonstrate exact recovery for Kubernetes and GitHub Actions before claiming omitted bytes are
   available. For Docker and HTTP JSON, state the narrower field/lexical contract.
4. Preserve failures and unsupported forms on screen. A native passthrough is correct behavior,
   not a failed demo.
5. Do not show credentials, private workflow output or uncontrolled production data. Redacted
   display copies must be labeled and cannot replace private exact verification.

## Excluded from the 0.8.0 product story

Structural encoder branches and their higher controlled-workload percentages, guarded Git-context
compression, Kafka/multi-hop, complete-request packing and event streams remain research-only.
They must not appear as shipped 0.8.0 capabilities. No universal speedup, context-window multiplier,
model accuracy, provider-cost or cross-platform host claim is authorized.

See [extension evidence](benchmark/EXTENSION-RESULTS.md), [supported GitHub scope](GH-ACTIONS-LOGS-SUPPORTED-SCOPE.md),
[feature ledger](FEATURES.md), [security boundaries](../SECURITY.md) and [release gate](RELEASE.md).
"""
write("docs/SHOWCASE-0.8.0.md", showcase)
