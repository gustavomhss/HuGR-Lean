import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { viteVitestReport } from "../src/cli/vite-vitest.js";
import { viteTerminalReport } from "../src/profiles/vite-terminal.js";
import { vitestTerminalReport } from "../src/profiles/vitest-terminal.js";

const clear = "\x1b[2K\r", sgr = "\x1b[2m", reset = "\x1b[22m";
const viteBanner = "vite v8.4.1 building client environment for production...";
const transformed = `${clear}transforming (2) main.ts${clear}✓ 7 modules transformed.`;
const chunks = `${clear}rendering chunks (1)...${clear}computing gzip size...`;
const cell = `${clear}${sgr}dist/café-🔥.js     ${reset}2.21 kB │ gzip: 1.10 kB`;
const viteOutput = [viteBanner, transformed, chunks, cell, "", "✓ built in 0.21s", ""].join("\r\n");
const staticSummary = [
  `${sgr} Test Files ${reset} 2 passed (2)`,
  `${sgr}      Tests ${reset} 3 passed (3)`,
  `${sgr}   Start at ${reset} 09:18:17`,
  `${sgr}   Duration ${reset} 1.25s (worker 50%, import 33%, tests 18%)`,
].join("\r\n");
const progress = [
  "\x1b[?2026h", " ❯ quick.test.ts [queued]", " Test Files 0 passed (2)", "      Tests 0 passed (0)",
  "   Start at 09:18:17", "   Duration 700ms", "\x1b[?2026l\x1b[?2026h\x1b[K\x1b[1A\x1b[K ✓ quick.test.ts (1 test) 12ms",
].join("\r\n");
const vitestOutput = ["\x1b[?25l", " RUN  v5.1.2 /project/café🔥", "", progress, " ✓ other.test.ts (2 tests) 16ms",
  "", staticSummary, "", "\x1b[?2026l\x1b[?2026h\x1b[?2026l\x1b[?25h"].join("\r\n");

test("Vite removes only alignment spaces and requires a complete native-looking table", () => {
  const report = viteTerminalReport("8.4.1");
  const compact = viteOutput.replace("café-🔥.js     ", "café-🔥.js ");
  assert.equal(report.reduce(viteOutput), compact);
  // Vite aligns the gzip figures when a React bundle and small lazy chunks
  // appear in the same report. The metric's spacing is still original output.
  const wideMetrics = viteOutput.replace("gzip: 1.10", "gzip:  1.10");
  assert.equal(report.reduce(wideMetrics), compact.replace("gzip: 1.10", "gzip:  1.10"));
  assert.ok(Buffer.byteLength(compact) < Buffer.byteLength(viteOutput));
  assert.ok(report.forwardLine(chunks));
  assert.ok(report.forwardTail(clear + "transforming (2) main.ts"));
  assert.equal(report.forwardTail(cell), false);
  assert.equal(report.forwardLine(cell), false);
  for (const input of [
    viteOutput.replace(chunks, "unexpected plugin warning\r\n" + chunks),
    viteOutput.replace(chunks, ""), viteOutput.replace("7 modules", "0 modules"),
    viteOutput.replace(cell, cell + "\r\n" + cell),
    viteOutput.slice(0, -1),
  ]) assert.equal(report.reduce(input), undefined);
});

test("Vitest keeps every redraw and compacts only the validated final summary", () => {
  const report = vitestTerminalReport("5.1.2");
  const expected = vitestOutput.replace(staticSummary, staticSummary.replaceAll(/\x1b\[2m +/gu, sgr));
  assert.equal(report.reduce(vitestOutput), expected);
  assert.ok(report.forwardLine(" Test Files 0 passed (2)"));
  assert.equal(report.forwardLine(staticSummary.split("\r\n")[0]!), false);
  assert.equal(report.forwardTail("\x1b[?2026l"), true);
  assert.equal(report.forwardTail("\x1b[?2026l\x1b[?2026h"), true);
  assert.equal(report.forwardTail("\x1b[?2026lUser prompt"), false);
  for (const input of [
    vitestOutput.replace(progress, progress + "\r\nstdout | quick.test.ts"),
    vitestOutput.replace("3 passed (3)", "4 passed (4)"),
    vitestOutput.replace("\x1b[?25h", ""),
    vitestOutput.replace(staticSummary, staticSummary + "\r\n" + staticSummary),
    vitestOutput.replace(" ✓ other.test.ts", " ✓ quick.test.ts"),
  ]) assert.equal(report.reduce(input), undefined);
});

test("only qualified React configurations reach the terminal reports", context => {
  const before = process.cwd();
  const originalOptions = process.env.NODE_OPTIONS;
  const root = mkdtempSync(join(tmpdir(), "lean-tool-terminal-"));
  const work = join(root, "project");
  mkdirSync(work);
  process.chdir(work);
  delete process.env.NODE_OPTIONS;
  context.after(() => {
    process.chdir(before);
    if (originalOptions === undefined) delete process.env.NODE_OPTIONS;
    else process.env.NODE_OPTIONS = originalOptions;
    rmSync(root, { recursive: true, force: true });
  });
  const vite = join(root, "node_modules", "vite", "bin", "vite.js");
  const vitest = join(root, "node_modules", "vitest", "vitest.mjs");
  for (const [path, pkg, version] of [[vite, dirname(dirname(vite)), "8.4.1"], [vitest, dirname(vitest), "5.1.2"]] as const) {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, "");
    writeFileSync(join(pkg, "package.json"), JSON.stringify({ name: path === vite ? "vite" : "vitest", version }));
  }
  assert.ok(viteVitestReport("vite", ["build"], vite));
  assert.ok(viteVitestReport("vitest", ["run", "--reporter=default", "café.test.ts"], vitest));
  const react = join(root, "node_modules", "@vitejs", "plugin-react");
  mkdirSync(react, { recursive: true });
  writeFileSync(join(react, "package.json"), '{"name":"@vitejs/plugin-react","version":"6.3.1"}');
  const viteConfig = [
    "import { defineConfig } from 'vite';",
    "import react from '@vitejs/plugin-react';",
    "// Compile JSX with the official React plugin.",
    "export default defineConfig({ plugins: [react(),], });",
  ].join("\n");
  const vitestConfig = [
    "import { defineConfig } from 'vitest/config'",
    "import react from '@vitejs/plugin-react'",
    "export default defineConfig({ plugins: [react()], test: { environment: 'jsdom', reporters: ['default'], }, })",
  ].join("\n");
  writeFileSync("vite.config.ts", viteConfig);
  writeFileSync("vitest.config.ts", vitestConfig);
  const build = viteVitestReport("vite", ["build"], vite);
  const checks = viteVitestReport("vitest", ["run"], vitest);
  assert.equal(build?.reduce(viteOutput), viteOutput.replace("café-🔥.js     ", "café-🔥.js "));
  assert.ok(checks?.reduce(vitestOutput));
  assert.equal(build?.reduce(viteOutput.replace(chunks, "plugin warning\r\n" + chunks)), undefined);
  assert.equal(checks?.reduce(vitestOutput.replace(progress, progress + "\r\nunknown reporter text")), undefined);
  rmSync("vitest.config.ts");
  assert.ok(viteVitestReport("vitest", ["run"], vitest));
  writeFileSync("vite.config.ts", vitestConfig.replace(
    "plugins: [react()], test: { environment: 'jsdom', reporters: ['default'], },",
    "test: { environment: 'jsdom', reporters: ['default',], }, plugins: [react()],",
  ));
  assert.ok(viteVitestReport("vite", ["build"], vite));
  assert.ok(viteVitestReport("vitest", ["run"], vitest));
  writeFileSync("vite.config.ts", viteConfig);
  writeFileSync("package.json", '{"name":"@vitejs/plugin-react","type":"module","exports":"./local-plugin.mjs"}');
  assert.equal(viteVitestReport("vite", ["build"], vite), undefined);
  assert.equal(viteVitestReport("vitest", ["run"], vitest), undefined);
  rmSync("package.json");
  for (const source of [
    viteConfig.replace("react(),", "react(), unknown(),"),
    viteConfig + "\nconsole.log('unknown')",
    viteConfig.replace("// Compile", "// \u2028 console.log(1); // Compile"),
  ]) {
    writeFileSync("vite.config.ts", source);
    assert.equal(viteVitestReport("vite", ["build"], vite), undefined);
  }
  writeFileSync("vite.config.ts", viteConfig);
  writeFileSync("vite.config.js", viteConfig);
  assert.equal(viteVitestReport("vite", ["build"], vite), undefined);
  rmSync("vite.config.js");
  if (process.platform !== "win32") {
    writeFileSync(join(root, "redirected-config.ts"), viteConfig);
    rmSync("vite.config.ts");
    symlinkSync(join(root, "redirected-config.ts"), "vite.config.ts");
    assert.equal(viteVitestReport("vite", ["build"], vite), undefined);
    rmSync("vite.config.ts");
    writeFileSync("vite.config.ts", viteConfig);
  }
  writeFileSync(join(react, "package.json"), '{"name":"react-shadow","version":"6.3.1"}');
  assert.equal(viteVitestReport("vite", ["build"], vite), undefined);
  rmSync("vite.config.ts");

  assert.equal(viteVitestReport("vite", ["build", "--watch"], vite), undefined);
  assert.equal(viteVitestReport("vitest", ["run", "--reporter=dot"], vitest), undefined);
  assert.equal(viteVitestReport("vitest", ["watch"], vitest), undefined);
  for (const target of [join(work, "vite.config.mjs"), join(root, "postcss.config.mts"), join(work, ".postcssrc")]) {
    writeFileSync(target, "");
    assert.equal(viteVitestReport("vite", ["build"], vite), undefined, target);
    assert.equal(viteVitestReport("vitest", ["run"], vitest), undefined, target);
    rmSync(target);
  }
  writeFileSync(join(root, "package.json"), '{"postcss":{}}');
  assert.equal(viteVitestReport("vite", ["build"], vite), undefined);
  rmSync(join(root, "package.json"));
  writeFileSync(join(work, "vitest.config.ts"), "export default { test: { reporters: ['custom'] } }");
  assert.equal(viteVitestReport("vitest", ["run"], vitest), undefined);
  const wrapper = join(work, "vitest");
  writeFileSync(wrapper, "");
  assert.equal(viteVitestReport("vitest", ["run"], wrapper), undefined);
});
