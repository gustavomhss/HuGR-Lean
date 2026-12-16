import { createHash } from "node:crypto";
import { lstat, mkdtemp, readFile, readlink, rename, rm, writeFile } from "node:fs/promises";
import { isAbsolute, join } from "node:path";

export type Receipt = {
  version: 1;
  startup: { file: string; created: string | null }[];
  entries: Record<string, string>;
};

export async function inspect(path: string) {
  try { return await lstat(path); }
  catch (error) { if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error; }
}

export async function checkDirectories(root: string) {
  for (const directory of [root, join(root, "bin"), join(root, "shell")]) {
    const info = await inspect(directory);
    if (info && (!info.isDirectory() || info.uid !== process.getuid?.())) throw new Error("Unexpected activation directory: " + directory);
  }
}

export async function installation(root: string): Promise<Receipt> {
  const path = join(root, "installation.json");
  const info = await inspect(path);
  if (!info) return { version: 1, startup: [], entries: {} };
  if (!info.isFile() || info.nlink !== 1 || info.uid !== process.getuid?.() || info.size > 65536) throw new Error("Invalid installation receipt");
  const data = JSON.parse(await readFile(path, "utf8"));
  if (data?.version !== 1 || !Array.isArray(data.startup) ||
      !data.startup.every((item: Receipt["startup"][number]) => item && typeof item.file === "string" && isAbsolute(item.file) &&
        (item.created === null || typeof item.created === "string" && /^\d+:\d+$/.test(item.created))) ||
      !data.entries || typeof data.entries !== "object" || Array.isArray(data.entries) ||
      !Object.entries(data.entries).every(([key, value]) => /^(bin|shell)\/[a-z]+$/.test(key) &&
        typeof value === "string" && /^[0-9a-f]{64}$/.test(value))) throw new Error("Invalid installation receipt");
  return data;
}

export async function fingerprint(path: string): Promise<string> {
  const info = await lstat(path);
  if (info.uid !== process.getuid?.() || info.nlink !== 1 || !(info.isFile() || info.isSymbolicLink())) {
    throw new Error("Unexpected launcher: " + path);
  }
  const hash = createHash("sha256");
  if (info.isSymbolicLink()) hash.update("link:").update(await readlink(path));
  else hash.update("file:").update(await readFile(path));
  return hash.digest("hex");
}

export async function saveInstallation(root: string, data: Receipt) {
  const text = JSON.stringify(data) + "\n";
  if (Buffer.byteLength(text) > 65536) throw new Error("Installation receipt too large");
  const temp = await mkdtemp(join(root, "record-"));
  try {
    const path = join(temp, "installation.json");
    await writeFile(path, text, { flag: "wx", mode: 0o600 });
    await rename(path, join(root, "installation.json"));
  } finally { await rm(temp, { recursive: true, force: true }); }
}
