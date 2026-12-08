import assert from "node:assert/strict";
import { chmodSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { argv, env, provider, github, q, exec, write, hash, probe, fixture, replace, insert, declined } from "./gh-actions-codex-native-fixture.js";
import type { Request } from "./gh-actions-codex-native-fixture.js";

const privateTerminfo = "dumb|synthetic private terminfo,\n\tcols#80,\n\tbel=^G,\n";
const dashBirth = "1.0000041 clone(child_stack=NULL, flags=CLONE_CHILD_CLEARTID|CLONE_CHILD_SETTID|SIGCHLD) = 16 /* 4006 in strace's PID NS */";
const probeBirth = "1.000023 clone(child_stack=NULL, flags=CLONE_VM|CLONE_VFORK|CLONE_PIDFD, parent_tid=[11]) = 17 /* 4007 in strace's PID NS */";
const helperBirth = "1.000025 clone(child_stack=NULL, flags=CLONE_VM|CLONE_VFORK|CLONE_PIDFD|SIGCHLD, parent_tid=[12]) = 15 /* 4005 in strace's PID NS */";
const termenv = [...env, "TERM=dumb"];

function auxiliary(t: { after(fn: () => void): void }, terminfo = privateTerminfo): Request {
  const r = fixture(t); r.scope = true;
  r.infocmp_binary = join(r.native, "..", "infocmp");
  writeFileSync(r.infocmp_binary, "synthetic immutable infocmp executable"); chmodSync(r.infocmp_binary, 0o755);
  r.infocmp_sha256 = hash(readFileSync(r.infocmp_binary, "utf8"));
  replace(r, 4001, exec(r.native, ["gh", ...argv]), exec(r.native, ["gh", ...argv], termenv));
  insert(r, 4001, dashBirth);
  writeFileSync(r.prefix + ".4006", "1.0000042 exit_group(0) = ?\n");
  insert(r, 4001, probeBirth);
  writeFileSync(r.prefix + ".4007", "1.000024 exit_group(0) = ?\n");
  insert(r, 4001, helperBirth);
  writeFileSync(r.prefix + ".4005", ["1.000026 " + exec(r.infocmp_binary, ["infocmp", "-1", "dumb"], termenv),
    `1.000027 read(3<${q("/usr/share/terminfo/d/dumb").slice(1, -1)}>, ${q(terminfo)}, 4096) = ${terminfo.length}`,
    "1.000028 " + write(1, terminfo, "pipe:[9901]"), "1.000030 exit_group(0) = ?"].join("\n") + "\n");
  insert(r, 4004, "1.0000275 read(6<pipe:[9901]>, 0x7ff000, 512) = -1 EAGAIN (Resource temporarily unavailable)");
  insert(r, 4004, `1.000029 read(6<pipe:[9901]>, ${q(terminfo)}, 512) = ${terminfo.length}`);
  insert(r, 4004, `1.000031 read(6<pipe:[9901]>, "", 512) = 0`);
  return r;
}

test("complete activated scope proves the distinct dispatcher, native vfork and exact infocmp pipe lifetimes", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  const r = auxiliary(t), result = probe(r); assert.equal(result.accepted, true, result.error);
  const p = result.value, a = p.auxiliaryProcesses;
  assert.equal(result.scope.completeFamilyFiles, 7); assert.deepEqual(p.nativeThreadGroupMembers, [4001, 4004]);
  assert.equal(a.dispatcherZeroIoChildren, 1); assert.equal(a.nativeZeroIoVforkChildren, 1);
  assert.equal(a.infocmp.exitCode, 0); assert.equal(a.infocmp.stdoutSHA256, hash(privateTerminfo));
  assert.equal(a.infocmp.nativeReadByteExact, true); assert.equal(a.infocmp.nativeReadEOF, true);
  assert.deepEqual(a.infocmp.nativeReaders, [4004]); assert.equal(a.infocmp.terminalWrites, 0);
  assert.equal(a.infocmp.executableBeforeAfterEqual, true); assert.equal(p.nativeExitCode, 0);
  assert.equal(p.compact, false); assert.equal(p.modelVisible, false);
  assert.ok(!JSON.stringify(result).includes(privateTerminfo));
});

test("complete scope cannot discard any pre-Node subshell IO before calling it silent", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  for (const row of [write(1, "private extra", "pipe:[9907]"), write(2, "extra", "/dev/tty"),
    `read(7<pipe:[9908]>, ${q("secret")}, 6) = 6`]) {
    const r = auxiliary(t); insert(r, 4006, "1.00000415 " + row);
    declined(r, /zero-IO child/u);
    assert.ok(readFileSync(r.prefix + "-scoped.4006", "utf8").includes(row), "scope must retain the full dash child file");
  }
});

test("complete scope retains and rejects external writers to the helper pipe on any descriptor", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  for (const fd of [1, 2, 9]) {
    const r = auxiliary(t), row = "1.0000285 " + write(fd, "external interference", "pipe:[9901]");
    writeFileSync(r.prefix + ".4999", row + "\n");
    declined(r, /unattributed reader or writer/u);
    assert.ok(readFileSync(r.prefix + "-scoped.4999", "utf8").includes(row));
  }
});

test("native silent child has exact flags, one successful exit and no exec, IO, signal or descendant", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  const mutations: ((r: Request) => void)[] = [
    r => replace(r, 4001, probeBirth, probeBirth.replace("CLONE_PIDFD,", "CLONE_PIDFD|SIGCHLD,")),
    r => replace(r, 4001, probeBirth, probeBirth.replace("CLONE_VM|", "CLONE_FILES|")),
    r => replace(r, 4007, "exit_group(0)", "exit_group(1)"),
    r => replace(r, 4007, "exit_group(0)", "exit(0)"),
    r => insert(r, 4007, "1.0000235 " + write(9, "", "pipe:[9903]")),
    r => insert(r, 4007, `1.0000235 read(9<pipe:[9903]>, "", 9) = 0`),
    r => insert(r, 4007, "1.0000235 " + exec("/bin/true", ["true"])),
    r => insert(r, 4007, "1.0000235 --- SIGUSR1 {si_signo=SIGUSR1} ---"),
    r => insert(r, 4007, "1.0000235 clone(child_stack=NULL, flags=SIGCHLD) = -1 EAGAIN (Resource temporarily unavailable)"),
    r => insert(r, 4007, "1.0000245 exit_group(0) = ?"),
    r => insert(r, 4007, "1.0000245 +++ exited with 1 +++"),
    r => replace(r, 4007, "1.000024", "1.0000255"),
    r => rmSync(r.prefix + ".4007"),
  ];
  for (const mutate of mutations) { const r = auxiliary(t); mutate(r); declined(r); }
});

test("infocmp helper cannot change identity, command, terminal selection, lineage or process count", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  const mutations: ((r: Request) => void)[] = [
    r => { delete r.infocmp_sha256; },
    r => { delete r.infocmp_binary; },
    r => writeFileSync(r.infocmp_binary, "changed executable"),
    r => chmodSync(r.infocmp_binary, 0o644),
    r => replace(r, 4005, q(r.infocmp_binary), q(r.infocmp_binary + "-other")),
    r => replace(r, 4005, q("-1"), q("-a")),
    r => replace(r, 4005, q("dumb"), q("xterm")),
    r => replace(r, 4005, q("TERM=dumb"), q("TERM=xterm")),
    r => replace(r, 4001, helperBirth, helperBirth.replace("|SIGCHLD", "")),
    r => replace(r, 4001, helperBirth, helperBirth.replace("CLONE_VM|", "CLONE_FILES|")),
    r => insert(r, 4005, "1.0000295 " + exec(r.infocmp_binary, ["infocmp", "-1", "dumb"], termenv)),
    r => insert(r, 4005, "1.0000295 " + exec("/bin/true", ["true"])),
    r => insert(r, 4005, "1.0000295 clone(child_stack=NULL, flags=SIGCHLD) = -1 EAGAIN (Resource temporarily unavailable)"),
    r => replace(r, 4005, "exit_group(0)", "exit_group(1)"),
    r => replace(r, 4005, "1.000030", "2.000011"),
    r => rmSync(r.prefix + ".4005"),
  ];
  for (const mutate of mutations) { const r = auxiliary(t); mutate(r); declined(r); }
  if (process.platform !== "win32") {
    const r = auxiliary(t), target = r.infocmp_binary + "-target";
    writeFileSync(target, readFileSync(r.infocmp_binary)); chmodSync(target, 0o755);
    rmSync(r.infocmp_binary); symlinkSync(target, r.infocmp_binary); declined(r);
  }
});

test("every auxiliary byte is confined to one matched pipe read through EOF and never a terminal", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  const mutations: ((r: Request) => void)[] = [
    r => replace(r, 4005, "1<pipe:[9901]>", "1"),
    r => replace(r, 4005, "1<pipe:[9901]>", "1</dev/pts/9>"),
    r => replace(r, 4005, "1<pipe:[9901]>", "1</dev/tty>"),
    r => replace(r, 4005, "1<pipe:[9901]>", "1<socket:[9901]>"),
    r => replace(r, 4005, "1<pipe:[9901]>", "2<pipe:[9901]>"),
    r => replace(r, 4005, "1<pipe:[9901]>", "9<pipe:[9901]>"),
    r => replace(r, 4005, /1\.000028[^\n]+/u, "1.000028 " + write(1, privateTerminfo.slice(1), "pipe:[9901]")),
    r => replace(r, 4004, q(privateTerminfo), q(privateTerminfo.slice(1))),
    r => replace(r, 4004, /1\.000031[^\n]+\n/u, ""),
    r => replace(r, 4004, '"", 512) = 0', '"", 0) = 0'),
    r => replace(r, 4004, "6<pipe:[9901]>", "0<pipe:[9901]>"),
    r => replace(r, 4004, "1.000031", "1.0000278"),
    r => insert(r, 4004, "1.0000315 " + write(1, "unexpected pipe writer", "pipe:[9901]")),
    r => insert(r, 4005, "1.0000295 " + write(2, "private stderr", "/dev/null")),
    r => insert(r, 4005, `1.0000295 read(0</dev/pts/9>, "", 20) = 0`),
  ];
  for (const mutate of mutations) { const r = auxiliary(t); mutate(r); declined(r); }
});

test("auxiliary exit success never substitutes for a missing or failed native group exit or contained credentials", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  for (const mutate of [
    (r: Request) => replace(r, 4001, "2.000010 exit_group(0)", "2.000010 exit_group(1)"),
    (r: Request) => replace(r, 4001, /2\.000010[^\n]+\n/u, ""),
    (r: Request) => replace(r, 4005, q("TERM=dumb"), q("TERM=dumb") + ", " + q("OPENROUTER_API_KEY=" + provider)),
    (r: Request) => replace(r, 4005, q("GH_TOKEN=" + github), q("GH_TOKEN=changed")),
  ]) { const r = auxiliary(t); mutate(r); declined(r); }
});

test("a later rejected ps write preserves prior auxiliary observations without publishing a qualification", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  const r = auxiliary(t);
  insert(r, 4002, "1.0000085 " + write(17, provider, "pipe:[9917]"));
  const result = probe(r); assert.equal(result.accepted, false);
  assert.equal(result.error, "foreground probe write has no supported bound descriptor");
  const d = result.nativeDiagnostic, a = d.verifiedAuxiliaryObservations;
  assert.equal(d.kind, "foreground_probe_write_rejection"); assert.equal(d.qualification, false);
  assert.equal(a.qualification, false); assert.equal(a.dispatcherZeroIoChildren, 1);
  assert.equal(a.nativeZeroIoVforkChildren, 1); assert.equal(a.infocmp.qualification, false);
  assert.equal(a.infocmp.nativeReadByteExact, true); assert.equal(a.infocmp.nativeReadEOF, true);
  assert.equal(a.infocmp.executableBeforeAfterEqual, true); assert.equal(a.infocmp.executableSHA256, r.infocmp_sha256);
  assert.equal(a.infocmp.stdoutSHA256, hash(privateTerminfo));
  assert.ok(!JSON.stringify(d).includes(privateTerminfo)); assert.ok(!JSON.stringify(d).includes(r.infocmp_binary));
});

test("diagnostic copies of short auxiliary stdout omit its hash while retaining the completed subproof counts", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  for (const size of [1, 31, 32]) {
    const payload = "x".repeat(size), r = auxiliary(t, payload);
    insert(r, 4002, "1.0000085 " + write(17, provider, "pipe:[9917]"));
    const result = probe(r); assert.equal(result.accepted, false);
    const helper = result.nativeDiagnostic.verifiedAuxiliaryObservations.infocmp;
    assert.equal(helper.qualification, false); assert.equal(helper.stdoutBytes, size);
    assert.equal(helper.nativeReadByteExact, true); assert.equal(helper.nativeReadEOF, true);
    assert.equal(helper.stdoutSHA256, size < 32 ? undefined : hash(payload));
    assert.equal(helper.stdoutHashOmitted, size < 32 ? true : undefined);
    assert.equal(helper.executableSHA256, r.infocmp_sha256);
  }
});
