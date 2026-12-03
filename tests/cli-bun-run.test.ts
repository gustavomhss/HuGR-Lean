import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { bunRunTerminalReport } from "../src/cli/bun-run.js";
import { inPackageScript } from "../src/cli/package-script.js";

const captures = JSON.parse(readFileSync(new URL("../fixtures/bun-terminal/captures.json", import.meta.url), "utf8")) as {
  version: string; name: string; command: string; output: string; expected?: string;
}[];
const build = captures.find(value => value.name === "build" && value.version === "1.3.14")!;

test("Bun run binds the existing reduction to exactly one native script header", context => {
  const cwd = process.cwd(), root = mkdtempSync(join(tmpdir(), "lean-run-unit-"));
  process.chdir(root);
  context.after(() => { process.chdir(cwd); rmSync(root, { recursive: true, force: true }); });

  const literal = build.command.replace(" build ", "  build ");
  writeFileSync("package.json", JSON.stringify({ scripts: { "build:local": literal } }));
  const report = bunRunTerminalReport(["run", "build:local"]);
  assert.ok(report);
  const plain = "$ " + literal + "\n";
  const colored = "\x1b[0m\x1b[2m\x1b[35m$\x1b[0m \x1b[2m\x1b[1m" + literal + "\x1b[0m\r\n";
  for (const header of [plain, colored]) {
    assert.equal(report.reduce(header + build.output), header + build.expected);
  }
  for (const output of [
    build.output,
    "$ " + build.command + "\n" + build.output,
    colored.replace("[35m", "[31m") + build.output,
    colored + plain + build.output,
    colored + build.output + plain,
    colored + build.output + "arbitrary warning\n",
  ]) assert.equal(report.reduce(output), undefined);
  assert.equal(report.knownLine(plain.trimEnd()), true);

  for (const args of [
    ["run"], ["run", "build:local", "--watch"], ["run", "--silent", "build:local"],
    ["run", "absent"], ["run", "./build:local"], ["test", "build:local"],
  ]) assert.equal(bunRunTerminalReport(args), undefined);

  for (const scripts of [
    { build: literal, prebuild: "echo before" },
    { build: literal, postbuild: "echo after" },
    { build: literal + " && echo done" },
    { build: literal + "\n" + literal },
    { build: ["bun", "build"] },
    { build: "tsc -b --verbose --watch" },
  ]) {
    writeFileSync("package.json", JSON.stringify({ scripts }));
    assert.equal(bunRunTerminalReport(["run", "build"]), undefined);
  }
  writeFileSync("package.json", JSON.stringify({ padding: " ".repeat(1024 * 1024), scripts: { build: literal } }));
  assert.equal(bunRunTerminalReport(["run", "build"]), undefined);
  rmSync("package.json");
  assert.equal(bunRunTerminalReport(["run", "build"]), undefined);
});

test("Package lifecycle identity survives a user-agent override", () => {
  const bun = { npm_config_user_agent: "bun/1.3.14 npm/? node/v24", npm_lifecycle_event: "test",
    npm_package_json: "/project/package.json", npm_lifecycle_script: "bun test" };
  assert.equal(inPackageScript(bun), true);
  assert.equal(inPackageScript({ ...bun, npm_config_user_agent: "custom/1", npm_execpath: "/custom/bun", npm_package_json: "" }), true);
  assert.equal(inPackageScript({ ...bun, npm_package_json: undefined }), false);
  assert.equal(inPackageScript({ npm_config_user_agent: "bun/1.3.14" }), false);
  assert.equal(inPackageScript({ ...bun, npm_config_user_agent: "npm/10.9.2", npm_execpath: "/npm/bin/npm-cli.js" }), true);
});
