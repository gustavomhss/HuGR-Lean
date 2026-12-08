import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
// @ts-expect-error Research-only installer is not part of the published TypeScript package.
import { INSTALL_CAP, NPM_CI_ARGUMENTS, nativeDependencyInstallEnvironment, nativeDependencyInstallEnvironmentEvidence, validateNativeDependencyInstallation } from "../scripts/observed-output/codemode-native-dependencies-install.mjs";
// @ts-expect-error Research-only dependency validator does not ship declarations.
import { NATIVE_DEPENDENCIES_SPEC } from "../scripts/observed-output/utility-client-dependencies.mjs";

type Data = Record<string, any>;
const sha = (text: string) => createHash("sha256").update(text).digest("hex");

// Synthetic schema fixture only. No process, installation, native client or provider is run by these tests.
export function installation(): Data {
  const spec = structuredClone(NATIVE_DEPENDENCIES_SPEC), at = "2026-12-06T00:00:00.000Z";
  const directory = "/tmp/synthetic-native-dependencies", evidenceDirectory = "/tmp/synthetic-installation-evidence";
  const nodeExecutable = "/synthetic/node/bin/node", cliPath = "/synthetic/node/lib/node_modules/npm/bin/npm-cli.js";
  const validation = { schema: "native-dependency-validation-1", stage: "source", validatedAt: at, directory,
    spec: structuredClone(spec), isolation: null, ...Object.fromEntries(["packageJSONSHA256", "packageLockSHA256", "treeSHA256", "treeFiles", "treeDirectories", "treeLinks", "treeBytes"].map(key => [key, spec[key]])) };
  return { schema: "native-dependency-installation-1", status: "qualified", startedAt: at, finishedAt: at,
    spec, directory, evidenceDirectory, nodeExecutable, nodeRuntime: structuredClone(spec.nodeRuntime),
    npm: { schema: "native-npm-runtime-validation-1", validatedAt: at, version: spec.npmVersion, npmCLI: cliPath,
      packageRoot: "/synthetic/node/lib/node_modules/npm", cliSHA256: spec.npmCLI_SHA256, packageJSONSHA256: spec.npmPackageJSONSHA256,
      treeSHA256: spec.npmTreeSHA256, treeFiles: spec.npmTreeFiles, treeDirectories: spec.npmTreeDirectories,
      treeLinks: spec.npmTreeLinks, treeBytes: spec.npmTreeBytes, treeAlgorithm: spec.treeAlgorithm },
    command: { executable: nodeExecutable, arguments: [cliPath, ...NPM_CI_ARGUMENTS,
      `--userconfig=${evidenceDirectory}/npm-userconfig`, `--globalconfig=${evidenceDirectory}/npm-globalconfig`, `--cache=${evidenceDirectory}/cache`], cwd: directory },
    configuration: { userConfig: { file: evidenceDirectory + "/npm-userconfig", bytes: 0, sha256: sha("") },
      globalConfig: { file: evidenceDirectory + "/npm-globalconfig", bytes: 0, sha256: sha("") }, cacheDirectory: evidenceDirectory + "/cache" },
    environment: { HOME: "/synthetic/original-home", PATH: "/synthetic/node/bin:/usr/bin:/bin", LANG: "C.UTF-8", LC_ALL: "C.UTF-8" },
    proxyEnvironment: Object.fromEntries(["HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY", "NO_PROXY", "http_proxy", "https_proxy", "all_proxy", "no_proxy"]
      .map(name => [name, { present: false, bytes: null, sha256: null }])),
    sourceSHA256: { installer: sha("synthetic installer"), supervisor: sha("synthetic supervisor"), dependencyHelper: sha("synthetic helper") },
    process: { startedAt: at, finishedAt: at, elapsedMilliseconds: 100, externalTimeoutMilliseconds: INSTALL_CAP.externalMilliseconds,
      pid: 101, exitCode: 0, signalCode: null, spawnError: null, requestedSignal: null, timedOut: false, forcedKill: false,
      closeObserved: true, remainingProcessGroupObserved: false, cleanupComplete: true },
    ownership: { mechanism: "linux-prctl-child-subreaper", subreaper: true, pid: 101, workerPid: 102, workerReturnCode: 0,
      timedOut: false, requestedSignal: null, capMilliseconds: INSTALL_CAP.ownerMilliseconds, executionReserveMilliseconds: 5000,
      elapsedMilliseconds: 90, descendantsBeforeCleanup: [], killedPids: [], reapedPids: [], remainingChildren: [], cleanupComplete: true },
    validation, artifacts: ["stdout.log", "stderr.log", "descendants.json"].map(file => ({ file, bytes: 42, sha256: sha("synthetic " + file) })),
    installationAttempts: 1, modelRequests: 0, failure: null };
}

test("installation admission binds Node, npm, command, dependency tree and source receipt", { skip: process.platform === "win32" ? "Validates a Linux native-installation receipt with POSIX absolute paths and environment" : false }, () => {
  const report = installation(); assert.equal(validateNativeDependencyInstallation(report), report);
  for (const mutate of [
    (r: Data) => { r.spec.treeSHA256 = "0".repeat(64); },
    (r: Data) => { r.nodeRuntime.executableSHA256 = "0".repeat(64); },
    (r: Data) => { r.npm.version = "unknown"; },
    (r: Data) => { r.npm.cliSHA256 = "0".repeat(64); },
    (r: Data) => { r.npm.packageJSONSHA256 = "0".repeat(64); },
    (r: Data) => { r.npm.treeSHA256 = "0".repeat(64); },
    (r: Data) => { delete r.npm.treeSHA256; },
    (r: Data) => { r.npm.treeFiles = 0; },
    (r: Data) => { r.command.arguments = r.command.arguments.filter((s: string) => s !== "--ignore-scripts"); },
    (r: Data) => { r.configuration.userConfig.bytes = 1; },
    (r: Data) => { r.validation.directory = "/tmp/another-installation"; },
    (r: Data) => { r.validation.stage = "before-backend"; },
    (r: Data) => { r.validation.treeLinks = 0; },
    (r: Data) => { r.sourceSHA256.supervisor = null; },
    (r: Data) => { r.modelRequests = 1; },
    (r: Data) => { r.installationAttempts = 2; },
    (r: Data) => { r.process.finishedAt = "2026-12-05T23:59:59.999Z"; },
    (r: Data) => { r.validation.validatedAt = "2026-12-05T23:59:59.999Z"; },
    (r: Data) => { r.npm.validatedAt = "2026-12-05T23:59:59.999Z"; },
    (r: Data) => { r.proxyEnvironment.HTTP_PROXY = { present: true, bytes: 10, sha256: "0".repeat(64), value: "not retained" }; },
    (r: Data) => { delete r.proxyEnvironment.http_proxy; },
    (r: Data) => { r.status = "failed"; },
  ]) { const changed = installation(); mutate(changed); assert.throws(() => validateNativeDependencyInstallation(changed)); }
});

test("worker exit zero cannot admit forced, missing or contradictory installation ownership", { skip: process.platform === "win32" ? "Validates a Linux native-installation receipt with POSIX absolute paths and environment" : false }, () => {
  for (const mutate of [
    (r: Data) => { r.ownership.killedPids = [102]; },
    (r: Data) => { r.ownership.remainingChildren = [102]; },
    (r: Data) => { r.ownership.cleanupComplete = false; },
    (r: Data) => { r.ownership.workerReturnCode = 1; },
    (r: Data) => { r.ownership.subreaper = false; },
    (r: Data) => { r.ownership.pid = 999; },
    (r: Data) => { r.ownership.requestedSignal = 15; },
    (r: Data) => { r.ownership.timedOut = true; },
    (r: Data) => { r.ownership.elapsedMilliseconds = INSTALL_CAP.ownerMilliseconds + 1; },
    (r: Data) => { r.process.closeObserved = false; },
    (r: Data) => { r.process.forcedKill = true; },
    (r: Data) => { r.process.requestedSignal = "SIGTERM"; },
    (r: Data) => { r.process.cleanupComplete = false; },
    (r: Data) => { r.process.remainingProcessGroupObserved = true; },
    (r: Data) => { r.artifacts = r.artifacts.slice(1); },
  ]) { const changed = installation(); mutate(changed); assert.throws(() => validateNativeDependencyInstallation(changed)); }
});

test("installation environment preserves original HOME and trust roots while dropping credentials and npm settings", { skip: process.platform === "win32" ? "Validates a Linux native-installation receipt with POSIX absolute paths and environment" : false }, () => {
  const proxy = "http://fixture-user:fixture-password@synthetic-proxy.invalid:8080";
  const proxies = { HTTP_PROXY: proxy, HTTPS_PROXY: proxy, ALL_PROXY: proxy, NO_PROXY: "localhost.invalid,127.0.0.1",
    http_proxy: proxy, https_proxy: proxy, all_proxy: proxy, no_proxy: "localhost.invalid,127.0.0.1" };
  const original = { HOME: "/original/home", PATH: "/unsafe/path", NODE_OPTIONS: "--import unwanted.mjs",
    NPM_CONFIG_REGISTRY: "https://unwanted.invalid", npm_config_userconfig: "/unwanted/config", NPM_TOKEN: "synthetic-secret",
    OPENAI_API_KEY: "synthetic-secret", NODE_TLS_REJECT_UNAUTHORIZED: "0", NODE_EXTRA_CA_CERTS: "/public/ca.pem", SSL_CERT_FILE: "/public/ssl.pem", ...proxies };
  const before = structuredClone(original), env = nativeDependencyInstallEnvironment(original, "/trusted/node/bin/node");
  assert.deepEqual(original, before);
  assert.deepEqual(env, { HOME: "/original/home", PATH: "/trusted/node/bin:/usr/bin:/bin", LANG: "C.UTF-8", LC_ALL: "C.UTF-8",
    NODE_EXTRA_CA_CERTS: "/public/ca.pem", SSL_CERT_FILE: "/public/ssl.pem", ...proxies });
  const evidence = nativeDependencyInstallEnvironmentEvidence(env);
  for (const [name, value] of Object.entries(proxies)) {
    assert.equal(Reflect.get(env, name), value);
    assert.deepEqual(evidence.proxyEnvironment[name], { present: true, bytes: Buffer.byteLength(value), sha256: sha(value) });
    assert.equal(evidence.environment[name], undefined);
    assert.equal(JSON.stringify(evidence).includes(value), false);
  }
  const report = installation(); report.environment.NPM_TOKEN = "synthetic-secret";
  assert.throws(() => validateNativeDependencyInstallation(report));
});
