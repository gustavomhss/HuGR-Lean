import { fstatSync, readFileSync, realpathSync } from "node:fs";
import { resolveProgram } from "./launch.js";
import { literalKubectlPodsJson } from "./kubectl-native.js";

export interface KubectlShellEntry {
  readonly shell: string;
  readonly configuredEntry: boolean;
  readonly kubectlShim: string;
}

const nativeBash = ["/bin/bash", "/usr/bin/bash"];
const nativeShells = [...nativeBash, "/bin/sh", "/usr/bin/sh", "/bin/dash", "/usr/bin/dash", "/bin/zsh", "/usr/bin/zsh"];

function real(path: string): string | undefined {
  try { return realpathSync(path); }
  catch { return; }
}

function parentGeneration(pid: number): string | undefined {
  const stat = readFileSync(`/proc/${pid}/stat`, "utf8");
  if (!stat.startsWith(`${pid} (`)) return;
  const start = stat.slice(stat.lastIndexOf(")") + 2).split(" ")[19];
  return start && /^[0-9]+$/u.test(start) ? start : undefined;
}

/** Confirm a direct host, not another shell whose outer pipeline is invisible here. */
function directHost(): boolean {
  if (process.platform !== "linux") return false;
  const parent = process.ppid;
  try {
    const before = parentGeneration(parent), executable = real(`/proc/${parent}/exe`);
    if (!before || !executable || nativeShells.some(shell => real(shell) === executable)) return false;
    const directories = (process.env.PATH ?? "/usr/bin:/bin").split(":");
    const hosts = [process.execPath, ...["node", "nodejs", "python3", "opencode"].map(name => resolveProgram(name, directories))];
    if (!hosts.some(host => host !== undefined && real(host) === executable)) return false;
    return process.ppid === parent && parentGeneration(parent) === before && real(`/proc/${parent}/exe`) === executable;
  } catch { return false; }
}

/** Narrow normal-tool path; startup-capable or unidentified shells keep native I/O. */
export function admittedKubectlShellCommand(args: readonly string[], entry?: KubectlShellEntry): string | undefined {
  if (!entry?.configuredEntry || !nativeBash.includes(entry.shell) || !nativeBash.some(shell => real(shell) === real(entry.shell)) ||
      args.length !== 2 || args[0] !== "-c" || !args[1] || !literalKubectlPodsJson(args[1])) return;
  // Bash may import functions/options or source startup files, including its
  // remote-shell path. Do not infer resolution from an external command string.
  if (Object.keys(process.env).some(key => key.startsWith("BASH_") || ["ENV", "SHELLOPTS", "BASHOPTS", "POSIXLY_CORRECT",
    "SSH_CLIENT", "SSH2_CLIENT", "SSH_CONNECTION", "REMOTEHOST"].includes(key))) return;
  const selected = resolveProgram("kubectl", (process.env.PATH ?? "/usr/bin:/bin").split(":"));
  if (!selected || !real(entry.kubectlShim) || real(selected) !== real(entry.kubectlShim) || !directHost()) return;
  try {
    const input = fstatSync(0), out = fstatSync(1, { bigint: true }), err = fstatSync(2, { bigint: true });
    // A network stdin can make noninteractive Bash read .bashrc. Ambiguous
    // output sinks, redirections and merged descriptors remain native.
    if (input.isSocket() || ![out, err].every(fd => fd.isFIFO() || fd.isSocket()) || out.dev === err.dev && out.ino === err.ino) return;
  } catch { return; }
  return args[1];
}
