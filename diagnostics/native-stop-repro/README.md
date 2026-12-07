# One offline native stop diagnostic

This directory prepares one bounded synthetic workflow to investigate the native
backend loss observed during P12. P12 is terminal **STOP**. This fixture is neither
a retry of P12 nor a measurement of Nemotron utility, provider acceptance, tokens,
or cost. No real credential, external model service, global OpenCode database,
campaign launcher, provider availability probe, or operator retry is used.

## Provenance and baseline

The starting delivery is `80c272530e37173669b3d5192e2d7b6d383e447d`.
The qualified method is `3ca6ca31fd295cd8d313da84e31062392cf8b7be`.
The historical candidate source tree remains
`78ee9ba04ac329c27ca20937eb1373f949d84be1`; this diagnostic does not rebuild or
replace it. All 70 frozen source hashes are checked before OpenCode can run.

The synthetic HTTP controller and delivery checks are adapted from
`scripts/observed-output/contract-v11/qualification-smoke.mjs` at the full method
commit above, under this repository's MIT license. `input.json` records the donor,
modifications, source archive, and qualification-input hash. The source controller
already used the identical first native prompt: 23,712 UTF-8 bytes, SHA-256
`6c20d1abb773f983a2ca2c4ac870de6810753236fd37dfd7d206b7740fd29539`.
The current-contract system is 299 UTF-8 bytes, SHA-256
`d15b8a36d5de61e1b41bd4b5166b79515f78892391b5b57ae5891703c05172a3`.
The original config is checked against both the frozen manifest and
`clientConfig(system)` before any native child starts.

The prompt contains the complete question, native `copy_message` arguments and
completed eight-item Kafka receipt, including all revisions and provenance
warnings. It is not shortened or regenerated. The full historical HTTP request
size cannot be compared because P12 recovered no SDK prompt span; the exact
user/system inputs are the quantities held equal here.

## Executable call graph

1. `launch-one.py --verify-only` verifies inputs, source hashes and binary hashes.
   It starts no native child. It accepts the same runtime-path and observer flags
   as a launch, but cannot be combined with the launch flag.
2. `launch-one.py --run-one-local-fixture` reserves `run-1` exactly once, creates
   a fresh runtime directly under explicit `/tmp` (never ambient `TMPDIR`),
   rejects every `.git` ancestor and records the directory's device/inode.
   It replaces its environment with fixed PATH, locale and timezone values.
3. The closed `--isolation` choice selects one of two explicit preparations.
   The default `user-net` uses `/usr/bin/unshare --user --map-root-user --net`,
   preserving the original local baseline mechanism. CI explicitly selects
   `ci-network-only`: a small privileged bootstrap creates only a new network
   namespace and brings up its `lo`, then removes privileges before executing the
   child launcher, supervisor, Node, controller or OpenCode. The CI path preserves
   user, PID and mount namespaces, and requires the original nonzero runner
   UID/GID, no supplementary groups, zero capabilities and `NoNewPrivs:1`.
   Both paths require only loopback and no external interface or route.
   No automatic fallback selects another path when preparation is denied.
4. The existing `codemode-process-supervisor.py` runs the pinned Node worker
   under a 75,000 ms cap and retains `supervision/descendants.json`.
5. `run-one.mjs` starts the synthetic HTTP server on `127.0.0.1` only. It builds a
   fresh environment explicitly, copies the full pinned dependency tree, and
   creates one fixed neutral cwd plus a separate `current/config/opencode`
   beneath that external runtime. Node temporary files, XDG directories and
   test-home are all outside the checkout. Both Python and Node verify ancestry.
6. Four native setup commands run: `--version`, `models openrouter --verbose`,
   `debug config`, and `debug agent utility-replay`. They are metadata/config
   checks and must produce zero HTTP model requests.
7. The selected known observer starts one owned native backend, subscribes SSE,
   creates a fresh empty session, starts one attached CLI with the exact prompt,
   obtains the native export, waits for the native/SDK evidence barrier, and
   performs the original bounded cleanup. Each native process has the existing
   child subreaper. There is no workflow loop, restart, or forced fault.
8. The controller allows one POST `/v1/chat/completions`, checks the exact user
   input/system, model selector, no tools, temperature0, max_tokens4096, no
   fallback, and the synthetic key. It returns the qualified synthetic SSE
   response with declared usage42/7/49 and cost0. An unexpected request aborts
   the one workflow and preserves the failure.
9. The final fixture gate requires the native session's actual projectID to be
   `global`. A separate post-run checker must verify the fixture report and the
   outer subreaper receipt. A zero launcher exit alone is insufficient.

The baseline observer path is fixed to
`scripts/observed-output/utility-client-lifecycle.mjs`. The prospective observer
choice is fixed to `scripts/observed-output/native-stop-diagnostic/observer.mjs`
and its `process.mjs`; it cannot select arbitrary code. No production or frozen
helper is modified here. The controller imports constants/validators from the
qualified utility module, whose CLI main guard stays inactive. It never calls
`clientEnvironment`, `run`, `native-run`, or the P12 launcher.

## Loopback safety and dependency requirements

The effective provider configuration always contains only
`http://127.0.0.1:<ephemeral>/v1`, with the literal synthetic key
`local-fixture-only`. The real model identifier selects the same bundled
`@openrouter/ai-sdk-provider`2.9.0 serialization path; the network destination is
the local fixture. The namespace has no route to OpenRouter, NVIDIA, DNS, or any
other external service. The local receiver and native backend also bind loopback.

No ambient key or provider environment variable is copied. Child config, data,
cache, state, temporary files and test-home directories are fresh under the
recorded `/tmp/louis100-native-stop-*` runtime. The output `run-1` contains
receipts only. The launcher never reuses a runtime or copies an old database.
Project config, external skills, default plugins, autoupdate and model fetch are
disabled by the qualified environment. LSP and formatters are disabled as in the
existing qualification. No dependency installer or downloader is called.

Required existing runtimes:

| Item | Required identity |
| --- | --- |
| Node | v24.22.3; SHA-256 `a7ec1b37e6ff9d187e4198c5b6df9a4eb1c74dd31804fb3bac55cc4ceca1ac01` |
| OpenCode |1.18.17; SHA-256 `2fee0aef0b324aee38da52198a39bc344737996a4f0a9fc7926daafe9a0a28c2` |
| Config dependency tree | `@opencode-ai/plugin`1.18.17; 3,649 files; SHA-256 `dcfee6d3907ff6ca8737997b0b11fddbe4fec498b86bdafe86f74eed668882db` |
| Platform | Linux with Python3, `ctypes`, `fcntl`, `/proc` and `/usr/bin/unshare`; default mode requires user/network namespaces, explicit CI mode requires the hosted runner administrative bootstrap |

The local defaults point to the already prepared official Node, pinned OpenCode,
and pinned dependency source. CI can supply their installed paths with arguments;
the content hashes remain mandatory. npm is not needed by this launcher.

## Exact baseline command

Run from the checkout root, only after the lead reviews the committed controller:

```bash
python3 diagnostics/native-stop-repro/launch-one.py \
  --verify-only \
  --node /tmp/l99-node24-official-runtime-20261206-uy3cxdo6/node-v24.22.3-linux-x64/bin/node \
  --opencode /tmp/l99-opencode-runtime-20261206/node_modules/opencode-linux-x64/bin/opencode \
  --native-dependencies-root /tmp/l99-native-dependency-installer-source-20261206-r2 \
  --observer baseline
```

The launch command is identical with `--verify-only` replaced by
`--run-one-local-fixture`. An existing `run-1` blocks any launch. A new campaign or
retry is not selected by another argument or output path.

The prospective guard test is:

```bash
python3 diagnostics/native-stop-repro/test_runtime_guard.py
```

It rejects an empty cwd nested under a Git worktree, rejects a symlink into that
worktree, and proves that a checkout-valued `TMPDIR` cannot redirect runtime
creation. It uses temporary files only and starts no OpenCode or network service.

## Receipts and acceptance

The report separates `expectedSyntheticUsage` from `observedSyntheticUsage`.
The observed fields come only from the recovered SDK attempt; missing fields are
null. `passed` requires an exact synthetic answer, one observed SDK call and
attempt, observed input42/output7/total49/cost0, exact response identity, one
controller request, complete observation, actual native projectID `global`, and
no fixture failure. The `failure` field is explicitly null on success.

The outer receipt must additionally prove subreaper ownership, worker return0,
no timeout or requested signal, no killed PIDs, no remaining children, and complete
cleanup. Preserve it even if the fixture report is missing or the launch exits1.

Every100ms the resource sampler and process probe record only this observer and
its owned descendants: PID/PPID/group/session/starttime, signal masks, owned
socket tables, RSS/HWM/VM/threads, selected memory counters, and sampling duration.
The probes read no environment, command line, global database or credential.
The Linux process-start identity guards against PID reuse. `/proc` totals can be
host-wide and do not establish the effective limit. Missing cgroup mounts/files
are recorded explicitly. The ptrace capability probe returned EPERM; no attempt
is made to bypass it. Neither signal masks nor receipt collection times identify
the sender or delivery time of an external kill.

Keep all non-disposable `run-1` receipts, including resource/process NDJSON,
local HTTP requests, native SSE/export/SDK/process evidence, setup evidence,
network/launch/runtime records, the input, config and outer supervision.
The fresh external runtime is retained separately and is outside the publication
archive; `runtime-preparation.json` and `runtime.json` retain its path, identity,
ancestry checks, and pinned dependency receipts. The runtime receipt records
SHA-256 of every execution helper, including runtime and CI isolation guards, and the
effective observer/process modules. The earlier baseline's exclusions are
documented separately with its immutable archive.

## Scope of the comparison

The original qualification is already adequate to prove local delivery,
accounting and normal/forced cleanup behavior with these exact input bytes. It
does not explain the historical P12 stop. This one run adds same-execution
resource/process observations and reproduces the neutral-cwd/current-config
layout. Its differences are explicit: loopback synthetic provider, fresh isolated
data/home, only the current context, explicitly recorded namespace/privilege preparation,100ms sampling,
60,000ms work budget with a10,000ms cleanup reserve inside75,000ms outer cap,
and no real provider latency or responses. A pass would narrow the investigation;
it would not establish the cause of P12 or authorize a new external campaign.

## Preserved baseline and prospective preparation

The first local baseline used commit `468dcaacf9ad843f865cf69501f89dff78d8478c`.
Its immutable receipts and rejection are in `results/baseline-20261207`.
The native backend completed normally, but the observer rejected an additional
project event. That baseline's empty cwd was inside the checkout, and its actual
projectID differed from the `global` scope used by P12 and qualification. The
explicit `/tmp` runtime guard is a prospective preparation correction, with its
own offline regression tests; it does not change or rerun the baseline. No
historical event parser is relaxed.

## Hosted Linux CI isolation profile

The hosted CI profile uses the runner's documented administrative capability
only to prepare a private network. [GitHub documents passwordless sudo on its
hosted Linux VMs](https://docs.github.com/en/actions/reference/runners/github-hosted-runners).
The bootstrap does not modify AppArmor, seccomp, sysctl, sudoers or UID/GID maps.
It creates no host interface, route, firewall rule, mount or persistent namespace.
A denied preparation or privilege drop terminates the attempt before the fixture.

Before the unprivileged launcher runs, the four real/effective/saved/filesystem
UID and GID values must equal the original nonzero runner IDs. Supplementary
groups must be empty, `CapInh`, `CapPrm`, `CapEff`, `CapBnd` and `CapAmb` must all
be zero, and `NoNewPrivs` must be 1. The launcher and Node independently verify the
resulting identity. The sampler records those same status fields for owned
processes; the result checker verifies the available samples. Native cleanup
ownership and all existing response/accounting gates remain required.

The bootstrap closes extra inherited descriptors and rejects socket-valued
standard descriptors before executing the worker. Environment construction never
forwards provider credentials, proxies or agent sockets. Network namespace
isolation does not create a filesystem or adversarial sandbox: filesystem paths
are still shared with the CI job, and pathname-based Unix sockets are outside
this network-only claim. This controlled fixture executes the pinned native
client with model tools disabled and no external plugins configured, using fresh
configuration and data. Internal native plugin initialization may still occur.

[`no_new_privs` is inherited across fork and exec and cannot be unset](https://docs.kernel.org/userspace-api/no_new_privs.html).
It supplements the explicit identity/capability drop; it does not remove
privileges already held by a process. The result gate therefore verifies actual
post-drop status instead of accepting intended bootstrap arguments alone.

The earlier [CI preparation failure](results/ci-preparation-47725011664/README.md)
is retained separately. It failed at `uid_map` before starting the controller or
OpenCode. Its original artifact, test logs and failure are not replaced by the
new profile or by a later qualification result.
