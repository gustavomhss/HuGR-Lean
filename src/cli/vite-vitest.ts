import { lstatSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import { basename, delimiter, dirname, join, resolve } from "node:path";
import { viteTerminalReport } from "../profiles/vite-terminal.js";
import { vitestTerminalReport } from "../profiles/vitest-terminal.js";
import type { TerminalReport } from "./foreground-terminal.js";
import { configCanRedirect, readLocalText } from "./package-script-config.js";
import type { ScriptManager } from "./package-script.js";
import { resolveProgram } from "./launch.js";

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

const dependencyFields = ["dependencies", "devDependencies", "optionalDependencies", "peerDependencies"] as const;
type ScriptManifest = Record<string, unknown>;

function binDirectories(cwd: string): string[] {
  const locations: string[] = [];
  for (let dir = cwd; ; dir = dirname(dir)) {
    locations.push(join(dir, "node_modules", ".bin"));
    if (dir === dirname(dir)) return locations;
  }
}

function pnpmBinTarget(path: string): string | undefined {
  const source = readLocalText(path);
  if (!source?.startsWith("#!/bin/sh\n")) return;
  const execs = source.split("\n").map(line => line.trim()).filter(line => line.startsWith("exec "));
  const targets = new Set<string>();
  for (const launch of execs) {
    const match = /^exec (?:node(?:\.exe)?|"\$basedir\/node(?:\.exe)?") +(?:"\$basedir\/(\.\.\/[^"]+)"|"\$basedir_(?:abs|win)"\/'(\.\.\/[^']+)') "\$@"$/u.exec(launch);
    const target = match?.[1] ?? match?.[2];
    if (!target || !/^[A-Za-z0-9_@./+()-]+$/u.test(target)) return;
    targets.add(target);
  }
  if (targets.size === 1) {
    const [target] = targets;
    const declared = /^# cmd-shim-target=(.+)$/mu.exec(source)?.[1];
    if (!declared || declared === target) return resolve(dirname(path), target!);
  }
}

function yarnOwnsBin(program: "vite" | "vitest", manifest: ScriptManifest, bins: readonly string[], executable: string): boolean {
  const dependencies = new Set<string>();
  for (const field of dependencyFields) {
    const entry = manifest[field];
    if (entry && typeof entry === "object" && !Array.isArray(entry)) {
      for (const name of Object.keys(entry)) dependencies.add(name);
    }
  }
  if (!dependencies.has(program) || dependencies.size > 400) return false;
  // Yarn builds its own executable map from direct dependencies. A hoisted
  // .bin entry alone does not identify what Yarn will run in a workspace.
  for (const name of dependencies) {
    if (!/^(?:@[a-z0-9._-]+\/)?[a-z0-9][a-z0-9._-]*$/iu.test(name)) return false;
    const metadata = bins.map(bin => join(dirname(bin), name, "package.json")).find(present);
    if (!metadata) {
      if (name === program) return false;
      continue;
    }
    const content = readLocalText(metadata);
    if (content === undefined) return false;
    const pkg = JSON.parse(content);
    if (!pkg || typeof pkg !== "object") return false;
    const bin = pkg.bin;
    const declaration = typeof bin === "string" ? (basename(name) === program ? bin : undefined) : bin?.[program];
    if (name === program) {
      if (typeof declaration !== "string" ||
          realpathSync(resolve(dirname(metadata), declaration)) !== realpathSync(executable)) return false;
    } else if (declaration !== undefined) return false;
  }
  return true;
}

function bunCanRedirect(): boolean {
  if (present("bunfig.toml") || present(join(homedir(), ".bunfig.toml"))) return true;
  const dotenv = [".env", ".env.local", ".env.development", ".env.production", ".env.test"];
  return dotenv.some(path => configCanRedirect(path, source =>
    !/(?:^|\n)[ \t]*(?:export[ \t]+)?(?:PATH|NODE_OPTIONS|BUN_OPTIONS)[ \t]*=/iu.test(source)));
}

export function scriptViteVitestReport(argv: readonly string[], manager: ScriptManager, manifest: ScriptManifest): TerminalReport | undefined {
  const [program, ...args] = argv;
  if ((program !== "vite" && program !== "vitest") || !nativeArgs(program, args)) return;
  try {
    if (!defaultsOnly(program)) return;
    const bins = binDirectories(process.cwd());
    const executable = resolveProgram(program, [...bins, ...(process.env.PATH ?? "").split(delimiter)]);
    if (!executable) return;
    if (manager === "bun" && bunCanRedirect()) return;
    if (manager === "yarn" && !yarnOwnsBin(program, manifest, bins, executable)) return;
    let version = directVersion(program, executable);
    if (!version && manager === "pnpm" && basename(dirname(executable)) === ".bin") {
      const target = pnpmBinTarget(executable);
      if (target) version = directVersion(program, target);
    }
    if (version) return program === "vite" ? viteTerminalReport(version) : vitestTerminalReport(version);
  } catch {
    // The package manager owns binary lookup and execution.
  }
}
