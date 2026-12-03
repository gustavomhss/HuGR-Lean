import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { pnpmRunTerminalReport } from "../src/cli/pnpm-run.js";

const captures = JSON.parse(readFileSync(new URL("../fixtures/bun-terminal/captures.json", import.meta.url), "utf8")) as {
  name: string; command: string; output: string; expected?: string;
}[];
const build = captures.find(capture => capture.name === "build")!;

test("pnpm run preserves verified headers and defers to native execution for ambiguous projects", context => {
  const before = process.cwd();
  const root = mkdtempSync(join(tmpdir(), "lean-pnpm-run-unit-"));
  const envKeys = /^(?:(?:npm|pnpm)_config_|PNPM_HOME_DIR$|PREFIX$|DESTDIR$|PATH$|HOME$|USERPROFILE$|XDG_CONFIG_HOME$)/iu;
  const environment = Object.entries(process.env).filter(([key]) => envKeys.test(key));
  context.after(() => {
    process.chdir(before);
    for (const key of Object.keys(process.env).filter(key => envKeys.test(key))) delete process.env[key];
    for (const [key, value] of environment) process.env[key] = value;
    rmSync(root, { recursive: true, force: true });
  });
  for (const [key] of environment) delete process.env[key];
  const member = join(root, "packages", "with spaces");
  const configDir = join(root, "config", "pnpm");
  const nodeBin = join(root, "node", "bin");
  const executable = join(root, "pnpm", "bin", "pnpm.cjs");
  for (const directory of [member, configDir, nodeBin, dirname(executable)]) mkdirSync(directory, { recursive: true });
  writeFileSync(join(nodeBin, "node"), "", { mode: 0o700 });
  writeFileSync(executable, "");
  const installation = dirname(dirname(executable));
  writeFileSync(join(installation, "package.json"), JSON.stringify({ name: "pnpm", version: "10.34.9" }));
  const bundled = join(installation, "dist", "pnpmrc");
  mkdirSync(dirname(bundled));
  const wrapper = join(nodeBin, "pnpm");
  writeFileSync(wrapper, '#!/bin/sh\nexec "$real" "$@"\n');
  Object.assign(process.env, { HOME: root, USERPROFILE: root, XDG_CONFIG_HOME: dirname(configDir), PATH: nodeBin });
  process.chdir(member);
  const manifest = { name: "@scope/member", version: "1.0.0", scripts: { build: build.command } };
  writeFileSync("package.json", JSON.stringify(manifest));
  const workspace = join(root, "pnpm-workspace.yaml");
  const packages = "packages:\n  - 'packages/*'\ncatalog:\n  typescript: 7.0.2\n";
  writeFileSync(workspace, packages);
  const selected = () => pnpmRunTerminalReport(["run", "build"], executable);
  const legacy = `\r\n> @scope/member@1.0.0 build ${process.cwd()}\r\n> ${build.command}\r\n\r\n`;
  const plain = `$ ${build.command}\n`;
  const colored = `\x1b[2m$ ${build.command}\x1b[22m\r\n`;
  const report = selected();
  assert.ok(report);
  for (const header of [legacy, plain, colored]) {
    assert.equal(report.reduce(header + build.output), header + build.expected);
    assert.equal(report.reduce(header + build.output + "unknown line\n"), undefined);
    assert.equal(report.reduce(header + build.output.slice(0, -1)), undefined);
  }
  assert.equal(report.reduce(legacy.replace(process.cwd(), dirname(process.cwd())) + build.output), undefined);
  assert.equal(report.reduce(plain.replace(build.command, "bun build elsewhere.ts") + build.output), undefined);
  for (const args of [["run", "build", "--flag"], ["-r", "run", "build"], ["--filter", "demo", "run", "build"]]) {
    assert.equal(pnpmRunTerminalReport(args, executable), undefined);
  }
  for (const override of ["scriptShell: ./launch.sh", '"scriptShell": ./launch.sh', "include:\n  ./other.yaml: '*'"]) {
    writeFileSync(workspace, packages + override + "\n");
    assert.equal(selected(), undefined);
  }
  writeFileSync(workspace, packages);
  assert.equal(pnpmRunTerminalReport(["run", "build"], wrapper), undefined);
  for (const [path, content] of [
    [bundled, "script-shell=./launch.sh\n"],
    [join(configDir, "config.yaml"), "scriptShell: ./launch.sh\n"],
    [join(configDir, "rc"), "script-shell=./launch.sh\n"],
    [join(root, ".npmrc"), "script-shell=./launch.sh\n"],
    [join(root, ".pnpmfile.mjs"), "export const hooks = {};\n"],
    [join(member, "package.json5"), "{}\n"],
  ] as const) {
    writeFileSync(path, content);
    assert.equal(selected(), undefined, path);
    rmSync(path);
  }
  process.env.PNPM_CONFIG_WORKSPACE_DIR = root;
  assert.equal(selected(), undefined);
  delete process.env.PNPM_CONFIG_WORKSPACE_DIR;
  assert.ok(selected());
  writeFileSync("package.json", JSON.stringify({ ...manifest, scripts: { ...manifest.scripts, postbuild: "exit 8" } }));
  assert.equal(selected(), undefined);
});
