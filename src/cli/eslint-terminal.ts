import { lstatSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { eslintWarningTerminalReport, matchEslintCommand } from "../profiles/eslint.js";
import type { TerminalReport } from "./foreground-terminal.js";
import { resolveProgram } from "./launch.js";
import { configCanRedirect, readLocalText } from "./package-script-config.js";
import type { ScriptManager } from "./package-script.js";
import { pnpmScriptTarget } from "./pnpm-script-launcher.js";

type Manifest = Record<string, unknown>;

function exists(path: string): boolean {
  try {
    lstatSync(path);
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return false;
    throw error;
  }
}

function readManifest(path: string): Manifest | undefined {
  const source = readLocalText(path);
  if (!source) return;
  const manifest: unknown = JSON.parse(source);
  if (manifest && typeof manifest === "object" && !Array.isArray(manifest)) return manifest as Manifest;
}

function eslintEntry(path: string): boolean {
  const real = realpathSync(path);
  const root = dirname(dirname(real));
  if (basename(root) !== "eslint" || real !== join(root, "bin", "eslint.js")) return false;
  const manifest = readManifest(join(root, "package.json"));
  return manifest?.name === "eslint" && manifest.version === "9.37.0";
}

export function eslintTerminalReport(args: readonly string[], executable: string): TerminalReport | undefined {
  if (process.env.NODE_OPTIONS || !matchEslintCommand(["eslint", ...args])) return;
  try {
    const bin = dirname(executable);
    const packageBin = basename(bin) === ".bin";
    // A generated pnpm shim prefers its sibling Node binary over PATH.
    if (packageBin && resolveProgram("node", [bin])) return;
    if (eslintEntry(executable)) return eslintWarningTerminalReport();
    if (packageBin) {
      const target = pnpmScriptTarget(executable);
      if (target && eslintEntry(target)) return eslintWarningTerminalReport();
    }
  } catch {
    // Native ESLint owns command resolution and diagnostics.
  }
}

function ancestors(cwd: string): string[] {
  const directories = [];
  for (let dir = cwd; ; dir = dirname(dir)) {
    directories.push(dir);
    if (dir === dirname(dir)) return directories;
  }
}

function yarnOwnsLint(manifest: Manifest, directories: readonly string[], executable: string): boolean {
  if (directories.some(dir => [".pnp.cjs", ".pnp.js", ".pnp.data.json"].some(file => exists(join(dir, file))))) return false;
  const dependencies = new Set<string>();
  for (const field of ["dependencies", "devDependencies", "optionalDependencies", "peerDependencies"]) {
    const value = manifest[field];
    if (value && typeof value === "object" && !Array.isArray(value)) {
      for (const name of Object.keys(value)) dependencies.add(name);
    }
  }
  if (!dependencies.has("eslint") || dependencies.size > 400) return false;
  // Yarn supplies directly declared executable names itself, also in hoisted workspaces.
  for (const name of dependencies) {
    if (!/^(?:@[a-z0-9._-]+\/)?[a-z0-9][a-z0-9._-]*$/iu.test(name)) return false;
    const path = directories.map(dir => join(dir, "node_modules", name, "package.json")).find(exists);
    if (!path) return false;
    const dependency = readManifest(path);
    if (!dependency) return false;
    const bin = dependency.bin;
    if (typeof bin === "string" && typeof dependency.name !== "string") return false;
    const entries = typeof bin === "string" ? [[dependency.name as string, bin]] : Object.entries(bin ?? {});
    const claims = entries.filter(([id]) => basename(id) === "eslint");
    if (name === "eslint") {
      const target = claims[0]?.[1];
      if (claims.length !== 1 || typeof target !== "string" ||
          realpathSync(resolve(dirname(path), target)) !== realpathSync(executable)) return false;
    } else if (claims.length) return false;
  }
  return true;
}

function bunCanRedirect(directories: readonly string[]): boolean {
  if (process.env.BUN_OPTIONS || exists(join(homedir(), ".bunfig.toml")) ||
      directories.some(dir => exists(join(dir, "bunfig.toml")))) return true;
  return [".env", ".env.local", ".env.development", ".env.production", ".env.test"].some(path =>
    configCanRedirect(path, source => !/(?:^|\n)[ \t]*(?:export[ \t]+)?(?:PATH|NODE_OPTIONS|BUN_OPTIONS)[ \t]*=/iu.test(source)));
}

export function scriptEslintTerminalReport(argv: readonly string[], manager: ScriptManager,
  manifest: Manifest): TerminalReport | undefined {
  const [program, ...args] = argv;
  if (program !== "eslint" || process.env.NODE_OPTIONS || !matchEslintCommand(argv)) return;
  try {
    const directories = ancestors(process.cwd());
    const bins = directories.map(dir => join(dir, "node_modules", ".bin"));
    if (resolveProgram("node", bins)) return;
    const executable = resolveProgram("eslint", bins);
    if (!executable || (manager === "bun" && bunCanRedirect(directories)) ||
        (manager === "yarn" && !yarnOwnsLint(manifest, directories, executable))) return;
    return eslintTerminalReport(args, executable);
  } catch {
    // Let the package manager resolve opaque layouts itself.
  }
}
