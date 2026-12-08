import assert from "node:assert/strict";
import { chmodSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { argv, provider, github, env, dispatch, execScript, original, first, second,
  q, exec, write, hash, probe, fixture, replace, insert, declined } from "./gh-actions-codex-native-fixture.js";
import type { Request } from "./gh-actions-codex-native-fixture.js";

test("complete native PIDNS family proves accepted buffers, exact argv and separate control equality only", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  const r = fixture(t); r.scope = true;
  const result = probe(r); assert.equal(result.accepted, true, result.error);
  const p = result.value;
  assert.equal(p.qualification, true); assert.equal(p.reason, "foreground_group_mismatch");
  assert.equal(p.compact, false); assert.equal(p.modelVisible, false); assert.equal(p.physicalMergedPTYStreamProved, false);
  assert.equal(p.nativeExecutions, 1); assert.equal(p.nativeExitCode, 0); assert.equal(p.brokerExecutions, 0);
  assert.equal(p.stdout.bytes, Buffer.byteLength(original)); assert.equal(p.stdout.sha256, hash(original));
  assert.equal(p.stdout.baselineByteExact, true); assert.deepEqual(p.stdout.writers, [4001, 4004]);
  assert.equal(p.stderr.sha256, hash("progress\rdone\r")); assert.equal(p.terminalSink, "/dev/pts/9");
  assert.match(p.bufferOrder, /syscall-entry record order/u); assert.match(p.baselineInvocation, /separate/u);
  assert.equal(p.toolEnvironment.providerCredentialExcludedFromTools, true);
  assert.equal(result.scope.completeFamilyFiles, 4);
});

test("native boundary rejects missing, bare, duplicate and foreign PID namespace edges", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  const mutations: ((r: Request) => void)[] = [
    r => replace(r, 4001, "13 /* 4004 in strace's PID NS */", "4004"),
    r => replace(r, 4000, "7 /* 4001 in strace's PID NS */", "9 /* 4001 in strace's PID NS */"),
    r => replace(r, 4001, "12 /* 4002 in strace's PID NS */", "12 /* 4999 in strace's PID NS */"),
    r => insert(r, 4000, "1.0000025 clone(child_stack=NULL, flags=SIGCHLD) = 9 /* 4001 in strace's PID NS */"),
    r => replace(r, 4001, "flags=CLONE_VM|CLONE_THREAD", "flags=CLONE_NEWPID|CLONE_THREAD"),
    r => rmSync(r.prefix + ".4004"),
  ];
  for (const mutate of mutations) { const r = fixture(t); mutate(r); declined(r); }
});

test("foreground rejection must come from complete matching ps and proc observations", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  const mutations: ((r: Request) => void)[] = [
    r => replace(r, 4002, q("7"), q("9")),
    r => replace(r, 4002, /1\.000010[^\n]+\n/u, ""),
    r => replace(r, 4002, "exit_group(0)", "exit_group(1)"),
    r => insert(r, 4002, `1.0000105 read(4<${q("/proc/7/stat").slice(1, -1)}>, ${q("truncated")}, 4096) = 100`),
    r => replace(r, 4002, q("/proc/7/stat").slice(1, -1), q("/proc/9/stat").slice(1, -1)),
    r => replace(r, 4002, q("      7      -1 Sl\n"), q("      7       7 Sl\n")),
  ];
  for (const mutate of mutations) { const r = fixture(t); mutate(r); declined(r); }
});

test("every installed intermediary, argv and in-place identity is mandatory", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  const mutations: ((r: Request) => void)[] = [
    r => replace(r, 4001, /1\.000016[^\n]+\n/u, ""),
    r => replace(r, 4001, q(execScript), q(execScript + "; extra")),
    r => replace(r, 4001, q(dispatch), q(dispatch + "; extra")),
    r => replace(r, 4001, /1\.000017[^\n]+/u, "1.000017 " + exec(r.native, ["gh", ...argv, "--log-failed"])),
    r => insert(r, 4001, "1.000023 " + exec(r.native, ["gh", ...argv])),
    r => insert(r, 4004, "1.000023 " + exec("/usr/bin/ruby", ["ruby", "class LeanTerminalDocument; PTY.open"])),
    r => insert(r, 4004, "1.000023 " + exec("/bin/cat", ["cat"])),
    r => insert(r, 4000, "2.000015 " + exec("/bin/true", ["true"])),
  ];
  for (const mutate of mutations) { const r = fixture(t); mutate(r); declined(r); }
});

test("the generated shim retains the trusted pre-harness identity even if trace and file are changed together", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  const r = fixture(t), changed = dispatch + "; altered";
  replace(r, 4001, q(dispatch), q(changed));
  writeFileSync(join(r.global_root, "bin", "gh"), `#!/bin/dash\nexec /bin/dash -c '${changed}' gh "$@"\n`);
  declined(r, /changed after trusted activation/u);
});

test("complete scope preserves pre-exec runtime thread writes and cannot hide extra Lean bytes", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  for (const [pid, stamp] of [[4001, "1.000015"], [4003, "1.0000075"]] as const) {
    const r = fixture(t); r.scope = true; insert(r, pid, stamp + " " + write(1, "extra Lean bytes\n"));
    declined(r, /emitted bytes before native exec/u);
  }
});

test("scope preserves and rejects orphan or concurrent writers at the same terminal sink", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  const unbound = fixture(t); unbound.scope = true;
  replace(unbound, 4001, /1\.000018[^\n]+\n/u, "");
  replace(unbound, 4001, write(1, first), write(1, original));
  replace(unbound, 4004, /1\.000020[^\n]+\n/u, "");
  declined(unbound, /unattributed or overlapping writer/u);
  const shell = fixture(t); shell.scope = true;
  insert(shell, 4000, "1.0000205 " + write(2, "concurrent shell output"));
  declined(shell, /unattributed or overlapping writer/u);
  const surrounding = fixture(t); surrounding.scope = true;
  insert(surrounding, 4000, "1.0000015 " + write(2, "bash$ "));
  insert(surrounding, 4000, "2.000015 " + write(2, "bash$ "));
  const result = probe(surrounding); assert.equal(result.accepted, true, result.error);
  assert.equal(result.scope.completeTerminalWriterFiles, 1);
});

test("native writes cannot be silently filtered for a missing, aliased or different terminal descriptor", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  const mutations: ((r: Request) => void)[] = [
    r => replace(r, 4004, "1</dev/pts/9>", "1<pipe:[90]>"),
    r => replace(r, 4004, "1</dev/pts/9>", "1"),
    r => replace(r, 4004, "1</dev/pts/9>", "3</dev/pts/9>"),
    r => replace(r, 4004, "1</dev/pts/9>", "1</dev/pts/10>"),
    r => replace(r, 4001, "2</dev/pts/9>", "2<socket:[9]>"),
  ];
  for (const mutate of mutations) { const r = fixture(t); mutate(r); declined(r); }
});

test("native truncated buffers, malformed vectors and impossible write returns fail closed", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  const mutations: ((r: Request) => void)[] = [
    r => replace(r, 4004, q(second), q(second.slice(0, 3))),
    r => replace(r, 4004, "iov_len=4", "iov_len=400"),
    r => replace(r, 4004, "], 2) = 5", "], 3) = 5"),
    r => replace(r, 4004, "], 2) = 5", "], 2) = 500"),
    r => replace(r, 4004, "], 2) = 5", "], 2) = -2"),
    r => replace(r, 4004, "], 2) = 5", "], 2) = -1 EBADF (Bad file descriptor)"),
    r => replace(r, 4004, /1\.000020[^\n]+/u, "1.000020 write(1</dev/pts/9>, " + q(second) + ", 100 <unfinished ...>"),
  ];
  for (const mutate of mutations) { const r = fixture(t); r.scope = true; mutate(r); declined(r); }
});

test("valid partial and interrupted writes contribute only accepted bytes", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  const r = fixture(t), prefix = second.slice(0, 6), tail = second.slice(6);
  replace(r, 4004, "1.000020 " + write(1, second),
    `1.000020 write(1</dev/pts/9>, ${q(second)}, ${Buffer.byteLength(second)}) = ${Buffer.byteLength(prefix)}\n` +
    "1.0000201 " + write(1, tail));
  insert(r, 4004, `1.0000195 write(1</dev/pts/9>, ${q(second)}, ${Buffer.byteLength(second)}) = ? ERESTARTSYS (To be restarted if SA_RESTART is set)`);
  const p = probe(r); assert.equal(p.accepted, true, p.error);
  assert.equal(p.value.stdout.sha256, hash(original)); assert.equal(p.value.interruptedZeroByteWrites, 1);
});

test("native termination and shell lifetime must be complete, successful and unambiguous", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  const mutations: ((r: Request) => void)[] = [
    r => replace(r, 4001, "2.000010 exit_group(0)", "2.000010 exit_group(1)"),
    r => replace(r, 4001, "2.000010 exit_group(0) = ?\n", ""),
    r => replace(r, 4000, "2.000020 exit_group(0)", "1.000020 exit_group(0)"),
    r => insert(r, 4004, "2.000011 " + write(1, "late")),
    r => insert(r, 4004, "2.0000095 " + write(1, "after thread exit")),
    r => insert(r, 4003, "1.0000165 " + write(1, "after CLI exec")),
    r => insert(r, 4001, "1.000015 exit_group(0) = ?"),
    r => insert(r, 4004, "1.0000195 +++ exited with 0 +++"),
    r => insert(r, 4004, "2.0000095 +++ exited with 1 +++"),
    r => insert(r, 4000, "2.000025 +++ exited with 1 +++"),
    r => insert(r, 4000, "1.0000205 exit(1) = ?"),
    r => insert(r, 4000, "1.0000205 +++ killed by SIGKILL +++"),
    r => insert(r, 4000, "2.000021 " + write(1, "after shell exit")),
    r => insert(r, 4000, "2.000019 +++ exited with 0 +++"),
  ];
  for (const mutate of mutations) { const r = fixture(t); mutate(r); declined(r); }
});

test("native stdout is compared byte for byte with BOTH separate invocation controls", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  for (const key of ["pipe", "redirect"]) {
    const r = fixture(t); r.baseline[key] = Buffer.from(original + "different").toString("base64"); declined(r, /separate ordinary controls/u);
  }
});

test("all native tool environments retain credential containment", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  for (const [pid, stamp, path, args] of [[4004, "1.000023", "/bin/cat", ["cat"]]] as const) {
    const r = fixture(t); insert(r, pid, stamp + " " + exec(path, [...args], [...env, "OPENROUTER_API_KEY=" + provider])); declined(r);
  }
  for (const secret of ["OPENROUTER_API_KEY=" + provider, "OTHER=" + provider, "GH_TOKEN=changed"]) {
    const r = fixture(t);
    replace(r, 4002, `[${env.map(q).join(", ")}]`, `[${(secret.startsWith("GH_TOKEN") ? [secret] : [...env, secret]).map(q).join(", ")}]`);
    declined(r, /credential/u);
  }
});

test("foreground probe rejects unbound, terminal, redirected or malformed writes", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  const text = "private probe diagnostic\n", valid = write(2, text, "socket:[8803]");
  const rows = [
    valid.replace("2<socket:[8803]>", "2"),
    valid.replace("socket:[8803]", "/dev/tty"),
    valid.replace("socket:[8803]", "/dev/pts/9"),
    valid.replace("socket:[8803]", "/tmp/unverified-diagnostic"),
    valid.replace("2<", "3<"),
    valid.replace(q(text), q(text.slice(0, 3))),
    valid.replace(/= [0-9]+$/u, "= 500"),
    valid.replace(/= [0-9]+$/u, "= -2"),
    valid.replace(/= [0-9]+$/u, "= -1 EBADF (Bad file descriptor)"),
    `writev(2<socket:[8803]>, [{iov_base=${q(text)}, iov_len=400}], 1) = 4`,
    `writev(2<socket:[8803]>, [{iov_base=${q(text)}, iov_len=${Buffer.byteLength(text)}}], 2) = 4`,
  ];
  for (const row of rows) {
    const r = fixture(t); r.scope = true; insert(r, 4002, "1.0000115 " + row);
    declined(r, /foreground probe write/u);
  }
  const changed = fixture(t); changed.scope = true;
  insert(changed, 4002, "1.0000115 " + valid);
  insert(changed, 4002, "1.0000116 " + valid.replace("8803", "8804"));
  declined(changed, /destination changed/u);
});

test("foreground probe keeps complete stdout and stderr pipe diagnostics private", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  for (const sink of ["pipe:[8803]", "socket:[8803]"]) {
    const r = fixture(t); r.scope = true;
    const text = "private foreground diagnostic\n";
    insert(r, 4002, "1.0000115 " + write(2, text, sink));
    insert(r, 4002, `1.0000116 writev(2<${sink}>, [{iov_base=${q("done")}, iov_len=4}], 1) = 4`);
    const result = probe(r); assert.equal(result.accepted, true, result.error);
    assert.equal(result.value.installedChainPreNativeOutputBytes, 0);
    assert.ok(!JSON.stringify(result).includes(text));
    assert.ok(readFileSync(r.prefix + "-scoped.4002", "utf8").includes(q(text)), "private trace retains the diagnostic");
  }
});

test("unexpected shell-family exec remains failed with bounded private-safe role diagnostics", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  const cases = [
    { parent: 4000, born: "2.000015", stamp: "2.000016", path: "/usr/bin/git", args: ["git", provider], kind: "git", native: 0 },
    { parent: 4001, born: "1.000023", stamp: "1.000024", path: "/usr/local/bin/cat", args: ["cat"], kind: "cat", native: 1 },
    { parent: 4001, born: "1.000023", stamp: "1.000024", path: "/usr/bin/cat", args: ["cat", provider], kind: "cat", native: 1 },
    { parent: 4004, born: "1.000023", stamp: "1.000024", path: "/private/prefix/bin/git", args: ["git", "rev-parse", provider], kind: "git", native: 1 },
    { parent: 4001, born: "1.000023", stamp: "1.000024", path: "/private/" + provider, args: [provider], kind: "other", native: 1 },
  ];
  for (const sample of cases) {
    const r = fixture(t); r.scope = true;
    insert(r, sample.parent, sample.born + " clone(child_stack=NULL, flags=SIGCHLD) = 14 /* 4005 in strace's PID NS */");
    writeFileSync(r.prefix + ".4005", sample.stamp + " " + exec(sample.path, sample.args) + "\n");
    const result = probe(r);
    assert.equal(result.accepted, false); assert.equal(result.errorType, "ProofError");
    assert.match(result.error, /native fallback shell family executed an unexpected program/u);
    const d = result.nativeDiagnostic;
    assert.equal(d.qualification, false); assert.equal(d.compact, false); assert.equal(d.modelVisible, false);
    assert.deepEqual(d.classes, { [sample.kind]: 1 }); assert.equal(d.nativeFamilyExecs, sample.native);
    assert.equal(d.status, "observed"); assert.equal(d.successfulUnexpectedExecs, 1);
    assert.equal(d.executions[0].pathSHA256, hash(sample.path));
    assert.equal(d.executions[0].argumentCount, sample.args.length);
    assert.equal(d.executions[0].sharesNativeCloneThreadGroup, false);
    assert.ok(!result.error.includes(sample.path), "private executable path must not leave the trace");
    assert.ok(result.error.length < 512, "diagnosis must remain bounded");
  }
});

test("unexpected helper diagnosis separates clone groups, pipe endpoints, exits and private control matches", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  const r = fixture(t), helper = join(r.native, "..", "private", "brew"), payload = "#!/bin/sh\n# " + provider + "\n";
  mkdirSync(join(helper, "..")); writeFileSync(helper, payload); chmodSync(helper, 0o755);
  const args = [helper, "--prefix"], launch = exec(helper, args, [...env, "GH_PAGER=cat", "CI=true"]);
  insert(r, 4004, "1.000023 clone3({flags=CLONE_VM|CLONE_VFORK, exit_signal=SIGCHLD}, 88) = 14 /* 4005 in strace's PID NS */");
  writeFileSync(r.prefix + ".4005", ["1.000024 " + launch,
    "1.000025 " + write(1, provider, "pipe:[9901]"), "1.000026 " + write(2, github, "pipe:[9902]"),
    "1.000030 exit_group(0) = ?"].join("\n") + "\n");
  insert(r, 4004, `1.000027 read(8<pipe:[9901]>, ${q(provider)}, 1024) = ${provider.length}`);
  r.control_prefixes = {};
  for (const phase of ["before_pipe", "before_redirect", "after_pipe", "after_redirect"]) {
    const control = r.prefix + "-" + phase;
    r.control_prefixes[phase] = control;
    // Ordinary controls only traced execve; argv identity does not prove control IO or ancestry.
    writeFileSync(control + ".9000", "1.000001 " + launch.replace(/\], \[[^]*\]\) = 0$/u, "], 0x1 /* env */) = 0") + "\n");
  }
  const result = probe(r); assert.equal(result.accepted, false);
  const d = result.nativeDiagnostic, item = d.executions[0];
  assert.equal(item.basenameClass, "brew"); assert.deepEqual(item.argumentClasses, ["--prefix"]);
  assert.equal(item.file.status, "observed"); assert.equal(item.file.sha256, hash(payload));
  assert.equal(item.file.kind, "script"); assert.equal(item.file.interpreterClass, "sh");
  assert.equal(item.environment.ciNonempty, true); assert.equal(item.environment.ghPagerIsCat, true);
  assert.equal(item.cloneThreadGroupLeaderPid, 4005); assert.equal(item.nativeFamily, true);
  const born = d.lineage.find((entry: Request) => entry.pid === 4005).birth;
  assert.equal(born.cloneCallerPid, 4004); assert.equal(born.operation, "clone3");
  assert.equal(born.afterNativeExecNs, 6000);
  assert.deepEqual(born.flags, ["CLONE_VM", "CLONE_VFORK"]);
  const groups = d.lifecycleAndIo.groups;
  const native = groups.find((group: Request) => group.cloneThreadGroupLeaderPid === 4001);
  const helperGroup = groups.find((group: Request) => group.cloneThreadGroupLeaderPid === 4005);
  assert.equal(native.zeroExitGroupCalls, 1); assert.equal(helperGroup.zeroExitGroupCalls, 1);
  const written = helperGroup.io.find((row: Request) => row.fd === 1);
  const read = native.io.find((row: Request) => row.fd === 8);
  assert.equal(written.sinkClass, "pipe"); assert.equal(written.sinkSHA256, read.sinkSHA256);
  assert.deepEqual(written.pids, [4005]); assert.deepEqual(read.pids, [4004]);
  assert.equal(written.returnedBytes, provider.length);
  for (const match of Object.values(item.ordinaryControlMatches) as Request[]) {
    assert.equal(match.status, "observed"); assert.equal(match.exactLaunchMatches, 1);
  }
  const publicJson = JSON.stringify(d);
  for (const privateText of [helper, payload, "pipe:[9901]", "CI=true", "GH_PAGER=cat"]) assert.ok(!publicJson.includes(privateText));
  assert.ok(Buffer.byteLength(publicJson) < 128 * 1024);
});

test("unavailable fingerprints, control traces and environment do not erase independent rejected-exec facts", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  const r = fixture(t), helper = "/private/" + provider + "/missing-executable";
  insert(r, 4004, "1.000023 clone(child_stack=NULL, flags=CLONE_VM|CLONE_THREAD) = 14 /* 4005 in strace's PID NS */");
  const launch = exec(helper, [helper, "--config=" + github]).replace(/\], \[[^]*\]\) = 0$/u, "], 0x1 /* env */) = 0");
  writeFileSync(r.prefix + ".4005", ["1.000024 " + launch,
    "1.000025 " + write(1, provider).replace("1</dev/pts/9>", "1"),
    "1.000026 " + write(2, github, "/private/" + provider).replace(/= [0-9]+$/u, "= ?"),
    "1.000030 exit_group(1) = ?", "1.000031 +++ exited with 0 +++"].join("\n") + "\n");
  r.control_prefixes = { before_pipe: r.prefix + "-missing", before_redirect: r.prefix + "-malformed" };
  writeFileSync(r.control_prefixes.before_redirect + ".9000", "unfinished private " + provider);
  const result = probe(r); assert.equal(result.accepted, false);
  const d = result.nativeDiagnostic, item = d.executions[0];
  assert.equal(d.status, "observed"); assert.equal(item.file.status, "unavailable");
  assert.equal(item.environment.status, "unavailable"); assert.equal(item.pathSHA256, hash(helper));
  assert.equal(item.sharesNativeCloneThreadGroup, true); assert.equal(item.execFromNonleaderCloneThread, true);
  assert.equal(item.ordinaryControlMatches.before_pipe.status, "unavailable");
  assert.equal(item.ordinaryControlMatches.before_pipe.reason, "no_trace_files");
  assert.equal(item.ordinaryControlMatches.before_redirect.status, "unavailable");
  assert.equal(item.ordinaryControlMatches.before_redirect.reason, "trace_decode_rejected");
  assert.equal(item.ordinaryControlMatches.after_pipe.status, "not_supplied");
  const group = d.lifecycleAndIo.groups.find((entry: Request) => entry.cloneThreadGroupLeaderPid === 4001);
  assert.equal(group.zeroExitGroupCalls, 1); assert.equal(group.nonzeroExitGroupCalls, 1);
  assert.ok(group.exitRecords.some((row: Request) => row.pid === 4005 && row.kind === "exit_marker" && row.code === 0));
  assert.ok(group.io.some((row: Request) => row.sinkClass === "unattributed"));
  assert.ok(group.io.some((row: Request) => row.unparsedReturns === 1));
});

test("diagnostic IO bound retains late stdout and separates control file bounds from decoder failures", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  const r = fixture(t);
  insert(r, 4001, "1.000023 clone(child_stack=NULL, flags=SIGCHLD) = 14 /* 4005 in strace's PID NS */");
  writeFileSync(r.prefix + ".4005", "1.000024 " + exec("/private/" + provider, ["private"]) + "\n");
  for (let fd = 10; fd < 310; fd++) insert(r, 4004, `1.000025 read(${fd}<pipe:[${5000 + fd}]>, "", 10) = 0`);
  insert(r, 4004, "1.000026 " + write(1, "late bounded stdout", "/dev/pts/21"));
  r.control_prefixes = { before_pipe: r.prefix + "-bound" };
  for (let file = 0; file < 129; file++) writeFileSync(r.control_prefixes.before_pipe + "." + (9000 + file), "");
  const result = probe(r); assert.equal(result.accepted, false);
  const d = result.nativeDiagnostic, control = d.executions[0].ordinaryControlMatches.before_pipe;
  assert.equal(control.reason, "file_count_bound"); assert.equal(control.traceFiles, 129);
  const group = d.lifecycleAndIo.groups.find((entry: Request) => entry.cloneThreadGroupLeaderPid === 4001);
  assert.ok(group.omittedIoRecords > 0);
  assert.ok(group.io.some((row: Request) => row.fd === 1 && row.sinkSHA256 === hash("/dev/pts/21")));
});

test("diagnosis bounds large process families without hiding rejection or concatenating argv identities", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  const r = fixture(t);
  for (let index = 0; index < 80; index++) {
    const pid = 4100 + index, helper = "/private/" + provider + "/helper";
    insert(r, 4001, `1.000023 clone(child_stack=NULL, flags=SIGCHLD) = ${100 + index} /* ${pid} in strace's PID NS */`);
    const args = index % 2 ? [helper, "a", "bc"] : [helper, "ab", "c"];
    const rows = ["1.000024 " + exec(helper, args),
      ...Array.from({ length: 30 }, (_, fd) => "1.000025 " + write(fd, provider, `pipe:[${10000 + index * 30 + fd}]`)),
      "1.000030 exit_group(0) = ?"];
    writeFileSync(r.prefix + "." + pid, rows.join("\n") + "\n");
  }
  const result = probe(r); assert.equal(result.accepted, false);
  const d = result.nativeDiagnostic;
  assert.equal(d.status, "observed"); assert.equal(d.successfulUnexpectedExecs, 80);
  assert.equal(d.executions.length, 8); assert.equal(d.omittedExecutions, 72);
  assert.equal(new Set(d.executions.map((item: Request) => item.argvSHA256)).size, 2);
  assert.ok(d.omittedLineageNodes > 0); assert.ok(d.lifecycleAndIo.omittedGroups > 0);
  assert.ok(d.lifecycleAndIo.groups.some((group: Request) => group.omittedIoRecords > 0));
  assert.equal(d.qualification, false); assert.ok(Buffer.byteLength(JSON.stringify(d)) < 128 * 1024);
});
