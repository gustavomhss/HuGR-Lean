# Standalone Bun session

Original MIT fixtures and native outputs. No donor source or Bun executable is
included in the package.

- Bun 1.3.14 revision 0d9b296a and Bun 1.4.5 revision a7733435c. The macOS Intel
  captures ran with separate pipes, C locale and color disabled.
- The install fixtures use small workspace packages or local file dependencies.
  The failure fixture declares a missing local directory.
- The build starts from two small local TypeScript entries. The failure imports
  a missing module. The test inputs cover multiple passing tests, logs, a real
  failed assertion and a mix of passing, skipped and pending tests.
- The capture ledger records the literal command, native exit code and separate
  UTF-8 streams. The positive goldens preserve every dynamic token. Install
  removes structural blank lines. Build tightens the native table. Test shortens
  only validated pass markers.
- The timestamp and temporary directory in raw captures reflect those invocations.
  `scripts/bun-session-smoke.mjs` creates its own workspace, uses Bun from the given
  absolute binary and compares the same Bash session with the collector enabled
  against a native control. It also checks generated/install files byte for byte.
