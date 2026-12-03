import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { npmRunTerminalReport } from "../src/cli/npm-run.js";

const captures = JSON.parse(readFileSync(new URL("../fixtures/bun-terminal/captures.json", import.meta.url), "utf8")) as {
  name: string; command: string; output: string; expected?: string;
}[];
const build = captures.find(capture => capture.name === "build")!;
const erase = "\x1b[1G\x1b[0K";
const pre = erase + "|" + erase;
const post = "\\" + erase;

test("npm run binds both banner lines and preserves progress only at report boundaries", context => {
  const cwd = process.cwd();
  const root = mkdtempSync(join(tmpdir(), "lean-npm-run-unit-"));
  const environment = Object.entries(process.env).filter(([key]) => /^(?:npm_config_|PREFIX$|DESTDIR$|PATH$|HOME$|USERPROFILE$)/iu.test(key));
  for (const [key] of environment) delete process.env[key];
  const nodeBin = join(root, "node", "bin");
  mkdirSync(nodeBin, { recursive: true });
  writeFileSync(join(nodeBin, "node"), "", { mode: 0o700 });
  const config = join(root, "user.npmrc");
  writeFileSync(config, "");
  process.chdir(root);
  process.env.HOME = root;
  process.env.USERPROFILE = root;
  process.env.PATH = nodeBin;
  process.env.npm_config_userconfig = config;
  context.after(() => {
    process.chdir(cwd);
    rmSync(root, { recursive: true, force: true });
    for (const key of ["HOME", "USERPROFILE", "PATH", "npm_config_userconfig"]) delete process.env[key];
    for (const [key, value] of environment) process.env[key] = value;
  });

  const scripts = { "build:local": " " + build.command + "  " };
  writeFileSync("package.json", JSON.stringify({ name: "@scope/demo", version: "1.2.3", scripts }));
  const npm = join(root, "npm", "bin", "npm-cli.js");
  mkdirSync(join(root, "npm", "bin"), { recursive: true });
  writeFileSync(npm, "");
  const prefix = "\r\n> @scope/demo@1.2.3 build:local\r\n> " + build.command + "\r\n\r\n";
  const paths = ["run", "build:local"];
  const report = npmRunTerminalReport(paths, npm);
  assert.ok(report);
  assert.equal(report.reduce(prefix + build.output), prefix + build.expected);
  const full = pre + prefix + erase + build.output + post;
  assert.equal(report.reduce(full), pre + prefix + erase + build.expected + post);
  assert.equal(report.knownLine(pre), true);
  assert.equal(report.knownLine(`> @scope/demo@1.2.3 build:local`), true);
  assert.equal(report.holdPartialLine?.(pre), true);
  assert.equal(report.holdPartialLine?.(pre + "Question> "), false);

  for (const output of [
    build.output,
    prefix.replace("@scope/demo", "@scope/other") + build.output,
    prefix.replace("build:local", "build:other") + build.output,
    prefix.replace(build.command, "bun build different.ts --outdir dist") + build.output,
    prefix.replace(`> ${build.command}\r\n`, "") + build.output,
    prefix + prefix + build.output,
    prefix + build.output.slice(0, -1) + post,
    prefix + build.output.replace("  ", erase + "  "),
    prefix + build.output + "npm warn unexpected\n" + post,
  ]) assert.equal(report.reduce(output), undefined, JSON.stringify(output));

  for (const args of [["run"], ["run", "build:local", "--watch"], ["run", "--silent", "build:local"],
    ["--workspace", "other", "run", "build:local"], ["run", "start"], ["run", "env"]]) {
    assert.equal(npmRunTerminalReport(args, npm), undefined);
  }
  for (const option of ["PREFIX", "DESTDIR", "NPM_CONFIG_PREFIX", "npm_config_workspace", "npm_config_script_shell", "NPM_CONFIG_GLOBALCONFIG"]) {
    const old = process.env[option];
    try {
      process.env[option] = "different";
      assert.equal(npmRunTerminalReport(paths, npm), undefined);
    } finally {
      if (old === undefined) delete process.env[option];
      else process.env[option] = old;
    }
  }
  writeFileSync(".npmrc", "registry=${SAFE_REGISTRY}\n");
  assert.ok(npmRunTerminalReport(paths, npm));
  for (const line of ["prefix = ../foreign", "workspace[]=sibling", '"script-shell" = /bin/zsh',
    "${OPTION}=/bin/zsh", '"script\\u002dshell"=/bin/zsh']) {
    writeFileSync(".npmrc", line + "\n");
    assert.equal(npmRunTerminalReport(paths, npm), undefined);
  }
  rmSync(".npmrc");

  writeFileSync("package.json", JSON.stringify({ scripts }));
  const unnamed = prefix.replace("@scope/demo@1.2.3 ", "");
  assert.equal(npmRunTerminalReport(paths, npm)?.reduce(unnamed + build.output), unnamed + build.expected);
  const builtin = join(root, "npm", "npmrc");
  writeFileSync(builtin, "script-shell=/bin/zsh\n");
  assert.equal(npmRunTerminalReport(paths, npm), undefined);
  rmSync(builtin);
  for (const value of [{ ...scripts, "prebuild:local": "echo prepare" }, { ...scripts, "postbuild:local": "false" }]) {
    writeFileSync("package.json", JSON.stringify({ scripts: value }));
    assert.equal(npmRunTerminalReport(paths, npm), undefined);
  }
  mkdirSync("workspace");
  writeFileSync("workspace/package.json", JSON.stringify({ scripts }));
  writeFileSync(".npmrc", "script-shell=/bin/zsh\n");
  process.chdir("workspace");
  assert.equal(npmRunTerminalReport(paths, npm), undefined);
});
