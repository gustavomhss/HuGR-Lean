import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";

type Item = Record<string, any>;
const canary = "private-terminal-topology-canary";
const marker = "LEAN_CODEX_TERMINAL_TOPOLOGY_V1 ";
const identity = 1783456901;
const bridge = String.raw`
import copy, importlib.util, json, os, sys, tempfile
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0, str(Path.cwd() / "scripts"))
spec = importlib.util.spec_from_file_location("topology", Path("scripts/gh-actions-codex-terminal-topology.py"))
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
r = json.load(sys.stdin)
before = copy.deepcopy(r)
if r["kind"] == "environment":
    with patch.dict(os.environ, {"OPENROUTER_API_KEY": r["canary"], "GH_TOKEN": r["canary"],
                                "UNKNOWN_PRIVATE_VALUE": r["canary"]}):
        env = module.private_environment()
    result = {"credentialsPresent": any(r["canary"] in value for value in env.values()),
              "pathPreserved": env.get("PATH") == os.environ.get("PATH"),
              "homePreserved": env.get("HOME") == os.environ.get("HOME"),
              "codexHomePreserved": env.get("CODEX_HOME") == os.environ.get("CODEX_HOME")}
elif r["kind"] == "changed_home":
    with patch.dict(os.environ, {"CODEX_HOME": str(Path.cwd() / r["canary"])}):
        try:
            module.private_environment()
            result = {"rejected": False}
        except module.TopologyError as error:
            result = {"rejected": True, "error": str(error)}
elif r["kind"] == "main_failure":
    with tempfile.TemporaryDirectory(prefix="lean-topology-unit-") as temporary:
        area = Path(temporary)
        binary, output = area / r["canary"], area / "receipt.json"
        binary.write_text(r["canary"])
        status = module.main(["--codex-bin", str(binary), "--output", str(output)])
        result = {"exitCode": status, "receipt": json.loads(output.read_text())}
elif r["kind"] == "kernel_fixture":
    import subprocess
    from gh_actions_session_terminal import SessionTerminal
    # A kernel-only fixture checks the probe grammar and the distinction. It
    # does not pretend this Python detach is a Codex or unified_exec invocation.
    inner = module.PROBE + '\nsnapshot("inside_sandbox")\n'
    detached = 'import subprocess, sys\nsubprocess.run([sys.executable,"-B","-c",' + repr(inner) + '],check=True)\n'
    driver = module.PROBE + '\nsnapshot("before_sandbox")\nimport subprocess\nsubprocess.run([sys.executable,"-B","-c",' + repr(detached) + '],start_new_session=True,check=True)\n'
    with tempfile.TemporaryDirectory(prefix="lean-topology-kernel-") as temporary:
        env = module.private_environment()
        with SessionTerminal(sys.executable, ["-B", "-c", driver], env) as terminal:
            data, status = terminal.finish(timeout=10)
        result = {**module.base_receipt(), **module.topology_from_output(data, status), "codexBinaryExecuted": False}
else:
    data = bytes.fromhex(r["hex"]) if "hex" in r else r["text"].encode()
    try:
        result = {"accepted": True, "receipt": {**module.base_receipt(), **module.topology_from_output(data, r.get("exitCode", 0))}}
    except module.TopologyError as error:
        result = {"accepted": False, "error": str(error), "qualification": False}
assert r == before, "topology analysis changed private input"
print(json.dumps(result))
`;

function probe(request: Item): Item {
  const child = spawnSync(process.platform === "win32" ? "python" : "python3", ["-B", "-c", bridge], {
    input: JSON.stringify(request), encoding: "utf8", timeout: 15000, maxBuffer: 1024 * 1024,
  });
  assert.ifError(child.error); assert.equal(child.status, 0, child.stderr); assert.equal(child.stderr, "");
  assert.ok(!child.stdout.includes(canary), "private output or caller environment escaped");
  assert.ok(!child.stdout.includes(String(identity)), "private process/descriptor identity escaped");
  assert.ok(Buffer.byteLength(child.stdout) < 4096);
  return JSON.parse(child.stdout);
}

function records(): Item[] {
  const descriptors = Array.from({ length: 3 }, () => [identity, identity + 1, identity + 2]);
  return [{ role: "before_sandbox", tty: [true, true, true], descriptors, dimensions: [37, 240],
    proc: { pid: identity, pgid: identity, sid: identity, ttyNumber: 34816, tpgid: identity },
    foreground: Array.from({ length: 3 }, () => ({ value: identity, errno: null })), devTty: { opened: true, errno: null } },
  { role: "inside_sandbox", tty: [true, true, true], descriptors: structuredClone(descriptors), dimensions: [37, 240],
    proc: { pid: identity + 10, pgid: 1, sid: 1, ttyNumber: 0, tpgid: -1 },
    foreground: Array.from({ length: 3 }, () => ({ value: null, errno: 25 })), devTty: { opened: false, errno: 6 } }];
}
const captured = (rows: Item[]) => canary + " private shell banner\n" + rows.map(row => marker + JSON.stringify(row) + "\n").join("") + "exit\n";
const analyze = (rows: Item[]) => probe({ kind: "analyze", text: captured(rows) });

test("topology observations retain the same inherited PTY but never qualify unified_exec or a model", () => {
  const result = analyze(records()); assert.equal(result.accepted, true);
  const p = result.receipt;
  assert.equal(p.status, "observed_default_sandbox_detachment"); assert.equal(p.qualification, false);
  assert.equal(p.unifiedExecExercised, false); assert.equal(p.modelCalled, false); assert.equal(p.githubCalled, false);
  assert.equal(p.rawOutputUploaded, false); assert.equal(p.privateIdentitiesUploaded, false);
  assert.equal(p.sameInheritedTerminal, true); assert.equal(p.dimensionsPreserved, true);
  assert.equal(p.before.controllingTerminalPresent, true); assert.equal(p.before.processGroupIsForeground, true);
  assert.equal(p.inside.controllingTerminalPresent, false); assert.equal(p.inside.processGroupIsForeground, false);
  assert.equal(p.inside.sessionLeader, false); assert.equal(p.inside.tcgetpgrpError, "ENOTTY");
  assert.equal(p.inside.devTtyError, "ENXIO"); assert.equal(p.probeRecords, 2); assert.equal(p.sandboxCLIExitCode, 0);
  assert.equal(probe({ kind: "analyze", text: captured(records()).replaceAll("\n", "\r\n") }).accepted, true);
});

test("TTY appearances cannot replace the outer controlling-terminal control or the inside detachment", () => {
  const mutations: ((r: Item[]) => void)[] = [
    r => { r[0]!.proc.ttyNumber = 0; }, r => { r[0]!.proc.tpgid = -1; },
    r => { r[0]!.foreground[1] = { value: null, errno: 25 }; }, r => { r[0]!.devTty = { opened: false, errno: 6 }; },
    r => { r[1]!.proc.ttyNumber = 34816; }, r => { r[1]!.proc.tpgid = 1; },
    r => { r[1]!.proc.pid = 1; }, r => { r[1]!.foreground[0] = { value: 1, errno: null }; },
    r => { r[1]!.foreground[0].errno = 1; }, r => { r[1]!.devTty.errno = 13; },
    r => { r[1]!.devTty = { opened: true, errno: null }; },
  ];
  for (const mutate of mutations) { const r = records(); mutate(r); assert.equal(analyze(r).accepted, false); }
});

test("swapped terminal descriptors, missing dimensions and contradictory facts fail closed", () => {
  const mutations: ((r: Item[]) => void)[] = [
    r => { r[1]!.descriptors[2][1]++; }, r => { r[1]!.descriptors.forEach((fd: number[]) => { fd[1]!++; }); },
    r => { r[1]!.dimensions[0] = 0; }, r => { r[1]!.dimensions[1]++; }, r => { r[1]!.tty[0] = false; },
    r => { r[1]!.tty[1] = 1; }, r => { r[1]!.proc.pgid = true; }, r => { r[1]!.proc.pid = 2 ** 32; },
    r => { r[1]!.foreground[0].value = 1; }, r => { r[0]!.devTty.errno = 6; },
    r => { r[1]![canary] = canary; }, r => { r[1]!.role = canary; },
  ];
  for (const mutate of mutations) { const r = records(); mutate(r); assert.equal(analyze(r).accepted, false); }
});

test("missing, extra, reordered or incomplete protocol frames and failed exits never pass", () => {
  const r = records();
  for (const rows of [[], [r[0]!], [r[1]!], [r[1]!, r[0]!], [...r, r[1]!]]) assert.equal(analyze(rows).accepted, false);
  const texts = [canary, marker + "{" + canary + "\n", captured(r).replace('"role":"inside_sandbox"',
    '"role":"before_sandbox","role":"inside_sandbox"'),
  marker + JSON.stringify(r[0]) + "\n" + marker + JSON.stringify(r[1])];
  for (const text of texts) assert.equal(probe({ kind: "analyze", text }).accepted, false);
  for (const exitCode of [1, -1, null, true]) assert.equal(probe({ kind: "analyze", text: captured(r), exitCode }).accepted, false);
});

test("private capture bounds and invalid UTF8 keep fixed errors without publishing content", () => {
  assert.equal(probe({ kind: "analyze", text: captured(records()) + canary.repeat(10000) }).accepted, false);
  assert.equal(probe({ kind: "analyze", hex: "ff0a" }).accepted, false);
  const text = captured(records()), bytes = Buffer.byteLength(text);
  assert.equal(probe({ kind: "analyze", text: text + " ".repeat(128 * 1024 - bytes) }).accepted, true);
  assert.equal(probe({ kind: "analyze", text: text + " ".repeat(128 * 1024 + 1 - bytes) }).accepted, false);
});

test("probe processes retain runner configuration while the allowlist excludes credentials and unknown values", () => {
  const result = probe({ kind: "environment", canary });
  assert.equal(result.credentialsPresent, false); assert.equal(result.pathPreserved, true);
  assert.equal(result.homePreserved, true); assert.equal(result.codexHomePreserved, true);
  const changed = probe({ kind: "changed_home", canary });
  assert.equal(changed.rejected, true); assert.equal(changed.error, "runner default CODEX_HOME is required");
});

test("an unpinned executable cannot run and still leaves a bounded failed receipt", { skip: process.platform !== "linux" }, () => {
  const result = probe({ kind: "main_failure", canary });
  assert.equal(result.exitCode, 1); assert.equal(result.receipt.status, "failed");
  assert.equal(result.receipt.error, "unqualified Codex binary hash"); assert.equal(result.receipt.qualification, false);
  assert.equal(result.receipt.pinnedBinaryVerifiedBeforeAndAfter, undefined);
});

test("a real kernel-only fixture validates probe framing without claiming Codex execution", { skip: process.platform !== "linux" }, () => {
  const result = probe({ kind: "kernel_fixture" });
  assert.equal(result.status, "observed_default_sandbox_detachment"); assert.equal(result.qualification, false);
  assert.equal(result.codexBinaryExecuted, false); assert.equal(result.unifiedExecExercised, false);
  assert.equal(result.sameInheritedTerminal, true); assert.equal(result.inside.tcgetpgrpError, "ENOTTY");
});
