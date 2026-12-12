// Installed-package replay of retained real cluster captures; no new cluster or model calls.
// Process/activation controls adapted from this repository's MIT
// scripts/gh-actions-generic-capture-smoke.mjs at 0a6865678e1b5d314089933b9a00f47ab4391d2f.
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { closeSync, existsSync, mkdirSync, mkdtempSync, openSync, readFileSync, readdirSync,
  realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, isAbsolute, join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";

assert.equal(process.platform, "linux", "The captured-shell proof is Linux only");
for (const executable of ["/bin/bash", "/usr/bin/cc"]) assert.ok(existsSync(executable), executable);
const root = fileURLToPath(new URL("../", import.meta.url)), out = process.argv[2];
assert.ok(out && isAbsolute(out), "Pass an absolute evidence directory");
mkdirSync(out, { recursive: true });
const sha = value => createHash("sha256").update(value).digest("hex");
const quote = value => "'" + value.replaceAll("'", "'\\''") + "'";
const fixtureRoot = join(root, "fixtures/kubectl-deployments");
const manifest = JSON.parse(readFileSync(join(fixtureRoot, "manifest.json"), "utf8"));
assert.equal(manifest.cases.length, 9);
assert.equal(manifest.cases.filter(row => row.expected === "summary").length, 2);
const temporary = mkdtempSync(join(tmpdir(), "lean-deployment-package-"));
const work = join(temporary, "work"), home = join(temporary, "home"), native = join(temporary, "native");
const consumer = join(temporary, "consumer"), active = join(temporary, "active.json"), marker = join(temporary, "completed");
const callsFile = join(temporary, "calls.jsonl"), dataFile = join(temporary, "stdout.bin");
for (const directory of [work, home, native, consumer]) mkdirSync(directory);
const node = process.execPath;
const env = { HOME: home, XDG_CONFIG_HOME: join(temporary, "config"),
  PATH: [native, dirname(node), "/usr/bin", "/bin"].join(":"), SHELL: "/bin/bash",
  HUGR_LEAN_REAL_SHELL: "/bin/bash", TERM: "dumb", LANG: "C.UTF-8", LC_ALL: "C.UTF-8", TZ: "UTC",
  KUBE_PROOF_SENTINEL: "unchanged-fixture-environment" };
const options = { cwd: work, env, stdio: ["ignore", "pipe", "pipe"], maxBuffer: 8 * 1024 * 1024, timeout: 30000 };
const outcomes = [];
let packageSha, installed, cli, shell, recalls = 0;
function call(executable, args, extra = {}) {
  const result = spawnSync(executable, args, { ...options, ...extra });
  assert.ifError(result.error); return result;
}
function success(executable, args, extra = {}) {
  const result = call(executable, args, extra);
  assert.equal(result.signal, null);
  assert.equal(result.status, 0, result.stderr?.toString("utf8"));
  return result;
}
function equalBytes(actual, expected, label) {
  assert.ok(Buffer.isBuffer(actual), label + " did not capture bytes");
  assert.equal(actual.length, expected.length, label + " byte length");
  assert.equal(sha(actual), sha(expected), label + " SHA-256");
  assert.ok(actual.equals(expected), label + " exact bytes");
}
function inventory(directory, prefix = "") {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const name = prefix + entry.name, target = join(directory, entry.name);
    if (entry.isDirectory()) return inventory(target, name + "/");
    assert.ok(entry.isFile(), "nonregular installed entry: " + name);
    return [{ path: name, bytes: readFileSync(target).length, sha256: sha(readFileSync(target)) }];
  }).sort((a, b) => a.path.localeCompare(b.path));
}
function observedCalls() {
  return existsSync(callsFile) ? readFileSync(callsFile, "utf8").trim().split("\n").map(line => JSON.parse(line)) : [];
}
function expectOne(before, argv, label) {
  const calls = observedCalls();
  assert.equal(calls.length, before + 1, label + " producer execution count");
  assert.deepEqual(calls.at(-1), { argv, cwd: work, sentinel: env.KUBE_PROOF_SENTINEL }, label + " invocation");
}
function select(raw, { stderr = "", status = 0 } = {}) {
  writeFileSync(dataFile, raw);
  writeFileSync(active, JSON.stringify({ stderr, status }));
  rmSync(marker, { force: true });
}
function record(label, result, extra) {
  const stdout = result.stdout ?? Buffer.alloc(0), stderr = result.stderr ?? Buffer.alloc(0);
  writeFileSync(join(out, label + ".stdout"), stdout); writeFileSync(join(out, label + ".stderr"), stderr);
  outcomes.push({ label, status: result.status ?? null, signal: result.signal ?? null,
    stdoutBytes: stdout.length, stdoutSha256: sha(stdout), stderrBytes: stderr.length, stderrSha256: sha(stderr), ...extra });
}
function nativeCase(label, argv, run, raw, { stderr = "", status = 0, output = raw } = {}) {
  select(raw, { stderr, status });
  const before = observedCalls().length, result = run();
  assert.equal(result.signal, null, label); assert.equal(result.status, status, label);
  equalBytes(result.stdout ?? Buffer.alloc(0), output, label + " stdout");
  equalBytes(result.stderr ?? Buffer.alloc(0), Buffer.from(stderr), label + " stderr");
  expectOne(before, argv, label);
  record(label, result, { disposition: "native", argv, originalBytes: raw.length, originalSha256: sha(raw), executions: 1 });
}
function compactCase(label, argv, run, raw) {
  select(raw);
  const before = observedCalls().length, result = run();
  assert.equal(result.signal, null); assert.equal(result.status, 0); assert.equal(result.stderr.length, 0);
  const text = result.stdout.toString("utf8");
  const id = /\[full output: hugr-lean recall ([a-f0-9]{32})\]\n$/.exec(text)?.[1];
  assert.ok(id, label + " has no installed recovery receipt");
  assert.ok(result.stdout.length < raw.length, label + " must be smaller including recovery");
  assert.ok(text.includes("# original " + raw.length + " bytes SHA-256 " + sha(raw) + "\n"));
  const items = JSON.parse(raw).items;
  for (const item of items) {
    assert.ok(text.includes(item.metadata.name)); assert.ok(text.includes(item.metadata.uid));
    for (const condition of item.status?.conditions ?? []) {
      if (condition.message !== undefined) assert.ok(text.includes(JSON.stringify(condition.message)), label + " condition message");
      if (condition.reason !== undefined) assert.ok(text.includes(JSON.stringify(condition.reason)), label + " condition reason");
    }
  }
  expectOne(before, argv, label);
  const recalled = success(node, [cli, "recall", id]);
  equalBytes(recalled.stdout, raw, label + " installed full recall"); assert.equal(recalled.stderr.length, 0);
  writeFileSync(join(out, label + ".recall"), recalled.stdout); recalls++;
  record(label, result, { disposition: "summary", argv, originalBytes: raw.length, originalSha256: sha(raw),
    recalledSha256: sha(recalled.stdout), reductionBytesPercent: 100 * (1 - result.stdout.length / raw.length), executions: 1 });
}
async function until(predicate, label) {
  const deadline = Date.now() + 5000;
  while (!predicate() && Date.now() < deadline) await delay(20);
  assert.ok(predicate(), label);
}
const invoke = (command, extra = {}) => call(node, [shell, "-c", command], extra);
// This closes only fixture-owned inherited descriptors before exercising the
// normal preserving activation. The product's extra-descriptor guard is unchanged.
const cleanDescriptors = `for lean_proof_fd_path in /proc/$$/fd/[0-9]*; do
  lean_proof_fd=\${lean_proof_fd_path##*/}
  case "$lean_proof_fd" in 0|1|2) continue ;; esac
  [ -e "$lean_proof_fd_path" ] && exec {lean_proof_fd}>&-
done
`;
try {
  const npm = realpathSync(process.env.npm_execpath ?? join(dirname(node), "npm"));
  const npmEnv = { ...env, npm_config_cache: join(temporary, "npm-cache"), npm_config_update_notifier: "false",
    npm_config_userconfig: join(temporary, "empty.npmrc"), npm_config_globalconfig: join(temporary, "empty-global.npmrc") };
  writeFileSync(npmEnv.npm_config_userconfig, ""); writeFileSync(npmEnv.npm_config_globalconfig, "");
  // The normal prepack build and declared package file list are authoritative.
  const packing = success(node, [npm, "pack", "--json", "--pack-destination", temporary], { cwd: root, env: npmEnv });
  writeFileSync(join(out, "pack.stdout"), packing.stdout); writeFileSync(join(out, "pack.stderr"), packing.stderr);
  // npm retains lifecycle stdout before its final, unindented JSON array.
  const packText = packing.stdout.toString("utf8"), jsonStart = packText.lastIndexOf("\n[");
  const packed = JSON.parse(jsonStart < 0 ? packText : packText.slice(jsonStart + 1));
  assert.equal(packed.length, 1);
  const tarball = join(temporary, packed[0].filename), packageBytes = readFileSync(tarball);
  packageSha = sha(packageBytes); writeFileSync(join(out, packed[0].filename), packageBytes);
  writeFileSync(join(out, "pack.json"), JSON.stringify(packed, null, 2) + "\n");
  writeFileSync(join(consumer, "package.json"), '{"name":"deployment-proof-consumer","private":true,"type":"module"}\n');
  success(node, [npm, "install", "--offline", "--ignore-scripts", "--no-audit", "--no-fund", tarball], { cwd: consumer, env: npmEnv });
  installed = join(consumer, "node_modules/hugr-lean"); cli = join(installed, "dist/cli/index.js");
  shell = join(installed, "dist/cli/shell.js");
  assert.ok(!existsSync(join(installed, "scripts")), "no research installer in runtime");
  const beforeInventory = inventory(installed);
  for (const path of ["dist/cli/kubectl-deployments.js", "dist/profiles/kubectl-deployments.js"])
    assert.ok(beforeInventory.some(file => file.path === path), "missing packaged module: " + path);
  writeFileSync(join(out, "installed-inventory.json"), JSON.stringify(beforeInventory, null, 2) + "\n");
  // A fixture executable replays the exact retained stdout once. Its argv,
  // working directory, sentinel environment, streams and status are observed.
  writeFileSync(join(native, "kubectl"), "#!" + node + "\n" + `const fs = require("node:fs");
const selected = JSON.parse(fs.readFileSync(${JSON.stringify(active)}, "utf8"));
fs.appendFileSync(${JSON.stringify(callsFile)}, JSON.stringify({ argv: process.argv.slice(2), cwd: process.cwd(),
  sentinel: process.env.KUBE_PROOF_SENTINEL }) + "\\n");
process.exitCode = selected.status;
if (selected.stderr) process.stderr.write(selected.stderr);
process.stdout.write(fs.readFileSync(${JSON.stringify(dataFile)}), () => fs.writeFileSync(${JSON.stringify(marker)}, String(process.pid)));
`, { mode: 0o700 });
  for (const row of manifest.cases) {
    const raw = readFileSync(join(fixtureRoot, row.stdout)), argv = row.receipt.argv.slice(1);
    assert.equal(raw.length, row.receipt.stdoutBytes); assert.equal(sha(raw), row.receipt.stdoutSha256);
    assert.ok(argv.every(arg => /^[a-zA-Z0-9_.:/=,-]+$/.test(arg)), "literal retained argv");
    const command = "kubectl " + argv.join(" ");
    if (row.expected === "summary") compactCase(row.id, argv, () => invoke(command), raw);
    else nativeCase(row.id, argv, () => invoke(command), raw);
  }
  // The shared document selector must keep the established GH capture route.
  // One finite synthetic matrix regression, not another GH qualification campaign.
  writeFileSync(join(native, "gh"), readFileSync(join(native, "kubectl")), { mode: 0o700 });
  const ghArgv = ["run", "view", "123", "--log", "-R", "owner/project"];
  const ghRaw = Buffer.from(["linux", "windows", "macos"].map(job => Array.from({ length: 80 }, (_, index) =>
    job + "\tBuild\t2026-12-05T12:00:00.000Z " + (job === "windows" && index === 75
      ? "##[error] original build failure" : "exact common matrix payload ".repeat(8)) + "\n").join("")).join(""));
  select(ghRaw);
  const ghBefore = observedCalls().length, ghResult = invoke("gh " + ghArgv.join(" "));
  assert.equal(ghResult.status, 0); assert.equal(ghResult.signal, null); assert.equal(ghResult.stderr.length, 0);
  const ghText = ghResult.stdout.toString("utf8");
  const ghId = /\[full output: hugr-lean recall (gh-actions:[a-f0-9]{32})\]/.exec(ghText)?.[1];
  assert.ok(ghId, "existing GH document route must remain registered");
  assert.ok(ghResult.stdout.length < ghRaw.length); assert.ok(ghText.includes("##[error] original build failure"));
  expectOne(ghBefore, ghArgv, "existing GH capture");
  const ghRecall = success(node, [cli, "recall", ghId]);
  equalBytes(ghRecall.stdout, ghRaw, "existing GH installed recall"); assert.equal(ghRecall.stderr.length, 0); recalls++;
  writeFileSync(join(out, "existing-gh-capture.recall"), ghRecall.stdout);
  record("existing-gh-capture", ghResult, { disposition: "summary", argv: ghArgv, fixture: "finite synthetic matrix",
    originalBytes: ghRaw.length, originalSha256: sha(ghRaw), recalledSha256: sha(ghRecall.stdout), executions: 1 });
  const sample = manifest.cases.find(row => row.id === "Deployment-similar");
  const raw = readFileSync(join(fixtureRoot, sample.stdout)), argv = sample.receipt.argv.slice(1);
  const command = "kubectl " + argv.join(" ");
  nativeCase("native-baseline", argv, () => call("/bin/bash", ["-c", command]), raw);
  nativeCase("failed-command", argv, () => invoke(command), raw, { stderr: "original native failure\n", status: 27 });
  nativeCase("stderr-warning", argv, () => invoke(command), raw, { stderr: "original native warning\n" });
  for (const [label, data] of [["malformed", Buffer.from("original invalid JSON\n")],
    ["truncated", raw.subarray(0, raw.length - 8)], ["invalid-utf8", Buffer.concat([raw, Buffer.from([255])])],
    ["oversized", Buffer.concat(Array(13).fill(raw))]]) nativeCase(label, argv, () => invoke(command), data);
  const unsupported = [...argv, "--watch"];
  nativeCase("unsupported-command", unsupported, () => invoke("kubectl " + unsupported.join(" ")), raw);
  const mismatch = argv.map(value => value === sample.namespace ? "different-namespace" : value);
  nativeCase("namespace-mismatch", mismatch, () => invoke("kubectl " + mismatch.join(" ")), raw);
  const partial = JSON.parse(raw); partial.metadata.continue = "unconsumed-page";
  nativeCase("partial-list", argv, () => invoke(command), Buffer.from(JSON.stringify(partial)));
  nativeCase("internal-pipe", argv, () => invoke(command + " | cat"), raw);
  nativeCase("internal-file", argv, () => invoke(command + " > internal.json"), raw, { output: Buffer.alloc(0) });
  equalBytes(readFileSync(join(work, "internal.json")), raw, "internal output file");
  const fd = openSync(join(work, "external.json"), "w");
  try { nativeCase("external-file", argv, () => invoke(command, { stdio: ["ignore", fd, "pipe"] }), raw, { output: Buffer.alloc(0) }); }
  finally { closeSync(fd); }
  equalBytes(readFileSync(join(work, "external.json")), raw, "external output file");
  for (const [label, suffix] of [["external-fifo", " | cat"], ["merged-descriptors", " 2>&1"]])
    nativeCase(label, argv, () => call("/bin/bash", ["-c", quote(node) + " " + quote(shell) + " -c " + quote(command) + suffix]), raw);
  nativeCase("stdin-pipe", argv, () => invoke(command, { stdio: ["pipe", "pipe", "pipe"], input: Buffer.alloc(0) }), raw);
  const startup = join(temporary, "bash-env"); writeFileSync(startup, 'kubectl() { command kubectl "$@"; }\n');
  nativeCase("startup-capable", argv, () => invoke(command, { env: { ...env, BASH_ENV: startup } }), raw);
  const unavailable = join(temporary, "unavailable-home"); writeFileSync(unavailable, "not a directory");
  nativeCase("recovery-unavailable", argv, () => invoke(command, { env: { ...env, HOME: unavailable } }), raw);

  // Cancel after native completion while a real ambiguous storage lock blocks
  // publication. The installed package is not patched to simulate a slow save.
  const lock = join(home, ".cache/hugr-lean/raw/.lock"); mkdirSync(lock, { mode: 0o700 });
  try {
    select(raw);
    const before = observedCalls().length, child = spawn(node, [shell, "-c", command], options);
    const stdout = [], stderr = []; let timer;
    child.stdout.on("data", chunk => stdout.push(chunk)); child.stderr.on("data", chunk => stderr.push(chunk));
    const completed = new Promise((resolve, reject) => {
      timer = setTimeout(() => { child.kill("SIGKILL"); reject(new Error("pending recovery cancellation timed out")); }, 10000);
      child.once("error", reject); child.once("close", (code, signal) => resolve({ status: code, signal }));
    }).finally(() => clearTimeout(timer));
    await until(() => existsSync(marker), "native completion marker");
    const pid = Number(readFileSync(marker, "utf8")); assert.ok(Number.isSafeInteger(pid) && pid > 1);
    await until(() => !existsSync("/proc/" + pid), "native producer reaped");
    await delay(100);
    assert.equal(child.exitCode, null); assert.equal(child.signalCode, null); assert.equal(stdout.length, 0);
    assert.ok(child.kill("SIGTERM"));
    const result = { ...await completed, stdout: Buffer.concat(stdout), stderr: Buffer.concat(stderr) };
    assert.equal(result.status, null); assert.equal(result.signal, "SIGTERM");
    equalBytes(result.stdout, raw, "cancelled recovery original"); assert.equal(result.stderr.length, 0);
    expectOne(before, argv, "cancelled recovery"); assert.ok(existsSync(lock), "ambiguous lock must survive");
    record("pending-recovery-sigterm", result, { disposition: "native", argv, originalBytes: raw.length,
      originalSha256: sha(raw), executions: 1, nativeProducerReaped: true, ambiguousLockRetained: true });
  } finally { rmSync(lock, { recursive: true, force: true }); }

  // One ordinary per-user activation, using only this disposable home. The
  // configured SHELL opts in; direct kubectl and PATH Bash are still native.
  const profile = join(home, ".profile"); writeFileSync(profile, "export PATH=" + quote(env.PATH) + "\n");
  const readActivation = () => {
    const result = success("/bin/bash", ["-c", ". " + quote(profile) + '\nprintf "%s\\n%s\\n" "$SHELL" "$PATH"']);
    const [selected, path] = result.stdout.toString("utf8").trimEnd().split("\n"); assert.ok(selected && path);
    return { ...env, SHELL: selected, PATH: path };
  };
  const caller = 'const{spawnSync}=require("node:child_process");const r=spawnSync(process.env.SHELL,["-c",process.argv[1]],{stdio:["ignore","pipe","pipe"],maxBuffer:8388608,timeout:30000});if(r.error)throw r.error;process.stdout.write(r.stdout);process.stderr.write(r.stderr);process.exitCode=r.status??127;';
  const cleanCall = (executable, args, captured) => call("/bin/bash", ["-c", cleanDescriptors + 'exec "$@"',
    "lean-fixture", executable, ...args], { env: captured });
  const globalCaller = captured => cleanCall(node, ["-e", caller, command], captured);
  nativeCase("global-before-on", argv, () => globalCaller(readActivation()), raw);
  success(node, [cli, "on"]);
  const activated = readActivation(), globalRoot = join(env.XDG_CONFIG_HOME, "hugr-lean/global");
  assert.equal(activated.SHELL, join(globalRoot, "shell/bash"));
  assert.equal(activated.PATH.split(":")[0], join(globalRoot, "bin"));
  compactCase("global-configured-shell", argv, () => globalCaller(activated), raw);
  nativeCase("global-direct-producer", argv, () => cleanCall("kubectl", argv, activated), raw);
  nativeCase("global-path-shell", argv, () => cleanCall("bash", ["-c", command], activated), raw);
  success(node, [cli, "off"]);
  nativeCase("global-off-existing-shell", argv, () => globalCaller(activated), raw);
  const deactivated = readActivation(); assert.equal(deactivated.SHELL, env.SHELL);
  nativeCase("global-off-new-shell", argv, () => globalCaller(deactivated), raw);
  assert.deepEqual(inventory(installed), beforeInventory, "installed package changed during the proof");
  const report = { schema: "hugr-lean/kubectl-deployments-package/1", status: "PASS",
    candidate: process.env.CANDIDATE_SHA ?? process.env.GITHUB_SHA ?? null, node: process.version, platform: process.platform,
    packageSha256: packageSha, packageBytes: packageBytes.length, installedFiles: beforeInventory.length,
    installedInventorySha256: sha(JSON.stringify(beforeInventory)), runtimeOverlays: 0,
    sourceRun: manifest.sourceRun, sourceArtifact: manifest.sourceArtifact,
    sourceArchiveSha256: manifest.archiveSha256, archivedCases: manifest.cases.length,
    verifiedRecalls: recalls, invocations: observedCalls().length, outcomes,
    scope: "Installed Linux Bash captured-shell replay of retained cluster bytes; no new live cluster or model trial" };
  writeFileSync(join(out, "report.json"), JSON.stringify(report, null, 2) + "\n");
  console.log(JSON.stringify({ status: report.status, packageSha256: packageSha, archivedCases: report.archivedCases,
    verifiedRecalls: recalls, invocations: report.invocations, controls: outcomes.length - manifest.cases.length }));
} catch (error) {
  writeFileSync(join(out, "failure.json"), JSON.stringify({ status: "FAIL", error: String(error.stack ?? error),
    packageSha256: packageSha, outcomes }, null, 2) + "\n");
  throw error;
} finally { rmSync(temporary, { recursive: true, force: true }); }
