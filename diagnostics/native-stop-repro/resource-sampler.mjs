import { readFileSync, readlinkSync, appendFileSync, writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';

const statusKeys = new Set(['Name', 'State', 'Pid', 'PPid', 'NSpid', 'Threads', 'VmPeak', 'VmSize', 'VmHWM', 'VmRSS', 'RssAnon', 'RssFile', 'RssShmem',
  'Uid', 'Gid', 'Groups', 'CapInh', 'CapPrm', 'CapEff', 'CapBnd', 'CapAmb', 'NoNewPrivs']);
const memKeys = new Set(['MemTotal', 'MemAvailable', 'MemFree', 'Cached', 'SwapTotal', 'SwapFree']);
const cgroupFiles = ['memory.max', 'memory.high', 'memory.current', 'memory.peak', 'memory.events', 'memory.events.local', 'memory.swap.max', 'memory.swap.current', 'pids.max', 'pids.current', 'pids.peak', 'pids.events', 'cpu.max'];
function read(path) {
  try { return { ok: true, value: readFileSync(path, 'utf8').trim() }; }
  catch (error) { return { ok: false, code: error.code ?? error.name }; }
}
function link(path) {
  try { return { ok: true, value: readlinkSync(path) }; }
  catch (error) { return { ok: false, code: error.code ?? error.name }; }
}
function fields(value, keys) {
  if (!value.ok) return value;
  return Object.fromEntries(value.value.split('\n').map(line => {
    const i = line.indexOf(':');
    return [line.slice(0, i), line.slice(i + 1).trim()];
  }).filter(([key]) => keys.has(key)));
}
function processStart(pid) {
  const value = read(`/proc/${pid}/stat`);
  if (!value.ok) return value;
  const close = value.value.lastIndexOf(')');
  const parts = value.value.slice(close + 2).split(/\s+/);
  return close >= 0 && parts.length >= 20
    ? { ok: true, starttimeClockTicks: parts[19] }
    : { ok: false, code: 'INVALID_PROC_STAT' };
}
function timestamp() {
  return { observedAtUtc: new Date().toISOString(), monotonicMs: performance.now() };
}
export function resourceEnvironmentSnapshot() {
  const mountinfo = read('/proc/self/mountinfo');
  return {
    kind: 'resource-environment', ...timestamp(), observerPid: process.pid,
    scope: 'Current exec; /proc host totals may not equal the effective container limit. Counters are cumulative without historical attribution.',
    cgroup: read('/proc/self/cgroup'),
    cgroupMounts: mountinfo.ok ? mountinfo.value.split('\n').filter(line => / - cgroup2? /.test(line)) : mountinfo,
    cgroupRootFiles: Object.fromEntries(cgroupFiles.map(name => [name, read(`/sys/fs/cgroup/${name}`)])),
    namespaces: Object.fromEntries(['pid', 'mnt', 'cgroup', 'user'].map(name => [name, link(`/proc/self/ns/${name}`)])),
    observerLimits: read('/proc/self/limits'),
    pressureMemory: read('/proc/pressure/memory'),
    meminfo: fields(read('/proc/meminfo'), memKeys),
  };
}
/** Caller supplies only its own spawned/observed PIDs. No process discovery, cmdline or environment reads. */
export function startResourceSampling({ outputPath, getOwnedPids = () => [], intervalMs = 100 }) {
  if (!Number.isFinite(intervalMs) || intervalMs < 50) throw new Error('intervalMs must be at least 50');
  const identities = new Map();
  const baseline = resourceEnvironmentSnapshot();
  const availableCounters = cgroupFiles.filter(name => baseline.cgroupRootFiles[name].ok);
  writeFileSync(outputPath, JSON.stringify(baseline) + '\n', { flag: 'wx' });
  const append = value => appendFileSync(outputPath, JSON.stringify(value) + '\n');
  let stopped = false;
  function sample(kind = 'resource-sample') {
    if (stopped) return;
    const begin = performance.now();
    const declared = [{ pid: process.pid, role: 'resource-observer' }, ...getOwnedPids()];
    const unique = [...new Map(declared.filter(item => Number.isSafeInteger(item.pid) && item.pid > 0).map(item => [item.pid, item])).values()];
    const owned = unique.map(item => {
      const base = { pid: item.pid, role: String(item.role ?? 'owned-process').slice(0, 80) };
      const before = processStart(item.pid);
      if (!before.ok) return { ...base, identity: before };
      const expected = item.starttimeClockTicks ?? identities.get(item.pid);
      if (expected !== undefined && String(expected) !== before.starttimeClockTicks) {
        return { ...base, identity: { ok: false, code: 'PID_REUSED', expected: String(expected), actual: before.starttimeClockTicks } };
      }
      const first = !identities.has(item.pid);
      identities.set(item.pid, before.starttimeClockTicks);
      const status = fields(read(`/proc/${item.pid}/status`), statusKeys);
      const after = processStart(item.pid);
      if (!after.ok || before.starttimeClockTicks !== after.starttimeClockTicks) return { ...base, identity: { ok: false, code: 'PROCESS_CHANGED_DURING_SAMPLE' } };
      return { ...base, starttimeClockTicks: before.starttimeClockTicks, status,
        ...(first ? { limits: read(`/proc/${item.pid}/limits`), cgroup: read(`/proc/${item.pid}/cgroup`), oomScoreAdj: read(`/proc/${item.pid}/oom_score_adj`) } : {}) };
    });
    append({ kind, ...timestamp(), observerPid: process.pid, meminfo: fields(read('/proc/meminfo'), memKeys),
      cgroupCounters: Object.fromEntries(availableCounters.map(name => [name, read(`/sys/fs/cgroup/${name}`)])),
      ownedProcesses: owned, observerResourceUsage: process.resourceUsage(), sampleDurationMs: performance.now() - begin });
  }
  sample('resource-initial');
  const timer = setInterval(() => {
    try { sample(); } catch (error) { clearInterval(timer); append({ kind: 'resource-sampler-error', ...timestamp(), code: error.code ?? error.name }); }
  }, intervalMs);
  timer.unref();
  return {
    sample,
    stop() {
      if (stopped) return;
      clearInterval(timer);
      sample('resource-final');
      append(resourceEnvironmentSnapshot());
      stopped = true;
    },
  };
}
