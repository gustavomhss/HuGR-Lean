import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { bunRunTerminalReport } from "../src/cli/bun-run.js";
import { npmRunTerminalReport } from "../src/cli/npm-run.js";
import { framedRunReport } from "../src/cli/package-script.js";
import { pnpmRunTerminalReport } from "../src/cli/pnpm-run.js";
import { yarnRunTerminalReport } from "../src/cli/yarn-run.js";

const cursor = "\x1b[?2026l\x1b[?25h";
const body = [
  "\x1b[?25l", " RUN  v5.1.2 /project",
  "", " ✓ suite.test.ts (1 test) 5ms", "",
  " Test Files  1 passed (1)", "      Tests  1 passed (1)",
  "   Start at  09:18:17", "   Duration  15ms (tests 100%)", "", cursor,
].join("\r\n");
const compact = body.replaceAll(/^ +(?=Test Files|Tests|Start at|Duration)/gmu, "");
const redraw = "\x1b[?2026l\x1b[?2026h";
const enter = "\r\n";
const clear = "\x1b[1G\x1b[0K";
const classicClear = "\x1b[2K\x1b[1G";

test("an alternative frame forwards its matched header before relaying child progress", () => {
  const wrapped = framedRunReport({
    knownLine: () => true,
    forwardLine: line => line !== "final",
    forwardTail: tail => tail === redraw,
    reduce: output => output === "progress\nfinal\n" ? "progress\nshort\n" : undefined,
  }, [[""], ["legacy"]], [["modern"]]);
  assert.equal(wrapped.forwardTail?.(redraw), false);
  assert.equal(wrapped.forwardLine?.(""), true);
  assert.equal(wrapped.forwardTail?.(redraw), false);
  assert.equal(wrapped.forwardLine?.("legacy"), true);
  assert.equal(wrapped.forwardTail?.(redraw), true);
  assert.equal(wrapped.forwardLine?.("progress"), true);
  assert.equal(wrapped.forwardLine?.("final"), false);
  assert.equal(wrapped.reduce("\nlegacy\nprogress\nfinal\n"), "\nlegacy\nprogress\nshort\n");
  assert.equal(wrapped.reduce("modern\r\nprogress\nfinal\n"), "modern\r\nprogress\nshort\n");
  assert.equal(wrapped.reduce("\nmodern\nprogress\nfinal\n"), undefined);
});

test("package managers preserve native frames around a streaming Vitest report", { skip: process.platform === "win32" }, context => {
  const before = process.cwd();
  const keys = /^(?:npm_config_|pnpm_config_|yarn_|corepack_|bun_options$|node_options$|PREFIX$|DESTDIR$|HOME$|PATH$|XDG_CONFIG_HOME$)/iu;
  const saved = Object.entries(process.env).filter(([key]) => keys.test(key));
  for (const [key] of saved) delete process.env[key];
  const root = mkdtempSync(join(tmpdir(), "lean-vite-frames-"));
  const work = join(root, "app");
  const node = join(root, "node", "bin");
  const bin = join(work, "node_modules", ".bin");
  mkdirSync(bin, { recursive: true });
  mkdirSync(node, { recursive: true });
  writeFileSync(join(node, "node"), "", { mode: 0o700 });
  process.chdir(work);
  Object.assign(process.env, { HOME: root, PATH: node, XDG_CONFIG_HOME: join(root, "config") });
  context.after(() => {
    process.chdir(before);
    for (const key of Object.keys(process.env).filter(key => keys.test(key))) delete process.env[key];
    for (const [key, value] of saved) process.env[key] = value;
    rmSync(root, { recursive: true, force: true });
  });
  const mock = (directory: string, name: string, version: string, entry: string) => {
    const rootPath = join(root, directory);
    const file = join(rootPath, entry);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, "", { mode: 0o700 });
    writeFileSync(join(rootPath, "package.json"), JSON.stringify({ name, version, bin: { [name]: entry } }));
    return file;
  };
  const vitest = mock("app/node_modules/vitest", "vitest", "5.1.2", "vitest.mjs");
  const vite = mock("app/node_modules/vite", "vite", "8.4.1", "bin/vite.js");
  symlinkSync(vitest, join(bin, "vitest"));
  symlinkSync(vite, join(bin, "vite"));
  const initial = { name: "pkg", version: "1.0.0", scripts: { build: "tsc -b && vite build", check: "vitest run" },
    devDependencies: { vite: "8.4.1", vitest: "5.1.2" } };
  writeFileSync("package.json", JSON.stringify(initial));
  const npm = mock("npm", "npm", "11.21.3", "bin/npm-cli.js");
  const pnpm = mock("pnpm", "pnpm", "10.34.9", "bin/pnpm.cjs");
  const classic = mock("yarn-classic", "yarn", "1.22.22", "bin/yarn.js");
  const modern = mock("yarn-modern", "@yarnpkg/cli-dist", "4.19.0", "bin/yarn.js");
  const args = ["run", "check"];
  const npmHeader = clear + enter + "> pkg@1.0.0 check" + enter + "> vitest run" + enter + enter + clear;
  const legacyHeader = [ "", "> pkg@1.0.0 check " + process.cwd(), "> vitest run", "", ""].join(enter);
  for (const [report, header, footer] of [
    [bunRunTerminalReport(args), "$ vitest run" + enter, ""],
    [npmRunTerminalReport(args, npm), npmHeader, "\\" + clear],
    [pnpmRunTerminalReport(args, pnpm), legacyHeader, ""],
    [pnpmRunTerminalReport(args, pnpm), "\x1b[2m$ vitest run\x1b[22m" + enter, ""],
    [yarnRunTerminalReport(args, classic, 120), "yarn run v1.22.22" + enter + "$ vitest run" + enter,
      classicClear + "✨  Done in 1.20s." + enter],
    [yarnRunTerminalReport(args, modern), "", ""],
  ] as const) {
    assert.ok(report?.forwardLine);
    assert.equal(report.reduce(header + body + footer), header + compact + footer);
    assert.equal(report.reduce(header + body.replace(cursor, cursor + "unknown") + footer), undefined);
    const headerLines = header.split(enter).slice(0, -1);
    for (const line of headerLines) assert.equal(report.forwardLine(line), true);
    assert.equal(report.forwardLine((header.endsWith(clear) ? clear : "") + "\x1b[?25l"), true);
    assert.equal(report.forwardTail?.(redraw), true);
    assert.equal(report.forwardLine(" Test Files  1 passed (1)"), false);
  }
  assert.ok(npmRunTerminalReport(["run", "build"], npm));
  const path = join(bin, "vitest");
  rmSync(path);
  writeFileSync(path, '#!/bin/sh\nexec node  "$basedir/../vitest/vitest.mjs" "$@"\n', { mode: 0o700 });
  assert.equal(pnpmRunTerminalReport(args, pnpm), undefined);
  assert.equal(npmRunTerminalReport(args, npm), undefined);
  rmSync(path);
  symlinkSync(vitest, path);
  const shadow = mock("app/node_modules/shadow", "vitest", "5.1.2", "vitest.mjs");
  writeFileSync(join(dirname(shadow), "package.json"), JSON.stringify({ name: "@scope/vitest", bin: "vitest.mjs" }));
  writeFileSync("package.json", JSON.stringify({ ...initial, dependencies: { shadow: "workspace:*" } }));
  assert.equal(yarnRunTerminalReport(args, modern), undefined);
  writeFileSync("package.json", JSON.stringify(initial));
  writeFileSync(".pnp.cjs", "");
  assert.equal(yarnRunTerminalReport(args, modern), undefined);
  rmSync(".pnp.cjs");
  writeFileSync(join(bin, "node"), "", { mode: 0o700 });
  assert.equal(pnpmRunTerminalReport(args, pnpm), undefined);
  rmSync(join(bin, "node"));

  writeFileSync("vite.config.ts", "export default {}");
  assert.equal(bunRunTerminalReport(args), undefined);
  rmSync("vite.config.ts");
  writeFileSync(".env", "NODE_OPTIONS=--require=./preload.js\n");
  assert.equal(bunRunTerminalReport(args), undefined);
});
