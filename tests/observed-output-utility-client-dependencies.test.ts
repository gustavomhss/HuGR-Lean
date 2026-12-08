import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { cp, mkdir, mkdtemp, readFile, readdir, readlink, rm, symlink, unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
// @ts-expect-error Developer-only research helper does not ship declarations.
import { NATIVE_DEPENDENCIES_SPEC as spec, prepareNativeDependencies, validateNativeDependencies, validateNativeDependencyReceipt, validatePreparedNativeDependencies, validateNativeNpmRuntime } from "../scripts/observed-output/utility-client-dependencies.mjs";

type Data = Record<string, any>;
const fixture = new URL("../scripts/observed-output/native-dependencies/", import.meta.url);
const dependenciesRoot = process.env.L99_NATIVE_DEPENDENCIES_ROOT;
const installed = { skip: dependenciesRoot ? false : "Set L99_NATIVE_DEPENDENCIES_ROOT to the complete supervised installation" };
const npmCLI = process.env.L99_NATIVE_NPM_CLI;
const sha = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");
const fields = ["packageJSONSHA256", "packageLockSHA256", "treeSHA256", "treeFiles", "treeDirectories", "treeLinks", "treeBytes"];
function proof(stage = "prepared"): Data {
  const directory = stage === "source" ? "/tmp/native-source" : "/tmp/native-config/opencode";
  return { schema: "native-dependency-validation-1", stage, validatedAt: "2026-12-06T19:00:00.000Z", directory,
    spec: structuredClone(spec), ...Object.fromEntries(fields.map(key => [key, spec[key]])),
    isolation: stage === "source" ? null : { projectConfigDisabled: true, globalConfigDirectory: directory,
      configuredDirectory: directory, homeConfigDirectory: "/tmp/native-home/.opencode", homeConfigAbsent: true, configDirectories: [directory] },
    ...(stage === "source" ? {} : { sourceDirectory: "/tmp/native-source", sourceTreeSHA256: spec.treeSHA256 }) };
}
async function isolated() {
  const root = await mkdtemp(path.join(tmpdir(), "l99-dependency-test-"));
  const configDirectory = path.join(root, "config/opencode"), homeDirectory = path.join(root, "native-home");
  await mkdir(homeDirectory); await mkdir(configDirectory, { recursive: true });
  const env = { OPENCODE_DISABLE_PROJECT_CONFIG: "true", XDG_CONFIG_HOME: path.join(root, "config"),
    OPENCODE_CONFIG_DIR: configDirectory, OPENCODE_TEST_HOME: homeDirectory };
  return { root, configDirectory, homeDirectory, env };
}

test("frozen package and lock specify the real exact native plugin and registry integrities", async () => {
  const packageBytes = await readFile(new URL("package.json", fixture)), lockBytes = await readFile(new URL("package-lock.json", fixture));
  assert.equal(sha(packageBytes), spec.packageJSONSHA256); assert.equal(sha(lockBytes), spec.packageLockSHA256);
  const pkg = JSON.parse(packageBytes.toString()), lock = JSON.parse(lockBytes.toString());
  assert.deepEqual(pkg.dependencies, { "@opencode-ai/plugin": "1.18.17" });
  assert.deepEqual(lock.packages[""].dependencies, pkg.dependencies);
  assert.equal(lock.packages["node_modules/@opencode-ai/plugin"].version, "1.18.17");
  for (const [name, value] of Object.entries(lock.packages) as [string, Data][]) {
    if (!name) continue;
    assert.match(value.resolved, /^https:\/\/registry\.npmjs\.org\//); assert.match(value.integrity, /^sha512-/);
  }
});

test("pure receipt admission rejects incomplete trees and contradictory config search paths", { skip: process.platform === "win32" ? "Validates a Linux native-installation receipt with POSIX absolute paths and environment" : false }, () => {
  for (const stage of ["source", "prepared", "before-backend"]) assert.equal(validateNativeDependencyReceipt(proof(stage), { stage }).stage, stage);
  const changes: ((row: Data) => void)[] = [
    row => { row.treeSHA256 = "0".repeat(64); }, row => { row.treeFiles = 0; }, row => { row.treeLinks = 0; },
    row => { row.packageLockSHA256 = "0".repeat(64); }, row => { row.spec.package.version = "1.18.16"; },
    row => { row.sourceDirectory = row.directory; }, row => { row.sourceTreeSHA256 = "0".repeat(64); },
    row => { row.isolation.homeConfigAbsent = false; }, row => { row.isolation.projectConfigDisabled = false; },
    row => { row.isolation.configDirectories.push("/tmp/extra-config"); }, row => { row.isolation.configuredDirectory = "/tmp/extra-config"; },
    row => { row.validatedAt = ""; }, row => { row.directory += "/../opencode"; },
  ];
  for (const change of changes) { const row = proof(); change(row); assert.throws(() => validateNativeDependencyReceipt(row, { stage: "prepared" })); }
  assert.throws(() => validateNativeDependencyReceipt(proof("source"), { stage: "prepared" }));
});

test("an empty node_modules marker with the correct root lock cannot qualify", async () => {
  const root = await mkdtemp(path.join(tmpdir(), "l99-dependency-marker-"));
  try {
    for (const name of ["package.json", "package-lock.json"]) await cp(new URL(name, fixture), path.join(root, name));
    await mkdir(path.join(root, "node_modules"));
    await assert.rejects(validateNativeDependencies({ dependenciesRoot: root }), /Native dependency tree differs/);
  } finally { await rm(root, { recursive: true, force: true }); }
});

test("unexpected project, additional, or home config paths block preparation before copying", async () => {
  const context = await isolated();
  try {
    await assert.rejects(prepareNativeDependencies({ dependenciesRoot: "/not-used", ...context,
      env: { ...context.env, OPENCODE_DISABLE_PROJECT_CONFIG: "false" } }), /Project config must be disabled/);
    await assert.rejects(prepareNativeDependencies({ dependenciesRoot: "/not-used", ...context,
      env: { ...context.env, OPENCODE_CONFIG_DIR: context.root } }), /Additional config directory differs/);
    await mkdir(path.join(context.homeDirectory, ".opencode"));
    await assert.rejects(prepareNativeDependencies({ dependenciesRoot: "/not-used", ...context }), /Unexpected home .opencode/);
    assert.deepEqual(await readdir(context.configDirectory), []);
  } finally { await rm(context.root, { recursive: true, force: true }); }
});

test("the complete installed tree is copied and revalidated without invoking npm", installed, async () => {
  const context = await isolated();
  try {
    const source = await validateNativeDependencies({ dependenciesRoot });
    const preparation = await prepareNativeDependencies({ dependenciesRoot, ...context });
    const beforeBackend = await validatePreparedNativeDependencies({ ...context, receipt: preparation });
    assert.equal(source.treeSHA256, spec.treeSHA256); assert.equal(preparation.stage, "prepared");
    assert.equal(beforeBackend.stage, "before-backend"); assert.equal(beforeBackend.treeSHA256, source.treeSHA256);
    assert.equal(await readlink(path.join(context.configDirectory, "node_modules/.bin/uuid")), "../uuid/dist-node/bin/uuid");
    await writeFile(path.join(context.configDirectory, ".gitignore"), "node_modules\npackage.json\npackage-lock.json\nbun.lock\n.gitignore");
    await validatePreparedNativeDependencies({ ...context, receipt: preparation });
  } finally { await rm(context.root, { recursive: true, force: true }); }
});

test("a changed byte, missing dependency, changed lock, or escaping link blocks the prepared tree", installed, async () => {
  const context = await isolated();
  try {
    const preparation = await prepareNativeDependencies({ dependenciesRoot, ...context });
    const verify = () => validatePreparedNativeDependencies({ ...context, receipt: preparation });
    const module = path.join(context.configDirectory, "node_modules/@opencode-ai/plugin/dist/index.js"), original = await readFile(module);
    const changed = Buffer.from(original); changed[0] = changed[0]! ^ 1;
    try { await writeFile(module, changed); await assert.rejects(verify(), /Native dependency tree differs/); }
    finally { await writeFile(module, original); }
    try { await unlink(module); await assert.rejects(verify(), /Native dependency tree differs/); }
    finally { await writeFile(module, original); }
    for (const name of ["package.json", "package-lock.json"]) {
      const file = path.join(context.configDirectory, name), bytes = await readFile(file);
      try { await writeFile(file, Buffer.concat([bytes, Buffer.from("\n")])); await assert.rejects(verify(), /Native dependency package.*differs/); }
      finally { await writeFile(file, bytes); }
    }
    const link = path.join(context.configDirectory, "node_modules/.bin/uuid"), target = await readlink(link);
    const outside = path.join(context.root, "outside.js"); await writeFile(outside, "outside");
    try { await unlink(link); await symlink(outside, link); await assert.rejects(verify(), /Dependency link escapes its tree/); }
    finally { await unlink(link); await symlink(target, link); }
    await verify();
  } finally { await rm(context.root, { recursive: true, force: true }); }
});

test("a changed npm library byte is rejected even when its tiny CLI loader and version are unchanged", {
  skip: npmCLI ? false : "Set L99_NATIVE_NPM_CLI to the official distribution npm-cli.js",
}, async () => {
  const root = await mkdtemp(path.join(tmpdir(), "l99-npm-runtime-test-"));
  try {
    const original = await validateNativeNpmRuntime({ npmCLI });
    const packageRoot = path.join(root, "npm");
    await cp(original.packageRoot, packageRoot, { recursive: true, force: false, errorOnExist: true, verbatimSymlinks: true });
    const copiedCLI = path.join(packageRoot, "bin/npm-cli.js"), library = path.join(packageRoot, "lib/cli.js");
    const bytes = await readFile(library), changed = Buffer.from(bytes); changed[0] = changed[0]! ^ 1;
    await writeFile(library, changed);
    assert.equal(sha(await readFile(copiedCLI)), spec.npmCLI_SHA256);
    assert.equal(JSON.parse((await readFile(path.join(packageRoot, "package.json"))).toString()).version, spec.npmVersion);
    await assert.rejects(validateNativeNpmRuntime({ npmCLI: copiedCLI }), /npm runtime treeSHA256 differs/);
    await writeFile(library, bytes);
    assert.equal((await validateNativeNpmRuntime({ npmCLI: copiedCLI })).treeSHA256, spec.npmTreeSHA256);
  } finally { await rm(root, { recursive: true, force: true }); }
});
