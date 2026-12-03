import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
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

test("custom build and reporter configuration stays on the native path", context => {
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
