import { rm } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
await rm(new URL("dist/", root), { recursive: true, force: true });
const result = spawnSync(process.execPath, [fileURLToPath(new URL("node_modules/typescript/bin/tsc", root)), "-p", "tsconfig.build.json"], { cwd: fileURLToPath(root), stdio: "inherit" });
if (result.error) throw result.error;
if (result.status === 0) {
  const { stageLaunchShims } = await import(new URL("dist/cli/launch.js", root));
  await stageLaunchShims();
  const { stageStructuralTokenizer } = await import("./stage-structural-tokenizer.mjs");
  await stageStructuralTokenizer();
}
process.exitCode = result.status ?? 1;
