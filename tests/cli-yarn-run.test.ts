import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { inPackageScript } from "../src/cli/package-script.js";
import { yarnRunTerminalReport } from "../src/cli/yarn-run.js";

const reports = JSON.parse(readFileSync(new URL("../fixtures/bun-terminal/captures.json", import.meta.url), "utf8")) as {
  name: string; command: string; output: string; expected: string;
}[];
const build = reports.find(entry => entry.name === "build")!;

test("Yarn retains its Classic frame and only admits known direct or Corepack execution", context => {
  const cwd = process.cwd();
  const root = mkdtempSync(join(tmpdir(), "lean-yarn-run-unit-"));
  const envKey = /^(?:YARN_|npm_config_|COREPACK_|HOME$|USERPROFILE$|PATH$|PREFIX$|DESTDIR$|XDG_CONFIG_HOME$)/iu;
  const original = Object.entries(process.env).filter(([key]) => envKey.test(key));
  for (const [key] of original) delete process.env[key];
  context.after(() => {
    process.chdir(cwd);
    for (const key of Object.keys(process.env).filter(key => envKey.test(key))) delete process.env[key];
    for (const [key, value] of original) process.env[key] = value;
    rmSync(root, { recursive: true, force: true });
  });
  const work = join(root, "project", "member with spaces");
  const node = join(root, "node", "bin");
  for (const dir of [work, node]) mkdirSync(dir, { recursive: true });
  writeFileSync(join(node, "node"), "", { mode: 0o700 });
  Object.assign(process.env, { HOME: root, USERPROFILE: root, PATH: node, XDG_CONFIG_HOME: join(root, "config") });
  process.chdir(work);
  const createBin = (name: string, version: string, dir: string) => {
    const bin = join(root, dir, name, "yarn.js");
    mkdirSync(dirname(bin), { recursive: true });
    writeFileSync(join(root, dir, "package.json"), JSON.stringify({ name: dir, version }));
    writeFileSync(bin, "");
    return bin;
  };
  const classic = createBin("bin", "1.22.22", "yarn");
  const modern = createBin("bin", "4.19.0", "@yarnpkg/cli-dist");
  const corepack = createBin("dist", "0.33.0", "corepack");
  const args = ["run", "build"];
  const command = " " + build.command + "  ";
  const manifest = { scripts: { build: command } };
  writeFileSync("package.json", JSON.stringify(manifest));
  const clear = "\r" + " ".repeat(119) + "\r";
  const sgr = "\x1b[2K\x1b[1G";
  const plain = `${clear}yarn run v1.22.22\r\n${clear}$ ${command}\r\n`;
  const color = `${sgr}\x1b[1myarn run v1.22.22\x1b[22m\n${sgr}\x1b[2m$ ${command}\x1b[22m\n`;
  const footer = `${clear}✨  Done in 16.01s.\r\n`;
  const terminal = yarnRunTerminalReport(args, classic, 120);
  assert.ok(terminal);
  for (const header of [plain, color]) {
    assert.equal(terminal.reduce(header + build.output + footer), header + build.expected + footer);
    assert.equal(terminal.reduce(header + build.output), undefined);
    assert.equal(terminal.reduce(header + build.output + "warning unknown\n" + footer), undefined);
    assert.equal(terminal.reduce(header.replace(command, command.trim()) + build.output + footer), undefined);
  }
  assert.equal(yarnRunTerminalReport(args, modern)?.reduce(build.output), build.expected);
  assert.equal(yarnRunTerminalReport(args, corepack, 120)?.reduce(build.output), undefined);
  const projectManifest = join(dirname(work), "package.json");
  writeFileSync(projectManifest, '{"packageManager":"yarn@4.19.0"}');
  assert.equal(yarnRunTerminalReport(args, corepack)?.reduce(build.output), build.expected);
  writeFileSync(projectManifest, '{"packageManager":"yarn@https://example.invalid/yarn.cjs"}');
  assert.equal(yarnRunTerminalReport(args, corepack), undefined);
  writeFileSync(projectManifest, '{"packageManager":"yarn@4.19.0"}');
  for (const [filename, content, bin] of [
    [".yarnrc.yml", "nodeLinker: node-modules\nplugins:\n  - ./plugin.cjs\n", modern],
    [".yarnrc.yml", "yarnPath: ./another-yarn.cjs\n", modern],
    [".env.yarn", "PATH=/another-path\n", modern],
    [".yarnrc", 'yarn-path "./another-yarn.js"\n', classic],
    [".npmrc", "registry=https://example.invalid\rscript-shell=./shell.sh", classic],
    [".corepack.env", "COREPACK_NPM_REGISTRY=https://example.invalid\n", corepack],
  ] as const) {
    const file = join(dirname(work), filename);
    writeFileSync(file, content);
    assert.equal(yarnRunTerminalReport(args, bin), undefined, filename);
    rmSync(file);
  }
  process.env.yArN_rC_FiLeNaMe = ".other.yml";
  assert.equal(yarnRunTerminalReport(args, modern), undefined);
  delete process.env.yArN_rC_FiLeNaMe;
  assert.ok(yarnRunTerminalReport(args, modern));
  assert.equal(yarnRunTerminalReport(["workspace", "member", ...args], modern), undefined);
  assert.equal(yarnRunTerminalReport([...args, "--watch"], classic), undefined);
  writeFileSync("package.json", JSON.stringify({ scripts: { ...manifest.scripts, postbuild: "exit 8" } }));
  assert.equal(yarnRunTerminalReport(args, classic), undefined);
});

test("both Yarn lifecycle markers suppress nested foreground filtering", () => {
  const args = JSON.stringify({ remain: [], cooked: ["run", "prebuild"], original: ["run", "build"] });
  assert.ok(inPackageScript({ npm_lifecycle_event: "prebuild", YARN_WRAP_OUTPUT: "true", npm_config_argv: args }));
  assert.equal(inPackageScript({ npm_lifecycle_event: "postbuild", npm_config_argv: args }), false);
  assert.ok(inPackageScript({
    npm_lifecycle_event: "build", npm_package_json: "/root/package.json", BERRY_BIN_FOLDER: "/tmp/bin", PROJECT_CWD: "/root",
  }));
  assert.equal(inPackageScript({ npm_lifecycle_event: "build", npm_package_json: "/root/package.json" }), false);
  assert.equal(inPackageScript({ PROJECT_CWD: "/root", YARN_WRAP_OUTPUT: "false" }), false);
});
