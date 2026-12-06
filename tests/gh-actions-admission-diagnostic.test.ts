import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

const python = process.platform === "win32" ? "python" : "python3";
const canary = "private-output-environment-and-path-canary";
const argv = ["run", "view", "46908238911", "--log", "--attempt", "1", "--repo", "jqlang/jq"];
const dispatch = 'synthetic installed dispatcher "$@"';
const quoted = (value: string) => '"' + [...Buffer.from(value)].map(byte => "\\x" + byte.toString(16).padStart(2, "0")).join("") + '"';
const exec = (file: string, args: string[]) => `execve(${quoted(file)}, [${args.map(quoted).join(", ")}], [${quoted("PRIVATE=" + canary)}]) = 0`;
const bridge = String.raw`
import json, sys
from pathlib import Path
sys.dont_write_bytecode = True
sys.path.insert(0, str(Path.cwd() / "scripts"))
from gh_actions_admission_diagnostic import admission_diagnostics
r = json.load(sys.stdin)
print(json.dumps(admission_diagnostics(*(r[key] for key in ("prefix", "native", "node", "lean", "global_root")))))
`;
type Fixture = { prefix: string; native: string; node: string; lean: string; global_root: string };
const enums = new Set(["unavailable", "absent", "over_limit", "complete", "unknown", "missing", "ambiguous", "invalid",
  "observed", "unverified", "explicit_pidns_clone_edges", "incomplete", "nonzero_exit", "invalid_output", "consistent",
  "inconsistent", "ps_nonzero_exit", "zero_process_group", "foreground_group_mismatch", "session_leader",
  "foreground_guard_passed", ..."DIRSTtWXZ"]);

function privateSchema(value: unknown): void {
  if (typeof value === "boolean") return;
  if (typeof value === "number") { assert.ok(Number.isSafeInteger(value) && Math.abs(value) <= 2 ** 31); return; }
  if (typeof value === "string") { assert.ok(enums.has(value), "only fixed public enums may be emitted"); return; }
  assert.ok(value && typeof value === "object" && !Array.isArray(value));
  for (const field of Object.values(value)) privateSchema(field);
}

function probe(request: Fixture): Record<string, any> {
  const child = spawnSync(python, ["-c", bridge], { input: JSON.stringify(request), encoding: "utf8", timeout: 10000 });
  assert.ifError(child.error);
  assert.equal(child.status, 0, child.stderr);
  assert.equal(child.stderr, "");
  assert.ok(!child.stdout.includes(canary) && !child.stdout.includes("\\x"), "private data must not leave the diagnostic");
  assert.ok(!child.stdout.includes(request.prefix) && !child.stdout.includes(request.lean), "paths must stay private");
  const result = JSON.parse(child.stdout);
  privateSchema(result);
  assert.equal(result.qualification, false);
  assert.equal(result.rawDiagnosticUploaded, false);
  return result;
}

function fixture(t: { after(fn: () => void): void }): Fixture {
  const root = mkdtempSync(join(tmpdir(), "lean-admission-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const native = join(root, canary, "gh"), node = join(root, "node"), lean = join(root, "dist", "cli", "index.js");
  const global_root = join(root, "global"), shim = join(global_root, "bin", "gh"), entry = join(root, "dist", "cli", "global-run.js");
  for (const file of [native, node, lean, shim, entry]) { mkdirSync(join(file, ".."), { recursive: true }); writeFileSync(file, "fixture"); }
  writeFileSync(shim, `#!/bin/dash\nexec /bin/dash -c '${dispatch}' gh "$@"\n`);
  const prefix = join(root, "trace"), row = "      7      -1 Sl\n";
  const values = Array.from({ length: 49 }, () => 0);
  [values[0], values[1], values[2], values[3], values[4], values[16]] = [2, 7, 1, 0, -1, 6];
  const proc = `7 (${canary}) S ${values.join(" ")}\n`;
  const traces: [number, string[]][] = [
    [4000, ["1.000001 " + exec("/bin/bash", ["/bin/bash", "-i"]), "1.000002 clone(child_stack=NULL, flags=SIGCHLD) = 7 /* 4001 in strace's PID NS */", "2.000010 exit_group(0) = ?"]],
    [4001, ["1.000003 " + exec(shim, ["gh", ...argv]),
      "1.0000035 " + exec("/bin/dash", ["/bin/dash", "-c", dispatch, "gh", ...argv]),
      "1.000004 " + exec(node, [node, entry, join(global_root, "enabled"), "gh", native, ...argv]),
      "1.000005 clone(child_stack=NULL, flags=SIGCHLD) = 12 /* 4002 in strace's PID NS */",
      `1.000010 read(7<socket:[8801]>, ${quoted(row)}, 65536) = ${Buffer.byteLength(row)}`,
      "1.000012 " + exec(native, ["gh", ...argv]), "2.000009 exit_group(0) = ?"]],
    [4002, ["1.000006 " + exec("/bin/ps", ["/bin/ps", "-o", "pgid=,tpgid=,stat=", "-p", "7"]),
      `1.000007 read(4<${quoted("/proc/7/stat").slice(1, -1)}>, ${quoted(proc)}, 4096) = ${Buffer.byteLength(proc)}`,
      `1.000008 write(1<socket:[8802]>, ${quoted(row)}, ${Buffer.byteLength(row)}) = ${Buffer.byteLength(row)}`,
      "1.000011 exit_group(0) = ?"]],
  ];
  for (const [pid, lines] of traces) writeFileSync(prefix + "." + pid, lines.join("\n") + "\n");
  return { prefix, native, node, lean, global_root };
}

function replace(request: Fixture, pid: number, before: string | RegExp, after: string): void {
  const file = request.prefix + "." + pid;
  const original = readFileSync(file, "utf8"), changed = original.replace(before, after);
  assert.notEqual(changed, original, "the negative fixture must change its intended input");
  writeFileSync(file, changed);
}

test("explicit namespace mappings bind the installed CLI's detached foreground check", t => {
  const result = probe(fixture(t));
  assert.equal(result.installedChain, "observed");
  assert.equal(result.psBinding, "explicit_pidns_clone_edges");
  assert.equal(result.installedAdmission, "foreground_group_mismatch");
  assert.deepEqual(result.psObservation, {
    status: "observed", procStatus: "consistent", exitCode: 0, processGroup: 7, terminalGroup: -1,
    processState: "S", sessionLeader: false, foregroundGroupMatches: false, observedGuard: "foreground_group_mismatch",
    proc: { pid: 7, parentPid: 2, processGroup: 7, session: 1, ttyNumber: 0, terminalGroup: -1, processState: "S" },
  });
});

test("matching argv and bare or accidentally colliding PID numbers never bind ps", t => {
  for (const pid of [4000, 4001]) {
    const request = fixture(t);
    replace(request, pid, / \/\* [0-9]+ in strace's PID NS \*\//u, "");
    const result = probe(request);
    assert.equal(result.psObservation.status, "observed");
    assert.equal(result.psBinding, "unverified");
    assert.equal(result.installedAdmission, "unknown");
  }
  const request = fixture(t);
  replace(request, 4001, "= 12 /* 4002 in strace's PID NS */", "= 4002");
  assert.equal(probe(request).psBinding, "unverified", "inner numeric collision cannot identify a host PID");
});

test("admission requires the exact installed dash handoff before Node", t => {
  for (const change of [
    (r: Fixture) => replace(r, 4001, /1\.0000035 [^\n]+\n/u, ""),
    (r: Fixture) => replace(r, 4001, quoted(dispatch), quoted("another dispatcher")),
    (r: Fixture) => replace(r, 4001, quoted("/bin/dash"), quoted("/bin/sh")),
    (r: Fixture) => writeFileSync(join(r.global_root, "bin", "gh"), "changed installed shim"),
    (r: Fixture) => replace(r, 4001, "1.000004 ",
      "1.0000037 " + exec("/bin/dash", ["/bin/dash", "-c", dispatch, "gh", ...argv]) + "\n1.000004 "),
  ]) {
    const request = fixture(t); change(request);
    const result = probe(request);
    assert.equal(result.installedChain, "invalid");
    assert.equal(result.installedAdmission, "unknown");
    assert.equal(result.psObservation.status, "observed");
  }
});

test("unrelated, conflicting, changed-target and late ps observations stay unbound", t => {
  for (const change of [
    (r: Fixture) => replace(r, 4001, "12 /* 4002", "12 /* 4999"),
    (r: Fixture) => replace(r, 4000, "7 /* 4001", "8 /* 4001"),
    (r: Fixture) => replace(r, 4002, quoted("7") + "]", quoted("8") + "]"),
    (r: Fixture) => replace(r, 4001, "1.000012 ", "1.000009 "),
    (r: Fixture) => writeFileSync(r.prefix + ".4999", "1.000005 clone(child_stack=NULL, flags=SIGCHLD) = 77 /* 4002 in strace's PID NS */\n"),
    (r: Fixture) => replace(r, 4001, "1.000005 clone", "1.0000045 clone(child_stack=NULL, flags=SIGCHLD) = 12 /* 4999 in strace's PID NS */\n1.000005 clone"),
    (r: Fixture) => replace(r, 4000, "1.000002 clone", "1.0000035 clone"),
    (r: Fixture) => replace(r, 4000, "flags=SIGCHLD", "flags=CLONE_NEWPID|SIGCHLD"),
    (r: Fixture) => replace(r, 4001, "flags=SIGCHLD", "flags=CLONE_THREAD|SIGCHLD"),
  ]) {
    const request = fixture(t); change(request);
    assert.equal(probe(request).psBinding, "unverified");
    assert.equal(probe(request).installedAdmission, "unknown");
  }
});

test("ambiguous ps commands and broken installed chains cannot diagnose product admission", t => {
  const duplicate = fixture(t);
  writeFileSync(duplicate.prefix + ".4999", readFileSync(duplicate.prefix + ".4002", "utf8"));
  assert.equal(probe(duplicate).psCandidates, 2);
  assert.equal(probe(duplicate).installedAdmission, "unknown");
  for (const change of [
    (r: Fixture) => rmSync(r.prefix + ".4001"),
    (r: Fixture) => replace(r, 4001, quoted("run") + ",", quoted("changed") + ","),
    (r: Fixture) => replace(r, 4001, quoted(join(r.global_root, "enabled")), quoted(join(r.global_root, "other"))),
  ]) {
    const request = fixture(t); change(request);
    assert.equal(probe(request).installedAdmission, "unknown");
  }
});

test("nonzero ps exit can be diagnosed only with explicit attribution", t => {
  const request = fixture(t);
  replace(request, 4002, "exit_group(0)", "exit_group(1)");
  assert.equal(probe(request).installedAdmission, "ps_nonzero_exit");
  replace(request, 4001, "= 12 /* 4002 in strace's PID NS */", "= 12");
  assert.equal(probe(request).installedAdmission, "unknown");
});

test("unknown, private, truncated or oversized stdout and trace syntax stay private", t => {
  for (const change of [
    (r: Fixture) => replace(r, 4002, quoted("      7      -1 Sl\n"), quoted(canary + "\n")),
    (r: Fixture) => replace(r, 4002, "1.000008 write(", "1.000008 " + canary + " write("),
    (r: Fixture) => replace(r, 4002, "1.000011 exit_group(0) = ?\n", ""),
    (r: Fixture) => replace(r, 4002, /\n$/u, ""),
    (r: Fixture) => replace(r, 4001, "4002 in strace's PID NS", canary),
    (r: Fixture) => {
      const bytes = "9".repeat(300);
      replace(r, 4002, /1\.000008 write\([^\n]+/u, `1.000008 write(1, ${quoted(bytes)}, 300) = 300`);
    },
  ]) {
    const request = fixture(t); change(request);
    const result = probe(request);
    assert.equal(result.installedAdmission, "unknown");
  }
  const privatePath = fixture(t);
  replace(privatePath, 4002, "read(4<", "read(4<" + canary);
  probe(privatePath);
});

test("a contradictory proc record does not become an installed guard conclusion", t => {
  const request = fixture(t);
  replace(request, 4002, quoted(`7 (${canary}) S 2 7 1 0 -1` ).slice(0, -1), quoted(`7 (${canary}) S 2 8 1 0 -1`).slice(0, -1));
  const result = probe(request);
  assert.equal(result.psObservation.procStatus, "inconsistent");
  assert.equal(result.installedAdmission, "unknown");
});
