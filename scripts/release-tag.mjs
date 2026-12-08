#!/usr/bin/env node
/** Release gate: node scripts/release-tag.mjs vX.Y.Z [--notes FILE].
 * Match manifest and both lockfile version identities; require exactly one
 * nonempty dated changelog and release section. Write only the selected notes.
 */
import { readFileSync, writeFileSync } from "node:fs";

function releaseSection(markdown, version, filename) {
  const lines = markdown.split(/\r?\n/);
  const starts = lines.flatMap((line, index) => line.startsWith(`## ${version} — `) ? [index] : []);
  if (starts.length !== 1) throw new Error(`${filename} must have exactly one "## ${version} — " section`);
  const start = starts[0];
  const end = lines.findIndex((line, index) => index > start && line.startsWith("## "));
  const notes = lines.slice(start + 1, end < 0 ? undefined : end).join("\n").trim();
  if (!notes) throw new Error(`${filename} release section must not be empty`);
  return notes + "\n";
}

function checkRelease(tag, root = new URL("../", import.meta.url)) {
  const read = (file) => readFileSync(new URL(file, root), "utf8");
  const { name, version } = JSON.parse(read("package.json"));
  if (!/^v\d+\.\d+\.\d+$/.test(tag ?? "")) throw new Error(`Tag must look like vX.Y.Z, got ${JSON.stringify(tag)}`);
  if (name !== "hugr-lean" || tag !== `v${version}`) throw new Error("Tag or package identity does not match hugr-lean manifest");
  const lock = JSON.parse(read("package-lock.json"));
  if (lock.name !== name || lock.version !== version || lock.packages?.[""]?.name !== name || lock.packages?.[""]?.version !== version)
    throw new Error("package-lock.json root/package identity does not match package.json");
  releaseSection(read("CHANGELOG.md"), version, "CHANGELOG.md");
  const notes = releaseSection(read("docs/RELEASE.md"), version, "docs/RELEASE.md");
  return { version, notes };
}

const [tag, flag, file, ...extra] = process.argv.slice(2);
try {
  if (extra.length || (flag !== undefined && (flag !== "--notes" || !file))) throw new Error("Usage: node scripts/release-tag.mjs vX.Y.Z [--notes FILE]");
  const { version, notes } = checkRelease(tag);
  if (file) writeFileSync(file, notes);
  console.log(`Release ${tag} matches hugr-lean@${version}`);
} catch (error) {
  console.error(`::error::${error.message}`);
  process.exitCode = 1;
}
