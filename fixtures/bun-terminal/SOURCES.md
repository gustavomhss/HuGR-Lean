# Native Bun terminal captures

Original MIT fixture projects and native PTY output. The cold and warm installs
use two local workspace dependencies. The build bundles two simple TypeScript
entry points. The test suite contains ten assertions, a failed assertion control,
and a passing suite with user output.

Captured on macOS Intel with a foreground 120-column, 40-row PTY, C locale and
TERM=xterm-256color. Bun versions are 1.3.14 (0d9b296a) and 1.4.5 (a7733435c).
The ledger retains native CRLF and ANSI control bytes as escaped JSON text.
The independent expectations remove table alignment, the exact transient
lockfile save frame or one adjacent identical SGR reset per passing test line.
They keep diagnostics, dynamic text, native test glyphs and meaningful styles.
The raw Linux lockfile notice was observed in Ubuntu with Bun 1.3.14 and retained
in [the qualification log](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47104164184).
Its golden keeps the notice and measured duration intact.

The installed proof in scripts/bun-terminal-smoke.py uses equivalent original
workspaces and compares native output against one foreground activation, including
failures, user logs, partial prompts, interruption and restored modes. It also
compares the generated lockfile, installed dependencies and bundles.
