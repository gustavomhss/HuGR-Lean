import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { eslintTerminalReport, scriptEslintTerminalReport } from "../src/cli/eslint-terminal.js";
import { eslintWarningTerminalReport } from "../src/profiles/eslint.js";

const rows = [
  "\x1b[0m",
  "\x1b[4m/project/⚡.js\x1b[24m",
  "  \x1b[2m1:7\x1b[22m  \x1b[33mwarning\x1b[39m  preserve this message   \x1b[2mno-unused-vars\x1b[22m",
  "",
  "\x1b[33m\x1b[1m✖ 1 problem (0 errors, 1 warning)\x1b[22m\x1b[39m",
  "\x1b[0m",
];

test("ESLint forwards diagnostics and refuses cosmetic terminal newline edits", () => {
  for (const newline of ["\n", "\r\n"]) {
    const report = eslintWarningTerminalReport();
    const raw = rows.join(newline) + newline;
    for (const row of rows.slice(0, -1)) {
      assert.equal(report.knownLine(row), true, row);
      assert.equal(report.forwardLine(row), true, row);
    }
    assert.equal(report.forwardLine(rows.at(-1)!), false);
    assert.equal(report.reduce(raw), undefined, "native suffix must reach the terminal unchanged");
    assert.equal(report.reduce(raw.replace("1 problem", "2 problems")), undefined);
    assert.equal(report.reduce(raw.replace("preserve this message", "\x1b[2Kunexpected control")), undefined);
    assert.equal(report.reduce("custom log" + newline + raw), undefined);
    assert.equal(report.reduce(raw + "late diagnostic" + newline), undefined);
    assert.equal(report.reduce(raw.slice(0, -newline.length)), undefined);
  }
});

test("ESLint foreground keeps the captured Unicode and multiline reports exact", () => {
  for (const file of ["ascii-stylish.txt", "fix-before.txt", "ignored-warning.txt", "stylish-error.txt"]) {
    const native = readFileSync(new URL(`../fixtures/profiles/eslint/${file}`, import.meta.url), "utf8");
    for (const newline of ["\n", "\r\n"]) {
      const output = native.replaceAll("\n", newline);
      assert.equal(eslintWarningTerminalReport().reduce(output), undefined, `${file}: ${JSON.stringify(newline)}`);
    }
  }
});

test("ESLint counts colored terminal output in UTF-8 bytes", () => {
  const message = "警".repeat(355_000);
  const output = rows.join("\r\n").replace("preserve this message", message) + "\r\n";
  assert.ok(output.length < 1_048_576 && Buffer.byteLength(output) > 1_048_576);
  assert.equal(eslintWarningTerminalReport().reduce(output), undefined);
});

test("ESLint admits only the pinned native binary and rejects ambiguous package scripts", { skip: process.platform === "win32" }, t => {
  const previous = process.cwd();
  const root = mkdtempSync(join(tmpdir(), "lean-eslint-identity-"));
  const packageDirectory = join(root, "node_modules", "eslint");
  const metadata = join(packageDirectory, "package.json");
  const executable = join(packageDirectory, "bin", "eslint.js");
  mkdirSync(dirname(executable), { recursive: true });
  const home = process.env.HOME;
  const nodeOptions = process.env.NODE_OPTIONS;
  delete process.env.NODE_OPTIONS;
  process.env.HOME = root;
  process.chdir(root);
  t.after(() => {
    process.chdir(previous);
    if (home === undefined) delete process.env.HOME;
    else process.env.HOME = home;
    if (nodeOptions === undefined) delete process.env.NODE_OPTIONS;
    else process.env.NODE_OPTIONS = nodeOptions;
    rmSync(root, { recursive: true, force: true });
  });
  const pin = { name: "eslint", version: "9.37.0", bin: { eslint: "./bin/eslint.js" } };
  writeFileSync(metadata, JSON.stringify(pin));
  writeFileSync(executable, "", { mode: 0o700 });
  const bin = join(root, "node_modules", ".bin");
  mkdirSync(bin);
  symlinkSync(executable, join(bin, "eslint"));
  assert.ok(eslintTerminalReport(["."], join(bin, "eslint")));
  assert.equal(eslintTerminalReport(["--format", "json", "."], executable), undefined);
  assert.equal(eslintTerminalReport(["--max-warnings", "0", "."], executable), undefined);
  assert.equal(eslintTerminalReport(["."], "/missing/eslint"), undefined);
  for (const manager of ["bun", "npm", "pnpm", "yarn"] as const) {
    assert.ok(scriptEslintTerminalReport(["eslint", "."], manager, { devDependencies: { eslint: "9.37.0" } }));
  }

  const shadow = join(root, "node_modules", "yarn-shadow");
  mkdirSync(shadow);
  writeFileSync(join(shadow, "package.json"), JSON.stringify({ name: "@alias/eslint", bin: "./other.js" }));
  assert.equal(scriptEslintTerminalReport(["eslint", "."], "yarn",
    { devDependencies: { eslint: "9.37.0", "yarn-shadow": "1.0.0" } }), undefined);
  writeFileSync(join(root, ".pnp.cjs"), "");
  assert.equal(scriptEslintTerminalReport(["eslint", "."], "yarn", { devDependencies: { eslint: "9.37.0" } }), undefined);
  writeFileSync(join(bin, "node"), "", { mode: 0o700 });
  assert.equal(eslintTerminalReport(["."], join(bin, "eslint")), undefined);
  assert.equal(scriptEslintTerminalReport(["eslint", "."], "npm", {}), undefined);
  writeFileSync(metadata, JSON.stringify({ ...pin, version: "9.38.0" }));
  assert.equal(eslintTerminalReport(["."], executable), undefined);
});
