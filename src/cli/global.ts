import { constants, existsSync } from "node:fs";
import { access, appendFile, lstat, mkdir, mkdtemp, readFile, realpath, rename, rm, rmdir, stat, symlink, unlink, writeFile } from "node:fs/promises";
import { homedir, userInfo } from "node:os";
import { basename, dirname, isAbsolute, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { resolveProgram, supportsProcessReplacement } from "./launch.js";
import { sessionStartup } from "./session-hooks.js";
import { dockerContextStartup } from "./docker-context.js";
import { kubectlContextStartup } from "./kubectl-context.js";
import { buildPreservingEntry, preservingShellStartup } from "./kubectl-bootstrap.js";

export const globalPrograms = ["bash", "sh", "rg", "bun", "tsc", "tsgo", "npm", "pnpm", "yarn", "vite", "vitest", "eslint", "docker", "turbo", "curl", "kubectl", "gh"] as const;
const entry = fileURLToPath(new URL("./global-run.js", import.meta.url));
const marker = "# >>> hugr-lean PATH >>>";
const shellMarker = "# >>> hugr-lean SHELL >>>";
type ShellRoute = { version: 1; native: string; program: "bash" | "zsh"; entry: string };

export function globalDirectory(): string {
  const config = process.env.XDG_CONFIG_HOME;
  return join(config && isAbsolute(config) ? config : join(homedir(), ".config"), "hugr-lean", "global");
}

function isMissing(error: unknown): boolean {
  return (error as NodeJS.ErrnoException)?.code === "ENOENT";
}

const quote = (value: string) => "'" + value.replaceAll("'", "'\\''") + "'";

// Report a missing interpreter through Bash’s normal command path.
export const nativeBashExec = `set +p
if [[ -r "$1" ]] && {
  IFS= read -r -n 2 prefix && [[ $prefix == "#!" ]] &&
    { read -r -n 256 interpreter rest || :; [[ -n $interpreter && ! -x $interpreter ]]; }
} < "$1"; then
  exec /bin/bash -p -c 'set +p; "$@"' /bin/bash "$@"
fi
exec -a "$0" -- "$1" "\${@:2}"`;

function shim(directory: string, program: string, nativeShell?: string): string {
  const launcher = quote(process.execPath), script = quote(entry), installed = quote(directory);
  const enabled = quote(join(dirname(directory), "enabled"));
  // Dash keeps exported Bash startup settings intact until the real Bash receives them.
  const dash = existsSync("/bin/dash");
  const interpreter = dash ? "/bin/dash" : "/bin/sh -p";
  const context = program === "docker" ? `
lean_docker_context=
case "\${HUGR_LEAN_DOCKER_CONTEXT-}" in
  "v1:$PPID:docker ps"|"v1:$PPID:docker ps -a"|"v1:$PPID:docker ps --all")
    lean_docker_context=$HUGR_LEAN_DOCKER_CONTEXT
    unset HUGR_LEAN_DOCKER_CONTEXT ;;
esac
` : "";
  const select = nativeShell === undefined ? `remaining=\${PATH-/usr/bin:/bin}
target=
blocked=
while :; do
  part=\${remaining%%:*}
  candidate=\${part:-.}/${program}
  case "$candidate" in -*) candidate=./$candidate ;; esac
  if [ -f "$candidate" ] && ! [ "$candidate" -ef ${installed}/${program} ]; then
    if [ -x "$candidate" ]; then target=$candidate; break; fi
    [ -n "$blocked" ] || blocked=$candidate
  fi
  [ "$remaining" = "$part" ] && break
  remaining=\${remaining#*:}
done
if [ -z "$target" ]; then
  if [ -n "$blocked" ]; then exec "$blocked" "$@"; fi
  printf '%s: command not found\\n' ${program} >&2
  exit 127
fi
` : `target=${quote(nativeShell)}
if [ "\${SHELL-}" = ${installed}/${program} ]; then
  SHELL=$target
  export SHELL
fi
if ! [ -f "$target" ] || ! [ -x "$target" ]; then exec "$target" "$@"; fi
`;
  const argv0 = nativeShell === undefined ? program : quote(nativeShell);
  const dispatch = `${dash ? "" : "set +p\n"}${context}${select}extra_descriptors=
for fd in /dev/fd/[0-9]*; do
  case "$fd" in /dev/fd/0|/dev/fd/1|/dev/fd/2) continue ;; esac
  if [ -e "$fd" ]; then extra_descriptors=yes; break; fi
done
ascii_args() (
  export LC_ALL=C
  for arg do
    case "$arg" in *[!\\ -~]*) exit 1 ;; esac
  done
)
if [ -f ${enabled} ] && [ -z "$extra_descriptors" ] &&
   [ -e /dev/fd/0 ] && [ -e /dev/fd/1 ] && [ -e /dev/fd/2 ] &&
   [ -x ${launcher} ] && [ -r ${script} ] &&
   [ -z "\${SHELLOPTS-}\${BASHOPTS-}\${NODE_OPTIONS-}\${NODE_DEBUG-}\${NODE_DEBUG_NATIVE-}\${NODE_REDIRECT_WARNINGS-}\${NODE_V8_COVERAGE-}\${NODE_CHANNEL_FD-}\${NODE_UNIQUE_ID-}" ] &&
   ascii_args "$target" "$@"; then
  exec ${launcher} ${script} ${nativeShell === undefined ? "" : "--shell-entry "}${program === "docker" ? '--docker-context "$lean_docker_context" ' : ""}${enabled} ${program} "$target" "$@"
fi
if [ -x /bin/bash ] && [ -z "\${SHELLOPTS-}\${BASHOPTS-}" ]; then
  exec /bin/bash -p -c ${quote(nativeBashExec)} ${argv0} "$target" "$@"
fi
exec "$target" "$@"
`;
  // Execute the dispatcher without the file descriptor the interpreter opened for this script.
  return `#!${interpreter}\nexec ${interpreter} -c ${quote(dispatch)} ${argv0} "$@"\n`;
}

async function exists(file: string): Promise<boolean> {
  try { await lstat(file); return true; }
  catch (error) { if (isMissing(error)) return false; throw error; }
}

async function configuredShell(root: string): Promise<ShellRoute> {
  const file = join(root, "shell.json");
  let saved: { version: 1; native: string; program: "bash" | "zsh" } | undefined;
  try {
    const info = await lstat(file);
    if (!info.isFile() || info.uid !== process.getuid?.() || info.size > 4096) throw new Error("Invalid global native shell record");
    const value = JSON.parse(await readFile(file, "utf8")) as Partial<ShellRoute> | null;
    if (!value || value.version !== 1 || typeof value.native !== "string" ||
        (value.program !== "bash" && value.program !== "zsh") || basename(value.native) !== value.program) {
      throw new Error("Invalid global native shell record");
    }
    saved = { version: 1, native: value.native, program: value.program };
  } catch (error) { if (!isMissing(error)) throw error; }
  const inherited = process.env.SHELL || userInfo().shell || "";
  const native = saved && inherited === join(root, "shell", saved.program) ? saved.native : inherited;
  if (saved && native !== saved.native) throw new Error("Global activation already has a different native SHELL");
  const program = basename(native);
  if ((program !== "bash" && program !== "zsh") || !isAbsolute(native)) {
    throw new Error("Global activation supports Bash and Zsh login shells");
  }
  await access(native, constants.X_OK);
  if (!(await stat(native)).isFile()) throw new Error("The native SHELL must be an executable file");
  const target = await realpath(native), managed = await realpath(root);
  if (target === managed || target.startsWith(managed + sep)) throw new Error("The native SHELL cannot be a managed global entry");
  return { version: 1, native, program, entry: join(root, "shell", program) };
}

async function startupFiles(nativeShell: string): Promise<string[]> {
  const home = homedir();
  const shell = basename(nativeShell);
  if (shell === "zsh") {
    const dotdir = process.env.ZDOTDIR || home;
    if (!isAbsolute(dotdir)) throw new Error("ZDOTDIR must be absolute");
    return [join(dotdir, ".zshrc"), join(dotdir, ".zlogin")];
  }
  if (shell === "bash") {
    for (const name of [".bash_profile", ".bash_login", ".profile"]) {
      const profile = join(home, name);
      if (await exists(profile)) return [join(home, ".bashrc"), profile];
    }
    return [join(home, ".bashrc"), join(home, ".bash_profile")];
  }
  throw new Error("Global activation supports Bash and Zsh login shells");
}

async function startupPathChange(path: string, directory: string, route: ShellRoute): Promise<{ file: string; block: string } | undefined> {
  // Resolve dotfile symlinks without replacing the link or existing bytes.
  const file = await exists(path) ? await realpath(path) : path;
  const shellPath = quote(directory);
  const block = `${marker}
case "\${PATH-}" in
  ${shellPath}|${shellPath}:*) ;;
  *) export PATH=${shellPath}\${PATH:+":$PATH"} ;;
esac
# <<< hugr-lean PATH <<<
`;
  // Advertise the configured absolute shell to callers that honor SHELL. Leave
  // unset, unexported, readonly and user-overridden values alone.
  const shell = `${shellMarker}
case "$(builtin typeset -p SHELL 2>/dev/null)" in
  'declare -x SHELL='*|'export SHELL='*)
    case "$SHELL" in
      ${quote(route.native)}|${quote(route.entry)})
        if [ -f ${quote(join(dirname(directory), "enabled"))} ] && [ -x ${quote(route.entry)} ] && [ -x ${quote(route.native)} ]; then
          export SHELL=${quote(route.entry)}
        elif [ "$SHELL" = ${quote(route.entry)} ]; then
          export SHELL=${quote(route.native)}
        fi ;;
    esac ;;
esac
# <<< hugr-lean SHELL <<<
`;
  let existing: Buffer;
  try {
    const info = await lstat(file);
    if (!info.isFile() || info.uid !== process.getuid?.()) throw new Error("Startup file must be a regular file owned by the current user");
    existing = await readFile(file);
  } catch (error) {
    if (!isMissing(error)) throw error;
    existing = Buffer.alloc(0);
  }
  const hasPath = existing.includes(block);
  if (!hasPath && existing.includes(marker)) throw new Error("Startup file already has a different Hugr Lean PATH block");
  const hasShell = existing.includes(shell);
  if (!hasShell && existing.includes(shellMarker)) throw new Error("Startup file already has a different Hugr Lean SHELL block");
  const session = sessionStartup(join(dirname(directory), "enabled"));
  const hasSession = existing.includes(session);
  if (!hasSession && existing.includes("# >>> hugr-lean terminal session >>>")) {
    throw new Error("Startup file already has a different Hugr Lean terminal session block");
  }
  const docker = dockerContextStartup(join(dirname(directory), "enabled"), join(directory, "docker"));
  const hasDocker = existing.includes(docker);
  if (!hasDocker && existing.includes("# >>> hugr-lean Docker context >>>")) {
    throw new Error("Startup file already has a different Hugr Lean Docker context block");
  }
  const kubectl = kubectlContextStartup(join(dirname(directory), "enabled"), join(directory, "kubectl"));
  const hasKubectl = existing.includes(kubectl);
  if (!hasKubectl && existing.includes("# >>> hugr-lean Kubernetes context >>>")) {
    throw new Error("Startup file already has a different Hugr Lean Kubernetes context block");
  }
  const preserving = preservingShellStartup(route.native, route.entry);
  const hasPreserving = existing.includes(preserving);
  if (!hasPreserving && existing.includes("# >>> hugr-lean preserving SHELL >>>")) {
    throw new Error("Startup file already has a different Hugr Lean preserving SHELL block");
  }
  if (hasPath && hasShell && hasSession && hasDocker && hasKubectl && hasPreserving) return undefined;
  return { file, block: (hasPath ? "" : block) + (hasShell ? "" : shell) + (hasSession ? "" : session) +
    (hasDocker ? "" : docker) + (hasKubectl ? "" : kubectl) + (hasPreserving ? "" : preserving) };
}

async function stageGlobalPrograms(directory: string, route: ShellRoute): Promise<void> {
  const root = dirname(directory);
  await mkdir(directory, { recursive: true, mode: 0o700 });
  // Temporary files live on the same filesystem as the shims so existing sessions see complete files.
  const temp = await mkdtemp(join(root, "install-"));
  try {
    const pendingShell = join(temp, "configured-shell"), pendingKubectl = join(temp, "kubectl-native");
    const compiled = await Promise.all([
      buildPreservingEntry(pendingShell, dirname(route.entry), route.program, process.execPath, entry, nativeBashExec, route.native),
      buildPreservingEntry(pendingKubectl, directory, "kubectl", process.execPath, entry, nativeBashExec),
    ]);
    const preserving = compiled.every(Boolean);
    const paths = (process.env.PATH ?? "/usr/bin:/bin").split(":").filter((path) => resolve(path) !== directory);
    for (const program of globalPrograms) {
      if (program === "kubectl" && !preserving) {
        await rm(join(directory, program), { force: true });
        continue;
      }
      if (!resolveProgram(program, paths, join(directory, program))) continue;
      const pending = join(temp, program);
      if (program === "kubectl") await rename(pendingKubectl, pending);
      else await writeFile(pending, shim(directory, program), { mode: 0o700 });
      await rename(pending, join(directory, program));
    }
    await mkdir(dirname(route.entry), { recursive: true, mode: 0o700 });
    const pendingRecord = join(temp, "shell.json");
    if (!preserving) {
      await rm(pendingShell, { force: true });
      if (process.platform === "linux") await symlink(route.native, pendingShell);
      else await writeFile(pendingShell, shim(dirname(route.entry), route.program, route.native), { mode: 0o700 });
    }
    await writeFile(pendingRecord, JSON.stringify({ version: route.version, native: route.native, program: route.program }) + "\n", { mode: 0o600 });
    await rename(pendingShell, route.entry);
    await rename(pendingRecord, join(root, "shell.json"));
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
}

export async function globalActivation(command: "on" | "off" | "status", args: readonly string[]): Promise<"on" | "off"> {
  if (args.length) throw new Error("Usage: hugr-lean " + command);
  const root = globalDirectory(), enabled = join(root, "enabled");
  if (command === "status") return await exists(enabled) ? "on" : "off";
  if (command === "off") {
    try { await unlink(enabled); }
    catch (error) { if (!isMissing(error)) throw error; }
    return "off";
  }
  if (!supportsProcessReplacement()) throw new Error("Global activation requires Linux or macOS and Node.js 22.15 or newer");
  if (/[:\r\n]/.test(root)) throw new Error("The global activation directory cannot contain colons or newlines");
  const directory = join(root, "bin");
  await access(entry, constants.R_OK);
  await mkdir(root, { recursive: true, mode: 0o700 });
  const lock = join(root, "install.lock");
  try { await mkdir(lock, { mode: 0o700 }); }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code === "EEXIST") {
      throw new Error(`Global activation setup is locked at ${lock}`);
    }
    throw error;
  }
  try {
    const route = await configuredShell(root), files = await startupFiles(route.native);
    const changes = new Map<string, string>();
    for (const file of files) {
      const change = await startupPathChange(file, directory, route);
      if (change) changes.set(change.file, change.block);
    }
    await stageGlobalPrograms(directory, route);
    for (const [file, block] of changes) {
      await mkdir(dirname(file), { recursive: true });
      await appendFile(file, "\n" + block, { flag: constants.O_WRONLY | constants.O_APPEND | constants.O_CREAT | constants.O_NOFOLLOW, mode: 0o600 });
    }
    try { await writeFile(enabled, "", { flag: "wx", mode: 0o600 }); }
    catch (error) { if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error; }
    return "on";
  } finally {
    await rmdir(lock);
  }
}
