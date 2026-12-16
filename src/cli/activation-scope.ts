import { execFileSync } from "node:child_process";
import { lstatSync, readFileSync, realpathSync, statSync } from "node:fs";
import { mkdtemp, rename, rm, unlink, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, join } from "node:path";

type Rule = { directory: string; identity: string; branch: string | null };
type Policy = "global" | "off" | Rule[];
const limit = 64 * 1024;

// Git is never resolved through a project's PATH. No prompts, inherited repository
// overrides, hooks, or writes to the working tree are needed for these queries.
function git(...args: string[]): string {
  if (["GIT_DIR", "GIT_WORK_TREE", "GIT_COMMON_DIR", "GIT_NAMESPACE"].some(key => process.env[key] !== undefined)) {
    throw new Error("Cannot establish Git scope with repository overrides");
  }
  const bytes = execFileSync("/usr/bin/git", args, { timeout: 1500, maxBuffer: 16384,
    env: { PATH: "/usr/bin:/bin", LC_ALL: "C", GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: "/dev/null",
      GIT_OPTIONAL_LOCKS: "0", GIT_TERMINAL_PROMPT: "0" }, stdio: ["ignore", "pipe", "ignore"] });
  const result = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  if (!result.endsWith("\n") || result.includes("\r")) throw new Error("Ambiguous Git output");
  return result.slice(0, -1);
}

function repository() {
  const [inside, common, ...extra] = git("rev-parse", "--is-inside-work-tree", "--git-common-dir").split("\n");
  if (inside !== "true" || !common || extra.length) throw new Error("Expected a Git working tree");
  const directory = realpathSync(common);
  const info = statSync(directory, { bigint: true });
  if (!info.isDirectory()) throw new Error("Invalid Git directory");
  return { directory, identity: String(info.dev) + ":" + String(info.ino) };
}

function currentBranch(): string {
  const ref = git("symbolic-ref", "--quiet", "HEAD");
  if (!ref.startsWith("refs/heads/") || ref.includes("\n")) throw new Error("Expected a local branch");
  return ref.slice("refs/heads/".length);
}

export function readPolicy(file: string): Policy {
  let info;
  try { info = lstatSync(file); }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return "off";
    throw error;
  }
  if (!info.isFile() || info.uid !== process.getuid?.() || info.nlink !== 1 || info.size > limit) {
    throw new Error("Invalid activation file");
  }
  const bytes = readFileSync(file);
  if (bytes.length !== info.size) throw new Error("Activation changed during read");
  if (!bytes.length) {
    // Only pre-receipt installations used an empty marker. A truncated
    // policy in a current installation must never enable every repository.
    try { lstatSync(join(dirname(file), "installation.json")); }
    catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return "global"; throw error; }
    throw new Error("Empty activation policy");
  }
  if (bytes.equals(Buffer.from('{"version":1,"global":true}\n'))) return "global";
  const value = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  if (value?.version !== 1 || !Array.isArray(value.rules) || !value.rules.length ||
      !value.rules.every((rule: Rule) => rule && typeof rule.directory === "string" && isAbsolute(rule.directory) &&
        typeof rule.identity === "string" && /^\d+:\d+$/.test(rule.identity) &&
        (rule.branch === null || typeof rule.branch === "string" && rule.branch.length > 0)) ||
      new Set(value.rules.map((r: Rule) => r.directory)).size !== value.rules.length) {
    throw new Error("Invalid activation rules");
  }
  return value.rules;
}

export function activationStatus(file: string) {
  try {
    const saved = readPolicy(file);
    if (typeof saved === "string") return { active: saved === "global", scope: saved };
    const repo = repository();
    const rule = saved.find(r => r.directory === repo.directory && r.identity === repo.identity);
    if (!rule) return { active: false, scope: "outside" };
    if (rule.branch === null) return { active: true, scope: "repository" };
    return { active: currentBranch() === rule.branch, scope: "branch", branch: rule.branch };
  } catch { return { active: false, scope: "unconfirmed" }; }
}

export function planActivation(file: string, action: "on" | "off", args: readonly string[]): Policy {
  const saved = readPolicy(file);
  if (!args.length) {
    if (action === "on" && Array.isArray(saved)) throw new Error("Run hugr-lean off before enabling every repository");
    return action === "on" ? "global" : "off";
  }
  const rest = args[0] === "--repo" ? args.slice(1) : args;
  if (rest.length && (action !== "on" || rest[0] !== "--branch" || rest.length > 2)) {
    throw new Error("Usage: hugr-lean on --repo [--branch [name]] | hugr-lean off --repo");
  }
  let repo;
  try { repo = repository(); } catch { throw new Error("Cannot confirm the current Git repository"); }
  const rules = Array.isArray(saved) ? saved.filter(r => r.directory !== repo.directory) : [];
  if (action === "off") {
    if (saved === "global") throw new Error("Use hugr-lean off to disable unrestricted activation");
    return rules.length ? rules : "off";
  }
  let branch = null;
  if (rest.length) {
    try {
      branch = rest[1] ?? currentBranch();
      if (!branch || branch.startsWith("-")) throw new Error();
      if (git("check-ref-format", "--normalize", "refs/heads/" + branch) !== "refs/heads/" + branch) throw new Error();
    } catch { throw new Error("Select a valid local branch name or check out a branch first"); }
  }
  return [...rules, { ...repo, branch }];
}

export async function publishActivation(file: string, next: Policy): Promise<void> {
  if (next === "off") {
    try { await unlink(file); } catch (error) { if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error; }
    return;
  }
  const content = JSON.stringify(next === "global" ? { version: 1, global: true } : { version: 1, rules: next }) + "\n";
  if (Buffer.byteLength(content) > limit) throw new Error("Too many activation rules");
  const tmp = await mkdtemp(join(dirname(file), "activation-"));
  try {
    const pending = join(tmp, "enabled");
    await writeFile(pending, content, { flag: "wx", mode: 0o600 });
    await rename(pending, file);
  } finally { await rm(tmp, { recursive: true, force: true }); }
}
