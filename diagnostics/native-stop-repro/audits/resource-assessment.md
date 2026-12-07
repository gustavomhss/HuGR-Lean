# Local resource assessment for the offline native diagnostic

## Conclusion

The current executor exposes selected `/proc` measurements but does not expose cgroup resource limits, cgroup event counters, or PSI pressure files. There is no resource evidence here that identifies the sender or cause of the historical P12 SIGKILL. These observations neither confirm nor exclude OOM. The ability to sustain two OpenCode processes plus their observer must be assessed by the planned single offline fixture run; static limits alone cannot establish that capacity.

## Measured observations

| Observation | Retained value |
|---|---|
| Initial snapshot UTC | 2026-12-07T00:22:30.068997+00:00 |
| `/proc/self/cgroup` | `0::/` |
| cgroup mounts in own mountinfo | None |
| cgroup memory limits/current/peak/events and pids limits/current/events | Files absent, ENOENT |
| `/proc/pressure/{memory,cpu,io}` | Files absent, ENOENT |
| `/proc/meminfo` initial | MemTotal 10,206,448 kB; MemAvailable 1,614,560 kB; SwapTotal/SwapFree 0 |
| `/proc/meminfo` own Node observation at 00:24:00.266Z | MemTotal 10,206,448 kB; MemAvailable 2,066,868 kB; swap 0 |
| RLIMIT CPU, resident set, address space, data size | Unlimited in the visible process limit table |
| RLIMIT process count | 39,792 soft and hard |
| RLIMIT open files | 16,384 soft and hard |
| Initial observer ancestry | Python PID5 -> bash PID2 -> codex PID1; all report cgroup 0::/ |
| Node observer initial RSS/HWM | 59,660 kB; measurement of the diagnostic observer only |
| Node observer sampling duration | 0.600 ms for the initial self-only sample; not a general overhead guarantee |

The memory totals may describe a broader host view, and do not establish an effective container memory limit. The visible unlimited RLIMIT entries also do not establish that no external resource limit exists. Memory availability changed between observations; these samples are not a time series for P12 or the planned fixture.

## Exec namespace boundary

The supplemental read at 00:23:25.390542Z recorded PID namespace `pid:[4026532759]`, mount namespace `mnt:[4026532397]`, user namespace `user:[4026533105]`. The separate Node observation at 00:24:00.266Z recorded `pid:[4026532970]`, `mnt:[4026532968]`, and `user:[4026533107]`. Both observer processes had PID5. The cgroup namespace was `cgroup:[4026532298]` in both observations.

These are different process/mount namespace views. A resource observer started by a separate exec cannot be assumed to observe the fixture's PID identities. Import the sampler into the same Node process/exec that owns the local reproduction. A shared filesystem is not evidence of a shared PID namespace.

## Retained CI evidence checked

A targeted text search for RSS/HWM, memory totals, cgroup counters, resource limits, and OOM markers returned no matches in these four retained files under `/tmp/louis100-p12-final-integration-ci-47718409148`:

- `native-attempt1-job.log`
- `linux-attempt1-job.log`
- `native-summary.json`
- `principal-summary.json`

The sampled native receipt `native-attempt1/native/automatic-host-70r0zO/process.json` has only `pid`, `code`, `signal`, and `at` fields. This scoped search did not find quantitative CI memory/limit evidence for a local-versus-CI capacity comparison. It is not a claim about every artifact in the retained CI bundle. No further search was needed for the immediate diagnostic decision.

## Reusable local sampler

`resource-sampler.mjs` is self-contained and reads no command lines, environments, credentials, application databases, or unrelated session logs. It performs no process discovery and no process signalling. The caller supplies only PIDs already known to belong to the fixture.

```js
import { startResourceSampling } from '/tmp/louis100-native-diagnostic-resource-20261207T002230Z/resource-sampler.mjs';
const resources = startResourceSampling({
  outputPath: resourceLogPath,
  intervalMs: 100,
  getOwnedPids: () => ownedPidRecords,
});
try {
  // Run the one authorized offline fixture using its existing supervision.
} finally {
  resources.stop();
}
```

`ownedPidRecords` contains `{ pid, role, starttimeClockTicks? }`. The sampler records timestamps, own namespace provenance, selected meminfo, available cgroup counters, and selected status/limit fields for declared owned PIDs plus the observer. It compares `/proc/PID/stat` start times to detect PID reuse and marks missing/changed processes instead of retaining a misleading status. Initial and final environment records retain absent counters explicitly. The interval is unref'd and stop performs the final snapshot; existing fixture supervision remains responsible for lifecycle outcomes.

No OpenCode process, real provider request, new P12 attempt, permission escalation, limit change, signal, or repository edit was performed by this diagnostic agent. Verification comprised a syntax check and one immediate self-only sampling invocation.
