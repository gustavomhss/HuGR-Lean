#!/usr/bin/env python3
from pathlib import Path


def replace_one(path: str, old: str, new: str) -> None:
    file = Path(path)
    text = file.read_text(encoding="utf-8")
    count = text.count(old)
    if count != 1:
        raise SystemExit(f"expected one match in {path}, found {count}: {old[:100]!r}")
    file.write_text(text.replace(old, new), encoding="utf-8")


def replace_prefix_section(path: str, heading: str, end_marker: str, replacement: str) -> None:
    file = Path(path)
    text = file.read_text(encoding="utf-8")
    if not text.startswith(heading):
        raise SystemExit(f"unexpected heading in {path}")
    end = text.find(end_marker, len(heading))
    if end < 0:
        raise SystemExit(f"missing section boundary in {path}: {end_marker!r}")
    file.write_text(heading + replacement + text[end:], encoding="utf-8")


replace_one(
    "README.md",
    "| Kubernetes | Explicit namespace, equality selector and Pod JSON | 67–76% fewer first-view tokens in four fixed cases; exact original-byte recovery |\n",
    "| Kubernetes | Explicit namespace, equality selector and Pod JSON | 67–76% fewer first-view tokens in four fixed cases; exact original-byte recovery |\n"
    "| GitHub Actions | Foreground Bash/Zsh matrix-log terminal route with exact local recall | 5,079,389 → 8,703 bytes in the qualified OpenHands case; exact original recovery |\n",
)
replace_one(
    "README.md",
    "GitHub Actions matrix-log support is still pending (#193/#217). Kafka/multi-hop,\n"
    "complete-request and Git context compression, and continuous event-stream\n"
    "reducers are not active product capabilities. The guarded Git matched study (#218)\n",
    "The delivery source includes GitHub Actions matrix-log support, but the published\n"
    "v0.7.0 package does not. Its compact product surface is the foreground Bash/Zsh\n"
    "terminal route; ordinary non-TTY Codex and OpenCode routes stay native. See the\n"
    "[supported scope](docs/GH-ACTIONS-LOGS-SUPPORTED-SCOPE.md). Kafka/multi-hop,\n"
    "complete-request and Git context compression, and continuous event-stream\n"
    "reducers are not active product capabilities. The guarded Git matched study (#218)\n",
)
replace_one(
    "README.md",
    "The unreleased [GitHub Actions matrix-log candidate](docs/GH-ACTIONS-LOGS-ACCEPTANCE.md)\n"
    "adds a bounded view of supported `gh run view --log` and `--log-failed` terminal\n"
    "captures after one activation. It puts original failure evidence and corresponding\n"
    "job locations first, and prints a verified local receipt for the complete original.\n"
    "Its acceptance report records the qualified commands, recovery checks, platform\n"
    "coverage, first-view measurements and remaining harness limits.\n",
    "The integrated, unreleased [GitHub Actions matrix-log route](docs/GH-ACTIONS-LOGS-SUPPORTED-SCOPE.md)\n"
    "adds a bounded view of supported `gh run view --log` and `--log-failed` terminal\n"
    "captures after one activation. It puts original failure evidence and corresponding\n"
    "job locations first, and prints a verified local receipt for the complete original.\n"
    "The [historical acceptance report](docs/GH-ACTIONS-LOGS-ACCEPTANCE.md) records the\n"
    "qualified commands, recovery checks, platform coverage, first-view measurements and\n"
    "negative harness evidence. Ordinary unqualified non-TTY hosts keep native output.\n",
)

replace_one(
    "docs/FEATURES.md",
    "Exact [globalPrograms](../src/cli/global.ts) list in source order (17) for this integration candidate.\n",
    "Exact [globalPrograms](../src/cli/global.ts) list in source order (17) in this delivery source.\n",
)
replace_one(
    "docs/FEATURES.md",
    "| `gh` | Registered in this unmerged candidate only: bounded foreground-terminal matrix-log view, verified local receipt and exact recovery. Ordinary non-TTY Codex/OpenCode routes stay native; no universal host claim. See the [supported scope](GH-ACTIONS-LOGS-SUPPORTED-SCOPE.md). |\n",
    "| `gh` | Integrated, unreleased after v0.7.0: bounded foreground-terminal matrix-log view, verified local receipt and exact recovery. Ordinary non-TTY Codex/OpenCode routes stay native; no universal host claim. See the [supported scope](GH-ACTIONS-LOGS-SUPPORTED-SCOPE.md). |\n",
)
replace_one(
    "docs/FEATURES.md",
    "| GitHub Actions matrix logs | Unmerged candidate #217 (successor to #193): foreground terminal compaction/recovery is the supported candidate surface; Codex ordinary direct and other unqualified non-TTY hosts remain native passthrough. Final exact-tree conjunction is pending. | [supported scope](GH-ACTIONS-LOGS-SUPPORTED-SCOPE.md) |\n",
    "| GitHub Actions matrix logs | Delivery integration #217 after v0.7.0: foreground terminal compaction/recovery is the supported surface; Codex ordinary direct and other unqualified non-TTY hosts remain native passthrough. Not present in the published v0.7.0 artifact. | [supported scope](GH-ACTIONS-LOGS-SUPPORTED-SCOPE.md) |\n",
)

replace_one(
    "docs/DELIVERY.md",
    "## Current delivery snapshot — 2026-12-07\n",
    "## Current delivery snapshot — 2026-12-08\n",
)
replace_one(
    "docs/DELIVERY.md",
    "- **Integrated but unreleased:** Docker (#189), Turborepo (#190), HTTP JSON (#191) and native Kubernetes pod JSON (#195), as of [1604bab6](https://github.com/gustavomhss/HuGR-Lean/commit/1604bab6e47cb1b3db82fb2ecfdba9a33024cdb4). [User guide](EXTENSIONS.md) · [complete coverage](COVERAGE.md) · [benchmark and qualification index](benchmark/EXTENSION-RESULTS.md).\n"
    "- **Pending or held:** GitHub Actions #193/#217 remains pending at this snapshot; merged Kafka and JSON packing remain HOLD. Guarded Git-context matched replay #218 is a research PASS (71.89% actual complete tokens; all 288 facts correct), not an enabled product reducer. [Feature ledger](FEATURES.md) · [Research status](RESEARCH.md) · [Architecture](ARCHITECTURE.md).\n",
    "- **Integrated but unreleased:** Docker (#189), Turborepo (#190), HTTP JSON (#191), native Kubernetes pod JSON (#195), and the supported foreground-terminal GitHub Actions matrix-log route (#217). The GitHub route keeps ordinary non-TTY Codex/OpenCode and other unqualified hosts native. [User guide](EXTENSIONS.md) · [GitHub supported scope](GH-ACTIONS-LOGS-SUPPORTED-SCOPE.md) · [complete coverage](COVERAGE.md) · [benchmark and qualification index](benchmark/EXTENSION-RESULTS.md).\n"
    "- **Pending or held:** merged Kafka and JSON packing remain HOLD. Guarded Git-context matched replay #218 is a research PASS (71.89% actual complete tokens; all 288 facts correct), not an enabled product reducer. [Feature ledger](FEATURES.md) · [Research status](RESEARCH.md) · [Architecture](ARCHITECTURE.md).\n",
)

research_heading = "# Research and pending capabilities\n\n"
research_replacement = """Status overlay, 8 December 2026. **Merged research is not automatically enabled product functionality.** This index preserves historical reports while identifying later bounded promotions. It neither widens admission policy nor opens a new model campaign.

## GitHub Actions matrix logs

Delivery integration [#217](https://github.com/gustavomhss/HuGR-Lean/pull/217) adds the foreground Bash/Zsh terminal route after v0.7.0; it is delivery source, not a published npm feature. Ordinary non-TTY Codex, OpenCode and other unqualified host routes remain native. Supported use after global activation:

```sh
gh run view RUN_ID --log
gh run view RUN_ID --log-failed
```

The route compares job/step evidence, shares repeated text and offers verified full-original recovery before replacement. See the [supported integration scope](GH-ACTIONS-LOGS-SUPPORTED-SCOPE.md) for host dispositions and final conjunction, the [brief](GH-ACTIONS-LOGS-BRIEF.md) for flags, exact boundaries and `UNKNOWN STEP`, and the [research benchmark](benchmark/gh-actions-matrix-logs.md) for same-input replay. The four original offline measurements were 65.4%, 57.6%, 56.1% and 41.8% local token reduction; they are historical workload measurements, not universal complete-workflow savings.

Final evidence keeps the axes separate. Deterministic product and retained-research gates pass on the closeout lineage; the public-source archive has exact capture/recovery and a genuine named source; OpenHands demonstrated compact foreground delivery, exact recall and a strict subsequent model answer on the exact executable package; OpenCode demonstrated a native-only boundary. The ordinary Codex direct investigation falsified local process, namespace, argv and descriptor heuristics, so that route remains byte-exact native passthrough. See the [direct disposition](evidence/gh-actions-logs/codex-direct-disposition-20261208.md).

Historical negatives remain authoritative for their named candidates. Head `3a52f67` has a failed strict aggregate [47907258706/1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47907258706/attempts/1); later five-lane attempts also retained Codex failures. Those failures were not renamed or waived. Prior candidate `24561f42` passed deterministic integration but failed its named-source prerequisite. Successor qualification uses independently verified immutable archives and exact executable/verifier equivalence rather than silently transferring a different package. See [integration evidence](evidence/gh-actions-logs/integration-20261207/README.md) and the [historical acceptance report](GH-ACTIONS-LOGS-ACCEPTANCE.md).

"""
replace_prefix_section("docs/RESEARCH.md", research_heading, "## Kafka and multi-hop\n", research_replacement)

acceptance_heading = "# GitHub Actions matrix-log acceptance\n\n"
acceptance_replacement = """This document preserves the qualification campaign begun in [draft PR #193](https://github.com/gustavomhss/HuGR-Lean/pull/193) and integrated through successor [#217](https://github.com/gustavomhss/HuGR-Lean/pull/217) after v0.7.0. The current supported surface is defined in [GH-ACTIONS-LOGS-SUPPORTED-SCOPE.md](GH-ACTIONS-LOGS-SUPPORTED-SCOPE.md): foreground Bash/Zsh terminal compaction with exact local recovery. Ordinary non-TTY Codex/OpenCode and other unqualified hosts stay native. The source is integrated but unreleased; this record authorizes no version, tag or publication.

The work started from handoff `7a8ece164d370befee6d12c0e4ed74e6fd440185` on `codex/lean-ci-matrix-logs`; the first compiling candidate was `54c9ea5ea2176ddf0c493c83b9cc4d5c8509fee8`. Historical candidate and failure statements below remain scoped to their named commits and runs.

"""
replace_prefix_section(
    "docs/GH-ACTIONS-LOGS-ACCEPTANCE.md",
    acceptance_heading,
    "The implementation puts original failure evidence",
    acceptance_replacement,
)
replace_one(
    "docs/GH-ACTIONS-LOGS-ACCEPTANCE.md",
    "The current PR and exact-head artifacts report the latest results. Later native\n",
    "The named PR comments and exact-head artifacts report their latest results. Later native\n",
)
replace_one(
    "docs/GH-ACTIONS-LOGS-ACCEPTANCE.md",
    "and the per-SHA CI links in the draft PR. The current scratch host lacks system\n",
    "and the per-SHA CI links in PR #217. The recorded scratch host lacked system\n",
)

replace_one(
    "src/cli/MANUAL.md",
    "### GitHub Actions matrix logs (unreleased candidate)\n\nAfter installing this candidate, run `hugr-lean on` once and open a normal new\n",
    "<a id=\"github-actions-matrix-logs-unreleased-candidate\"></a>\n### GitHub Actions matrix logs (integrated, unreleased)\n\nAfter installing a package built from this delivery source, run `hugr-lean on` once and open a normal new\n",
)
replace_one(
    "src/cli/MANUAL.md",
    "Ordinary non-PTY\nOpenCode tools therefore remain native; a shell command string and pipe-shaped\ndescriptors alone do not prove a harness identity.\n",
    "Ordinary non-PTY Codex, OpenCode and other unqualified host tools therefore remain native;\na shell command string, local process metadata and pipe-shaped descriptors do not prove semantic\ncommand authority. See the [supported scope](../../docs/GH-ACTIONS-LOGS-SUPPORTED-SCOPE.md).\n",
)

stale = {
    "README.md": [
        "support is still pending (#193/#217)",
        "The unreleased [GitHub Actions matrix-log candidate]",
    ],
    "docs/FEATURES.md": ["this unmerged candidate only", "Unmerged candidate #217"],
    "docs/DELIVERY.md": ["GitHub Actions #193/#217 remains pending"],
    "docs/RESEARCH.md": ["remain pending at this snapshot"],
    "docs/GH-ACTIONS-LOGS-ACCEPTANCE.md": [
        "This is the unreleased candidate for [draft PR #193]",
        "per-SHA CI links in the draft PR",
    ],
    "src/cli/MANUAL.md": [
        "### GitHub Actions matrix logs (unreleased candidate)",
        "After installing this candidate",
    ],
}
for path, needles in stale.items():
    text = Path(path).read_text(encoding="utf-8")
    for needle in needles:
        if needle in text:
            raise SystemExit(f"stale phrase remains in {path}: {needle}")

expected = {
    "README.md",
    "docs/DELIVERY.md",
    "docs/FEATURES.md",
    "docs/GH-ACTIONS-LOGS-ACCEPTANCE.md",
    "docs/RESEARCH.md",
    "src/cli/MANUAL.md",
}
changed = {str(path) for path in Path(".").rglob("*") if path.is_file() and False}
print("patched " + ", ".join(sorted(expected)))
