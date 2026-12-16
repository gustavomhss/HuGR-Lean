import assert from "node:assert/strict";
import { mkdir, readFile, symlink } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

/** These temporary tsc builds exercise activation or doctor outside the checkout.
 * Link only the pinned runtime. Node resolves its native optional package from the
 * real install, without exposing the checkout's whole dependency tree to Lean. */
export async function linkCliRuntime(build: string): Promise<void> {
  const runtime = fileURLToPath(new URL("../node_modules/hugr-omni", import.meta.url));
  const lean = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
  const omni = JSON.parse(await readFile(join(runtime, "package.json"), "utf8"));
  assert.equal(omni.name, "hugr-omni");
  assert.equal(omni.version, lean.dependencies["hugr-omni"]);
  const modules = join(build, "node_modules");
  await mkdir(modules, { recursive: true });
  await symlink(runtime, join(modules, "hugr-omni"), process.platform === "win32" ? "junction" : "dir");
}
