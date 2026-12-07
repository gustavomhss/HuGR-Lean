import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

// Controlled trace fixtures test the proof, not native harness coverage.
type Request = Record<string, any>;
const argv = ["run", "view", "46908238911", "--log", "--attempt", "1", "--repo", "jqlang/jq"];
const provider = "synthetic-provider-secret", github = "synthetic-github-read-secret";
const env = ["PATH=/usr/bin:/bin", "GH_TOKEN=" + github];
const dispatch = 'synthetic installed dash dispatcher "$@"';
const execScript = 'synthetic installed native Bash exec "$@"';
const original = "first original job\tUNKNOWN STEP\tline one\nsecond original job\tUNKNOWN STEP\tline two\n";
const first = original.slice(0, original.indexOf("second")), second = original.slice(first.length);
const q = (text: string) => '"' + [...Buffer.from(text)].map(byte => "\\x" + byte.toString(16).padStart(2, "0")).join("") + '"';
const exec = (path: string, args: string[], entries = env) => `execve(${q(path)}, [${args.map(q).join(", ")}], [${entries.map(q).join(", ")}]) = 0`;
const write = (fd: number, text: string, sink = "/dev/pts/9") => `write(${fd}<${sink}>, ${q(text)}, ${Buffer.byteLength(text)}) = ${Buffer.byteLength(text)}`;
const hash = (text: string) => createHash("sha256").update(text).digest("hex");
const bridge = String.raw`
import base64, json, sys
from pathlib import Path
sys.path.insert(0, str(Path.cwd() / "scripts"))
from gh_actions_codex_proof import ProofError
from gh_actions_codex_native import native_write_proof, complete_native_scope
r = json.load(sys.stdin)
try:
    prefix = Path(r["prefix"])
    scope = None
    if r.get("scope"):
        target = Path(str(prefix) + "-scoped")
        scope = complete_native_scope(prefix, target, r["native"], r["node"], r["lean"])
        prefix = target
    value = native_write_proof(prefix, *(Path(r[key]) for key in ("native", "node", "lean", "global_root")),
        exec_script=r["exec_script"], expected_shim_sha256=r["shim_sha256"],
        baseline_stdout={key: base64.b64decode(data) for key, data in r["baseline"].items()},
        provider_credential=r["provider"], github_credential=r["github"])
    print(json.dumps({"accepted": True, "value": value, "scope": scope}))
except Exception as error:
    print(json.dumps({"accepted": False, "errorType": type(error).__name__,
        "error": str(error) if isinstance(error, ProofError) else "private decoder rejected evidence"}))
`;

function probe(r: Request): Request {
  const child = spawnSync(process.platform === "win32" ? "python" : "python3", ["-B", "-c", bridge], {
    input: JSON.stringify(r), encoding: "utf8", timeout: 10000,
  });
  assert.ifError(child.error); assert.equal(child.status, 0, child.stderr); assert.equal(child.stderr, "");
  for (const secret of [provider, github, original, first, second, execScript]) {
    assert.ok(!child.stdout.includes(secret), "private bytes or installed programs escaped the proof");
  }
  return JSON.parse(child.stdout) as Request;
}

function fixture(t: { after(fn: () => void): void }): Request {
  const root = mkdtempSync(join(tmpdir(), "lean-codex-native-boundary-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const native = join(root, "gh"), node = join(root, "node"), lean = join(root, "dist", "cli", "index.js");
  const global_root = join(root, "global"), shim = join(global_root, "bin", "gh"), entry = join(lean, "..", "global-run.js");
  for (const path of [native, node, lean, shim, entry]) { mkdirSync(join(path, ".."), { recursive: true }); writeFileSync(path, "fixture"); }
  writeFileSync(shim, `#!/bin/dash\nexec /bin/dash -c '${dispatch}' gh "$@"\n`);
  const prefix = join(root, "trace"), psRow = "      7      -1 Sl\n";
  const fields = Array.from({ length: 49 }, () => 0);
  [fields[0], fields[1], fields[2], fields[3], fields[4], fields[16]] = [1, 7, 1, 0, -1, 6];
  const proc = `7 (node) S ${fields.join(" ")}\n`;
  const traces: [number, string[]][] = [
    [4000, ["1.000001 " + exec("/bin/bash", ["/bin/bash", "-i"]),
      "1.000002 clone(child_stack=NULL, flags=SIGCHLD) = 7 /* 4001 in strace's PID NS */", "2.000020 exit_group(0) = ?"]],
    [4001, ["1.000003 " + exec(shim, ["gh", ...argv]),
      "1.000004 " + exec("/bin/dash", ["/bin/dash", "-c", dispatch, "gh", ...argv]),
      "1.000005 " + exec(node, [node, entry, join(global_root, "enabled"), "gh", native, ...argv]),
      "1.000006 clone(child_stack=NULL, flags=CLONE_VM|CLONE_THREAD) = 8 /* 4003 in strace's PID NS */",
      "1.000008 clone(child_stack=NULL, flags=SIGCHLD) = 12 /* 4002 in strace's PID NS */",
      `1.000012 read(7<socket:[8801]>, ${q(psRow)}, 65536) = ${Buffer.byteLength(psRow)}`,
      "1.000016 " + exec("/bin/bash", ["/bin/bash", "-p", "-c", execScript, "gh", native, ...argv]),
      "1.000017 " + exec(native, ["gh", ...argv]),
      "1.000018 clone(child_stack=NULL, flags=CLONE_VM|CLONE_THREAD) = 13 /* 4004 in strace's PID NS */",
      "1.000019 " + write(1, first), "1.000021 " + write(2, "progress\r"), "2.000010 exit_group(0) = ?"]],
    [4002, ["1.000009 " + exec("/bin/ps", ["/bin/ps", "-o", "pgid=,tpgid=,stat=", "-p", "7"]),
      `1.000010 read(4<${q("/proc/7/stat").slice(1, -1)}>, ${q(proc)}, 4096) = ${Buffer.byteLength(proc)}`,
      "1.000011 " + write(1, psRow, "socket:[8802]"), "1.000013 exit_group(0) = ?"]],
    [4003, ["1.000007 " + write(19, "", "anon_inode:[eventfd]"), "1.000014 exit(0) = ?"]],
    [4004, ["1.000020 " + write(1, second),
      `1.000022 writev(2</dev/pts/9>, [{iov_base=${q("done")}, iov_len=4}, {iov_base=${q("\r")}, iov_len=1}], 2) = 5`,
      "2.000009 exit(0) = ?"]],
  ];
  for (const [pid, rows] of traces) writeFileSync(prefix + "." + pid, rows.join("\n") + "\n");
  return { prefix, native, node, lean, global_root, exec_script: execScript, provider, github, shim_sha256: hash(readFileSync(shim, "utf8")),
    baseline: { pipe: Buffer.from(original).toString("base64"), redirect: Buffer.from(original).toString("base64") } };
}

function replace(r: Request, pid: number, before: string | RegExp, after: string): void {
  const file = r.prefix + "." + pid, original = readFileSync(file, "utf8"), changed = original.replace(before, after);
  assert.notEqual(changed, original, "the negative fixture must change its intended evidence"); writeFileSync(file, changed);
}
function insert(r: Request, pid: number, row: string): void {
  const file = r.prefix + "." + pid;
  writeFileSync(file, (readFileSync(file, "utf8").trimEnd() + "\n" + row).split("\n").sort().join("\n") + "\n");
}
function declined(r: Request, reason?: RegExp): void {
  const result = probe(r); assert.equal(result.accepted, false, "counterfeit native boundary proof was accepted");
  assert.equal(result.errorType, "ProofError"); if (reason) assert.match(result.error, reason);
}

test("complete native PIDNS family proves accepted buffers, exact argv and separate control equality only", t => {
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

test("native boundary rejects missing, bare, duplicate and foreign PID namespace edges", t => {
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

test("foreground rejection must come from complete matching ps and proc observations", t => {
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

test("every installed intermediary, argv and in-place identity is mandatory", t => {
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

test("the generated shim retains the trusted pre-harness identity even if trace and file are changed together", t => {
  const r = fixture(t), changed = dispatch + "; altered";
  replace(r, 4001, q(dispatch), q(changed));
  writeFileSync(join(r.global_root, "bin", "gh"), `#!/bin/dash\nexec /bin/dash -c '${changed}' gh "$@"\n`);
  declined(r, /changed after trusted activation/u);
});

test("complete scope preserves pre-exec runtime thread writes and cannot hide extra Lean bytes", t => {
  for (const [pid, stamp] of [[4001, "1.000015"], [4003, "1.0000075"]] as const) {
    const r = fixture(t); r.scope = true; insert(r, pid, stamp + " " + write(1, "extra Lean bytes\n"));
    declined(r, /emitted bytes before native exec/u);
  }
});

test("scope preserves and rejects orphan or concurrent writers at the same terminal sink", t => {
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

test("native writes cannot be silently filtered for a missing, aliased or different terminal descriptor", t => {
  const mutations: ((r: Request) => void)[] = [
    r => replace(r, 4004, "1</dev/pts/9>", "1<pipe:[90]>"),
    r => replace(r, 4004, "1</dev/pts/9>", "1"),
    r => replace(r, 4004, "1</dev/pts/9>", "3</dev/pts/9>"),
    r => replace(r, 4004, "1</dev/pts/9>", "1</dev/pts/10>"),
    r => replace(r, 4001, "2</dev/pts/9>", "2<socket:[9]>"),
  ];
  for (const mutate of mutations) { const r = fixture(t); mutate(r); declined(r); }
});

test("native truncated buffers, malformed vectors and impossible write returns fail closed", t => {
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

test("valid partial and interrupted writes contribute only accepted bytes", t => {
  const r = fixture(t), prefix = second.slice(0, 6), tail = second.slice(6);
  replace(r, 4004, "1.000020 " + write(1, second),
    `1.000020 write(1</dev/pts/9>, ${q(second)}, ${Buffer.byteLength(second)}) = ${Buffer.byteLength(prefix)}\n` +
    "1.0000201 " + write(1, tail));
  insert(r, 4004, `1.0000195 write(1</dev/pts/9>, ${q(second)}, ${Buffer.byteLength(second)}) = ? ERESTARTSYS (To be restarted if SA_RESTART is set)`);
  const p = probe(r); assert.equal(p.accepted, true, p.error);
  assert.equal(p.value.stdout.sha256, hash(original)); assert.equal(p.value.interruptedZeroByteWrites, 1);
});

test("native termination and shell lifetime must be complete, successful and unambiguous", t => {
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

test("native stdout is compared byte for byte with BOTH separate invocation controls", t => {
  for (const key of ["pipe", "redirect"]) {
    const r = fixture(t); r.baseline[key] = Buffer.from(original + "different").toString("base64"); declined(r, /separate ordinary controls/u);
  }
});

test("all native tool environments retain credential containment", t => {
  for (const [pid, stamp, path, args] of [[4004, "1.000023", "/bin/cat", ["cat"]]] as const) {
    const r = fixture(t); insert(r, pid, stamp + " " + exec(path, [...args], [...env, "OPENROUTER_API_KEY=" + provider])); declined(r);
  }
  for (const secret of ["OPENROUTER_API_KEY=" + provider, "OTHER=" + provider, "GH_TOKEN=changed"]) {
    const r = fixture(t);
    replace(r, 4002, `[${env.map(q).join(", ")}]`, `[${(secret.startsWith("GH_TOKEN") ? [secret] : [...env, secret]).map(q).join(", ")}]`);
    declined(r, /credential/u);
  }
});

test("foreground probe rejects unbound, terminal, redirected or malformed writes", t => {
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

test("foreground probe keeps complete stdout and stderr pipe diagnostics private", t => {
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

test("unexpected shell-family exec remains failed with bounded private-safe role diagnostics", t => {
  const cases = [
    { parent: 4000, born: "2.000015", stamp: "2.000016", path: "/usr/bin/git", args: ["git", provider], kind: "git", native: 0 },
    { parent: 4001, born: "1.000023", stamp: "1.000024", path: "/usr/bin/cat", args: ["cat"], kind: "cat_no_args", native: 1 },
    { parent: 4001, born: "1.000023", stamp: "1.000024", path: "/usr/bin/cat", args: ["cat", provider], kind: "cat_with_args", native: 1 },
    { parent: 4001, born: "1.000023", stamp: "1.000024", path: "/private/" + provider, args: [provider], kind: "other", native: 1 },
  ];
  for (const sample of cases) {
    const r = fixture(t); r.scope = true;
    insert(r, sample.parent, sample.born + " clone(child_stack=NULL, flags=SIGCHLD) = 14 /* 4005 in strace's PID NS */");
    writeFileSync(r.prefix + ".4005", sample.stamp + " " + exec(sample.path, sample.args) + "\n");
    const result = probe(r);
    assert.equal(result.accepted, false); assert.equal(result.errorType, "ProofError");
    assert.match(result.error, /native fallback shell family executed an unexpected program/u);
    assert.ok(result.error.includes(`classes=${sample.kind}:1`), result.error);
    assert.ok(result.error.includes(`nativeFamily=${sample.native}`), result.error);
    assert.ok(result.error.includes(`afterSoleNativeZeroExitRecord=${sample.native ? 0 : 1}`), result.error);
    assert.ok(!result.error.includes(sample.path), "private executable path must not leave the trace");
    assert.ok(result.error.length < 512, "diagnosis must remain bounded");
  }
});
