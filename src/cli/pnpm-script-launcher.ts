import { createHash } from "node:crypto";
import { realpathSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { readLocalText } from "./package-script-config.js";

const launchLine = /^(  exec (?:node(?:\.exe)?|"\$basedir\/node(?:\.exe)?") +)(?:"\$basedir\/(\.\.\/[^"]+)"|"\$basedir_(?:abs|win)?"\/'(\.\.\/[^']+)') "\$@"$/u;
const pathCharacters = String.raw`[\p{L}\p{N}_.@()/+= -]+`;
const absolute = String.raw`/${pathCharacters}(?::/${pathCharacters})*`;
const relative = String.raw`"\$basedir_abs"/'\.\./${pathCharacters}'`;
const nodePathLine = new RegExp(String.raw`^  export NODE_PATH=(?:"${absolute}(?::\$NODE_PATH)?"|'${absolute}'(?::"\$NODE_PATH")?|${relative}(?::${relative})*(?::"\$NODE_PATH")?)$`, "u");

// Complete normalized POSIX cmd-shim templates from the pinned native
// pnpm 10.34.9, 11.29.0 and 12.26.0 installations used by the terminal suite.
const templates = new Set([
  "7f42baa23c09086a211465bc201f2f9c0c8e2bcdb9fe5ce5ae4125f8a1ef322b",
  "f3c9067072855d3016fd65e521428430d975865acae16baae1422d709279b6c3",
  "fa8268fcd86fb3597bfafb9e2603cb077bf8f3a963d7227dd10ec0bbd985dd48",
]);

function inspectPnpmBin(path: string, source: string): { normalized: string; target: string } | undefined {
  if (source.length > 16_384 || !source.startsWith("#!/bin/sh\n")) return;
  const normalized: string[] = [];
  let target: string | undefined, declared: string | undefined;
  for (const line of source.split("\n")) {
    const run = launchLine.exec(line);
    if (run) {
      const child = run[2] ?? run[3]!;
      if (!/^[A-Za-z0-9_@./+()-]+$/u.test(child) || (target && target !== child)) return;
      target = child;
      normalized.push(line.replace(child, "<entry>"));
    } else if (nodePathLine.test(line)) {
      normalized.push("  export NODE_PATH=<paths>");
    } else if (line.startsWith("# cmd-shim-target=")) {
      if (declared) return;
      declared = resolve(dirname(path), line.slice("# cmd-shim-target=".length));
      normalized.push("# cmd-shim-target=<entry>");
    } else {
      normalized.push(line);
    }
  }
  if (!target) return;
  const resolved = resolve(dirname(path), target);
  if (declared && realpathSync(declared) !== realpathSync(resolved)) return;
  return { normalized: normalized.join("\n"), target: resolved };
}

export function pnpmScriptTarget(path: string): string | undefined {
  const source = readLocalText(path);
  if (!source) return;
  const shim = inspectPnpmBin(path, source);
  if (shim && templates.has(createHash("sha256").update(shim.normalized).digest("hex"))) return shim.target;
}
