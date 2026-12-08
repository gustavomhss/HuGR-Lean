import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, mkdirSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { ModuleKind, ScriptTarget, transpileModule } from "typescript";
import { buildPreservingEntry } from "../src/cli/kubectl-bootstrap.js";
import { nativeBashExec } from "../src/cli/global.js";

const python = process.platform === "win32" ? "python" : "python3";
const provider = "private-provider-canary", github = "private-github-canary";
const argv = ["run", "view", "46908238911", "--log", "--attempt", "1", "--repo", "jqlang/jq"];
const prompt = "Read the unchanged native GitHub command and report its evidence.";
const program = { program: "LEAN_DOCUMENT_LIMIT = 16777216\nclass LeanTerminalDocument; PTY.open\n", execScript: nativeBashExec };
const quoted = (value: string) => '"' + [...Buffer.from(value)].map(byte => "\\x" + byte.toString(16).padStart(2, "0")).join("") + '"';
const environment = ["PATH=/usr/bin:/bin", "GH_TOKEN=" + github];
const exec = (file: string, args: string[], env = environment) =>
  `execve(${quoted(file)}, [${args.map(quoted).join(", ")}], [${env.map(quoted).join(", ")}]) = 0`;
const bridge = String.raw`
import json, sys
from pathlib import Path
sys.dont_write_bytecode = True
sys.path.insert(0, str(Path.cwd() / "scripts"))
import gh_actions_openhands_trace as proof
request = json.load(sys.stdin)
try:
    if request.get("scope"):
        scoped = Path(request["prefix"] + "-scoped")
        scope = proof.scoped_trace(*(Path(request[k]) for k in ("prefix",)), scoped,
            *(Path(request[k]) for k in ("native", "node", "lean")))
        assert Path(str(scoped) + ".500").read_bytes() == Path(request["prefix"] + ".500").read_bytes()
        request["prefix"] = str(scoped)
    if request.get("snapshotOnly"):
        value = proof.installed_shell_expectation(*(Path(request[k]) for k in ("global_root", "node", "lean")))
        result = {"accepted": True, "snapshot": value}
    elif request.get("scopeOnly"):
        result = {"accepted": True}
    else:
        original, value = proof.native_trace_proof(*(Path(request[k]) for k in
            ("prefix", "native", "node", "lean", "global_root")), request["provider"], request["github"],
            Path(request["host"]), Path(request["tmux"]), request["prompt"], request["program"],
            expected_shell=request.get("expectedShell"))
        result = {"accepted": True, "originalBytes": len(original), "value": value}
    if request.get("scope"):
        result["scope"] = scope
except Exception as error:
    result = {"accepted": False, "errorType": type(error).__name__,
              "error": str(error) if isinstance(error, proof.ProofError) else "unexpected private proof failure"}
print(json.dumps(result))
`;
type Fixture = Record<string, any>;

function probe(request: Fixture): Fixture {
  const child = spawnSync(python, ["-c", bridge], { input: JSON.stringify(request), encoding: "utf8", timeout: 30000 });
  assert.ifError(child.error);
  assert.equal(child.status, 0, child.stderr);
  assert.equal(child.stderr, "");
  assert.ok(!child.stdout.includes(provider) && !child.stdout.includes(github) && !child.stdout.includes("\\x"));
  assert.ok(!child.stdout.includes(request.prefix), "trace paths stay private");
  return JSON.parse(child.stdout);
}

function fixture(t: { after(fn: () => void): void }, nodeOverride?: string): Fixture {
  const root = mkdtempSync(join(tmpdir(), "lean-openhands-trace-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const native = join(root, "gh"), node = nodeOverride ?? join(root, "node"), lean = join(root, "dist", "cli", "index.js");
  const global_root = join(root, "global"), shim = join(global_root, "bin", "gh"), entry = join(root, "dist", "cli", "global-run.js");
  const host = join(root, "openhands"), tmux = join(root, "tmux"), prefix = join(root, "trace");
  for (const file of [native, ...(nodeOverride ? [] : [node]), lean, shim, entry, host, tmux]) { mkdirSync(join(file, ".."), { recursive: true }); writeFileSync(file, "fixture"); }
  const shimDispatch = 'remaining=${PATH-/usr/bin:/bin}\n' + `exec '${node}' '${entry}' '${join(global_root, "enabled")}' gh "$target" "$@"\n`;
  writeFileSync(shim, '#!/bin/dash\nexec /bin/dash -c ' + "'" + shimDispatch.replaceAll("'", "'\\''") + "' gh \"$@\"\n");
  const hostArgs = [host, "--headless", "--json", "-t", prompt];
  const tmuxArgs = [tmux, "-Lopenhands", "new-session", "-P", "-F#{session_id}",
    "-sopenhands-pool-None-12345678-1234-4234-8234-123456789abc", "-d", "-c", root, "-x", "1000", "-y", "1000"];
  const brokerArgs = ["/usr/bin/ruby", "--disable=gems", "-e", program.program, "--", "999", "1000", "document",
    "/bin/bash", "", "", "-p", "-c", program.execScript, "gh", native, ...argv];
  const traces: [number, string[]][] = [
    [100, ["1.000001 " + exec(host, hostArgs), "1.000002 fork() = 101", "3.000000 exit_group(0) = ?"]],
    [101, ["1.000003 " + exec(host, hostArgs), "1.000004 clone(child_stack=NULL, flags=CLONE_THREAD) = 102", "2.900000 exit_group(0) = ?"]],
    [102, ["1.000005 vfork() = 200"]],
    [200, ["1.000006 " + exec(tmux, tmuxArgs), "1.000007 fork() = 201", "1.000008 exit_group(0) = ?"]],
    [201, ["1.000009 clone(child_stack=NULL, flags=SIGCHLD) = 300", "2.800000 exit_group(0) = ?"]],
    [300, ["1.000010 " + exec("/bin/bash", ["bash", "-c", "/bin/bash"]), "1.000011 " + exec("/bin/bash", ["/bin/bash"]),
      "1.000012 clone(child_stack=NULL, flags=SIGCHLD) = 400", "2.700000 exit_group(0) = ?"]],
    [400, ["1.000013 " + exec(shim, ["gh", ...argv]), "1.0000135 " + exec("/bin/dash", ["/bin/dash", "-c", shimDispatch, "gh", ...argv]),
      "1.000014 " + exec(node, [node, entry, join(global_root, "enabled"), "gh", native, ...argv]),
      "1.000015 clone(child_stack=NULL, flags=SIGCHLD) = 500", "2.500000 exit_group(0) = ?"]],
    [500, ["1.000016 " + exec("/usr/bin/ruby", brokerArgs), "1.000017 clone(child_stack=NULL, flags=SIGCHLD) = 600",
      `1.000020 read(6</dev/pts/ptmx>, ${quoted("source\n")}, 16384) = 7`,
      "1.000022 read(6</dev/pts/ptmx>, 0x1234, 16384) = -1 EIO (Input/output error)", "2.400000 exit_group(0) = ?"]],
    [600, ["1.0000175 " + exec("/bin/bash", ["/bin/bash", "-p", "-c", program.execScript, "gh", native, ...argv]),
      "1.000018 " + exec(native, ["gh", ...argv]), "1.000021 exit_group(0) = ?"]],
  ];
  for (const [pid, lines] of traces) writeFileSync(prefix + "." + pid, lines.join("\n") + "\n");
  return { prefix, native, node, lean, global_root, host, tmux, prompt, program, provider, github, shim, shimDispatch };
}

function change(request: Fixture, pid: number, before: string | RegExp, after: string): void {
  const file = request.prefix + "." + pid, original = readFileSync(file, "utf8"), altered = original.replace(before, after);
  assert.notEqual(altered, original, "mutation must change its intended input");
  writeFileSync(file, altered);
}

function reject(request: Fixture): void {
  const result = probe(request);
  assert.equal(result.accepted, false);
  assert.equal(result.errorType, "ProofError");
}

function configuredFixture(t: { after(fn: () => void): void }, nativeAlias = false): Fixture {
  const r = fixture(t), shellShim = join(r.global_root, "shell", "bash"), record = join(r.global_root, "shell.json");
  const entry = join(r.lean, "..", "global-run.js"), enabled = join(r.global_root, "enabled");
  let nativeShell = "/bin/bash";
  if (nativeAlias) {
    nativeShell = join(r.global_root, "native", "bash");
    mkdirSync(dirname(nativeShell), { recursive: true });
    symlinkSync("/bin/bash", nativeShell);
  }
  const quote = (value: string) => "'" + value.replaceAll("'", "'\\''") + "'";
  // Generate this fixture with the actual activation function, without activating
  // the user's shell or editing/importing a patched product module.
  const source = readFileSync(new URL("../src/cli/global.ts", import.meta.url), "utf8");
  const declaration = source.slice(source.indexOf("function shim("), source.indexOf("\nasync function exists("));
  const compiled = transpileModule(declaration, { compilerOptions: { target: ScriptTarget.ES2022 } }).outputText;
  const generate = runInNewContext(compiled + "\nshim", {
    process: { execPath: r.node }, entry, quote, nativeBashExec, dirname, join,
    existsSync: (path: string) => path === "/bin/dash",
  }, { timeout: 1000 });
  const shellSource = generate(dirname(shellShim), "bash", nativeShell) as string;
  const encoded = shellSource.slice('#!/bin/dash\nexec /bin/dash -c '.length, -(' ' + quote(nativeShell) + ' "$@"\n').length);
  const shellDispatch = encoded.slice(1, -1).replaceAll("'\\''", "'");
  mkdirSync(dirname(shellShim), { recursive: true });
  writeFileSync(shellShim, shellSource, { mode: 0o700 });
  writeFileSync(record, JSON.stringify({ version: 1, native: nativeShell, program: "bash" }) + "\n", { mode: 0o600 });
  const beforeEnv = [...environment, "SHELL=" + shellShim], afterEnv = [...environment, "SHELL=" + nativeShell];
  const epochs = [
    exec(shellShim, ["bash", "-c", "/bin/bash"], beforeEnv),
    exec("/bin/dash", ["/bin/dash", "-c", shellDispatch, nativeShell, "-c", "/bin/bash"], beforeEnv),
    exec(r.node, [r.node, entry, "--shell-entry", enabled, "bash", nativeShell, "-c", "/bin/bash"], afterEnv),
    exec("/bin/bash", ["/bin/bash", "-p", "-c", program.execScript, nativeShell, nativeShell, "-c", "/bin/bash"], afterEnv),
    exec(nativeShell, [nativeShell, "-c", "/bin/bash"], afterEnv),
    exec("/bin/bash", ["/bin/bash"], afterEnv),
  ];
  const lines = epochs.map((value, index) => (index < 5 ? "1.000010" + index : "1.000011") + " " + value);
  change(r, 300, "1.000010 " + exec("/bin/bash", ["bash", "-c", "/bin/bash"]) + "\n1.000011 " + exec("/bin/bash", ["/bin/bash"]), lines.join("\n"));
  const digest = (path: string) => createHash("sha256").update(readFileSync(path)).digest("hex");
  return Object.assign(r, { shellShim, record, nativeShell, shellDispatch, shellSource, shellEpochs: epochs, shellLines: lines,
    expectedShell: { shellRecordSHA256: digest(record), shellShimSHA256: digest(shellShim) } });
}

const compiledShellSupported = process.platform === "linux" && process.arch === "x64" && existsSync("/usr/bin/cc");

async function preservingFixture(t: { after(fn: () => void): void }): Promise<Fixture> {
  const r = fixture(t, process.execPath);
  const root = dirname(r.global_root), shellShim = join(r.global_root, "shell", "bash");
  const record = join(r.global_root, "shell.json"), nativeShell = "/bin/bash";
  const entry = join(r.lean, "..", "global-run.js");
  mkdirSync(dirname(shellShim), { recursive: true });
  writeFileSync(join(root, "package.json"), '{"type":"module"}');
  writeFileSync(join(r.lean, "..", "global.js"), "export const nativeBashExec = " + JSON.stringify(nativeBashExec) + ";\n");
  const source = readFileSync(new URL("../src/cli/kubectl-bootstrap.ts", import.meta.url), "utf8");
  writeFileSync(join(r.lean, "..", "kubectl-bootstrap.js"), transpileModule(source, {
    compilerOptions: { target: ScriptTarget.ES2022, module: ModuleKind.ESNext },
  }).outputText);
  const pending = join(root, "configured-shell");
  assert.equal(await buildPreservingEntry(pending, dirname(shellShim), "bash", r.node, entry, nativeBashExec, nativeShell), true,
    "hosted Linux must reproduce the actual static preserving entry");
  renameSync(pending, shellShim);
  writeFileSync(record, JSON.stringify({ version: 1, native: nativeShell, program: "bash" }) + "\n", { mode: 0o600 });
  const before = [...environment, "SHELL=" + shellShim], after = [...environment, "SHELL=" + nativeShell];
  const lines = [
    "1.0000100 " + exec(shellShim, ["bash", "-c", "/bin/bash"], before),
    "1.0000105 " + exec(nativeShell, ["bash", "-c", "/bin/bash"], after),
    "1.000011 " + exec("/bin/bash", ["/bin/bash"], after),
  ];
  change(r, 300, "1.000010 " + exec("/bin/bash", ["bash", "-c", "/bin/bash"]) + "\n1.000011 " + exec("/bin/bash", ["/bin/bash"]), lines.join("\n"));
  const digest = (path: string) => createHash("sha256").update(readFileSync(path)).digest("hex");
  return Object.assign(r, { shellShim, record, nativeShell, shellLines: lines,
    expectedShell: { shellRecordSHA256: digest(record), shellShimSHA256: digest(shellShim), shellEntryKind: "static_preserving_bash" } });
}

test("actual static preserving entry requires a byte-identical trusted rebuild and exact three-epoch shell route",
  { skip: !compiledShellSupported }, async t => {
  const r = await preservingFixture(t);
  assert.ok(readFileSync(r.shellShim).length > 128 * 1024);
  const snapshot = probe({ ...r, snapshotOnly: true });
  assert.equal(snapshot.accepted, true, snapshot.error);
  assert.deepEqual(snapshot.snapshot, r.expectedShell);
  const result = probe(r);
  assert.equal(result.accepted, true, result.error);
  assert.equal(result.value.nativeShellAncestry.kind, "installed_preserving_bash");
  assert.equal(result.value.nativeShellAncestry.installedShellEntryExecutions, 1);
  assert.equal(result.value.nativeShellAncestry.installedShellCliExecutions, 0);
  assert.equal(result.value.nativeShellAncestry.preModelRebuildByteExact, true);
  assert.deepEqual(result.value.toolEnvironment.processes.slice(0, 3).map((value: Fixture) => value.role),
    ["configuredShellPreservingEntry", "configuredShellHandoff", "nativeBash"]);
  assert.equal(result.value.nativeGhDescendsFromExactBroker, true);
});

test("preserving shell refuses modified binaries, legacy or missing anchors, and incorrect native exec or environment",
  { skip: !compiledShellSupported }, async t => {
  const r = await preservingFixture(t), file = r.prefix + ".300", original = readFileSync(file, "utf8");
  const snapshot = probe({ ...r, snapshotOnly: true });
  assert.equal(snapshot.accepted, true, snapshot.error);
  for (const altered of [
    { ...r, expectedShell: undefined },
    { ...r, expectedShell: { shellRecordSHA256: r.expectedShell.shellRecordSHA256, shellShimSHA256: r.expectedShell.shellShimSHA256 } },
    { ...r, expectedShell: { ...r.expectedShell, shellShimSHA256: "0".repeat(64) } },
  ]) reject(altered);
  for (const replacement of [
    original.replace(r.shellLines[0], r.shellLines[0].replace(quoted("bash"), quoted(r.shellShim))),
    original.replace(r.shellLines[1] + "\n", ""),
    original.replace(r.shellLines[1], r.shellLines[1].replace(quoted("SHELL=" + r.nativeShell), quoted("SHELL=" + r.shellShim))),
    original.replace(r.shellLines[1], r.shellLines[1].replace(quoted("GH_TOKEN=" + github), quoted("GH_TOKEN=changed"))),
    original.replace(r.shellLines[1], r.shellLines[1].replace(quoted("PATH=/usr/bin:/bin"), quoted("OPENROUTER_API_KEY=" + provider))),
    original.replace(r.shellLines[1], r.shellLines[1] + "\n1.0000107 " + exec("/unrelated/shell", ["shell"])),
  ]) {
    assert.notEqual(replacement, original);
    writeFileSync(file, replacement);
    reject(r);
  }
  writeFileSync(file, original);
  const binary = readFileSync(r.shellShim), changed = Buffer.from(binary);
  changed[changed.length - 1] = changed[changed.length - 1]! ^ 1;
  writeFileSync(r.shellShim, changed);
  reject(r);
  // Even a freshly recomputed hash cannot bless changed code at the trusted preflight.
  reject({ ...r, snapshotOnly: true });
  writeFileSync(r.shellShim, binary);
  assert.equal(probe(r).accepted, true);
});

test("native graph accepts exact PyInstaller restart, Python vfork, daemonized tmux and persistent Bash", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  const result = probe(fixture(t));
  assert.equal(result.accepted, true, result.error);
  assert.equal(result.originalBytes, 7);
  assert.equal(result.value.officialHarnessExecs, 2);
  assert.equal(result.value.nativeGhDescendsFromExactBroker, true);
  assert.equal(result.value.nativeTmuxDescendsFromOfficialHarness, true);
  assert.deepEqual(result.value.nativeShellAncestry, { kind: "direct_native_bash", installedShellEntryExecutions: 0 });
});

test("configured tmux Bash follows the exact source-generated shell entry and preserves native path spelling", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  for (const alias of [false, true]) {
    const r = configuredFixture(t, alias);
    // The pool's separate initial session can also enter the installed shell;
    // it supplies no ancestry edge to this command pane.
    writeFileSync(r.prefix + ".900", "1.000000 " + exec(r.node, [r.node, join(r.lean, "..", "global-run.js"),
      "--shell-entry", join(r.global_root, "enabled"), "bash", r.nativeShell]) + "\n");
    const result = probe(r);
    assert.equal(result.accepted, true, result.error);
    assert.equal(result.value.nativeShellAncestry.kind, "installed_configured_bash");
    assert.equal(result.value.nativeShellAncestry.installedShellEntryExecutions, 1);
    for (const field of ["shellRecordSHA256", "shellShimSHA256"]) assert.match(result.value.nativeShellAncestry[field], /^[a-f0-9]{64}$/);
    assert.deepEqual(result.value.toolEnvironment.processes.slice(0, 5).map((value: Fixture) => value.role),
      ["configuredShellShim", "configuredShellDash", "configuredShellCli", "configuredShellDispatcher", "configuredShellHandoff"]);
    assert.equal(result.value.nativeGhDescendsFromExactBroker, true);
  }
});

test("configured shell expectation is a read-only bounded hash snapshot with fixed failures", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  const r = configuredFixture(t);
  r.snapshotOnly = true;
  const before = [readFileSync(r.record), readFileSync(r.shellShim)];
  assert.deepEqual(probe(r).snapshot, r.expectedShell);
  assert.deepEqual([readFileSync(r.record), readFileSync(r.shellShim)], before);
  for (const path of [r.record, r.shellShim]) {
    const original = readFileSync(path);
    writeFileSync(path, "private-provider-canary".repeat(8192));
    reject(r);
    writeFileSync(path, original);
  }
});

test("configured shell record and shim bytes must bind the native path and installed Node entry exactly", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  for (const mutate of [
    (r: Fixture) => { delete r.expectedShell; },
    (r: Fixture) => { r.expectedShell.shellShimSHA256 = "0".repeat(64); },
    (r: Fixture) => writeFileSync(r.record, JSON.stringify({ version: 1, native: "/bin/sh", program: "bash" }) + "\n"),
    (r: Fixture) => writeFileSync(r.record, JSON.stringify({ version: true, native: r.nativeShell, program: "bash" }) + "\n"),
    (r: Fixture) => writeFileSync(r.record, JSON.stringify({ version: 1, native: r.nativeShell, program: "bash", extra: true }) + "\n"),
    (r: Fixture) => writeFileSync(r.record, readFileSync(r.record, "utf8") + "\n"),
    (r: Fixture) => { const bytes = readFileSync(r.record); rmSync(r.record); writeFileSync(r.record + "-copy", bytes); symlinkSync(r.record + "-copy", r.record); },
    (r: Fixture) => writeFileSync(r.shellShim, r.shellSource.replace("--shell-entry", "--other-entry")),
    (r: Fixture) => writeFileSync(r.shellShim, r.shellSource.replace("#!/bin/dash", "#!/bin/sh")),
    (r: Fixture) => writeFileSync(r.shellShim, '#!/bin/dash\nexec /bin/dash -c $VALUE /bin/bash "$@"\n'),
  ]) { const r = configuredFixture(t); mutate(r); reject(r); }
});

test("configured shell trust anchor rejects matching shim and trace mutations after activation", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  const r = configuredFixture(t);
  const replacement = r.shellDispatch.replace("extra_descriptors=\n", "extra_descriptors=\n: inserted-builtin\n");
  assert.notEqual(replacement, r.shellDispatch);
  const quote = (value: string) => "'" + value.replaceAll("'", "'\\''") + "'";
  writeFileSync(r.shellShim, r.shellSource.replace(quote(r.shellDispatch), quote(replacement)));
  change(r, 300, quoted(r.shellDispatch), quoted(replacement));
  reject(r);
});

test("configured shell ancestry rejects missing, changed, sibling and unrecognized execution epochs", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  for (let index = 0; index < 6; index++) {
    const missing = configuredFixture(t);
    change(missing, 300, missing.shellLines[index] + "\n", "");
    reject(missing);
    const altered = configuredFixture(t);
    change(altered, 300, altered.shellEpochs[index], exec("/unrelated/shell", ["shell"]));
    reject(altered);
  }
  for (const mutate of [
    (r: Fixture) => change(r, 300, quoted(r.shellDispatch), quoted(r.shellDispatch + "false\n")),
    (r: Fixture) => change(r, 300, quoted(program.execScript), quoted('exec "$@"')),
    (r: Fixture) => change(r, 300, r.shellLines[2], r.shellLines[2] + "\n1.00001025 " + exec("/unrelated/runtime", ["runtime"])),
    (r: Fixture) => { change(r, 300, r.shellLines[2] + "\n", ""); writeFileSync(r.prefix + ".700", r.shellLines[2] + "\n"); },
    (r: Fixture) => change(r, 201, "1.000009 clone(child_stack=NULL, flags=SIGCHLD) = 300\n", ""),
    (r: Fixture) => change(r, 201, "1.000009 clone", "1.00001035 clone"),
    (r: Fixture) => change(r, 300, r.shellLines[3], "1.00001025 exit(0) = ?\n" + r.shellLines[3]),
    (r: Fixture) => change(r, 201, "flags=SIGCHLD", "flags=CLONE_NEWPID|SIGCHLD"),
    (r: Fixture) => change(r, 100, "1.000002 fork() = 101\n", ""),
  ]) { const r = configuredFixture(t); mutate(r); reject(r); }
});

test("every configured shell epoch retains complete private environment and exact SHELL transition", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  for (let index = 0; index < 6; index++) {
    for (const mutate of [
      (line: string, _r: Fixture) => line.replace(quoted("PATH=/usr/bin:/bin"), quoted("OPENROUTER_API_KEY=" + provider)),
      (line: string, _r: Fixture) => line.replace(quoted("GH_TOKEN=" + github), quoted("GH_TOKEN=changed")),
      (line: string, _r: Fixture) => line.replace(quoted("PATH=/usr/bin:/bin"), "..."),
      (line: string, r: Fixture) => line.replace(quoted("SHELL=" + (index < 2 ? r.shellShim : r.nativeShell)), quoted("SHELL=wrong")),
    ]) {
      const r = configuredFixture(t);
      const line = r.shellLines[index] as string;
      change(r, 300, line, mutate(line, r));
      reject(r);
    }
  }
});

test("activation requires the exact quoted dash handoff from the installed shim bytes", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  for (const mutate of [
    (r: Fixture) => change(r, 400, quoted(r.shimDispatch), quoted(r.shimDispatch + "false\n")),
    (r: Fixture) => change(r, 400, "1.0000135 " + exec("/bin/dash", ["/bin/dash", "-c", r.shimDispatch, "gh", ...argv]) + "\n", ""),
    (r: Fixture) => change(r, 400, "1.0000135 " + exec("/bin/dash", ["/bin/dash", "-c", r.shimDispatch, "gh", ...argv]),
      "1.0000135 " + exec("/bin/sh", ["/bin/sh", "-c", r.shimDispatch, "gh", ...argv])),
    (r: Fixture) => change(r, 400, "1.000014 execve", "1.0000137 " + exec("/unrelated/dispatcher", ["dispatcher"]) + "\n1.000014 execve"),
    (r: Fixture) => writeFileSync(r.shim, '#!/bin/dash\nexec /bin/dash -c $VALUE gh "$@"\n'),
    (r: Fixture) => writeFileSync(r.shim, '#!/bin/dash\nexec /bin/dash -c ' + provider + '\n'),
    (r: Fixture) => change(r, 400, "1.0000135 " + exec("/bin/dash", ["/bin/dash", "-c", r.shimDispatch, "gh", ...argv]),
      "1.0000135 " + exec("/bin/dash", ["/bin/dash", "-c", r.shimDispatch, "gh", ...argv], ["OPENROUTER_API_KEY=" + provider, "GH_TOKEN=" + github])),
  ]) { const request = fixture(t); mutate(request); reject(request); }
});

test("broker dispatch preserves the collector's validated native symlink spelling", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  const request = fixture(t), alias = request.native + "-symlink";
  symlinkSync(request.native, alias);
  change(request, 400, quoted(request.native), quoted(alias));
  change(request, 500, quoted(request.native), quoted(alias));
  change(request, 600, quoted(request.native), quoted(alias));
  change(request, 600, quoted(request.native), quoted(alias));
  const result = probe(request);
  assert.equal(result.accepted, true, result.error);
  change(request, 500, quoted(alias), quoted(request.native));
  reject(request);
});

test("strict native trace selects gh among installed startup roles and still rejects another gh collector", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  const r = fixture(t), entry = join(r.lean, "..", "global-run.js"), enabled = join(r.global_root, "enabled");
  writeFileSync(r.prefix + ".900", "1.000000 " + exec(r.node, [r.node, entry, "--shell-entry", enabled, "bash", "/bin/bash", "-i"]) + "\n");
  assert.equal(probe(r).accepted, true);
  writeFileSync(r.prefix + ".900", "1.000000 " + exec(r.node, [r.node, entry, enabled, "gh", r.native, "changed", ...argv.slice(1)]) + "\n");
  reject(r);
  rmSync(r.prefix + ".900");
  change(r, 400, exec(r.node, [r.node, entry, enabled, "gh", r.native, ...argv]),
    exec(r.node, [r.node, entry, enabled, "rg", r.native, ...argv]));
  reject(r);
});

test("native graph rejects a sibling gh, late births, dead parents and reused PID edges", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  const sibling = fixture(t);
  change(sibling, 500, "1.000017 clone(child_stack=NULL, flags=SIGCHLD) = 600\n", "");
  change(sibling, 400, "2.500000 exit_group", "1.000017 clone(child_stack=NULL, flags=SIGCHLD) = 600\n2.500000 exit_group");
  reject(sibling);
  for (const mutate of [
    (r: Fixture) => change(r, 300, "1.000012 clone", "1.500000 clone"),
    (r: Fixture) => change(r, 300, "2.700000 exit_group", "1.0000115 exit_group"),
    (r: Fixture) => change(r, 201, "2.800000 exit_group", "1.0000119 clone(child_stack=NULL, flags=SIGCHLD) = 400\n2.800000 exit_group"),
    (r: Fixture) => change(r, 400, "flags=SIGCHLD", "flags=CLONE_NEWPID|SIGCHLD"),
  ]) { const request = fixture(t); mutate(request); reject(request); }
});

test("official CLI ancestry requires observed births and the exact unchanged invocation", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  for (const mutate of [
    (r: Fixture) => change(r, 100, "1.000002 fork() = 101\n", ""),
    (r: Fixture) => change(r, 102, "1.000005 vfork() = 200\n", ""),
    (r: Fixture) => change(r, 101, quoted(prompt), quoted("different private instruction")),
    (r: Fixture) => change(r, 101, "1.000004 clone", "1.0000035 " + exec("/unrelated/runtime", ["runtime"]) + "\n1.000004 clone"),
    (r: Fixture) => change(r, 102, "1.000005 vfork", "1.0000045 " + exec("/unrelated/runtime", ["runtime"]) + "\n1.000005 vfork"),
    (r: Fixture) => writeFileSync(r.prefix + ".900", "1.000000 " + exec(r.host, [r.host, "--headless", "--json", "-t", prompt]) + "\n"),
  ]) { const request = fixture(t); mutate(request); reject(request); }
  const single = fixture(t);
  rmSync(single.prefix + ".100");
  const result = probe(single);
  assert.equal(result.accepted, true, result.error);
  assert.equal(result.value.officialHarnessExecs, 1);
});

test("native tmux identity uses the pinned combined socket flag and complete new-session arguments", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  for (const mutate of [
    (r: Fixture) => change(r, 200, quoted("-Lopenhands"), quoted("-L") + ", " + quoted("openhands")),
    (r: Fixture) => change(r, 200, quoted("-Lopenhands"), quoted("-Lother")),
    (r: Fixture) => change(r, 200, quoted("-sopenhands-pool-None-12345678-1234-4234-8234-123456789abc"), quoted("-sforged")),
    (r: Fixture) => change(r, 200, quoted("1000"), quoted("80")),
    (r: Fixture) => change(r, 200, quoted(r.tmux), quoted("/unrelated/tmux")),
    (r: Fixture) => change(r, 201, "1.000009 clone", "1.0000085 " + exec("/unrelated/runtime", ["runtime"]) + "\n1.000009 clone"),
    (r: Fixture) => change(r, 300, quoted("/bin/bash") + "], [", quoted("/bin/bash; false") + "], ["),
  ]) { const request = fixture(t); mutate(request); reject(request); }
});

test("document broker and dispatcher must equal the installed exports, not identifying substrings", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  for (const mutate of [
    (r: Fixture) => change(r, 500, quoted(program.program), quoted(program.program + "puts 'forged bytes'\n")),
    (r: Fixture) => change(r, 500, quoted(program.execScript), quoted('echo forged; exec "$@"')),
    (r: Fixture) => change(r, 600, quoted(program.execScript), quoted('echo forged; exec "$@"')),
    (r: Fixture) => change(r, 600, "1.0000175 " + exec("/bin/bash", ["/bin/bash", "-p", "-c", program.execScript, "gh", r.native, ...argv]) + "\n", ""),
    (r: Fixture) => {
      const handoff = "1.0000175 " + exec("/bin/bash", ["/bin/bash", "-p", "-c", program.execScript, "gh", r.native, ...argv]) + "\n";
      change(r, 600, handoff, "");
      writeFileSync(r.prefix + ".700", handoff);
    },
    (r: Fixture) => change(r, 500, quoted("999"), quoted("0")),
    (r: Fixture) => change(r, 500, quoted("999"), quoted("65536")),
    (r: Fixture) => change(r, 500, quoted("document"), quoted("lines")),
    (r: Fixture) => change(r, 500, "1.000020 read", "1.000019 " + exec("/unrelated/ruby", ["ruby"]) + "\n1.000020 read"),
    (r: Fixture) => change(r, 400, "1.000015 clone", "1.0000145 " + exec("/unrelated/node", ["node"]) + "\n1.000015 clone"),
  ]) { const request = fixture(t); mutate(request); reject(request); }
});

test("persistent shell and native producer retain their exact execution epochs through collection", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  for (const mutate of [
    (r: Fixture) => change(r, 300, "2.700000 exit_group", "1.000019 " + exec("/unrelated/shell", ["shell"]) + "\n2.700000 exit_group"),
    (r: Fixture) => change(r, 300, "2.700000 exit_group", "1.0000215 exit_group"),
    (r: Fixture) => change(r, 600, "1.000021 exit_group(0)", "1.000021 exit_group(2)"),
    (r: Fixture) => change(r, 600, "1.000018 " + exec(r.native, ["gh", ...argv]), "1.000018 " + exec(r.native, ["other", ...argv])),
    (r: Fixture) => change(r, 600, "1.000021 exit_group", "1.000019 " + exec("/unrelated/gh", ["gh"]) + "\n1.000021 exit_group"),
    (r: Fixture) => change(r, 500, "2.400000 exit_group", "1.0000215 exit_group"),
  ]) { const request = fixture(t); mutate(request); reject(request); }
});

test("thread lifetime is bounded without mistaking an ordinary thread exit for process exit", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  for (const ending of ["exit(0) = ?", "+++ exited with 0 +++"]) {
    const ordinary = fixture(t);
    change(ordinary, 101, "2.900000 exit_group", "1.0000041 clone(child_stack=NULL, flags=CLONE_THREAD) = 103\n2.900000 exit_group");
    writeFileSync(ordinary.prefix + ".103", "1.0000042 " + ending + "\n");
    assert.equal(probe(ordinary).accepted, true);
  }
  const late = fixture(t);
  change(late, 102, "1.000005 vfork", "1.0000045 exit(0) = ?\n1.000005 vfork");
  reject(late);
  for (const ending of ["exit_group(0) = ?", "+++ killed by SIGKILL +++"]) {
    const killed = fixture(t);
    change(killed, 101, "2.900000 exit_group", "1.0000041 clone(child_stack=NULL, flags=CLONE_THREAD) = 103\n2.900000 exit_group");
    writeFileSync(killed.prefix + ".103", "1.0000042 " + ending + "\n");
    reject(killed);
  }
});

test("native Go exit_group is attributed to its observed runtime thread group", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  const request = fixture(t);
  change(request, 600, "1.000021 exit_group(0) = ?", "1.0000185 clone(child_stack=NULL, flags=CLONE_THREAD) = 601");
  writeFileSync(request.prefix + ".601", "1.000021 exit_group(0) = ?\n");
  assert.equal(probe(request).accepted, true);
  change(request, 600, "flags=CLONE_THREAD", "flags=SIGCHLD");
  reject(request);
});

test("unknown birth and private environment failures return fixed messages without source data", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  for (const mutate of [
    (r: Fixture) => change(r, 102, "vfork() = 200", "vfork() = " + provider),
    (r: Fixture) => change(r, 100, "fork() = 101", "fork() = 2147483648"),
    (r: Fixture) => change(r, 400, "flags=SIGCHLD) = 500", "flags=SIGCHLD) = 7 /* 500 in strace's PID NS */"),
    (r: Fixture) => change(r, 300, "1.000011 " + exec("/bin/bash", ["/bin/bash"]),
      "1.000011 " + exec("/bin/bash", ["/bin/bash"], ["OPENROUTER_API_KEY=" + provider, "GH_TOKEN=" + github])),
    (r: Fixture) => change(r, 500, quoted("PATH=/usr/bin:/bin"), quoted("INNOCENT=" + provider)),
    (r: Fixture) => change(r, 600, "1.000018 " + exec(r.native, ["gh", ...argv]),
      "1.000018 " + exec(r.native, ["gh", ...argv], ["PATH=/usr/bin:/bin", "GH_TOKEN=changed"])),
    (r: Fixture) => change(r, 400, quoted("PATH=/usr/bin:/bin"), "..."),
  ]) { const request = fixture(t); mutate(request); reject(request); }
});

test("scoping preserves all lifecycle and complete selected files while dropping unrelated IO", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  const request = fixture(t);
  request.scope = true;
  change(request, 100, "1.000002 fork", `1.0000015 read(4</private/config>, ${quoted(provider)}, 1024) = ${provider.length}\n1.000002 fork`);
  writeFileSync(request.prefix + ".104", "1.0000045 read(4</private/config>,  <unfinished ...>\n");
  writeFileSync(request.prefix + ".700", "1.000025 " + exec("/bin/ps", ["/bin/ps", "-p", "400", "-o", "pgid=", "-o", "tpgid="]) +
    `\n1.000026 write(1<pipe:[123]>, ${quoted("400 400\n")}, 8) = 8\n1.000027 exit_group(0) = ?\n`);
  const result = probe(request);
  assert.equal(result.accepted, true, result.error);
  assert.equal(result.scope.completeIOProcessFiles, 4);
  assert.equal(result.scope.otherProcessIOOmittedAfterCapture, true);
  assert.equal(result.scope.rawUploaded, false);
  assert.ok(readFileSync(request.prefix + "-scoped.100", "utf8").includes("fork() = 101"));
  assert.ok(readFileSync(request.prefix + "-scoped.102", "utf8").includes("vfork() = 200"));
  assert.ok(!readFileSync(request.prefix + "-scoped.100", "utf8").includes("read("));
  assert.equal(readFileSync(request.prefix + "-scoped.104", "utf8"), "");
  for (const pid of [400, 500, 600, 700]) {
    assert.deepEqual(readFileSync(request.prefix + "-scoped." + pid), readFileSync(request.prefix + "." + pid));
  }
});

test("scoping cannot repair incomplete, truncated, post-EOF or ambiguous original oracle IO", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  for (const mutate of [
    (r: Fixture) => change(r, 500, "2.400000 exit_group", "1.000023 read(6</dev/pts/ptmx>,  <unfinished ...>\n2.400000 exit_group"),
    (r: Fixture) => change(r, 500, ", 16384) = 7", ", 16384) = 8"),
    (r: Fixture) => change(r, 500, "2.400000 exit_group", `1.000023 read(6</dev/pts/ptmx>, ${quoted("extra")}, 16384) = 5\n2.400000 exit_group`),
    (r: Fixture) => change(r, 500, "read(6</dev/pts/ptmx>, 0x1234", "read(7</dev/pts/ptmx>, 0x1234"),
    (r: Fixture) => change(r, 400, "2.500000 exit_group", "1.000024 read(9<pipe:[500]>,  <unfinished ...>\n2.500000 exit_group"),
  ]) { const request = fixture(t); request.scope = true; mutate(request); reject(request); }
});

test("reusable observation scoping preserves explicit Codex PID namespace mappings verbatim", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  const request = fixture(t);
  request.scope = request.scopeOnly = true;
  const mapped = "clone(child_stack=NULL, flags=CLONE_NEWPID|SIGCHLD) = 7 /* 400 in strace's PID NS */";
  change(request, 300, "clone(child_stack=NULL, flags=SIGCHLD) = 400", mapped);
  assert.equal(probe(request).accepted, true);
  assert.ok(readFileSync(request.prefix + "-scoped.300", "utf8").includes(mapped));
});

test("installed export loading excludes credentials and runtime injection and sanitizes failures", () => {
  const script = String.raw`
import json, os, subprocess, sys
from pathlib import Path
from types import SimpleNamespace
sys.dont_write_bytecode = True
sys.path.insert(0, str(Path.cwd() / "scripts"))
import gh_actions_openhands_trace as proof
os.environ.update(OPENROUTER_API_KEY="private-provider-canary", GH_TOKEN="private-github-canary", NODE_OPTIONS="--import /private")
seen = []
def run(args, **options):
    assert set(options["env"]) <= {"PATH", "HOME", "USER", "LOGNAME", "LANG", "LC_ALL"}
    assert options["stdin"] == subprocess.DEVNULL and options["timeout"] == 15 and options["capture_output"]
    assert args[1:3] == ["--input-type=module", "-e"]
    seen.append(True)
    return SimpleNamespace(returncode=0, stdout=json.dumps({"program":"complete program", "execScript":"exact dispatcher"}).encode(), stderr=b"")
proof.subprocess.run = run
assert proof.installed_document_program(Path("/node"), Path("/installed/cli/index.js")) == {"program":"complete program", "execScript":"exact dispatcher"}
errors = []
for response in [SimpleNamespace(returncode=1, stdout=b"private-provider-canary", stderr=b"private-github-canary"),
                 SimpleNamespace(returncode=0, stdout=b'{"program":"private-provider-canary"}', stderr=b"")]:
    proof.subprocess.run = lambda *args, **options: response
    try:
        proof.installed_document_program(Path("/node"), Path("/installed/cli/index.js"))
        raise AssertionError("invalid installed exports accepted")
    except proof.ProofError as error:
        errors.append(str(error))
print(json.dumps({"safeLoads":len(seen), "errors":errors}))
`;
  const child = spawnSync(python, ["-c", script], { encoding: "utf8", timeout: 10000 });
  assert.ifError(child.error);
  assert.equal(child.status, 0, child.stderr);
  assert.equal(child.stderr, "");
  assert.ok(!child.stdout.includes(provider) && !child.stdout.includes(github) && !child.stdout.includes("/private"));
  const result = JSON.parse(child.stdout);
  assert.equal(result.safeLoads, 1);
  assert.equal(result.errors.length, 2);
});
