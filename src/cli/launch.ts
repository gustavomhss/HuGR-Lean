import { accessSync, constants, realpathSync, statSync } from "node:fs";
import { chmod, mkdir, writeFile } from "node:fs/promises";
import { userInfo } from "node:os";
import { delimiter, isAbsolute, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const aliases = ["bash", "sh"] as const;
type Alias = typeof aliases[number];
const shimDirectory = (name: Alias | "shell"): URL => new URL(`./launch-shells/${name}/`, import.meta.url);
const targetKey = (name: Alias): string => `HUGR_LEAN_LAUNCH_${name.toUpperCase()}`;
const collector = fileURLToPath(new URL("./shell.js", import.meta.url));

/** Stage package-local entry points. Only the launcher adds them to a child's environment. */
export async function stageLaunchShims(): Promise<void> {
  await Promise.all((["shell", ...aliases] as const).map(async (name) => {
    const directory = shimDirectory(name);
    const shim = new URL(name, directory);
    const target = name === "shell" ? "HUGR_LEAN_REAL_SHELL" : targetKey(name);
    await mkdir(directory, { recursive: true });
    await writeFile(shim, `#!/bin/sh
real="\${${target}:?Lean launcher could not resolve the original shell}"
# Keep Node bootstrap and debug options out of the shell bridge.
if [ -n "\${NODE_OPTIONS-}\${NODE_DEBUG-}\${NODE_DEBUG_NATIVE-}\${NODE_REDIRECT_WARNINGS-}\${NODE_V8_COVERAGE-}" ]; then
  exec "$real" "$@"
fi
HUGR_LEAN_REAL_SHELL="$real" HUGR_LEAN_LAUNCH_ARGV0="${name === "shell" ? "" : name}" \
  exec "$HUGR_LEAN_LAUNCH_NODE" "$HUGR_LEAN_LAUNCH_COLLECTOR" "$@"
`);
    await chmod(shim, 0o755);
  }));
}

function executable(file: string): boolean {
  try {
    accessSync(file, constants.X_OK);
    return statSync(file).isFile();
  } catch {
    return false;
  }
}

function resolveProgram(name: string, directories: readonly string[]): string | undefined {
  const locations = name.includes("/") ? [resolve(name)] : directories.map((directory) => resolve(directory, name));
  return locations.find(executable);
}

function defaultShell(): string {
  try { return userInfo().shell || "/bin/sh"; }
  catch { return "/bin/sh"; }
}

/** Replace the launcher process, retaining its PID, status, standard descriptors and argv. */
export function launch(args: readonly string[]): never {
  const [separator, program, ...parameters] = args;
  if (separator !== "--" || !program) throw new Error("Usage: hugr-lean launch -- <program> [args...]");
  const { execve } = process as NodeJS.Process & {
    execve?: (file: string, argv: string[], env: Record<string, string>) => never;
  };
  if ((process.platform !== "linux" && process.platform !== "darwin") || typeof execve !== "function") {
    throw new Error("hugr-lean launch requires Linux or macOS and Node.js 22.15 or newer");
  }

  const shellShim = fileURLToPath(new URL("shell", shimDirectory("shell")));
  const paths = aliases.map((name) => ({ name, directory: fileURLToPath(shimDirectory(name)) }));
  const oldPaths = (process.env.PATH ?? "/usr/bin:/bin").split(delimiter);
  const managed = new Set(paths.map(({ directory }) => resolve(directory)));
  const basePaths = oldPaths.filter((directory) => !managed.has(resolve(directory)));
  const entry = resolveProgram(program, basePaths);
  if (!entry) throw new Error(`Executable not found: ${program}`);

  const inherited = process.env.SHELL;
  const realShell = (inherited === shellShim ? process.env.HUGR_LEAN_REAL_SHELL : inherited) || defaultShell();
  if (!isAbsolute(realShell) || !executable(realShell) ||
      [collector, shellShim].some((path) => realpathSync(realShell) === realpathSync(path))) {
    throw new Error("SHELL must name a different executable using an absolute path");
  }

  const env = Object.fromEntries(Object.entries(process.env).filter((entry): entry is [string, string] => entry[1] !== undefined));
  const prefix: string[] = [];
  for (const { name, directory } of paths) {
    const original = resolveProgram(name, basePaths);
    if (!original) continue;
    accessSync(resolve(directory, name), constants.X_OK);
    env[targetKey(name)] = original;
    prefix.push(directory);
  }
  accessSync(shellShim, constants.X_OK);
  return execve(entry, [program, ...parameters], {
    ...env, PATH: [...prefix, ...basePaths].join(delimiter), SHELL: shellShim, HUGR_LEAN_REAL_SHELL: realShell,
    HUGR_LEAN_LAUNCH_COLLECTOR: collector, HUGR_LEAN_LAUNCH_NODE: process.execPath,
  });
}
