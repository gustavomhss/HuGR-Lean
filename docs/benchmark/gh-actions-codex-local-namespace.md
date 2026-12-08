# Codex sandbox-local visibility and admission investigation

The external native host observation on run 47965663610 established the three
different actual sink paths; the direct sink was read by the native host, but
the actual scripted receiver got only 11,835 bytes from 5,079,086 native bytes.
It did not establish a runtime admission rule.

Pinned upstream source b630ce9a4e754d35a1f33e4366ba638d18626142:
- [Linux sandbox setup](https://github.com/openai/codex/blob/b630ce9a4e754d35a1f33e4366ba638d18626142/codex-rs/linux-sandbox/src/bwrap.rs#L160-L175)
  requests new user/PID namespaces and a fresh proc mount.
- [Default shell selection](https://github.com/openai/codex/blob/b630ce9a4e754d35a1f33e4366ba638d18626142/codex-rs/core/src/shell.rs#L98-L184)
  on Unix uses getpwuid_r and the passwd shell rather than reading SHELL.
  The configured Lean shell entry in the environment is therefore not a
  guaranteed native Codex tool entry.
- [Native command construction](https://github.com/openai/codex/blob/b630ce9a4e754d35a1f33e4366ba638d18626142/codex-rs/core/src/tools/handlers/unified_exec.rs#L377-L408)
  uses that shell or a model-supplied shell path.

Run a test-only, fixed, short native probe in ordinary workspace-write
unified_exec via the already qualified loopback scripted Responses endpoint.
Compare direct, pipe, file redirect, nested shell direct and nested shell pipe;
also ordinary subprocess controls with a deliberately set CODEX_CI marker.
Only stat/fdinfo metadata of visible processes, exact executable identity
(dev/inode/type), descriptor equality and bounded counts are inspected. No
foreign descriptor is opened for I/O, no environment or command lines of other
processes are read, no namespaces or sandbox settings change. Incomplete
inventory is explicitly reported. No raw identifiers or output are published.

The seven cases are observations, not a consumer authorization test. A PID 1
descriptor equality, matching pipe shape, inherited marker, or lack of a
visible reader does not prove an exclusive host-owned consumer. Any eventual
production solution must be based on an enforceable, invocation-bound
capability or independently proven native sink identity. If unavailable, retain
native output. Existing product bytes, package digest and original acceptance
remain unchanged. No model or external provider request.
