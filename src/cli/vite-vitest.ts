import { lstatSync, realpathSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { viteTerminalReport } from "../profiles/vite-terminal.js";
import { vitestTerminalReport } from "../profiles/vitest-terminal.js";
import type { TerminalReport } from "./foreground-terminal.js";
import { readLocalText } from "./package-script.js";

const js = [".js", ".cjs", ".mjs", ".ts", ".cts", ".mts"];
const viteConfig = js.map(extension => "vite.config" + extension);
const vitestConfig = ["vitest.config", "vitest.workspace", "vitest.projects"]
  .flatMap(stem => js.map(extension => stem + extension));
const postcssConfig = [".postcssrc", ...[".postcssrc", "postcss.config"]
  .flatMap(stem => [...js, ".json", ".yml", ".yaml"].map(extension => stem + extension))];

function present(path: string): boolean {
  try {
    lstatSync(path);
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return false;
    throw error;
  }
}

function defaultsOnly(program: "vite" | "vitest"): boolean {
  if (process.env.NODE_OPTIONS) return false;
  const cwd = process.cwd();
  const local = program === "vite" ? viteConfig : [...viteConfig, ...vitestConfig];
  if (local.some(file => present(join(cwd, file)))) return false;
  // CSS can load PostCSS plugins from parent directories even when Vite
  // itself is using its defaults. Vitest also loads Vite project configuration.
  for (let dir = cwd; ; dir = dirname(dir)) {
    if (postcssConfig.some(file => present(join(dir, file))) ||
        (program === "vitest" && dir !== cwd && local.some(file => present(join(dir, file))))) return false;
    const path = join(dir, "package.json");
    if (present(path)) {
      const content = readLocalText(path);
      if (content === undefined) return false;
      const pkg = JSON.parse(content);
      if (!pkg || typeof pkg !== "object" || Object.hasOwn(pkg, "postcss") ||
          (program === "vitest" && Object.hasOwn(pkg, "vitest"))) return false;
    }
    if (dir === dirname(dir)) return true;
  }
}

function directVersion(program: "vite" | "vitest", executable: string): string | undefined {
  const path = realpathSync(executable);
  const bin = dirname(path);
  const root = program === "vite" ? dirname(bin) : bin;
  const entry = program === "vite" ? join(root, "bin", "vite.js") : join(root, "vitest.mjs");
  if (path !== entry || basename(root) !== program) return;
  const content = readLocalText(join(root, "package.json"));
  if (!content) return;
  const manifest = JSON.parse(content);
  if (manifest?.name !== program || typeof manifest.version !== "string") return;
  const release = program === "vite" ? /^8\.4\.\d+$/u : /^5\.1\.\d+$/u;
  if (release.test(manifest.version)) return manifest.version;
}

function nativeArgs(program: "vite" | "vitest", args: readonly string[]): boolean {
  if (program === "vite") return args[0] === "build" && (args.length === 1 ||
    (args.length === 3 && args[1] === "--outDir" && /^(?!-)[\w./-]+$/u.test(args[2]!)));
  const selectors = args.slice(1);
  return args[0] === "run" && selectors.filter(arg => arg === "--reporter=default").length <= 1 &&
    selectors.every(arg => arg === "--reporter=default" || /^[\p{L}\p{N}_.\/][\p{L}\p{N}_./ -]*$/u.test(arg));
}

export function viteVitestReport(program: "vite" | "vitest", args: readonly string[], real: string): TerminalReport | undefined {
  if (!nativeArgs(program, args)) return;
  try {
    const version = directVersion(program, real);
    if (version && defaultsOnly(program)) return program === "vite" ? viteTerminalReport(version) : vitestTerminalReport(version);
  } catch {
    // The original executable owns configuration discovery and diagnostics.
  }
}
