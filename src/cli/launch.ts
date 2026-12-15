import { accessSync, constants, realpathSync, statSync } from "node:fs";
import { chmod, mkdir, writeFile } from "node:fs/promises";
import { userInfo } from "node:os";
import { delimiter, isAbsolute, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const aliases = ["bash", "sh"] as const;
type Alias = typeof aliases[number];
export const shimDirectory = (name: Alias | "shell", dash = false): URL => new URL(`./launch-shells/${dash ? "dash/" : ""}${name}/`, import.meta.url);
const targetKey = (name: Alias): string => `HUGR_LEAN_LAUNCH_${name.toUpperCase()}`;
const collector = fileURLToPath(new URL("./shell.js", import.meta.url));

/** Stage package-local entry points. Only the launcher adds them to a child's environment. */
export async function stageLaunchShims(): Promise<void> {
  await Promise.all([false, true].flatMap((dash) => (["shell", ...aliases] as const).map(async (name) => {
    const directory = shimDirectory(name, dash);
    const shim = new URL(name, directory);
    const target = name === "shell" ? "HUGR_LEAN_LAUNCH_SHELL" : targetKey(name);
    const originalArg0 = name === "shell" ? "" : `if [ -x /bin/bash ]; then
    exec /bin/bash -p -c 'set +p; exec -a "$0" "$1" "\${@:2}"' ${name} "$real" "$@"
  fi`;
    await mkdir(directory, { recursive: true });
    const native = name === "shell" ? 'exec /bin/sh "$@"' : `
root=\${0%/*}
while [ "\${root%/}" != "$root" ]; do root=\${root%/}; done
root=\${root%/*}
remaining=\${PATH-/usr/bin:/bin}
kept=
separator=
while :; do
  directory=\${remaining%%:*}
  key=$directory
  while [ "\${key%/}" != "$key" ]; do key=\${key%/}; done
  case "$key" in
    "$root/bash"|"$root/sh") ;;
    *) kept="$kept$separator$directory"; separator=: ;;
  esac
  [ "$remaining" = "$directory" ] && break
  remaining=\${remaining#*:}
done
[ -n "$separator" ] || exit 127
PATH="$kept"
export PATH
exec ${name} "$@"`;
    const nativeOptions = dash ? `if [ -n "\${SHELLOPTS-}\${BASHOPTS-}" ]; then
  ${name === "shell" ? 'exec "$real" "$@"' : native}
fi` : "";
    await writeFile(shim, `#!${dash ? "/bin/dash" : "/bin/sh -p"}
${dash ? "" : "set +p"}
real="\${${target}-}"
if [ -z "$real" ]; then
  ${native}
fi
${nativeOptions}
# Keep Node bootstrap and debug options out of the shell bridge.
if [ -z "$HUGR_LEAN_LAUNCH_NODE" ] || [ -z "$HUGR_LEAN_LAUNCH_COLLECTOR" ] ||
   [ -n "\${NODE_OPTIONS-}\${NODE_DEBUG-}\${NODE_DEBUG_NATIVE-}\${NODE_REDIRECT_WARNINGS-}\${NODE_V8_COVERAGE-}\${NODE_CHANNEL_FD-}\${NODE_UNIQUE_ID-}" ]; then
  ${originalArg0}
  ${name === "shell" ? 'exec "$real" "$@"' : native}
fi
HUGR_LEAN_LAUNCH_TARGET="$real"
HUGR_LEAN_LAUNCH_ARGV0="${name === "shell" ? "" : name}"
export HUGR_LEAN_LAUNCH_TARGET HUGR_LEAN_LAUNCH_ARGV0
exec "$HUGR_LEAN_LAUNCH_NODE" "$HUGR_LEAN_LAUNCH_COLLECTOR" "$@"
`);
    await chmod(shim, 0o755);
  })));
}

function executable(file: string): boolean {
  try {
    accessSync(file, constants.X_OK);
    return statSync(file).isFile();
  } catch {
    return false;
  }
}

export function resolveProgram(name: string, directories: readonly string[], exclude?: string): string | undefined {
  const locations = name.includes("/") ? [name] : directories.map((directory) => directory ? `${directory}/${name}` : name);
  let excluded: ReturnType<typeof statSync> | undefined;
  if (exclude) {
    try { excluded = statSync(exclude); } catch { /* No installed shim to skip yet. */ }
  }
  return locations.find((file) => {
    if (!executable(file)) return false;
    if (!excluded) return true;
    try {
      const stat = statSync(file);
      return stat.dev !== excluded.dev || stat.ino !== excluded.ino;
    } catch { return false; }
  });
}

function defaultShell(): string {
  try { return userInfo().shell || "/bin/sh"; }
  catch { return "/bin/sh"; }
}

const execve = (process as NodeJS.Process & {
  execve?: (file: string, argv: string[], env: NodeJS.ProcessEnv) => never;
}).execve;

export function supportsProcessReplacement(): boolean {
  return (process.platform === "linux" || process.platform === "darwin") && typeof execve === "function";
}

export function restoreIgnoredSignal(signal: NodeJS.Signals): void {
  if (signal !== "SIGPIPE" && signal !== "SIGXFSZ") return;
  const reset = () => {};
  process.on(signal, reset);
  process.off(signal, reset);
}

export function replaceProcess(entry: string, argv: string[], env: NodeJS.ProcessEnv): never {
  if (!execve) throw new Error("Process replacement requires Node.js 22.15 or newer");
  // Restore the usual POSIX defaults for the signals Node ignores at startup.
  restoreIgnoredSignal("SIGPIPE");
  restoreIgnoredSignal("SIGXFSZ");
  return execve(entry, argv, env);
}

/** Replace the launcher process, retaining its PID, status, standard descriptors and argv. */
export function launch(args: readonly string[]): never {
  const [separator, program, ...parameters] = args;
  if (separator !== "--" || !program) throw new Error("Usage: hugr-lean launch -- <program> [args...]");
  if (!supportsProcessReplacement()) {
    throw new Error("hugr-lean launch requires Linux or macOS and Node.js 22.15 or newer");
  }

  const dash = executable("/bin/dash");
  const shellShim = fileURLToPath(new URL("shell", shimDirectory("shell", dash)));
  const paths = aliases.map((name) => ({ name, directory: resolve(fileURLToPath(shimDirectory(name, dash))) }));
  const oldPaths = (process.env.PATH ?? "/usr/bin:/bin").split(delimiter);
  const managed = new Set([false, true].flatMap((variant) => aliases.map((name) => resolve(fileURLToPath(shimDirectory(name, variant))))));
  const basePaths = oldPaths.filter((directory) => !managed.has(resolve(directory)));
  const firstRelative = basePaths.findIndex((directory) => !isAbsolute(directory));
  // A relative entry can acquire a new winner when the harness starts a tool in another directory.
  const stablePaths = firstRelative < 0 ? basePaths : basePaths.slice(0, firstRelative);
  const entry = resolveProgram(program, basePaths);
  if (!entry) throw new Error(`Executable not found: ${program}`);
  if (process.env.SHELLOPTS || process.env.BASHOPTS) {
    return replaceProcess(entry, [program, ...parameters], process.env);
  }

  const inherited = process.env.SHELL;
  const realShell = (inherited === shellShim ? process.env.HUGR_LEAN_LAUNCH_SHELL : inherited) || defaultShell();
  if (!isAbsolute(realShell) || !executable(realShell) ||
      [collector, shellShim].some((path) => realpathSync(realShell) === realpathSync(path))) {
    throw new Error("SHELL must name a different executable using an absolute path");
  }

  const env = Object.fromEntries(Object.entries(process.env).filter((entry): entry is [string, string] => entry[1] !== undefined));
  const prefix: string[] = [];
  for (const { name, directory } of paths) {
    const original = resolveProgram(name, stablePaths);
    if (!original) continue;
    accessSync(resolve(directory, name), constants.X_OK);
    env[targetKey(name)] = original;
    prefix.push(directory);
  }
  accessSync(shellShim, constants.X_OK);
  const launchEnv = {
    ...env, PATH: [...prefix, ...basePaths].join(delimiter), SHELL: shellShim, HUGR_LEAN_LAUNCH_SHELL: realShell,
    HUGR_LEAN_LAUNCH_COLLECTOR: collector, HUGR_LEAN_LAUNCH_NODE: process.execPath,
  };
  return replaceProcess(entry, [program, ...parameters], launchEnv);
}
