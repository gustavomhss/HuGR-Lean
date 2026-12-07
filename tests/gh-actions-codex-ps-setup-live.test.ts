import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";

// Real pinned-runtime preflight only; no model, credentials or synthetic trace.
const bridge = String.raw`
import json, os, re, shutil, subprocess, sys, tempfile
from pathlib import Path
sys.path.insert(0, str(Path.cwd() / "scripts"))
from docker_ps_trace import events, executable
from gh_actions_codex_proof import ProofError, check, clone_pid_mapping
from gh_actions_codex_ps_setup import PS_SETUP_SYSCALLS, foreground_pipe_setup_proof

request = json.load(sys.stdin)
node = str(Path(request["node"]).resolve())
result = {"status": "failed", "rawPublished": False}
private = None
try:
    with tempfile.TemporaryDirectory(prefix="lean-native-ps-preflight-") as folder:
        private = Path(folder)
        private.chmod(0o700)
        env = {"PATH": str(Path(node).parent) + ":/usr/bin:/bin", "HOME": folder, "TMPDIR": folder,
               "LC_ALL": "C", "LANG": "C", "TZ": "UTC"}
        check(not any(key in env for key in ("GH_TOKEN", "GITHUB_TOKEN", "OPENROUTER_API_KEY", "OPENAI_API_KEY")),
              "native ps preflight environment contains credentials")
        version = subprocess.run([node, "--version"], env=env, cwd=folder, capture_output=True, timeout=10)
        tracer = shutil.which("strace", path=env["PATH"])
        if version.returncode != 0 or version.stdout.strip() != b"v22.17.1":
            result.update(status="unavailable", reason="pinned_node_22_17_1_unavailable")
        elif not tracer or not Path("/bin/ps").is_file() or sys.platform != "linux":
            result.update(status="unavailable", reason="linux_strace_or_ps_unavailable")
        else:
            script = r'''
const { spawnSync } = require("node:child_process");
const child = spawnSync("/bin/ps", ["-o", "pgid=,tpgid=,stat=", "-p", String(process.pid)], {
  encoding: "utf8", env: process.env, timeout: 10000,
});
if (child.error || child.status !== 0 || child.signal || !child.stdout || child.stderr) process.exit(17);
process.stdout.write(JSON.stringify({ node: process.version, uv: process.versions.uv,
  pid: process.pid, psStatus: child.status, stdoutBytes: Buffer.byteLength(child.stdout) }));
'''
            prefix = private / "native-ps.trace"
            syscalls = tuple(dict.fromkeys(("execve", "read", "write", "writev", "clone", "clone3", "exit", "exit_group") + PS_SETUP_SYSCALLS))
            traced = subprocess.run([tracer, "--kill-on-exit", "-qq", "-ff", "-ttt", "-y", "-v", "-xx", "-s", "1048576",
                "-e", "trace=" + ",".join(syscalls), "-o", str(prefix), node, "-e", script],
                env=env, cwd=folder, capture_output=True, timeout=30)
            unavailable = traced.returncode != 0 and any(token in traced.stderr for token in (
                b"ptrace(PTRACE_TRACEME", b"PTRACE_TRACEME: Operation not permitted", b"ptrace: Operation not permitted"))
            if unavailable:
                result.update(status="unavailable", reason="ptrace_unavailable")
            else:
                check(traced.returncode == 0 and not traced.stderr, "real native ps trace or command failed")
                summary = json.loads(traced.stdout)
                check(isinstance(summary, dict) and summary.get("node") == "v22.17.1" and summary.get("uv") == "1.51.0" and
                      type(summary.get("pid")) is int and summary.get("psStatus") == 0 and
                      type(summary.get("stdoutBytes")) is int and 0 < summary["stdoutBytes"] <= 4096,
                      "real native ps runtime or completion differs")
                files = list(private.glob(prefix.name + ".[0-9]*"))
                total = sum(path.stat().st_size for path in files)
                check(0 < len(files) <= 128 and total <= 64 * 1024**2, "real native ps trace exceeds private bounds")
                observed = events(prefix)
                launched = [(row, executable(row)) for row in observed]
                launched = [(row, command) for row, command in launched if command is not None]
                nodes = [row for row, command in launched if command == (os.fsencode(node), [os.fsencode(node), b"-e", script.encode()])]
                check(len(nodes) == 1 and nodes[0]["pid"] == summary["pid"], "real native Node exec is not uniquely bound")
                collector = nodes[0]
                argv = [b"/bin/ps", b"-o", b"pgid=,tpgid=,stat=", b"-p", str(collector["pid"]).encode()]
                probes = [row for row, command in launched if command == (b"/bin/ps", argv)]
                check(len(probes) == 1 and len(launched) == 2, "real native ps exec is absent, repeated or substituted")
                ps = probes[0]
                births = [row for row in observed if (edge := clone_pid_mapping(row["body"])) is not None and edge[1] == ps["pid"]]
                check(len(births) == 1, "real native ps birth is not uniquely observed")
                writes, setup = foreground_pipe_setup_proof(observed, ps, births[0], collector)
                check(len(writes) == 1 and setup.get("preExecWrites") == 1 and setup.get("sourceProtocolObserved") is True and
                      setup.get("pipe2CloseOnExec") is True and setup.get("closeOnExecPreservedUntilPsExec") is True and
                      setup.get("sourceSentinelMatchedPrivately") is True and setup.get("parentHandshakeClaimed") is False,
                      "real native ps did not expose the complete pinned pipe setup")
                exits = [row for row in observed if row["pid"] == ps["pid"] and row["time"] > ps["time"] and
                         re.fullmatch(r"exit_group\(0\)\s+= \?", row["body"])]
                check(len(exits) == 1, "real native ps successful exit is not uniquely observed")
                result.update(status="observed", nodeVersion=summary["node"], libuvVersion=summary["uv"],
                    nodeExecutions=1, psExecutions=1, psExitCode=0, traceFiles=len(files), traceBytes=total,
                    sourceProtocolObserved=True, preExecWrites=1, pipe2CloseOnExec=True,
                    closeOnExecPreservedUntilPsExec=True, sourceSentinelMatchedPrivately=True,
                    parentHandshakeClaimed=False)
except ProofError as error:
    result.update(status="failed", reason=str(error))
except subprocess.TimeoutExpired:
    result.update(status="failed", reason="private_native_ps_preflight_timed_out")
except Exception:
    result.update(status="failed", reason="private_native_ps_preflight_failed")
result["privateTraceCleaned"] = private is not None and not private.exists()
print(json.dumps(result))
`;

test("real Node 22.17.1 spawnSync ps exposes the privately verified libuv child pipe seed", t => {
  const required = process.env.LEAN_REQUIRE_NATIVE_PS_SETUP === "1";
  const run = spawnSync("python3", ["-B", "-c", bridge], {
    input: JSON.stringify({ node: process.execPath }), encoding: "utf8", timeout: 45000, maxBuffer: 1024 * 1024,
    env: { PATH: process.env.PATH ?? "/usr/bin:/bin", PYTHONDONTWRITEBYTECODE: "1" },
  });
  assert.ifError(run.error);
  assert.equal(run.status, 0, "private native ps bridge failed");
  assert.equal(run.stderr, "", "private native ps data reached stderr");
  const result = JSON.parse(run.stdout);
  assert.equal(result.rawPublished, false);
  assert.equal(result.privateTraceCleaned, true);
  if (result.status === "unavailable" && !required) {
    t.skip(result.reason);
    return;
  }
  assert.equal(result.status, "observed", result.reason ?? "real native ps setup was not observed");
  assert.equal(result.nodeVersion, "v22.17.1");
  assert.equal(result.libuvVersion, "1.51.0");
  assert.equal(result.nodeExecutions, 1);
  assert.equal(result.psExecutions, 1);
  assert.equal(result.psExitCode, 0);
  assert.equal(result.preExecWrites, 1);
  assert.equal(result.sourceProtocolObserved, true);
  assert.equal(result.pipe2CloseOnExec, true);
  assert.equal(result.closeOnExecPreservedUntilPsExec, true);
  assert.equal(result.sourceSentinelMatchedPrivately, true);
  assert.equal(result.parentHandshakeClaimed, false);
  assert.ok(result.traceFiles > 0 && result.traceFiles <= 128);
  assert.ok(result.traceBytes > 0 && result.traceBytes <= 64 * 1024 ** 2);
});
