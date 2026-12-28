import { accessSync, constants, readFileSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { chmod, copyFile, mkdir, mkdtemp, readFile, rename, rm, writeFile } from "node:fs/promises";
import { endianness, userInfo } from "node:os";
import { delimiter, isAbsolute, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const aliases = ["bash", "sh"] as const;
type Alias = typeof aliases[number];
export const shimDirectory = (name: Alias | "shell", dash = false): URL => new URL(`./launch-shells/${dash ? "dash/" : ""}${name}/`, import.meta.url);
const nativeArchitectures = ["x64", "arm64"] as const;
const qualifiedLibc = "2.39";
const nativeRootFor = (arch: string): URL => new URL(`./launch-shells/native/${arch}/`, import.meta.url);
const nativeRoot = nativeRootFor(process.arch);
const nativeDirectory = (name: Alias | "shell", arch: string = process.arch): URL => new URL(`${name}/`, nativeRootFor(arch));
const nativeNames = ["shell", ...aliases] as const;
const nativePath = (name: Alias | "shell", arch: string = process.arch): string => fileURLToPath(new URL(name, nativeDirectory(name, arch)));

// Read only the runtime header; never log or export the diagnostic report.
function glibcRuntimeVersion(): string | undefined {
  if (process.platform !== "linux") return;
  try {
    const report = process.report?.getReport() as { header?: { glibcVersionRuntime?: unknown } } | undefined;
    const version = report?.header?.glibcVersionRuntime;
    return typeof version === "string" && /^\d+\.\d+$/.test(version) ? version : undefined;
  } catch { return; }
}

function qualifiedBuildHost(): boolean {
  return nativeArchitectures.some(arch => arch === process.arch) && glibcRuntimeVersion() === qualifiedLibc;
}
const targetKey = (name: Alias): string => `HUGR_LEAN_LAUNCH_${name.toUpperCase()}`;
const collector = fileURLToPath(new URL("./shell.js", import.meta.url));

/** Stage package-local entry points. Only the launcher adds them to a child's environment. */
export async function stageLaunchShims(nativeEvidenceDirectory?: string): Promise<void> {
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
  if (process.platform === "linux") await stageNativeLaunchShims(nativeEvidenceDirectory);
}

/** Build-time only: the installed package uses a matching, verified native entry. */
async function stageNativeLaunchShims(nativeEvidenceDirectory?: string): Promise<void> {
  const root = fileURLToPath(nativeRoot);
  const manifest = join(root, "manifest.json");
  if (!qualifiedBuildHost()) {
    await rm(manifest, { force: true });
    if (nativeEvidenceDirectory) throw new Error("Native build evidence requires qualified Linux architecture and glibc");
    return;
  }
  await mkdir(root, { recursive: true });
  const staging = await mkdtemp(join(root, ".build-"));
  const unavailable = async () => {
    await rm(manifest, { force: true });
    if (nativeEvidenceDirectory) throw new Error("Required native helper build failed");
  };
  try {
    const { buildLaunchPreservingEntry } = await import("./kubectl-bootstrap.js");
    const helper = join(staging, "bridge");
    if (!await buildLaunchPreservingEntry(helper)) { await unavailable(); return; }
    const bytes = await readFile(helper);
    if (!compatibleNative(bytes)) { await unavailable(); return; }
    if (nativeEvidenceDirectory) {
      await mkdir(nativeEvidenceDirectory, { recursive: true });
      for (const suffix of ["", ".c", ".o", ".map"]) await copyFile(helper + suffix, join(nativeEvidenceDirectory, "bridge" + suffix));
    }
    for (const name of nativeNames) {
      const path = nativePath(name), pending = join(staging, name);
      await mkdir(nativeDirectory(name), { recursive: true });
      // npm archives must contain actual files: npm install can omit hardlink aliases.
      await copyFile(helper, pending);
      await chmod(pending, 0o755);
      await rename(pending, path);
    }
    const pending = join(staging, "manifest.json");
    await writeFile(pending, JSON.stringify({ schema: 2, arch: process.arch, libc: { family: "glibc", version: qualifiedLibc }, bytes: bytes.length, sha256: createHash("sha256").update(bytes).digest("hex") }) + "\n");
    await rename(pending, manifest);
  } finally { await rm(staging, { recursive: true, force: true }); }
}

function compatibleNative(bytes: Buffer): boolean {
  const machines: Record<string, number> = { x64: 62, arm64: 183 };
  const machine = machines[process.arch];
  if (machine === undefined || bytes.length < 20 || !bytes.subarray(0, 4).equals(Buffer.from([0x7f, 0x45, 0x4c, 0x46]))) return false;
  const little = endianness() === "LE";
  const elfClass = 2;
  return bytes[4] === elfClass && bytes[5] === (little ? 1 : 2) && (little ? bytes.readUInt16LE(18) : bytes.readUInt16BE(18)) === machine;
}

function qualifiedNativeLaunch(): boolean {
  if (!qualifiedBuildHost()) return false;
  try {
    const m = JSON.parse(readFileSync(new URL("manifest.json", nativeRoot), "utf8"));
    if (m.schema !== 2 || m.arch !== process.arch || m.libc?.family !== "glibc" ||
        m.libc?.version !== qualifiedLibc || !/^[a-f0-9]{64}$/.test(m.sha256)) return false;
    return nativeNames.every((name) => {
      const path = nativePath(name);
      if (!executable(path)) return false;
      const bytes = readFileSync(path);
      return bytes.length === m.bytes && compatibleNative(bytes) && createHash("sha256").update(bytes).digest("hex") === m.sha256;
    });
  } catch { return false; }
}

/** Known process-launch entries for the existing doctor probe; never advertise an unqualified Linux helper. */
export function launchEntryPaths(): Record<Alias | "shell", string[]> {
  const native = process.platform === "linux";
  const usable = native && qualifiedNativeLaunch();
  return Object.fromEntries(nativeNames.map((name) => [name, native ? (usable ? [nativePath(name)] : []) :
    [false, true].map((dash) => fileURLToPath(new URL(name, shimDirectory(name, dash))))])) as Record<Alias | "shell", string[]>;
}

function executable(file: string): boolean {
  try {
    accessSync(file, constants.X_OK);
    return statSync(file).isFile();
  } catch {
    return false;
  }
}

function ownedPath(path: string, known: readonly string[]): boolean {
  const absolute = resolve(path);
  if (known.some(candidate => absolute === resolve(candidate))) return true;
  try {
    const actual = statSync(path || ".");
    return known.some(candidate => {
      try { const own = statSync(candidate); return actual.dev === own.dev && actual.ino === own.ino; }
      catch { return false; }
    });
  } catch { return false; }
}

export function resolveProgram(name: string, directories: readonly string[], exclude?: string | readonly string[]): string | undefined {
  const locations = name.includes("/") ? [name] : directories.map((directory) => directory ? `${directory}/${name}` : name);
  // Keep the existing inode exclusion semantics for other callers.
  const exclusions = typeof exclude === "string" ? [exclude] : exclude ?? [];
  const excluded = exclusions.flatMap(candidate => {
    try { return [statSync(candidate)]; } catch { return []; }
  });
  return locations.find((file) => {
    if (!executable(file)) return false;
    if (!excluded.length) return true;
    try {
      const stat = statSync(file);
      return excluded.every(own => stat.dev !== own.dev || stat.ino !== own.ino);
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

  const linux = process.platform === "linux";
  const dash = executable("/bin/dash");
  const selectedDirectory = (name: Alias | "shell") => linux ? nativeDirectory(name) : shimDirectory(name, dash);
  const shellShim = fileURLToPath(new URL("shell", selectedDirectory("shell")));
  const paths = aliases.map((name) => ({ name, directory: resolve(fileURLToPath(selectedDirectory(name))) }));
  const oldPaths = (process.env.PATH ?? "/usr/bin:/bin").split(delimiter);
  const managed = [
    ...[false, true].flatMap((variant) => aliases.map((name) => fileURLToPath(shimDirectory(name, variant)))),
    ...nativeArchitectures.flatMap(arch => aliases.map(name => fileURLToPath(nativeDirectory(name, arch)))),
  ];
  const managedFiles = [
    ...[false, true].flatMap(variant => nativeNames.map(name => fileURLToPath(new URL(name, shimDirectory(name, variant))))),
    ...nativeArchitectures.flatMap(arch => nativeNames.map(name => nativePath(name, arch))),
  ];
  const basePaths = oldPaths.filter((directory) => !ownedPath(directory, managed));
  const firstRelative = basePaths.findIndex((directory) => !isAbsolute(directory));
  // A relative entry can acquire a new winner when the harness starts a tool in another directory.
  const stablePaths = firstRelative < 0 ? basePaths : basePaths.slice(0, firstRelative);
  const entry = resolveProgram(program, basePaths, program.includes("/") ? undefined : managedFiles);
  if (!entry) throw new Error(`Executable not found: ${program}`);
  const inherited = process.env.SHELL;
  const inheritedManaged = inherited !== undefined && ownedPath(inherited, managedFiles);
  const savedShell = process.env.HUGR_LEAN_LAUNCH_SHELL;
  const originalShell = inheritedManaged
    ? (savedShell && isAbsolute(savedShell) && executable(savedShell) && !ownedPath(savedShell, managedFiles) ? savedShell : defaultShell())
    : inherited;
  const nativeEnv = { ...process.env };
  if (basePaths.length !== oldPaths.length) nativeEnv.PATH = basePaths.join(delimiter);
  if (inheritedManaged) nativeEnv.SHELL = originalShell;
  // A shell-language shim cannot safely inspect a future nested Bash environment.
  // If the matching native entry is unavailable, keep the original invocation native.
  if (linux && !qualifiedNativeLaunch()) {
    return replaceProcess(entry, [program, ...parameters], nativeEnv);
  }
  if (process.env.SHELLOPTS || process.env.BASHOPTS) {
    return replaceProcess(entry, [program, ...parameters], nativeEnv);
  }

  const realShell = originalShell || defaultShell();
  if (!isAbsolute(realShell) || !executable(realShell) || ownedPath(realShell, [collector, ...managedFiles])) {
    throw new Error("SHELL must name a different executable using an absolute path");
  }

  const env = Object.fromEntries(Object.entries(process.env).filter((entry): entry is [string, string] => entry[1] !== undefined));
  const prefix: string[] = [];
  for (const { name, directory } of paths) {
    const original = resolveProgram(name, stablePaths, managedFiles);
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
