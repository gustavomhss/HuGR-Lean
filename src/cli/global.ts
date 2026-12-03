import { constants } from "node:fs";
import { access, appendFile, lstat, mkdir, mkdtemp, readFile, realpath, rename, rm, unlink, writeFile } from "node:fs/promises";
import { homedir, userInfo } from "node:os";
import { basename, dirname, isAbsolute, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { resolveProgram, supportsProcessReplacement } from "./launch.js";

export const globalPrograms = ["bash", "sh", "rg", "bun"] as const;
const entry = fileURLToPath(new URL("./global-run.js", import.meta.url));
const marker = "# >>> hugr-lean PATH >>>";

function globalDirectory(): string {
  const config = process.env.XDG_CONFIG_HOME;
  return join(config && isAbsolute(config) ? config : join(homedir(), ".config"), "hugr-lean", "global");
}

function isMissing(error: unknown): boolean {
  return (error as NodeJS.ErrnoException)?.code === "ENOENT";
}

const quote = (value: string) => "'" + value.replaceAll("'", "'\\''") + "'";

function shim(directory: string, program: string): string {
  const launcher = quote(process.execPath), script = quote(entry), installed = quote(directory);
  const dispatch = `set +p
extra_descriptors=
for fd in /dev/fd/[0-9]*; do
  case "$fd" in /dev/fd/0|/dev/fd/1|/dev/fd/2) continue ;; esac
  if [ -e "$fd" ]; then extra_descriptors=yes; break; fi
done
if [ -z "$extra_descriptors" ] && [ -x ${launcher} ] && [ -r ${script} ] &&
   [ -z "\${NODE_OPTIONS-}\${NODE_DEBUG-}\${NODE_DEBUG_NATIVE-}\${NODE_REDIRECT_WARNINGS-}\${NODE_V8_COVERAGE-}\${NODE_CHANNEL_FD-}\${NODE_UNIQUE_ID-}" ]; then
  exec ${launcher} ${script} ${installed} ${program} "$@"
fi
# Recover the ordinary executable if the package is removed or Node cannot safely start.
remaining=\${PATH-/usr/bin:/bin}
target=
while :; do
  part=\${remaining%%:*}
  candidate=\${part:-.}/${program}
  if [ -f "$candidate" ] && [ -x "$candidate" ] && ! [ "$candidate" -ef ${installed}/${program} ]; then
    target=$candidate
    break
  fi
  [ "$remaining" = "$part" ] && break
  remaining=\${remaining#*:}
done
[ -n "$target" ] || exit 127
if [ -x /bin/bash ]; then
  exec /bin/bash -p -c 'set +p; exec -a "$0" "$1" "\${@:2}"' ${program} "$target" "$@"
fi
exec "$target" "$@"
`;
  // Execute the dispatcher without the file descriptor the interpreter opened for this script.
  return `#!/bin/sh -p\nexec /bin/sh -p -c ${quote(dispatch)} ${program} "$@"\n`;
}

async function exists(file: string): Promise<boolean> {
  try { await lstat(file); return true; }
  catch (error) { if (isMissing(error)) return false; throw error; }
}

async function startupFiles(): Promise<string[]> {
  const home = homedir();
  const shell = basename(process.env.SHELL || userInfo().shell || "");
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

async function addStartupPath(path: string, directory: string): Promise<void> {
  // Dotfile symlinks are common. Append at the target without replacing the link or existing bytes.
  const file = await exists(path) ? await realpath(path) : path;
  const shellPath = quote(directory);
  const block = `${marker}
case ":\${PATH-}:" in
  *:${shellPath}:*) ;;
  *) export PATH=${shellPath}\${PATH:+":$PATH"} ;;
esac
# <<< hugr-lean PATH <<<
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
  if (existing.includes(block)) return;
  if (existing.includes(marker)) throw new Error("Startup file already has a different Hugr Lean PATH block");
  await mkdir(dirname(file), { recursive: true });
  await appendFile(file, "\n" + block, { flag: constants.O_WRONLY | constants.O_APPEND | constants.O_CREAT | constants.O_NOFOLLOW, mode: 0o600 });
}

async function stageGlobalPrograms(directory: string): Promise<void> {
  const root = dirname(directory);
  await mkdir(directory, { recursive: true, mode: 0o700 });
  // Temporary files live on the same filesystem as the shims so existing sessions see complete files.
  const temp = await mkdtemp(join(root, "install-"));
  try {
    const paths = (process.env.PATH ?? "/usr/bin:/bin").split(":").filter((path) => resolve(path) !== directory);
    for (const program of globalPrograms) {
      if (!resolveProgram(program, paths, join(directory, program))) continue;
      const pending = join(temp, program);
      await writeFile(pending, shim(directory, program), { mode: 0o700 });
      await rename(pending, join(directory, program));
    }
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
  const files = await startupFiles(), directory = join(root, "bin");
  await access(entry, constants.R_OK);
  await stageGlobalPrograms(directory);
  for (const file of files) await addStartupPath(file, directory);
  try { await writeFile(enabled, "", { flag: "wx", mode: 0o600 }); }
  catch (error) { if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error; }
  return "on";
}
