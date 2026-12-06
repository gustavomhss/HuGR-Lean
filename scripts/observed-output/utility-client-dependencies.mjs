// Prepare real, frozen config dependencies before starting the pinned native client.
// Per-submission validation is read-only and never starts npm or another process.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { cp, lstat, mkdir, readFile, readdir, readlink, realpath } from "node:fs/promises";
import { userInfo } from "node:os";
import path from "node:path";

export const NATIVE_DEPENDENCIES_SPEC = Object.freeze({
  schema: "opencode-config-dependencies-1",
  package: Object.freeze({ name: "@opencode-ai/plugin", version: "1.18.17" }),
  packageJSONSHA256: "2f0949ce464fcf77ca2ebe05d6879b324fff72dcc95822f1e6e45369292bc1c9",
  packageLockSHA256: "4daafbfce4cd26c743ad464e4fe90a89ab7090a0a47ef7b58adf8b18c7ea0a24",
  treeSHA256: "dcfee6d3907ff6ca8737997b0b11fddbe4fec498b86bdafe86f74eed668882db",
  treeFiles: 3649,
  treeDirectories: 270,
  treeLinks: 7,
  treeBytes: 55634166,
  treeAlgorithm: "sha256-json-sorted-path-type-size-content-executable-link-v1",
  nodeRuntime: Object.freeze({ version: "v24.22.3", executableSHA256: "a7ec1b37e6ff9d187e4198c5b6df9a4eb1c74dd31804fb3bac55cc4ceca1ac01" }),
  npmVersion: "11.19.1",
  npmCLI_SHA256: "8e5f6f3429f8cdbe693cdc29904e9d5a7b127a494bd15c804bd54c7403bfcbe7",
  npmPackageJSONSHA256: "f6478d5600180a23f73e4217610c7709a71cedb4ae13f6c3e15ecb457f5d4fd6",
  npmTreeSHA256: "de5b2ac2203960d9aec33385c5b10a8589128b0685709713a9067c9f9fb0e596",
  npmTreeFiles: 1926,
  npmTreeDirectories: 454,
  npmTreeLinks: 0,
  npmTreeBytes: 12205960,
});
const hash = bytes => createHash("sha256").update(bytes).digest("hex");
const contentFields = ["packageJSONSHA256", "packageLockSHA256", "treeSHA256", "treeFiles", "treeDirectories", "treeLinks", "treeBytes"];
const generatedIgnore = "node_modules\npackage.json\npackage-lock.json\nbun.lock\n.gitignore";

function absolute(value, label) {
  assert(typeof value === "string" && path.isAbsolute(value) && path.resolve(value) === value, `${label} must be an absolute normalized path`);
  return value;
}
async function directory(value) {
  absolute(value, "Dependency directory");
  assert((await lstat(value)).isDirectory(), "Expected a real dependency directory");
  assert.equal(await realpath(value), value, "Dependency directory traverses a symbolic link");
}
async function regular(file) {
  const stat = await lstat(file);
  assert(stat.isFile(), `Expected a regular dependency file: ${path.basename(file)}`);
  const bytes = await readFile(file);
  assert.equal(bytes.length, stat.size, "Dependency file changed while being read");
  return { bytes, executable: (stat.mode & 0o111) !== 0 };
}
async function inventory(root) {
  await directory(root);
  const rows = []; let files = 0, directories = 0, links = 0, bytes = 0;
  const visit = async relative => {
    for (const name of (await readdir(path.join(root, relative))).sort()) {
      const item = relative ? relative + "/" + name : name, file = path.join(root, item), stat = await lstat(file);
      if (stat.isDirectory()) {
        directories++; rows.push({ path: item, type: "directory" }); await visit(item);
      } else if (stat.isSymbolicLink()) {
        const target = await readlink(file), resolved = await realpath(file);
        assert(!path.isAbsolute(target) && resolved.startsWith(root + path.sep), `Dependency link escapes its tree: ${item}`);
        assert((await lstat(resolved)).isFile(), `Dependency link target is not a regular file: ${item}`);
        links++; rows.push({ path: item, type: "symlink", target });
      } else {
        assert(stat.isFile(), `Unexpected dependency entry type: ${item}`);
        const data = await regular(file); files++; bytes += data.bytes.length;
        rows.push({ path: item, type: "file", bytes: data.bytes.length, sha256: hash(data.bytes), executable: data.executable });
      }
    }
  };
  await visit(""); rows.sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
  return { treeSHA256: hash(JSON.stringify(rows) + "\n"), treeFiles: files, treeDirectories: directories, treeLinks: links, treeBytes: bytes };
}
async function isolation(configDirectory, env) {
  absolute(configDirectory, "Config directory");
  assert.equal(env?.OPENCODE_DISABLE_PROJECT_CONFIG, "true", "Project config must be disabled before native dependency preparation");
  absolute(env.XDG_CONFIG_HOME, "XDG config directory");
  assert.equal(path.join(env.XDG_CONFIG_HOME, "opencode"), configDirectory, "Global config directory differs");
  assert.equal(env.OPENCODE_CONFIG_DIR, configDirectory, "Additional config directory differs");
  const effectiveHome = absolute(env.OPENCODE_TEST_HOME ?? env.HOME ?? userInfo().homedir, "Effective native home");
  const homeConfigDirectory = path.join(effectiveHome, ".opencode");
  let found;
  try { found = await lstat(homeConfigDirectory); } catch (error) { if (error.code !== "ENOENT") throw error; }
  assert.equal(found, undefined, "Unexpected home .opencode config directory; native startup blocked");
  return { projectConfigDisabled: true, globalConfigDirectory: configDirectory, configuredDirectory: configDirectory,
    homeConfigDirectory, homeConfigAbsent: true, configDirectories: [configDirectory] };
}
function validateIsolation(value, configDirectory) {
  assert(value && value.projectConfigDisabled === true && value.homeConfigAbsent === true, "Missing config isolation proof");
  assert.equal(value.globalConfigDirectory, configDirectory); assert.equal(value.configuredDirectory, configDirectory);
  assert.deepEqual(value.configDirectories, [configDirectory]);
  absolute(value.homeConfigDirectory, "Home config directory");
  assert.equal(path.basename(value.homeConfigDirectory), ".opencode");
}
export function validateNativeDependencyReceipt(receipt, { stage } = {}) {
  assert(receipt && receipt.schema === "native-dependency-validation-1", "Missing native dependency receipt");
  assert(["source", "prepared", "before-backend"].includes(receipt.stage), "Unknown dependency validation stage");
  if (stage) assert.equal(receipt.stage, stage);
  absolute(receipt.directory, "Validated dependency directory");
  assert.equal(new Date(receipt.validatedAt).toISOString(), receipt.validatedAt, "Invalid dependency validation timestamp");
  assert.deepEqual(receipt.spec, NATIVE_DEPENDENCIES_SPEC, "Native dependency specification differs");
  for (const field of contentFields) assert.equal(receipt[field], NATIVE_DEPENDENCIES_SPEC[field], `Native dependency ${field} differs`);
  if (receipt.stage === "source") assert.equal(receipt.isolation, null);
  else {
    validateIsolation(receipt.isolation, receipt.directory);
    absolute(receipt.sourceDirectory, "Dependency source directory");
    assert.notEqual(receipt.sourceDirectory, receipt.directory);
    assert.equal(receipt.sourceTreeSHA256, NATIVE_DEPENDENCIES_SPEC.treeSHA256);
  }
  return receipt;
}
async function validateContent(root, stage, configIsolation = null, preparation) {
  await directory(root);
  const packageBytes = (await regular(path.join(root, "package.json"))).bytes;
  const lockBytes = (await regular(path.join(root, "package-lock.json"))).bytes;
  assert.equal(hash(packageBytes), NATIVE_DEPENDENCIES_SPEC.packageJSONSHA256, "Native dependency package.json differs");
  assert.equal(hash(lockBytes), NATIVE_DEPENDENCIES_SPEC.packageLockSHA256, "Native dependency package-lock.json differs");
  const tree = await inventory(path.join(root, "node_modules"));
  assert.equal(tree.treeSHA256, NATIVE_DEPENDENCIES_SPEC.treeSHA256, "Native dependency tree differs");
  const installed = JSON.parse((await regular(path.join(root, "node_modules", NATIVE_DEPENDENCIES_SPEC.package.name, "package.json"))).bytes);
  assert.equal(installed.name, NATIVE_DEPENDENCIES_SPEC.package.name); assert.equal(installed.version, NATIVE_DEPENDENCIES_SPEC.package.version);
  const receipt = { schema: "native-dependency-validation-1", stage, validatedAt: new Date().toISOString(), directory: root,
    spec: structuredClone(NATIVE_DEPENDENCIES_SPEC), packageJSONSHA256: hash(packageBytes), packageLockSHA256: hash(lockBytes),
    ...tree, isolation: configIsolation,
    ...(preparation ? { sourceDirectory: preparation.sourceDirectory, sourceTreeSHA256: preparation.sourceTreeSHA256 } : {}) };
  return validateNativeDependencyReceipt(receipt, { stage });
}
export async function validateNativeDependencies({ dependenciesRoot }) {
  return validateContent(absolute(dependenciesRoot, "Native dependency source"), "source");
}
export async function validateNativeNpmRuntime({ npmCLI }) {
  absolute(npmCLI, "npm CLI");
  assert.equal(path.basename(npmCLI), "npm-cli.js"); assert.equal(path.basename(path.dirname(npmCLI)), "bin");
  const packageRoot = path.dirname(path.dirname(npmCLI)); await directory(packageRoot);
  const packageBytes = (await regular(path.join(packageRoot, "package.json"))).bytes, pkg = JSON.parse(packageBytes);
  assert.equal(pkg.name, "npm"); assert.equal(pkg.version, NATIVE_DEPENDENCIES_SPEC.npmVersion);
  assert.equal(hash(packageBytes), NATIVE_DEPENDENCIES_SPEC.npmPackageJSONSHA256, "npm runtime package.json differs");
  const cliSHA256 = hash((await regular(npmCLI)).bytes);
  assert.equal(cliSHA256, NATIVE_DEPENDENCIES_SPEC.npmCLI_SHA256, "npm runtime CLI differs");
  const tree = await inventory(packageRoot);
  for (const field of ["treeSHA256", "treeFiles", "treeDirectories", "treeLinks", "treeBytes"])
    assert.equal(tree[field], NATIVE_DEPENDENCIES_SPEC["npm" + field[0].toUpperCase() + field.slice(1)], `npm runtime ${field} differs`);
  return { schema: "native-npm-runtime-validation-1", validatedAt: new Date().toISOString(), npmCLI, packageRoot,
    version: pkg.version, cliSHA256, packageJSONSHA256: hash(packageBytes), ...tree, treeAlgorithm: NATIVE_DEPENDENCIES_SPEC.treeAlgorithm };
}
async function validateConfigEntries(configDirectory) {
  for (const name of await readdir(configDirectory)) {
    assert(["package.json", "package-lock.json", "node_modules", ".gitignore"].includes(name), `Unexpected config artifact: ${name}`);
    if (name === ".gitignore") assert.equal((await regular(path.join(configDirectory, name))).bytes.toString(), generatedIgnore, "Unexpected native config ignore file");
  }
}
export async function prepareNativeDependencies({ dependenciesRoot, configDirectory, env }) {
  const configIsolation = await isolation(configDirectory, env);
  const source = await validateNativeDependencies({ dependenciesRoot });
  assert.notEqual(dependenciesRoot, configDirectory, "Use a separate isolated config directory");
  assert(!configDirectory.startsWith(dependenciesRoot + path.sep), "Config directory is inside dependency source");
  await mkdir(configDirectory, { recursive: true }); await directory(configDirectory);
  assert.deepEqual(await readdir(configDirectory), [], "Native config preparation requires an empty owned directory");
  for (const name of ["package.json", "package-lock.json", "node_modules"])
    await cp(path.join(dependenciesRoot, name), path.join(configDirectory, name), { recursive: true, force: false, errorOnExist: true, verbatimSymlinks: true });
  return validateContent(configDirectory, "prepared", configIsolation, { sourceDirectory: source.directory, sourceTreeSHA256: source.treeSHA256 });
}
export async function validatePreparedNativeDependencies({ configDirectory, env, receipt }) {
  validateNativeDependencyReceipt(receipt, { stage: "prepared" });
  assert.equal(receipt.directory, configDirectory, "Dependency preparation belongs to another config directory");
  const configIsolation = await isolation(configDirectory, env);
  assert.deepEqual(configIsolation, receipt.isolation, "Native config search paths changed after preparation");
  await directory(configDirectory); await validateConfigEntries(configDirectory);
  return validateContent(configDirectory, "before-backend", configIsolation, receipt);
}
