# Host-side consumer witness: feasibility only

The pinned Codex exec-server transport provides an explicit remote backend:
[EnvironmentManager](https://github.com/openai/codex/blob/b630ce9a4e754d35a1f33e4366ba638d18626142/codex-rs/exec-server/src/environment.rs#L15-L47) selects it using CODEX_EXEC_SERVER_URL, and
[unified_exec](https://github.com/openai/codex/blob/b630ce9a4e754d35a1f33e4366ba638d18626142/codex-rs/core/src/unified_exec/process_manager.rs#L596-L615) forwards prepared argv, cwd, environment and tty. But the pinned [transport](https://github.com/openai/codex/blob/b630ce9a4e754d35a1f33e4366ba638d18626142/codex-rs/exec-server/src/server/transport.rs#L47-L73) accepts WebSocket connections without a native authentication check; [handler](https://github.com/openai/codex/blob/b630ce9a4e754d35a1f33e4366ba638d18626142/codex-rs/exec-server/src/server/handler.rs#L56-L135) exposes process and filesystem operations after initialization. No standalone exec-server asset is listed in the pinned release. Do not enable a general local execution service or change sandbox/network settings to solve output compaction. Even a loopback listener is not an authorization boundary.

Test a smaller alternative using the unchanged official local Codex backend:
an owned test-only Unix socket receives one fixed request from the native command
and uses kernel SO_PEERCRED to identify that peer in the host namespace.
The test parent registers the exact PID it spawned, pins its executable,
checks live ancestry and matches both separate write-pipe identities to
read-only descriptors of that exact host process. It rechecks generations
and descriptors before the response. The witness never executes a command,
accepts a supplied PID/path/descriptor, opens another process's fd for I/O,
writes another process's state, or reads any foreign pipe contents.
The listener is ephemeral and owner-only; the actual sandbox and its
permissions are unchanged. No external inference or real provider credential.

Run native direct, pipeline, redirect, nested direct and ordinary marker control.
Observe whether the socket is reachable under the default sandbox. Preserve
the fixed marker byte-exactly on file redirection. Any positive pipeline,
redirection or ordinary control fails the diagnostic. A negative or unavailable
direct case is an honest feasibility result, not qualified support.

Even a positive witness would still require a production design and threat
model: trusted host registration per invocation, kernel identity continuity,
untrusted callers, reader aliasing, TOCTOU, sandbox availability, owner-only
raw storage, crash-safe output/fallback, lifetime and shutdown, and explicit
approval of any persistent integration. This test grants no authorization
to rewrite output. Do not weaken the existing empirical gates.
