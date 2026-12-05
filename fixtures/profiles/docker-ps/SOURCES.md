# Native Docker captures

Captured by `scripts/docker-ps-native-smoke.py` against a real Docker daemon.
The original commands execute once per observation, with stdout and stderr captured separately through EOF.
`receipt.json` binds each argv, version, exit status, byte length, and SHA-256 to its raw stdout file.
The receipt also pins the disposable image ID and container IDs.

Expected tables come from an independent Python byte-offset oracle that reads the native header positions
and replaces only column padding with tabs. Unsupported flags, nonzero exits, and Unicode are exact cases.
These are original execution captures; no third-party fixture or implementation was copied.

## Immutable execution receipt

- GitHub Actions run: https://github.com/gustavomhss/HuGR-Lean/actions/runs/47457789003
- Collector source: `102cd36d04103939823769a30d6b0f5b4a59b025`.
- Artifact ID: `15906300386`; ZIP SHA-256: `bbcb0e6a372e77520fb679931ea73345080fce4bbcebf1fb98aacf95a238e29f`.
- Docker client and daemon: 29.4.2, Linux/amd64. Full component versions: `docker-version.txt`.
- Each source file is preserved as captured. Expected files only replace column padding with tabs.
- Original collector/test/parser code: HuGR-Lean, MIT. Generated Docker output is a native execution witness, not copied Docker implementation.
- The fixture captures prove the producer grammar and exact preserved fields. The separate installed-terminal run and exact-head CI qualify execution; this capture alone does not prove a native harness.

## Reference and modification record

RTK v1.3.0, repository `rtk-ai/rtk`, commit `b3693b49c56ce2bf8d6529600a8a586345a6f226`,
path `src/cmds/cloud/container.rs` (`docker_ps`, `docker_ps_all`), Apache-2.0.
Used only to identify cases. No RTK implementation, comments or fixtures were copied or adapted.
RTK's second execution, custom format, omission/truncation and regrouping are not used.
No RTK code, engine, proxy or dependency ships in this package.

Docker native table reference: repository `docker/cli`, commit
`4eba3773274f9d21ba90ae5bc719c3f1e4bb07a1` (v28.1.1), paths
`cli/command/formatter/container.go`, `cli/command/formatter/formatter.go`,
`cli/command/formatter/tabwriter/tabwriter.go`, `vendor/github.com/docker/go-units/duration.go`.
Read to confirm column order, minwidth 10, padding 3, quoted COMMAND, Unicode width rules and duration words.
No source from these files was copied. The runtime witness above is Docker 29.4.2.
