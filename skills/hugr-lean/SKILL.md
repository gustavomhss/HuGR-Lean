---
name: hugr-lean
description: Use HuGR-Lean to reduce supported coding-agent tool output without changing native commands. Select the correct installed shell, CLI, library or OpenCode route, interpret compact views and recover originals when available.
---

# HuGR-Lean — operational skill

Use this skill when a task involves repetitive tool output, shell-log investigation,
Lean setup, interpretation of compact views, or recovery. It is an instruction file
for agents, not a plugin installer, a tool registry or permission to change the user's
environment. Load it using the host's normal skill mechanism, or read it explicitly.
The repository provides this skill; installing the npm CLI alone does not register it.

## 1. Identify the actual version and route

- If Lean may already be installed, inspect `hugr-lean --version`, `hugr-lean doctor`
  and, for native activation, `hugr-lean status`. Doctor reports package facts, not
  proof of host interception. A matching manifest version is not an artifact identity.
- From 0.12.1, run `hugr-lean doctor --agent` in the agent’s usual shell tool.
  Run the printed verification command alone in a second call to that same tool.
  Look for one path and matches on lines 6, 7, 9 and 13. Four repeated paths
  mean unchanged output. Treat missing matches or errors as inconclusive.
- Consult [delivery status](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/DELIVERY.md),
  [feature ledger](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/FEATURES.md)
  and the [extension guide](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/EXTENSIONS.md).
  Read versioned docs for an installed release; delivery-source integrations may
  be unreleased. Never assume a fixture, decoder, research result or PR is active.
- Choose exactly the route that actually sees the result. Do not stack adapters
  and native activation to manufacture a second reduction. Native activation is
  process-level, not a host hook. Do not add a harness plugin, rewrite or policy
  workaround to obtain native compression; consult the [native process contract](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/NATIVE-PROCESS-CONTRACT.md).
  The skill itself is not needed for activation.

| Situation | Route |
| --- | --- |
| Existing agent uses a compatible activated shell | Run the normal command; no Lean prefix |
| Captured complete output with real execution facts | Standalone `hugr-lean filter` |
| Integration owns the result before model delivery | `hugr-lean/core` |
| Explicit legacy OpenCode tool/MCP integration | Optional OpenCode compatibility API; never required for native activation |
| Original bytes or unsupported/ambiguous producer needed | Native capture or documented recovery |

## 2. Native activation and normal commands

For a user-authorized setup, follow the install instructions for the intended
release in the [CLI manual](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/src/cli/MANUAL.md).
Global activation is for compatible Linux/macOS Bash or Zsh with Node 22.15+
and changes shell startup files. System Ruby is required for supported foreground
terminal routes. Do not install globally, edit shell or host configuration, enable
storage, purge records or change the user's activation merely to inspect a result.

```sh
hugr-lean on
# Open a new normal terminal after first setup.
hugr-lean status
```

Use the producer's real command in that environment, for example:

```sh
rg -n --no-heading --with-filename --color=never Lean README.md
```

Run ordinary Bun, compiler and package-script commands according to the exact
admitted forms in the manual. For process-scoped activation use
`hugr-lean launch -- <harness> [args...]` with the actual executable; for managed
interactive Bun use `hugr-lean on --terminal`. Do not silently substitute a shell,
rewrite arguments, rerun a producer, add pipes or remove redirects to force Lean.
A shell may deliberately delegate natively. If a command fails, respect its
actual exit status and diagnostics. Use `hugr-lean off` if the user requests
native output again; do not disable other users' configuration.

## 3. Captured output and library integrations

The CLI does not execute the command named by `--command`. For a previously
captured **complete, successful** Cargo test stdout:

```sh
hugr-lean filter --command 'cargo test' --exit-code 0 --complete < captured-output.txt
```

Only supply exit 0 and completeness when actually observed; never infer them
from a final text line. If metadata is missing, leave it unknown. Preserve the
producer's original exit status separately: filter exit 0 does not certify the
producer succeeded. Use `--format` only for an explicit producer schema, not
in combination with `--command`. Filter creates no RawStore record.

For integration code, import from `hugr-lean/core`, not the root plugin.
Pass the recorded observation, use a returned replacement only when present,
and retain the original when the filter declines. See the
[core manual](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/src/core/MANUAL.md)
and [structured schemas](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/STRUCTURED-TOOLS.md).
The separate summarize API can be lossy; save the complete original before
exposing a material summary that requires recovery.

## 4. OpenCode compatibility API (optional)

This existing API is independent of native process activation and is not the
extension model for new native routes. Merge the following entry into the existing plugin list only when the user
chooses this route; do not replace unrelated configuration. This example targets
published 0.13.0 and explicitly selects conservative filtering without storage.
Confirm the installed artifact first. Switch the pin to a newer version only after that version is published.

```json
{
  "plugin": [["hugr-lean@0.13.0", {"mode": "lossless", "raw": false}]]
}
```

Restart the host and follow the [adapter manual](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/src/opencode/MANUAL.md).
The development adapter uses conservative filtering with verified storage.
In that build `raw: false` leaves adapter output intact. The development CLI also stores
originals locally in plaintext before reducing reports through `filter`. Use
`hugr-lean raw list` and `hugr-lean raw get ID` for ordinary saved output.
Published 0.13.0 needs the explicit lossless settings above. Summarize mode can shorten failed,
incomplete or unknown text and needs a saved original for material lossy
summaries. Do not describe all adapter output as byte-exact. Native tool/MCP
admission depends on real metadata and supported bindings.

## 5. Interpret and recover; do not guess

| View | How to read it / recover |
| --- | --- |
| Numbered ripgrep | A shared path applies to following numbered matches; cite that path and original line. |
| Docker default ps tables (delivery extension) | Tabs replace column padding, not fields. Read the seven columns, including empty ports. Not byte-exact original padding. |
| Turborepo (delivery extension) | Warning navigation copies source-backed examples; use task identity and original diagnostics. Not all routes add the index. |
| HTTP JSON (delivery extension) | Expand declared values/keys/string recipes. The display is not ordinary JSON; native capture is required for exact whitespace. No installed curl-specific decoder. |
| Kubernetes Pod JSON v2 (delivery extension) | Compare observed groups and exact source pointers; absent data is unavailable, not inferred health or Events. Only supported installed native route. |
| GitHub Actions matrix logs (delivery extension) | Qualified foreground Bash/Zsh; #233 integrated the qualified existing Linux Bash captured shell. Read original failure lines and job locations; `gh-actions:ID` permits exact local recall. Ordinary non-TTY direct calls and unqualified routes stay native. |
| GraphQL introspection (0.9.0) | Use only the documented canonical GET/literal POST on the qualified Linux Bash route. The schema view is not ordinary JSON; follow the emitted receipt for exact original recovery. |
| Explicit mixed Node TAP summary (0.9.0) | Silent passing blocks may be omitted; failure blocks and final counters stay verbatim. Use the original when chronology or omitted successes matter. |
| OpenCode material summary | Follow its actual recovery footer or `lean_recall`; recover the relevant lines before asserting an omitted fact. |

If a compatible installed v2 decoder is available and the **entire** serialized
Kubernetes view was saved without modification:

```sh
hugr-lean recover kubectl-pods-json-v2 < view.txt > original.json
```

Check the decoder status before trusting the file. The decoder checks the index
and original hash before writing recovered bytes. Do not redirect the original
kubectl invocation expecting a compact view; ordinary redirects stay native.

Check `hugr-lean recall --help` for supported selectors. On builds that support
`filter --receipt`, its stderr JSON identifies the exact saved original.
Prefer that ID or the recovery footer. Never assume the newest `raw list` entry
belongs to this command. For a known ID, start with `--test NAME`, `--errors`,
`--slowest 5` or `--around LINE` when available. Try `--find TEXT --context 0`
for matching lines alone. Check truncation and use the same store as the writer.
An empty diagnostic search cannot establish whether a command passed.

```sh
hugr-lean recall ID --lines 20-40
hugr-lean recall ID --find 'text to locate'
hugr-lean raw get ID
```

Replace ID, the inclusive line range and search text with actual values. Literal
search requires 0.9.0; keep its original line coordinates and incomplete-result
notice. Treat full or partial original lookup as ordinary investigation, not a
failed reduction. Exit 2 means
unavailable (missing/expired/evicted); a slice is not a byte-range download.
A summarized result can contain secrets and local raw records are plaintext.
Do not expose recalled data outside the authorized task. See
[security and storage](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/SECURITY.md)
and [raw store manual](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/src/raw/MANUAL.md).

## 6. Evidence and troubleshooting

- Unknown or unchanged output is a valid conservative result. Check the actual
  command, platform, descriptors, shell, version and input facts before filing a bug.
- Do not infer omitted fields, missing Events, health, success, or a root cause
  from compression. Keep source paths, line numbers, IDs and diagnostic context.
- Distinguish field-exact, lexical-exact, source-backed, recoverable summary and
  byte-exact inverse. They are not interchangeable. If original bytes matter,
  choose the native capture at execution time; rerunning a mutable producer
  is a new observation, not recovery.
- GitHub Actions foreground-terminal and separately qualified #233 Linux generic captured-shell
  support were introduced in 0.8.0; older versions do not include them. Do not infer compaction
  for ordinary non-TTY direct calls or add harness hooks. Kafka/multi-hop,
  request/Git-context and stream research are not active product capabilities.
  Treat them according to the current ledger, not as universally enabled. Consult the
  [research ledger](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/RESEARCH.md).
- Report only measured savings for the specified workload, tokenizer and capture
  boundary; bytes, local tokens, provider usage, correctness and time-to-answer
  are separate. Cite [extension results](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/benchmark/EXTENSION-RESULTS.md).
  Never claim that a smaller output proves correctness or safety.
