import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { test } from "node:test";
import { q, write, probe, fixture, insert, replace, declined } from "./gh-actions-codex-native-fixture.js";
import type { Request } from "./gh-actions-codex-native-fixture.js";

const pipe = "pipe:[9925]", encodedPipe = q(pipe).slice(1, -1);
const creation = `pipe2([5<${encodedPipe}>, 6<${encodedPipe}>], O_CLOEXEC) = 0`;
const seed = write(6, "*", encodedPipe);

function setup(t: { after(fn: () => void): void }): Request {
  const r = fixture(t); r.scope = true;
  for (const row of [
    "1.00000810 close(5<pipe:[9910]>) = 0",
    "1.00000811 close(6<pipe:[9910]>) = 0",
    "1.00000820 " + creation,
    "1.00000830 " + seed,
    "1.00000840 close(0</dev/pts/9>) = 0",
    `1.00000841 openat(AT_FDCWD, ${q("/dev/null")}, O_RDONLY) = 0<${q("/dev/null").slice(1, -1)}>`,
    "1.00000842 dup2(20<socket:[8802]>, 1</dev/pts/9>) = 1<socket:[8802]>",
    "1.00000843 fcntl(1<socket:[8802]>, F_GETFL) = 0x2 (flags O_RDWR)",
    "1.00000844 fcntl(1<socket:[8802]>, F_SETFL, O_RDWR) = 0",
    "1.00000845 close(20<socket:[8802]>) = 0",
  ]) insert(r, 4002, row);
  return r;
}

test("one child-local libuv seed needs a fresh untouched CLOEXEC pipe before ps and qualifies no model delivery", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  const r = setup(t), result = probe(r);
  assert.equal(result.accepted, true, result.error);
  const p = result.value, s = p.foregroundRuntimeSetup;
  assert.equal(s.sourceProtocolObserved, true); assert.equal(s.preExecWrites, 1);
  assert.equal(s.pipe2CloseOnExec, true); assert.equal(s.closeOnExecPreservedUntilPsExec, true);
  assert.equal(s.sourceSentinelMatchedPrivately, true); assert.equal(s.parentHandshakeClaimed, false);
  assert.equal(s.parentReaderRequired, false); assert.equal(s.readEndFd, 5); assert.equal(s.writeEndFd, 6);
  assert.match(s.scope, /captured_process_tree_not_global_host/u);
  assert.equal(p.qualification, true); assert.equal(p.compact, false); assert.equal(p.modelVisible, false);
  assert.equal(p.stdout.baselineByteExact, true); assert.equal(p.installedChainPreNativeOutputBytes, 0);
  assert.ok(!JSON.stringify(s).includes(pipe)); assert.equal(s.capturedBufferSHA256, undefined);
  assert.equal(s.acceptedBufferSHA256, undefined);
});

test("source byte alone never replaces complete pipe creation, endpoint, ordering and return evidence", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  const mutations: ((r: Request) => void)[] = [
    r => replace(r, 4002, /1\.00000820[^\n]+\n/u, ""),
    r => replace(r, 4002, "O_CLOEXEC", "0"),
    r => replace(r, 4002, "O_CLOEXEC", "O_CLOEXEC|O_NONBLOCK"),
    r => replace(r, 4002, creation, creation.replace(") = 0", ") = -1 EMFILE (Too many open files)")),
    r => replace(r, 4002, creation, creation.replace("6<", "2<")),
    r => replace(r, 4002, creation, creation.replace("6<", "5<")),
    r => replace(r, 4002, creation, creation.replace(`6<${encodedPipe}>`, "6<pipe:[9999]>")),
    r => replace(r, 4002, creation, creation.replace(`[5<${encodedPipe}>, 6<${encodedPipe}>]`, "[5, 6]")),
    r => replace(r, 4002, seed, write(5, "*", encodedPipe)),
    r => replace(r, 4002, seed, write(7, "*", encodedPipe)),
    r => replace(r, 4002, seed, write(6, "*", "pipe:[9999]")),
    r => replace(r, 4002, seed, write(6, "+", encodedPipe)),
    r => replace(r, 4002, seed, write(6, "**", encodedPipe)),
    r => replace(r, 4002, seed, seed.replace(" = 1", " = 0")),
    r => replace(r, 4002, seed, seed.replace(" = 1", " = 2")),
    r => replace(r, 4002, seed, seed.replace(" = 1", " = 1 EAGAIN (Resource temporarily unavailable)")),
    r => replace(r, 4002, seed, `writev(6<${encodedPipe}>, [{iov_base=${q("*")}, iov_len=1}], 1) = 1`),
    r => replace(r, 4002, "1.00000820 ", "1.00000835 "),
    r => replace(r, 4002, "1.00000830 ", "1.00000950 "),
    r => replace(r, 4002, "1.00000810 ", "1.00000790 "),
  ];
  for (const mutate of mutations) { const r = setup(t); mutate(r); declined(r); }
});

test("fresh seed endpoints cannot be aliased, replaced, cleared, closed or sent before exec", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  const operations = [
    `fcntl(6<${encodedPipe}>, F_SETFD, 0) = 0`,
    "fcntl(6, F_SETFD, 0) = 0",
    "fcntl(5, F_SETFD, 0) = 0",
    "fcntl(6, F_DUPFD, 21) = 21",
    "fcntl(6, F_DUPFD_CLOEXEC, 21) = 21",
    "dup(6) = 21", "dup2(6, 21) = 21", "dup3(6, 21, O_CLOEXEC) = 21",
    "dup2(21, 6) = 6", "dup3(21, 5, O_CLOEXEC) = 5",
    "dup(21) = 6", "fcntl(21, F_DUPFD, 5) = 5",
    "close(5) = 0", "close(6) = 0", "close_range(3, 4294967295, 0) = 0",
    "ioctl(6, FIOCLEX) = 0", "ioctl(6, FIONCLEX) = 0",
    `openat(AT_FDCWD, ${q("/proc/self/fd/6")}, O_RDONLY) = 21<${encodedPipe}>`,
    "sendmsg(22<socket:[9900]>, {msg_control=[{cmsg_level=SOL_SOCKET, cmsg_type=SCM_RIGHTS, cmsg_data=[6]}]}, 0) = 1",
    "sendmmsg(22<socket:[9900]>, [], 0, 0) = 0",
    "pipe([21<pipe:[9912]>, 22<pipe:[9912]>]) = 0",
    "pipe2([21<pipe:[9912]>, 22<pipe:[9912]>], O_CLOEXEC) = 0",
  ];
  for (const operation of operations) {
    const r = setup(t); insert(r, 4002, "1.00000850 " + operation); declined(r);
  }
});

test("pre-exec seed does not authorize any additional input, output, spawn or incomplete record", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  for (const operation of [
    write(6, "*", encodedPipe), write(1, "extra", "socket:[8802]"), write(2, "", "socket:[8803]"),
    `read(5<${encodedPipe}>, ${q("*")}, 1) = 1`,
    `read(19<pipe:[9919]>, "", 1) = 0`,
    "clone(child_stack=NULL, flags=SIGCHLD) = -1 EAGAIN (Resource temporarily unavailable)",
    "--- SIGUSR1 {si_signo=SIGUSR1} ---",
    `execve(${q("/bin/false")}, [${q("false")}], []) = -1 ENOENT (No such file or directory)`,
    "fcntl(6, F_SETFD, 0 <unfinished ...>",
  ]) {
    const r = setup(t); insert(r, 4002, "1.00000850 " + operation); declined(r);
  }
});

test("FD setup rejects undecodable or contradictory duplication and fcntl returns", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  for (const operation of [
    "dup(21) = 5 EINVAL (Invalid argument)",
    "fcntl(21, F_DUPFD, 5) = 5 EINVAL (Invalid argument)",
    "dup(21) = ???", "fcntl(21, F_DUPFD, 5) = ???",
    "dup(21) = unknown) = 23", "fcntl(21, F_DUPFD, 22) = unknown) = 23",
    "dup2(21, 22) = 23", "dup3(21, 22, O_CLOEXEC) = 23",
    "fcntl(21, F_SETFD, 0) = 1", "fcntl(21, F_SETFL, O_RDWR) = 1",
    "fcntl(21, F_SETFD, 0) = 0 EINVAL (Invalid argument)",
    "fcntl(21, F_GETFD) = ???", "fcntl(21, F_GETFL) = ???",
    "fcntl(21, F_DUPFD, 22) = 21",
    "dup(21, 22) = 23", "fcntl(21, F_GETFD, 0) = 0",
  ]) {
    const r = setup(t); insert(r, 4002, "1.00000850 " + operation); declined(r);
  }
});

test("ordinary FD setup results remain valid when they cannot touch or alias the fresh pipe", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  for (const operation of [
    "fcntl(21, F_GETFD) = 0", "fcntl(21, F_GETFD) = 1 (flags FD_CLOEXEC)",
    "fcntl(21, F_SETFD, FD_CLOEXEC) = 0", "fcntl(21, F_GETFL) = 0x8002 (flags O_RDWR|O_LARGEFILE)",
    "fcntl(21, F_SETFL, O_RDWR|O_LARGEFILE) = 0",
    "fcntl(21, F_DUPFD, 22) = 23<socket:[9923]>", "fcntl(21, F_DUPFD_CLOEXEC, 22) = 23<socket:[9923]>",
    "dup(21) = 23<socket:[9923]>", "dup2(21, 23) = 23<socket:[9923]>", "dup3(21, 23, O_CLOEXEC) = 23<socket:[9923]>",
    "dup(21) = -1 EBADF (Bad file descriptor)", "fcntl(21, F_DUPFD, 22) = -1 EINVAL (Invalid argument)",
    "fcntl(21, F_GETFL) = -1 EBADF (Bad file descriptor)",
  ]) {
    const r = setup(t); insert(r, 4002, "1.00000850 " + operation);
    const result = probe(r); assert.equal(result.accepted, true, result.error);
  }
});

test("complete scope retains external readers and writers of the fresh pipe at any descriptor", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  for (const operation of [
    write(1, "external", encodedPipe), write(2, "external", encodedPipe), write(19, "external", encodedPipe),
    `read(19<${encodedPipe}>, ${q("*")}, 1) = 1`,
    `read(19<${encodedPipe}>, "", 1) = 0`,
  ]) {
    const r = setup(t), row = "1.00000851 " + operation;
    writeFileSync(r.prefix + ".4999", row + "\n");
    declined(r, /another observed user or reused identity/u);
    assert.ok(readFileSync(r.prefix + "-scoped.4999", "utf8").includes(row));
  }
});

test("fresh pipe identity cannot already exist or survive as an observed ps or foreign descriptor", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  for (const [pid, row] of [
    [4001, `1.0000075 close(25<${encodedPipe}>) = 0`],
    [4002, `1.0000115 close(5<${encodedPipe}>) = 0`],
    [4002, "1.0000115 " + write(6, "*", encodedPipe)],
    [4999, `1.00000851 fcntl(19<${encodedPipe}>, F_GETFD) = 1 (flags FD_CLOEXEC)`],
  ] as const) {
    const r = setup(t);
    if (pid === 4999) writeFileSync(r.prefix + ".4999", row + "\n"); else insert(r, pid, row);
    declined(r, /another observed user or reused identity/u);
  }
});

test("foreign open and duplication pipe metadata remains visible and rejects extra users", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  for (const operation of [
    `openat(AT_FDCWD, ${q("/proc/4002/fd/6")}, O_RDONLY) = 19<${encodedPipe}>`,
    `dup(19<${encodedPipe}>) = 20<${encodedPipe}>`,
    `fcntl(19<${encodedPipe}>, F_GETFD) = 1 (flags FD_CLOEXEC)`,
  ]) {
    const r = setup(t);
    const rows = `1.0000079 read(30</tmp/foreign>, ${q("private")}, 7) = 7\n1.00000851 ${operation}\n`;
    writeFileSync(r.prefix + ".4999", rows);
    declined(r, /another observed user or reused identity/u);
    assert.ok(readFileSync(r.prefix + "-scoped.4999", "utf8").includes(operation));
  }
});

test("post-exec ps stdout and stderr keep the existing exact destination and framing guards", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  for (const mutate of [
    (r: Request) => replace(r, 4002, "1.000011 write(1<socket:[8802]>", "1.000011 write(1</dev/pts/9>"),
    (r: Request) => insert(r, 4002, "1.0000115 " + write(2, "extra", "/dev/tty")),
    (r: Request) => insert(r, 4002, "1.0000115 " + write(1, "extra", "socket:[9999]")),
    (r: Request) => insert(r, 4002, "1.0000115 " + write(9, "extra", "pipe:[9999]")),
    (r: Request) => replace(r, 4002, "exit_group(0)", "exit_group(1)"),
  ]) { const r = setup(t); mutate(r); declined(r); }
});

test("expanded FD capture projects auxiliary proofs onto the original syscall subset without dropping IO", () => {
  const child = spawnSync(process.platform === "win32" ? "python" : "python3", ["-B", "-c", String.raw`
import json, sys
from pathlib import Path
sys.path.insert(0, str(Path.cwd() / "scripts"))
from gh_actions_codex_ps_setup import PS_SETUP_SYSCALLS, original_auxiliary_events
original = ["execve", "read", "write", "writev", "clone", "clone3", "exit", "exit_group"]
rows = [{"body": name + "("} for name in [*original, *PS_SETUP_SYSCALLS]]
kept = [row["body"][:-1] for row in original_auxiliary_events(rows)]
assert kept == [*original, "sendmsg", "sendmmsg"]
print(json.dumps({"originalSyscallsRetained": len(original), "newDataOperationsRetained": 2}))
`], { encoding: "utf8", timeout: 10000 });
  assert.ifError(child.error); assert.equal(child.status, 0, child.stderr); assert.equal(child.stderr, "");
  assert.deepEqual(JSON.parse(child.stdout), { originalSyscallsRetained: 8, newDataOperationsRetained: 2 });
});
