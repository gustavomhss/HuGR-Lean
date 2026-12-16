// Installed replay of retained test and completed IaC reports; no producer/model campaign.
// Process/package controls adapted from this MIT repository's
// scripts/kubectl-deployments-package.mjs at fc5f8ef87497d207f5458a29c9f3e93afc1b9744.
import { primeOmniCache } from "./omni-offline-cache.mjs";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { closeSync, existsSync, mkdirSync, mkdtempSync, openSync, readFileSync, readdirSync,
  realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, isAbsolute, join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";

import { verifyTestReportSource, verifyIacEventSource, verifyJestReportSource } from "./readable-reports-source-oracle.mjs";
import { evaluateReportReduction } from "./readable-reports-reduction.mjs";

assert.equal(process.platform, "linux", "The captured-shell proof is Linux only");
const root = fileURLToPath(new URL("../", import.meta.url)), out = process.argv[2], suppliedArchive = process.argv[3];
assert.ok(out && isAbsolute(out), "Pass an absolute evidence directory");
assert.equal(process.argv.length <= 4, true, "Usage: readable-reports-package.mjs EVIDENCE [ARCHIVE]");
if (suppliedArchive) {
  assert.ok(isAbsolute(suppliedArchive), "The supplied archive path must be absolute");
  assert.match(process.env.ARCHIVE_SHA256 ?? "", /^[a-f0-9]{64}$/, "Supplied archive requires its qualified SHA-256");
}
mkdirSync(out, { recursive: true });
const sha = value => createHash("sha256").update(value).digest("hex");
const quote = value => "'" + value.replaceAll("'", "'\\''") + "'";
const manifests = ["test-reports", "iac-events"].map(name => ({ name,
  directory: join(root, "fixtures", name),
  manifest: JSON.parse(readFileSync(join(root, "fixtures", name, "manifest.json"), "utf8")) }));
const cases = manifests.flatMap(group => group.manifest.cases.map(row => ({ ...row,
  group: group.name, fixtureRoot: group.directory,
  currentExpected: row.family === "jest" && row.status === 0 ? "summary" : row.expected })));
assert.equal(cases.length, 44);
assert.equal(new Set(cases.map(row => row.id)).size, cases.length);
const temporary = mkdtempSync(join(tmpdir(), "lean-readable-reports-"));
const work = join(temporary, "work"), home = join(temporary, "home"), native = join(temporary, "native");
const consumer = join(temporary, "consumer"), active = join(temporary, "active.json"), marker = join(temporary, "completed");
const callsFile = join(temporary, "calls.jsonl"), dataFile = join(temporary, "stdout.bin");
for (const directory of [work, home, native, consumer]) mkdirSync(directory);
const node = process.execPath;
const env = { HOME: home, XDG_CONFIG_HOME: join(temporary, "config"),
  PATH: [native, dirname(node), "/usr/bin", "/bin"].join(":"), SHELL: "/bin/bash",
  HUGR_LEAN_REAL_SHELL: "/bin/bash", TERM: "dumb", LANG: "C.UTF-8", LC_ALL: "C.UTF-8", TZ: "UTC",
  REPORT_PROOF_SENTINEL: "unchanged-fixture-environment" };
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
  assert.deepEqual(calls.at(-1), { argv, cwd: work, sentinel: env.REPORT_PROOF_SENTINEL }, label + " invocation");
}
function select(raw, { stderr = "", status = 0 } = {}) {
  writeFileSync(dataFile, raw);
  writeFileSync(active, JSON.stringify({ stderr, status }));
  rmSync(marker, { force: true });
}
function record(label, result, extra) {
  const stdout = result.stdout ?? Buffer.alloc(0), stderr = result.stderr ?? Buffer.alloc(0);
  const input = readFileSync(dataFile), inputPath = label + ".input";
  writeFileSync(join(out, inputPath), input);
  writeFileSync(join(out, label + ".stdout"), stdout); writeFileSync(join(out, label + ".stderr"), stderr);
  outcomes.push({ label, status: result.status ?? null, signal: result.signal ?? null,
    input: { path: inputPath, bytes: input.length, sha256: sha(input) },
    stdoutBytes: stdout.length, stdoutSha256: sha(stdout), stderrBytes: stderr.length, stderrSha256: sha(stderr), ...extra });
}
function nativeCase(label, argv, run, raw, { stderr = "", status = 0, output = raw, evidence = {} } = {}) {
  select(raw, { stderr, status });
  const before = observedCalls().length, result = run();
  assert.equal(result.signal, null, label); assert.equal(result.status, status, label);
  equalBytes(result.stdout ?? Buffer.alloc(0), output, label + " stdout");
  equalBytes(result.stderr ?? Buffer.alloc(0), Buffer.from(stderr), label + " stderr");
  expectOne(before, argv, label);
  record(label, result, { disposition: "native", argv, originalBytes: raw.length, originalSha256: sha(raw), executions: 1, ...evidence });
}
function retainRedirect(label, file, expected) {
  const bytes = readFileSync(file), path = label + ".redirected.json";
  equalBytes(bytes, expected, label + " redirected file"); writeFileSync(join(out, path), bytes);
  assert.equal(outcomes.at(-1)?.label, label);
  outcomes.at(-1).redirected = { path, bytes: bytes.length, sha256: sha(bytes) };
}
function compactCase(label, row, run, raw, evidence = {}, originalStderr = Buffer.alloc(0)) {
  select(raw, { stderr: originalStderr.toString("utf8") });
  const before = observedCalls().length, result = run();
  assert.equal(result.signal, null); assert.equal(result.status, 0);
  equalBytes(result.stderr, originalStderr, label + " unchanged native stderr");
  const text = result.stdout.toString("utf8");
  const id = /\[full output: hugr-lean recall ([a-f0-9]{32})\]\n$/.exec(text)?.[1];
  assert.ok(id, label + " has no installed recovery receipt");
  assert.ok(result.stdout.length < raw.length, label + " must be smaller including recovery");
  assert.ok(text.includes("# original " + raw.length + " bytes SHA-256 " + sha(raw) + "\n"));
  let oracle;
  if (row.family === "jest") oracle = verifyJestReportSource(raw.toString("utf8"), text);
  else if (row.group === "test-reports") oracle = verifyTestReportSource(raw.toString("utf8"), text, row.family);
  else if (row.group === "iac-events") oracle = verifyIacEventSource(raw.toString("utf8"), text);
  else {
    const items = JSON.parse(raw).items;
    for (const item of items) {
      assert.ok(text.includes("Node " + item.metadata.name + " (source /items/"));
      assert.ok(text.includes("uid: " + item.metadata.uid + "\n"));
    }
    oracle = { existingNodeRoute: true, nodes: items.length };
  }
  expectOne(before, row.argv, label);
  const recalled = success(node, [cli, "recall", id]);
  equalBytes(recalled.stdout, raw, label + " installed full recall"); assert.equal(recalled.stderr.length, 0);
  writeFileSync(join(out, label + ".recall"), recalled.stdout); recalls++;
  record(label, result, { disposition: "summary", argv: row.argv, sourceCase: row.id,
    originalBytes: raw.length, originalSha256: sha(raw), recalledSha256: sha(recalled.stdout),
    reductionBytesPercent: 100 * (1 - result.stdout.length / raw.length),
    combinedReductionBytesPercent: 100 * (1 - (result.stdout.length + originalStderr.length) / (raw.length + originalStderr.length)),
    executions: 1, oracle, ...evidence });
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
  let packed;
  if (suppliedArchive) {
    // Release verifies the closed handoff before/after this proof. Never rebuild
    // or repack the supplied publication archive, and retain evidence elsewhere.
    packed = JSON.parse(readFileSync(join(dirname(suppliedArchive), "pack.json"), "utf8"));
  } else {
    const packing = success(node, [npm, "pack", "--json", "--pack-destination", temporary], { cwd: root, env: npmEnv });
    writeFileSync(join(out, "pack.stdout"), packing.stdout); writeFileSync(join(out, "pack.stderr"), packing.stderr);
    // npm retains lifecycle stdout before its final, unindented JSON array.
    const packText = packing.stdout.toString("utf8"), jsonStart = packText.lastIndexOf("\n[");
    packed = JSON.parse(jsonStart < 0 ? packText : packText.slice(jsonStart + 1));
  }
  assert.equal(packed.length, 1);
  const version = JSON.parse(readFileSync(join(root, "package.json"), "utf8")).version;
  assert.equal(packed[0].name, "hugr-lean"); assert.equal(packed[0].version, version);
  assert.equal(packed[0].filename, "hugr-lean-" + version + ".tgz");
  const tarball = suppliedArchive ?? join(temporary, packed[0].filename), packageBytes = readFileSync(tarball);
  if (suppliedArchive) {
    assert.equal(basename(suppliedArchive), packed[0].filename);
    assert.equal(sha(packageBytes), process.env.ARCHIVE_SHA256, "supplied qualified archive digest");
    assert.equal(process.env.PACKAGE_VERSION, version, "supplied qualified archive version");
  }
  packageSha = sha(packageBytes); writeFileSync(join(out, packed[0].filename), packageBytes);
  writeFileSync(join(out, "pack.json"), JSON.stringify(packed, null, 2) + "\n");
  writeFileSync(join(consumer, "package.json"), '{"name":"readable-reports-proof-consumer","private":true,"type":"module"}\n');
  primeOmniCache(npmEnv, npm);
  success(node, [npm, "install", "--offline", "--ignore-scripts", "--no-audit", "--no-fund", tarball], { cwd: consumer, env: npmEnv });
  installed = join(consumer, "node_modules/hugr-lean"); cli = join(installed, "dist/cli/index.js");
  assert.equal(JSON.parse(readFileSync(join(installed, "package.json"), "utf8")).version, version);
  shell = join(installed, "dist/cli/shell.js");
  assert.ok(!existsSync(join(installed, "scripts")), "no research installer in runtime");
  const beforeInventory = inventory(installed);
  for (const path of ["dist/cli/kubectl-deployments.js", "dist/profiles/kubectl-deployments.js",
    "dist/cli/kubectl-replicasets.js", "dist/profiles/kubectl-replicasets.js",
    "dist/cli/kubectl-nodes.js", "dist/profiles/kubectl-nodes.js",
    "dist/cli/test-report-summary.js", "dist/profiles/test-report-summary.js",
    "dist/cli/iac-event-summary.js", "dist/profiles/iac-event-summary.js"])
    assert.ok(beforeInventory.some(file => file.path === path), "missing packaged module: " + path);
  writeFileSync(join(out, "installed-inventory.json"), JSON.stringify(beforeInventory, null, 2) + "\n");
  for (const program of new Set([...cases.map(row => row.argv[0]), "kubectl"])) {
    assert.match(program, /^[a-z][a-z0-9-]+$/);
    writeFileSync(join(native, program), "#!" + node + "\n" + `const fs = require("node:fs");
const selected = JSON.parse(fs.readFileSync(${JSON.stringify(active)}, "utf8"));
fs.appendFileSync(${JSON.stringify(callsFile)}, JSON.stringify({ argv: [${JSON.stringify(program)}, ...process.argv.slice(2)], cwd: process.cwd(), sentinel: process.env.REPORT_PROOF_SENTINEL }) + "\\n");
process.exitCode = selected.status;
if (selected.stderr) process.stderr.write(selected.stderr);
process.stdout.write(fs.readFileSync(${JSON.stringify(dataFile)}), () => fs.writeFileSync(${JSON.stringify(marker)}, String(process.pid)));
`, { mode: 0o700 });
  }
  for (const row of cases) {
    assert.match(row.id, /^[a-zA-Z0-9][a-zA-Z0-9_.-]+$/);
    const raw = readFileSync(join(row.fixtureRoot, row.stdout)), error = readFileSync(join(row.fixtureRoot, row.stderr));
    assert.equal(raw.length, row.stdoutBytes); assert.equal(sha(raw), row.stdoutSha256);
    assert.equal(error.length, row.stderrBytes); assert.equal(sha(error), row.stderrSha256);
    assert.equal(row.command, row.argv.join(" ")); assert.ok(["summary", "native"].includes(row.expected));
    const evidence = { group: row.group, sourceCase: row.id, originalStatus: row.status,
      originalStderrSha256: sha(error), originalExpected: row.expected };
    if (row.currentExpected === "summary") {
      assert.equal(row.status, 0); if (row.family !== "jest") assert.equal(error.length, 0);
      compactCase(row.id, row, () => invoke(row.command), raw, evidence, error);
    } else nativeCase(row.id, row.argv, () => invoke(row.command), raw,
      { status: row.status, stderr: error.toString("utf8"), evidence });
  }
  const samples = ["vitest", "playwright", "terraform", "tofu", "jest"].map(program => {
    const row = cases.find(row => row.argv[0] === program && row.currentExpected === "summary"); assert.ok(row, program);
    return { row, raw: readFileSync(join(row.fixtureRoot, row.stdout)) };
  });
  const unavailable = join(temporary, "unavailable-home"); writeFileSync(unavailable, "not a directory");
  for (const { row, raw } of samples) {
    const program = row.argv[0], evidence = { sourceCase: row.id, group: row.group };
    nativeCase(program + "-native-baseline", row.argv, () => call("/bin/bash", ["-c", row.command]), raw, { evidence });
    nativeCase(program + "-failed-command", row.argv, () => invoke(row.command), raw,
      { status: 27, stderr: "original producer failure\n", evidence });
    if (program === "jest") compactCase(program + "-stderr-warning", row, () => invoke(row.command), raw, evidence, Buffer.from("original producer warning\n"));
    else nativeCase(program + "-stderr-warning", row.argv, () => invoke(row.command), raw,
      { stderr: "original producer warning\n", evidence });
    for (const [name, bytes] of [["malformed", Buffer.from("original invalid report\n")],
      ["truncated", raw.subarray(0, raw.length - 9)], ["invalid-utf8", Buffer.concat([raw, Buffer.from([255])])]])
      nativeCase(program + "-" + name, row.argv, () => invoke(row.command), bytes,
        { evidence: { ...evidence, transformation: name } });
    const unsupported = [...row.argv, "--unexpected-lean-control"];
    nativeCase(program + "-unsupported-command", unsupported, () => invoke(unsupported.join(" ")), raw, { evidence });
    nativeCase(program + "-quoted-command", row.argv,
      () => invoke(quote(row.argv[0]) + " " + row.argv.slice(1).join(" ")), raw, { evidence });
    nativeCase(program + "-recovery-unavailable", row.argv,
      () => invoke(row.command, { env: { ...env, HOME: unavailable } }), raw, { evidence });
    nativeCase(program + "-internal-pipe", row.argv, () => invoke(row.command + " | cat"), raw, { evidence });
    nativeCase(program + "-internal-file", row.argv, () => invoke(row.command + " > redirected.json"), raw,
      { output: Buffer.alloc(0), evidence });
    retainRedirect(program + "-internal-file", join(work, "redirected.json"), raw);
  }
  const { row: first, raw: firstRaw } = samples[0];
  const firstEvidence = { sourceCase: first.id, group: first.group };
  const oversized = Buffer.concat(Array(Math.ceil(1048577 / firstRaw.length)).fill(firstRaw));
  nativeCase("oversized", first.argv, () => invoke(first.command), oversized,
    { evidence: { ...firstEvidence, transformation: "repeat original through more than 1 MiB" } });
  const fd = openSync(join(work, "external.json"), "w");
  try { nativeCase("external-file", first.argv, () => invoke(first.command, { stdio: ["ignore", fd, "pipe"] }), firstRaw,
    { output: Buffer.alloc(0), evidence: firstEvidence }); }
  finally { closeSync(fd); }
  retainRedirect("external-file", join(work, "external.json"), firstRaw);
  for (const [label, suffix] of [["external-fifo", " | cat"], ["merged-descriptors", " 2>&1"]])
    nativeCase(label, first.argv, () => call("/bin/bash", ["-c", quote(node) + " " + quote(shell) + " -c " + quote(first.command) + suffix]),
      firstRaw, { evidence: firstEvidence });
  nativeCase("stdin-pipe", first.argv, () => invoke(first.command, { stdio: ["pipe", "pipe", "pipe"], input: Buffer.alloc(0) }),
    firstRaw, { evidence: firstEvidence });
  const startup = join(temporary, "bash-env"); writeFileSync(startup, "# fixture startup environment\n");
  nativeCase("startup-capable", first.argv, () => invoke(first.command, { env: { ...env, BASH_ENV: startup } }),
    firstRaw, { evidence: firstEvidence });
  // Cancel after native completion while a real ambiguous storage lock blocks
  // publication. The installed package is not patched to simulate a slow save.
  const lock = join(home, ".cache/hugr-lean/raw/.lock"); mkdirSync(lock, { mode: 0o700 });
  try {
    for (const { row, raw: original } of samples) {
      const label = row.argv[0] + "-pending-recovery-sigterm", arguments_ = row.argv;
      select(original);
      const before = observedCalls().length, child = spawn(node, [shell, "-c", row.command], options);
      const stdout = [], stderr = []; let timer;
      child.stdout.on("data", chunk => stdout.push(chunk)); child.stderr.on("data", chunk => stderr.push(chunk));
      const completed = new Promise((resolve, reject) => {
        timer = setTimeout(() => { child.kill("SIGKILL"); reject(new Error(label + " timed out")); }, 10000);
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
      equalBytes(result.stdout, original, label + " original"); assert.equal(result.stderr.length, 0);
      expectOne(before, arguments_, label); assert.ok(existsSync(lock), "ambiguous lock must survive");
      record(label, result, { disposition: "native", argv: arguments_, originalBytes: original.length,
        originalSha256: sha(original), executions: 1, nativeProducerReaped: true, ambiguousLockRetained: true,
        sourceCase: row.id, group: row.group });
    }
  } finally { rmSync(lock, { recursive: true, force: true }); }

  const profile = join(home, ".profile"); writeFileSync(profile, "export PATH=" + quote(env.PATH) + "\n");
  const readActivation = () => {
    const result = success("/bin/bash", ["-c", ". " + quote(profile) + '\nprintf "%s\\n%s\\n" "$SHELL" "$PATH"']);
    const [selected, path] = result.stdout.toString("utf8").trimEnd().split("\n"); assert.ok(selected && path);
    return { ...env, SHELL: selected, PATH: path };
  };
  const caller = 'const{spawnSync}=require("node:child_process");const r=spawnSync(process.env.SHELL,["-c",process.argv[1]],{stdio:["ignore","pipe","pipe"],maxBuffer:8388608,timeout:30000});if(r.error)throw r.error;process.stdout.write(r.stdout);process.stderr.write(r.stderr);process.exitCode=r.status??127;';
  const cleanCall = (executable, args, captured) => call("/bin/bash", ["-c", cleanDescriptors + 'exec "$@"',
    "lean-fixture", executable, ...args], { env: captured });
  const globalCaller = (captured, command) => cleanCall(node, ["-e", caller, command], captured);
  nativeCase("global-before-on", first.argv, () => globalCaller(readActivation(), first.command), firstRaw, { evidence: firstEvidence });
  success(node, [cli, "on"]);
  const activated = readActivation(), globalRoot = join(env.XDG_CONFIG_HOME, "hugr-lean/global");
  assert.equal(activated.SHELL, join(globalRoot, "shell/bash"));
  assert.equal(activated.PATH.split(":")[0], join(globalRoot, "bin"));
  for (const { row, raw } of samples) {
    compactCase(row.argv[0] + "-global-configured-shell", row, () => globalCaller(activated, row.command), raw);
    nativeCase(row.argv[0] + "-global-direct-producer", row.argv,
      () => cleanCall(row.argv[0], row.argv.slice(1), activated), raw, { evidence: { sourceCase: row.id, group: row.group } });
  }
  nativeCase("global-path-shell", first.argv, () => cleanCall("bash", ["-c", first.command], activated), firstRaw, { evidence: firstEvidence });
  const nodeRaw = readFileSync(join(root, "fixtures/kubectl-deployments/Node-all.json"));
  const nodeRow = { id: "Node-all", group: "existing-node", argv: ["kubectl", "get", "nodes", "--chunk-size=0", "-o", "json"] };
  compactCase("existing-node-capture", nodeRow, () => globalCaller(activated, nodeRow.argv.join(" ")), nodeRaw);
  success(node, [cli, "off"]);
  nativeCase("global-off-existing-shell", first.argv, () => globalCaller(activated, first.command), firstRaw, { evidence: firstEvidence });
  const deactivated = readActivation(); assert.equal(deactivated.SHELL, env.SHELL);
  nativeCase("global-off-new-shell", first.argv, () => globalCaller(deactivated, first.command), firstRaw, { evidence: firstEvidence });
  assert.deepEqual(inventory(installed), beforeInventory, "installed package changed during the proof");
  const calls = readFileSync(callsFile);
  assert.equal(observedCalls().length, outcomes.length, "every producer invocation has one retained outcome");
  writeFileSync(join(out, "calls.jsonl"), calls);
  writeFileSync(join(out, "source-manifests.json"), JSON.stringify(manifests.map(({ name, manifest }) => ({ name, manifest })), null, 2) + "\n");
  assert.equal(sha(readFileSync(tarball)), packageSha, "the installed archive must remain unchanged");
  const reduction = evaluateReportReduction(outcomes);
  writeFileSync(join(out, "reduction.json"), JSON.stringify(reduction, null, 2) + "\n");
  assert.equal(reduction.status, "PASS", "readable report reduction acceptance failed; see reduction.json");
  const report = { schema: "hugr-lean/readable-reports-package/1", status: "PASS",
    candidate: process.env.CANDIDATE_SHA ?? process.env.GITHUB_SHA ?? null, node: process.version, platform: process.platform,
    archiveMode: suppliedArchive ? "supplied-archive" : "ordinary-pack", packageVersion: version,
    packageFilename: packed[0].filename, run: process.env.GITHUB_RUN_ID ?? null,
    runAttempt: process.env.GITHUB_RUN_ATTEMPT ?? null, workflow: process.env.GITHUB_WORKFLOW_SHA ?? null,
    workflowRef: process.env.GITHUB_WORKFLOW_REF ?? null,
    packageSha256: packageSha, packageBytes: packageBytes.length, installedFiles: beforeInventory.length,
    installedInventorySha256: sha(JSON.stringify(beforeInventory)), runtimeOverlays: 0,
    archivedCases: cases.length, archiveCounts: Object.fromEntries(manifests.map(group => [group.name, {
      total: group.manifest.cases.length, summary: cases.filter(row => row.group === group.name && row.currentExpected === "summary").length,
      native: cases.filter(row => row.group === group.name && row.currentExpected === "native").length }])),
    verifiedRecalls: recalls, invocations: observedCalls().length, callsSha256: sha(calls), reduction, outcomes,
    scope: "Installed Linux Bash captured-shell replay of retained test and completed IaC reports; no new producer or model campaign" };
  writeFileSync(join(out, "report.json"), JSON.stringify(report, null, 2) + "\n");
  console.log(JSON.stringify({ status: report.status, packageSha256: packageSha, archivedCases: cases.length,
    verifiedRecalls: recalls, invocations: report.invocations, controls: outcomes.length - cases.length }));
} catch (error) {
  if (existsSync(callsFile)) writeFileSync(join(out, "calls.jsonl"), readFileSync(callsFile));
  writeFileSync(join(out, "failure.json"), JSON.stringify({ status: "FAIL", error: String(error.stack ?? error), packageSha256: packageSha, outcomes }, null, 2) + "\n");
  throw error;
} finally { rmSync(temporary, { recursive: true, force: true }); }
