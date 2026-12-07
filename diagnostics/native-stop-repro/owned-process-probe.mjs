// Diagnostic-only observation. No signals are sent; no environment or cmdline is read.
// Process identity/socket parsing adapted from contract-v11/qualification-smoke.mjs
// at 3ca6ca31fd295cd8d313da84e31062392cf8b7be (HuGR-Lean, MIT).
// Changes: synchronous continuous receipts; retain only this observer's descendants.
import { appendFileSync, readFileSync, readdirSync, readlinkSync, writeFileSync } from "node:fs";
import { performance } from "node:perf_hooks";

function identity(pid) {
  try {
    const stat = readFileSync(`/proc/${pid}/stat`, "utf8"), parts = stat.slice(stat.lastIndexOf(") ") + 2).trim().split(/\s+/);
    return { pid, state: parts[0], ppid: Number(parts[1]), pgid: Number(parts[2]), session: Number(parts[3]), starttime: parts[19] };
  } catch (error) { if (["ENOENT", "ESRCH"].includes(error.code)) return null; throw error; }
}
function sockets(pid) {
  try {
    const inodes = new Set(readdirSync(`/proc/${pid}/fd`).flatMap(fd => {
      try { return /^socket:\[(\d+)\]$/.exec(readlinkSync(`/proc/${pid}/fd/${fd}`))?.slice(1) ?? []; } catch { return []; }
    }));
    return ["tcp", "tcp6"].flatMap(family => readFileSync(`/proc/${pid}/net/${family}`, "utf8").trim().split("\n").slice(1).flatMap(line => {
      const cells = line.trim().split(/\s+/);
      return inodes.has(cells[9]) ? [{ family, local: cells[1], remote: cells[2], state: cells[3], inode: cells[9] }] : [];
    }));
  } catch (error) { return { unavailable: error.code ?? error.name }; }
}
export function ownedProcessProbe(outputPath) {
  writeFileSync(outputPath, "", { flag: "wx" }); const retained = new Map();
  return () => {
    const started = performance.now();
    // Only pid/ppid/group/starttime are read to discover the observer's descendants.
    // Sensitive status, fd ownership and socket details are restricted to that tree.
    const table = readdirSync("/proc").filter(name => /^\d+$/.test(name)).map(name => identity(Number(name))).filter(Boolean);
    const own = new Set([process.pid]);
    for (let changed = true; changed;) {
      changed = false;
      for (const row of table) if (own.has(row.ppid) && !own.has(row.pid)) { own.add(row.pid); changed = true; }
    }
    for (const row of table) if (own.has(row.pid)) retained.set(row.pid, row.starttime);
    const rows = table.filter(row => retained.get(row.pid) === row.starttime).map(row => {
      try {
        const status = readFileSync(`/proc/${row.pid}/status`, "utf8");
        return { ...row, signals: Object.fromEntries(status.split("\n").filter(line => /^(SigPnd|ShdPnd|SigBlk|SigIgn|SigCgt):/.test(line)).map(line => line.trim().split(/:\s*/))),
          sockets: sockets(row.pid) };
      } catch (error) { return { ...row, detailsUnavailable: error.code ?? error.name }; }
    });
    appendFileSync(outputPath, JSON.stringify({ observedAtUtc: new Date().toISOString(), monotonicMs: performance.now(),
      observerPID: process.pid, processes: rows, sampleDurationMs: performance.now() - started,
      limitation: "Signal masks and supervisor receipts do not identify an external signal sender" }) + "\n");
    return rows.map(row => ({ pid: row.pid, role: row.pid === process.pid ? "observer" : "owned-descendant", starttimeClockTicks: row.starttime }));
  };
}
