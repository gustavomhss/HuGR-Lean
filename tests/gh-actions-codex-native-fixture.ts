import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Controlled trace fixtures test the proof, not native harness coverage.
export type Request = Record<string, any>;
export const argv = ["run", "view", "46908238911", "--log", "--attempt", "1", "--repo", "jqlang/jq"];
export const provider = "synthetic-provider-secret", github = "synthetic-github-read-secret";
export const env = ["PATH=/usr/bin:/bin", "GH_TOKEN=" + github];
export const dispatch = 'synthetic installed dash dispatcher "$@"';
export const execScript = 'synthetic installed native Bash exec "$@"';
export const original = "first original job\tUNKNOWN STEP\tline one\nsecond original job\tUNKNOWN STEP\tline two\n";
export const first = original.slice(0, original.indexOf("second")), second = original.slice(first.length);
export const q = (text: string) => '"' + [...Buffer.from(text)].map(byte => "\\x" + byte.toString(16).padStart(2, "0")).join("") + '"';
export const exec = (path: string, args: string[], entries = env) => `execve(${q(path)}, [${args.map(q).join(", ")}], [${entries.map(q).join(", ")}]) = 0`;
export const write = (fd: number, text: string, sink = "/dev/pts/9") => `write(${fd}<${sink}>, ${q(text)}, ${Buffer.byteLength(text)}) = ${Buffer.byteLength(text)}`;
export const hash = (text: string) => createHash("sha256").update(text).digest("hex");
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
        provider_credential=r["provider"], github_credential=r["github"], control_prefixes=r.get("control_prefixes"),
        infocmp_binary=r.get("infocmp_binary"), expected_infocmp_sha256=r.get("infocmp_sha256"))
    print(json.dumps({"accepted": True, "value": value, "scope": scope}))
except Exception as error:
    print(json.dumps({"accepted": False, "errorType": type(error).__name__,
        "nativeDiagnostic": getattr(error, "nativeDiagnostic", None),
        "error": str(error) if isinstance(error, ProofError) else "private decoder rejected evidence"}))
`;

export function probe(r: Request): Request {
  const child = spawnSync(process.platform === "win32" ? "python" : "python3", ["-B", "-c", bridge], {
    input: JSON.stringify(r), encoding: "utf8", timeout: 10000,
  });
  assert.ifError(child.error); assert.equal(child.status, 0, child.stderr); assert.equal(child.stderr, "");
  for (const secret of [provider, github, original, first, second, execScript]) {
    assert.ok(!child.stdout.includes(secret), "private bytes or installed programs escaped the proof");
  }
  return JSON.parse(child.stdout) as Request;
}

export function fixture(t: { after(fn: () => void): void }): Request {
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

export function replace(r: Request, pid: number, before: string | RegExp, after: string): void {
  const file = r.prefix + "." + pid, original = readFileSync(file, "utf8"), changed = original.replace(before, after);
  assert.notEqual(changed, original, "the negative fixture must change its intended evidence"); writeFileSync(file, changed);
}
export function insert(r: Request, pid: number, row: string): void {
  const file = r.prefix + "." + pid;
  writeFileSync(file, (readFileSync(file, "utf8").trimEnd() + "\n" + row).split("\n").sort().join("\n") + "\n");
}
export function declined(r: Request, reason?: RegExp): void {
  const result = probe(r); assert.equal(result.accepted, false, "counterfeit native boundary proof was accepted");
  assert.equal(result.errorType, "ProofError"); if (reason) assert.match(result.error, reason);
}

