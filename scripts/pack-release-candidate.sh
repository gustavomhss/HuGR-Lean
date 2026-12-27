#!/usr/bin/env bash
# Canonical release packaging. Never pack the working checkout directly: npm
# can implicitly include nested README/LICENSE files under fixture globs.
set -euo pipefail
stage=${1:?absolute output directory required}
candidate=${2:?candidate commit required}
root=$(git rev-parse --show-toplevel)
test "$(git rev-parse HEAD)" = "$candidate"
[[ "$candidate" =~ ^[0-9a-f]{40}$ ]]
[[ "$stage" = /* ]]
test ! -e "$stage"
case "$stage/" in "$root/"*) echo "Output must be outside the source checkout" >&2; exit 1;; esac
cd "$root"
version=$(node -p 'require("./package.json").version')
[[ "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]
mkdir "$stage"
# Use the same closed staging algorithm as the installed-package smoke. The
# isolated npm process cannot read the caller's npm config or credentials.
STAGE="$stage" node --input-type=module <<'JS'
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { ROOT } from "./scripts/benchmark.mjs";
import { snapshotArtifact, withIsolation, npmProcess, assertPack } from "./scripts/package-smoke.mjs";
const stage = process.env.STAGE;
await withIsolation(async temporary => {
  const snapshot = join(temporary,"artifact");
  const notes = await snapshotArtifact(ROOT,snapshot);
  assert.ok(notes.length > 0);
  const packed = await npmProcess(["pack","--ignore-scripts","--json","--pack-destination",stage],
    { cwd:snapshot,isolation:temporary,timeout:120000 });
  const metadata = JSON.parse(packed.stdout);
  const entry = assertPack(metadata);
  for (const note of notes) assert.ok(entry.files.includes(note),"Missing staged source note: "+note);
  await writeFile(join(stage,"pack.json"),JSON.stringify(metadata,null,2)+"\n",{flag:"wx"});
}, ROOT);
JS
artifact="hugr-lean-$version.tgz"
(cd "$stage" && sha256sum "$artifact" > "$artifact.sha256")
digest=$(cut -d' ' -f1 "$stage/$artifact.sha256")
printf '%s\n' "$candidate" > "$stage/source-commit.txt"
python3 scripts/verify-release-archive.py "$stage" "$candidate" "$version" "$digest" --source "$root"
python3 -B scripts/agent-tasks/lean-launch-distribution/native_archive.py verify --candidate "$candidate" --archive "$stage/$artifact"
STAGE="$stage" ARCHIVE="$artifact" DIGEST="$digest" node --input-type=module <<'JS'
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { runPackageSmoke } from "./scripts/package-smoke.mjs";
const stage = process.env.STAGE, digest = process.env.DIGEST;
const proof = await runPackageSmoke({ archive: { path: join(stage,process.env.ARCHIVE),
  sha256:digest,metadata:JSON.parse(readFileSync(join(stage,"pack.json"),"utf8")) } });
assert.equal(proof.archiveSha256,digest);
assert.ok(proof.cli.shimVerified && proof.raw.exact && proof.plugin.reduced);
console.log(JSON.stringify({archiveSha256:proof.archiveSha256,fixtureCount:proof.fixtureCount,
  cli:proof.cli.status,rawExact:proof.raw.exact,pluginReduced:proof.plugin.reduced,profileIds:proof.profileIds}));
JS
python3 scripts/verify-release-archive.py "$stage" "$candidate" "$version" "$digest" --source "$root"
python3 -B scripts/agent-tasks/lean-launch-distribution/native_archive.py verify --candidate "$candidate" --archive "$stage/$artifact"
