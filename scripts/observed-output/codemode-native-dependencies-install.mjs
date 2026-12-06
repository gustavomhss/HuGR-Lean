// One preparatory npm installation, owned by the existing Linux subreaper. No native/model calls.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { lstat, mkdir, open, readFile, writeFile } from "node:fs/promises";
import { performance } from "node:perf_hooks";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { NATIVE_DEPENDENCIES_SPEC, validateNativeDependencies, validateNativeDependencyReceipt, validateNativeNpmRuntime } from "./utility-client-dependencies.mjs";

const SELF = fileURLToPath(import.meta.url), ROOT = path.dirname(SELF);
const json = value => JSON.stringify(value, null, 2) + "\n";
const hash = bytes => createHash("sha256").update(bytes).digest("hex");
const errorRecord = error => ({ name: error?.name ?? "Error", message: error?.message ?? String(error) });
const digest = value => typeof value === "string" && /^[0-9a-f]{64}$/.test(value);
const positivePID = value => Number.isSafeInteger(value) && value > 0;
const EMPTY_SHA256 = hash("");
export const INSTALL_CAP = Object.freeze({ ownerMilliseconds: 120000, externalMilliseconds: 130000, emergencyGraceMilliseconds: 5000 });
export const NPM_CI_ARGUMENTS = Object.freeze(["ci", "--ignore-scripts", "--no-audit", "--no-fund", "--registry=https://registry.npmjs.org"]);
const ALLOWED_ENVIRONMENT = ["HOME", "LANG", "LC_ALL", "PATH", "NODE_EXTRA_CA_CERTS", "SSL_CERT_FILE"];
const PROXY_ENVIRONMENT = ["HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY", "NO_PROXY", "http_proxy", "https_proxy", "all_proxy", "no_proxy"];

function absolute(value, label) {
  assert(typeof value === "string" && path.isAbsolute(value) && path.resolve(value) === value, `${label} must be an absolute normalized path`);
  return value;
}
function timestamp(value) { assert.equal(new Date(value).toISOString(), value, "Invalid installation timestamp"); }
async function fileIdentity(file) {
  assert((await lstat(file)).isFile(), `Expected regular file: ${path.basename(file)}`);
  const state = createHash("sha256"); let bytes = 0;
  for await (const chunk of createReadStream(file)) { state.update(chunk); bytes += chunk.length; }
  return { bytes, sha256: state.digest("hex") };
}
const npmArguments = evidence => [...NPM_CI_ARGUMENTS, `--userconfig=${path.join(evidence, "npm-userconfig")}`,
  `--globalconfig=${path.join(evidence, "npm-globalconfig")}`, `--cache=${path.join(evidence, "cache")}`];

export function nativeDependencyInstallEnvironment(source, nodeExecutable) {
  absolute(source.HOME, "Original HOME"); absolute(nodeExecutable, "Node executable");
  const env = { HOME: source.HOME, PATH: `${path.dirname(nodeExecutable)}:/usr/bin:/bin`, LANG: "C.UTF-8", LC_ALL: "C.UTF-8" };
  for (const name of ["NODE_EXTRA_CA_CERTS", "SSL_CERT_FILE"]) if (source[name]) {
    assert.equal(typeof source[name], "string", `Invalid ${name} environment value`); env[name] = source[name];
  }
  for (const name of PROXY_ENVIRONMENT) if (source[name] !== undefined) {
    assert.equal(typeof source[name], "string", `Invalid ${name} environment value`); env[name] = source[name];
  }
  return env;
}
export function nativeDependencyInstallEnvironmentEvidence(env) {
  assert(Object.keys(env).every(name => [...ALLOWED_ENVIRONMENT, ...PROXY_ENVIRONMENT].includes(name)), "Unexpected installer environment key");
  assert(Object.values(env).every(value => typeof value === "string"));
  return { environment: Object.fromEntries(Object.entries(env).filter(([name]) => !PROXY_ENVIRONMENT.includes(name))),
    proxyEnvironment: Object.fromEntries(PROXY_ENVIRONMENT.map(name => [name, env[name] === undefined ?
      { present: false, bytes: null, sha256: null } : { present: true, bytes: Buffer.byteLength(env[name]), sha256: hash(env[name]) }])) };
}
function validateNpmReceipt(npm) {
  assert(npm && npm.schema === "native-npm-runtime-validation-1", "Missing complete npm runtime identity");
  timestamp(npm.validatedAt); absolute(npm.npmCLI, "npm CLI"); absolute(npm.packageRoot, "npm package root");
  assert.equal(path.basename(npm.npmCLI), "npm-cli.js"); assert.equal(path.basename(path.dirname(npm.npmCLI)), "bin");
  assert.equal(npm.packageRoot, path.dirname(path.dirname(npm.npmCLI)));
  for (const [field, expected] of Object.entries({ version: NATIVE_DEPENDENCIES_SPEC.npmVersion, cliSHA256: NATIVE_DEPENDENCIES_SPEC.npmCLI_SHA256,
    packageJSONSHA256: NATIVE_DEPENDENCIES_SPEC.npmPackageJSONSHA256, treeSHA256: NATIVE_DEPENDENCIES_SPEC.npmTreeSHA256,
    treeFiles: NATIVE_DEPENDENCIES_SPEC.npmTreeFiles, treeDirectories: NATIVE_DEPENDENCIES_SPEC.npmTreeDirectories,
    treeLinks: NATIVE_DEPENDENCIES_SPEC.npmTreeLinks, treeBytes: NATIVE_DEPENDENCIES_SPEC.npmTreeBytes, treeAlgorithm: NATIVE_DEPENDENCIES_SPEC.treeAlgorithm }))
    assert.equal(npm[field], expected, `Installation npm ${field} differs`);
}
function validateOwnedInstallation(report) {
  const proc = report.process, owner = report.ownership;
  assert(proc && owner, "Missing installation process or ownership receipt");
  assert(positivePID(proc.pid)); assert.equal(owner.pid, proc.pid); assert(positivePID(owner.workerPid)); assert.notEqual(owner.pid, owner.workerPid);
  assert.equal(proc.exitCode, 0); assert.equal(proc.signalCode, null); assert.equal(proc.spawnError, null);
  assert.equal(proc.requestedSignal, null);
  assert.equal(proc.timedOut, false); assert.equal(proc.forcedKill, false); assert.equal(proc.closeObserved, true);
  assert.equal(proc.remainingProcessGroupObserved, false); assert.equal(proc.cleanupComplete, true);
  assert.equal(proc.externalTimeoutMilliseconds, INSTALL_CAP.externalMilliseconds);
  assert(Number.isFinite(proc.elapsedMilliseconds) && proc.elapsedMilliseconds >= 0 && proc.elapsedMilliseconds <= INSTALL_CAP.externalMilliseconds);
  timestamp(proc.startedAt); timestamp(proc.finishedAt);
  assert.equal(owner.mechanism, "linux-prctl-child-subreaper"); assert.equal(owner.subreaper, true);
  assert.equal(owner.workerReturnCode, 0); assert.equal(owner.timedOut, false); assert.equal(owner.requestedSignal, null);
  assert.equal(owner.capMilliseconds, INSTALL_CAP.ownerMilliseconds); assert.equal(owner.executionReserveMilliseconds, 5000);
  assert(Number.isFinite(owner.elapsedMilliseconds) && owner.elapsedMilliseconds >= 0 && owner.elapsedMilliseconds <= INSTALL_CAP.ownerMilliseconds);
  assert.equal(owner.cleanupComplete, true); assert.deepEqual(owner.killedPids, []); assert.deepEqual(owner.remainingChildren, []);
  assert(Array.isArray(owner.descendantsBeforeCleanup) && Array.isArray(owner.reapedPids));
}

/** Read-only admission: no filesystem access, npm execution, inferred cleanup or partial-install reuse. */
export function validateNativeDependencyInstallation(report) {
  assert(report && report.schema === "native-dependency-installation-1", "Missing dependency installation receipt");
  assert.equal(report.status, "qualified"); assert.equal(report.failure, null); assert.equal(report.modelRequests, 0); assert.equal(report.installationAttempts, 1);
  assert.deepEqual(report.spec, NATIVE_DEPENDENCIES_SPEC, "Installation specification differs");
  assert.deepEqual(report.nodeRuntime, NATIVE_DEPENDENCIES_SPEC.nodeRuntime, "Installation Node identity differs");
  absolute(report.directory, "Installation directory"); absolute(report.evidenceDirectory, "Installation evidence directory");
  assert(report.directory !== report.evidenceDirectory && !report.directory.startsWith(report.evidenceDirectory + path.sep)
    && !report.evidenceDirectory.startsWith(report.directory + path.sep), "Installation and evidence directories overlap");
  absolute(report.nodeExecutable, "Installation Node executable"); validateNpmReceipt(report.npm);
  assert.deepEqual(report.command, { executable: report.nodeExecutable, arguments: [report.npm.npmCLI, ...npmArguments(report.evidenceDirectory)], cwd: report.directory });
  assert.deepEqual(report.configuration, { userConfig: { file: path.join(report.evidenceDirectory, "npm-userconfig"), bytes: 0, sha256: EMPTY_SHA256 },
    globalConfig: { file: path.join(report.evidenceDirectory, "npm-globalconfig"), bytes: 0, sha256: EMPTY_SHA256 }, cacheDirectory: path.join(report.evidenceDirectory, "cache") });
  const env = report.environment;
  assert(env && Object.keys(env).every(key => ALLOWED_ENVIRONMENT.includes(key)), "Unexpected inherited installation environment");
  assert.deepEqual(env, nativeDependencyInstallEnvironment(env, report.nodeExecutable), "Installation environment differs");
  assert(report.proxyEnvironment); assert.deepEqual(Object.keys(report.proxyEnvironment).sort(), [...PROXY_ENVIRONMENT].sort());
  for (const value of Object.values(report.proxyEnvironment)) {
    assert.deepEqual(Object.keys(value).sort(), ["bytes", "present", "sha256"]);
    assert.equal(typeof value.present, "boolean");
    if (value.present) assert(Number.isSafeInteger(value.bytes) && value.bytes >= 0 && digest(value.sha256));
    else { assert.equal(value.bytes, null); assert.equal(value.sha256, null); }
  }
  for (const field of ["installer", "supervisor", "dependencyHelper"]) assert(digest(report.sourceSHA256[field]), `Missing ${field} source identity`);
  timestamp(report.startedAt); timestamp(report.finishedAt);
  validateOwnedInstallation(report);
  validateNativeDependencyReceipt(report.validation, { stage: "source" });
  assert.equal(report.validation.directory, report.directory, "Installed tree receipt belongs to another directory");
  assert(report.startedAt <= report.npm.validatedAt && report.npm.validatedAt <= report.process.startedAt
    && report.process.startedAt <= report.process.finishedAt && report.process.finishedAt <= report.validation.validatedAt
    && report.validation.validatedAt <= report.finishedAt, "Installation timestamps are out of order");
  assert(Array.isArray(report.artifacts));
  assert.deepEqual(report.artifacts.map(item => item.file).sort(), ["descendants.json", "stderr.log", "stdout.log"]);
  assert(report.artifacts.every(item => digest(item.sha256) && Number.isSafeInteger(item.bytes) && item.bytes >= 0));
  return report;
}

async function supervise(command, environment, evidence) {
  const started = performance.now(), startedAt = new Date().toISOString();
  let stdout, stderr, child, spawnError = null, requestedSignal = null, timedOut = false, forcedKill = false, closeObserved = false, timer, emergency, ultimate;
  let exited = { exitCode: null, signalCode: null };
  const killGroup = signal => { if (!child?.pid) return; try { process.kill(-child.pid, signal); } catch (error) { if (error.code !== "ESRCH") spawnError ??= errorRecord(error); } };
  const interrupt = signal => { requestedSignal ??= signal; try { child?.kill(signal); } catch (error) { spawnError ??= errorRecord(error); } };
  const onInterrupt = () => interrupt("SIGINT"), onTerminate = () => interrupt("SIGTERM");
  try {
    stdout = await open(path.join(evidence, "stdout.log"), "wx", 0o600);
    stderr = await open(path.join(evidence, "stderr.log"), "wx", 0o600);
    child = spawn("/usr/bin/python3", [path.join(ROOT, "codemode-process-supervisor.py"), evidence, String(INSTALL_CAP.ownerMilliseconds),
      command.executable, ...command.arguments], { cwd: command.cwd, env: environment, detached: true, stdio: ["ignore", stdout.fd, stderr.fd] });
    process.once("SIGINT", onInterrupt); process.once("SIGTERM", onTerminate);
    exited = await new Promise(resolve => {
      const finish = value => { clearTimeout(timer); clearTimeout(emergency); clearTimeout(ultimate); resolve(value); };
      child.once("error", error => { spawnError = errorRecord(error); finish({ exitCode: null, signalCode: null }); });
      child.once("close", (exitCode, signalCode) => { closeObserved = true; finish({ exitCode, signalCode }); });
      timer = setTimeout(() => {
        timedOut = true; forcedKill = true; interrupt("SIGTERM");
        emergency = setTimeout(() => killGroup("SIGKILL"), INSTALL_CAP.emergencyGraceMilliseconds);
        ultimate = setTimeout(() => { killGroup("SIGKILL"); finish({ exitCode: child.exitCode, signalCode: child.signalCode }); }, INSTALL_CAP.emergencyGraceMilliseconds * 2);
      }, INSTALL_CAP.externalMilliseconds);
    });
  } catch (error) { spawnError = errorRecord(error); }
  finally {
    clearTimeout(timer); clearTimeout(emergency); clearTimeout(ultimate);
    process.removeListener("SIGINT", onInterrupt); process.removeListener("SIGTERM", onTerminate);
    await Promise.all([stdout, stderr].filter(Boolean).map(handle => handle.close()));
  }
  let remainingProcessGroupObserved = false;
  if (child?.pid) try { process.kill(-child.pid, 0); remainingProcessGroupObserved = true; } catch (error) { if (error.code !== "ESRCH") remainingProcessGroupObserved = true; }
  if (remainingProcessGroupObserved) { forcedKill = true; killGroup("SIGKILL"); }
  let ownership = null, receiptFailure = null;
  try { ownership = JSON.parse(await readFile(path.join(evidence, "descendants.json"), "utf8")); }
  catch (error) { receiptFailure = errorRecord(error); }
  const proc = { startedAt, finishedAt: new Date().toISOString(), elapsedMilliseconds: performance.now() - started,
    externalTimeoutMilliseconds: INSTALL_CAP.externalMilliseconds, pid: child?.pid ?? null, ...exited, timedOut,
    forcedKill, spawnError, requestedSignal, closeObserved, remainingProcessGroupObserved,
    cleanupComplete: closeObserved && !spawnError && !remainingProcessGroupObserved && ownership?.cleanupComplete === true };
  return { process: proc, ownership, receiptFailure };
}

export async function installNativeDependencies({ npmCLI, out, evidence }) {
  assert(npmCLI && out && evidence, "npm CLI, fresh output and fresh evidence paths are required");
  npmCLI = path.resolve(npmCLI); out = path.resolve(out); evidence = path.resolve(evidence);
  assert(out !== evidence && !out.startsWith(evidence + path.sep) && !evidence.startsWith(out + path.sep), "Keep installation and evidence directories separate");
  await mkdir(evidence, { recursive: false });
  const report = { schema: "native-dependency-installation-1", status: "failed", startedAt: new Date().toISOString(), finishedAt: null,
    spec: structuredClone(NATIVE_DEPENDENCIES_SPEC), directory: out, evidenceDirectory: evidence, nodeExecutable: process.execPath,
    nodeRuntime: null, npm: null, command: null, configuration: null, environment: null, proxyEnvironment: null, sourceSHA256: {},
    process: null, ownership: null, validation: null, artifacts: [], installationAttempts: 0, modelRequests: 0, failure: null };
  try {
    assert.equal(process.platform, "linux", "Native dependency installation is qualified on Linux only");
    report.nodeRuntime = { version: process.version, executableSHA256: (await fileIdentity(process.execPath)).sha256 };
    assert.deepEqual(report.nodeRuntime, NATIVE_DEPENDENCIES_SPEC.nodeRuntime, "Changed installation Node runtime");
    report.npm = await validateNativeNpmRuntime({ npmCLI }); validateNpmReceipt(report.npm);
    const packageInput = await readFile(path.join(ROOT, "native-dependencies/package.json"));
    const lockInput = await readFile(path.join(ROOT, "native-dependencies/package-lock.json"));
    assert.equal(hash(packageInput), NATIVE_DEPENDENCIES_SPEC.packageJSONSHA256); assert.equal(hash(lockInput), NATIVE_DEPENDENCIES_SPEC.packageLockSHA256);
    await mkdir(out, { recursive: false });
    await writeFile(path.join(out, "package.json"), packageInput, { flag: "wx" });
    await writeFile(path.join(out, "package-lock.json"), lockInput, { flag: "wx" });
    for (const name of ["npm-userconfig", "npm-globalconfig"]) await writeFile(path.join(evidence, name), "", { flag: "wx", mode: 0o600 });
    await mkdir(path.join(evidence, "cache"));
    const environment = nativeDependencyInstallEnvironment(process.env, process.execPath);
    Object.assign(report, nativeDependencyInstallEnvironmentEvidence(environment));
    report.configuration = { userConfig: { file: path.join(evidence, "npm-userconfig"), bytes: 0, sha256: EMPTY_SHA256 },
      globalConfig: { file: path.join(evidence, "npm-globalconfig"), bytes: 0, sha256: EMPTY_SHA256 }, cacheDirectory: path.join(evidence, "cache") };
    report.command = { executable: process.execPath, arguments: [npmCLI, ...npmArguments(evidence)], cwd: out };
    for (const [key, file] of Object.entries({ installer: SELF, supervisor: path.join(ROOT, "codemode-process-supervisor.py"), dependencyHelper: path.join(ROOT, "utility-client-dependencies.mjs") }))
      report.sourceSHA256[key] = (await fileIdentity(file)).sha256;
    await writeFile(path.join(evidence, "command.json"), json({ command: report.command, environment: report.environment,
      proxyEnvironment: report.proxyEnvironment, configuration: report.configuration }), { flag: "wx" });
    report.installationAttempts = 1;
    const result = await supervise(report.command, environment, evidence);
    report.process = result.process; report.ownership = result.ownership;
    if (result.receiptFailure) throw new Error("Installation ownership receipt unavailable: " + result.receiptFailure.message);
    validateOwnedInstallation(report);
    report.validation = await validateNativeDependencies({ dependenciesRoot: out });
    report.status = "qualified";
  } catch (error) { report.failure = errorRecord(error); }
  for (const file of ["stdout.log", "stderr.log", "descendants.json"]) try {
    report.artifacts.push({ file, ...await fileIdentity(path.join(evidence, file)) });
  } catch (error) { if (report.installationAttempts) { report.status = "failed"; report.failure ??= errorRecord(error); } }
  report.finishedAt = new Date().toISOString();
  if (!report.failure) try { validateNativeDependencyInstallation(report); } catch (error) { report.failure = errorRecord(error); }
  if (report.failure) report.status = "failed";
  await writeFile(path.join(evidence, "report.json"), json(report), { flag: "wx" });
  assert.equal(report.status, "qualified", `Native dependency installation failed; evidence retained at ${evidence}`);
  return report;
}

if (process.argv[1] && path.resolve(process.argv[1]) === SELF) {
  const { values } = parseArgs({ options: { "npm-cli": { type: "string" }, out: { type: "string" }, evidence: { type: "string" } } });
  installNativeDependencies({ npmCLI: values["npm-cli"], out: values.out, evidence: values.evidence })
    .then(report => console.log(json({ status: report.status, directory: report.directory, evidence: report.evidenceDirectory, modelRequests: report.modelRequests })))
    .catch(error => { console.error(error.message); process.exitCode = 1; });
}
