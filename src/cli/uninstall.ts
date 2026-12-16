import { chmod, lstat, mkdir, mkdtemp, readFile, readdir, realpath, rename, rm, rmdir, unlink, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { basename, dirname, isAbsolute, join } from "node:path";
import { defaultRawDirectory, RawStore } from "../raw/index.js";
import { ghActionsRawDirectory } from "./gh-actions-recovery.js";
import { globalDirectory, globalPrograms, verifiedLaunchers, startupBlocks, startupFiles, type ShellRoute } from "./global.js";
import { checkDirectories, fingerprint, inspect, installation } from "./installation.js";
import { readPolicy } from "./activation-scope.js";

type Step = { label: string; apply: () => Promise<void> };
type Snapshot = { bytes: Buffer; identity: string; mode: number };

async function snapshot(path: string): Promise<Snapshot> {
  const info = await lstat(path);
  if (!info.isFile() || info.nlink !== 1 || info.uid !== process.getuid?.()) throw new Error("Unexpected file: " + path);
  return { bytes: await readFile(path), identity: String(info.dev) + ":" + String(info.ino), mode: info.mode & 0o777 };
}

// Match generated text byte for byte. A marker pair alone never proves ownership.
export function withoutStartupBlocks(original: Buffer, blocks: string[]): Buffer {
  const matches: { start: number; end: number }[] = [];
  for (const block of blocks) {
    const part = Buffer.from(block);
    const at = original.indexOf(part);
    if (at < 0) continue;
    if ((at && original[at - 1] !== 10) || original.lastIndexOf(part) !== at) throw new Error("Ambiguous Lean startup block");
    matches.push({ start: at, end: at + part.length });
  }
  // Each appended group has exactly one leading LF. Preserve the caller's own line endings.
  matches.sort((a, b) => a.start - b.start);
  const chunks: Buffer[] = [];
  let cursor = 0;
  for (const { start, end } of matches) {
    if (start > cursor) {
      // Only the first PATH block justifies removing the leading separator.
      const prefix = original.subarray(start, start + Buffer.byteLength(blocks[0]!)).equals(Buffer.from(blocks[0]!));
      chunks.push(original.subarray(cursor, prefix ? start - 1 : start));
    }
    cursor = end;
  }
  const bytes = Buffer.concat([...chunks, original.subarray(cursor)]);
  if (bytes.includes("# >>> hugr-lean ") || bytes.includes("# <<< hugr-lean ")) throw new Error("Modified Lean startup block");
  return bytes;
}

async function startupStep(path: string, blocks: string[], created: string | null): Promise<Step | undefined> {
  const before = await snapshot(path);
  let after;
  try { after = withoutStartupBlocks(before.bytes, blocks); }
  catch (error) { throw new Error(String(error) + " in " + path + ". Inspect the file before retrying."); }
  if (before.bytes.equals(after)) return;
  const remove = !after.length && created === before.identity;
  const verify = async () => {
    const now = await snapshot(path);
    if (now.identity !== before.identity || now.mode !== before.mode || !now.bytes.equals(before.bytes)) {
      throw new Error("Startup file changed during uninstall: " + path);
    }
  };
  return { label: (remove ? "Remove generated file " : "Restore ") + path, apply: async () => {
    if (remove) { await verify(); await unlink(path); return; }
    const temp = await mkdtemp(join(dirname(path), ".lean-remove-"));
    try {
      const pending = join(temp, "startup");
      await writeFile(pending, after, { flag: "wx", mode: before.mode });
      await chmod(pending, before.mode);
      await verify();
      await rename(pending, path);
      if (!(await readFile(path)).equals(after)) throw new Error("Startup verification failed: " + path);
    } finally { await rm(temp, { recursive: true, force: true }); }
  } };
}

async function removeEntry(path: string, expected?: string): Promise<Step> {
  const digest = await fingerprint(path);
  if (expected && expected !== digest) throw new Error("Modified launcher: " + path);
  return { label: "Remove " + path, apply: async () => {
    if (await fingerprint(path) !== digest) throw new Error("File changed during uninstall: " + path);
    await unlink(path);
  } };
}

async function setupSteps(root: string): Promise<Step[]> {
  const steps: Step[] = [];
  const enabled = join(root, "enabled");
  if (readPolicy(enabled) !== "off") steps.push(await removeEntry(enabled));
  const record = join(root, "shell.json"), manifest = join(root, "installation.json");
  const receipt = await installation(root);
  if (!await inspect(record)) {
    const owned = [...globalPrograms.map(name => "bin/" + name), "shell/bash", "shell/zsh"];
    if (await inspect(manifest) || (await Promise.all(owned.map(key => inspect(join(root, key))))).some(Boolean)) {
      throw new Error("Missing shell record. Inspect incomplete installation at " + root);
    }
    return steps;
  }
  const raw = (await snapshot(record)).bytes.toString("utf8");
  const { version, native, program } = JSON.parse(raw);
  if (version !== 1 || !["bash", "zsh"].includes(program) || typeof native !== "string" ||
      !isAbsolute(native) || basename(native) !== program || raw !== JSON.stringify({ version, native, program }) + "\n") {
    throw new Error("Unexpected shell record: " + record);
  }
  const route: ShellRoute = { version, native, program, entry: join(root, "shell", program) };
  const files = new Map(receipt.startup.map(i => [i.file, i.created]));
  if (!files.size) {
    // Before receipts, only the shell selection and generated blocks were recorded.
    const legacy = await startupFiles(native);
    if (program === "zsh" && process.env.ZDOTDIR) {
      legacy.push(join(homedir(), ".zlogin"), join(homedir(), ".zshrc"));
    }
    if (program === "bash") legacy.push(...[".bash_login", ".profile"].map(name => join(dirname(legacy[0]!), name)));
    for (const file of legacy) if (await inspect(file)) files.set(await realpath(file), null);
  }
  const blocks = startupBlocks(join(root, "bin"), route);
  for (const [file, created] of files) {
    if (!await inspect(file)) continue;
    const step = await startupStep(file, blocks, created);
    if (step) steps.push(step);
  }
  for (const [file, digest] of await verifiedLaunchers(root, route, receipt)) {
    steps.push(await removeEntry(file, digest));
  }
  if (await inspect(manifest)) steps.push(await removeEntry(manifest));
  steps.push(await removeEntry(record));
  return steps;
}

async function removeEmpty(path: string) {
  try { await rmdir(path); } catch (error) {
    if (!["ENOENT", "ENOTEMPTY", "EEXIST"].includes((error as NodeJS.ErrnoException).code ?? "")) throw error;
  }
}

export async function uninstall(args: readonly string[]): Promise<string> {
  if (args.some(arg => arg !== "--dry-run" && arg !== "--purge") || new Set(args).size !== args.length) {
    throw new Error("Usage: hugr-lean uninstall [--dry-run] [--purge]");
  }
  const preview = args.includes("--dry-run"), purge = args.includes("--purge");
  const root = globalDirectory(), lock = join(root, "install.lock");
  await checkDirectories(root);
  const exists = !!await inspect(root);
  if (exists && await inspect(lock)) throw new Error("Global activation setup is locked at " + lock);
  if (exists && !preview) await mkdir(lock, { mode: 0o700 });
  const messages = [preview ? "Preview only. No changes." : "Lean cleanup"];
  try {
    const steps = exists ? await setupSteps(root) : [];
    if (purge) {
      for (const directory of [defaultRawDirectory(), ghActionsRawDirectory()]) {
        const info = await inspect(directory);
        if (!info) continue;
        if (!info.isDirectory() || info.uid !== process.getuid?.() || (info.mode & 0o777) !== 0o700) {
          throw new Error("Unexpected recovery directory: " + directory);
        }
        steps.push({ label: "Purge verified recovery records in " + directory, apply: async () => {
          await new RawStore({ directory }).purge();
          await removeEmpty(directory);
        } });
      }
    } else messages.push("Keep stored originals. Use --purge to remove records in both default stores.");
    for (const step of steps) {
      messages.push(step.label);
      if (!preview) await step.apply();
    }
    if (!preview && exists) {
      for (const sub of ["bin", "shell"]) await removeEmpty(join(root, sub));
      if ((await readdir(root)).some(file => file !== "install.lock")) messages.push("Kept unrelated files in " + root);
    }
  } finally { if (exists && !preview) await rmdir(lock); }
  if (!preview && exists) await removeEmpty(root);
  messages.push("Remove any manual plugin configuration. Open a fresh terminal and run npm uninstall -g hugr-lean for a global npm install.");
  return messages.join("\n") + "\n";
}
