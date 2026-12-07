import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { test, type TestContext } from "node:test";
import { getProfiles } from "../src/core/profile-selection.js";
import { automaticReducers } from "../src/core/automatic-registry.js";
import { structuredFormats } from "../src/core/structured-types.js";
import { structuredReducers } from "../src/core/structured-registry.js";
import { globalPrograms } from "../src/cli/global.js";

type ArchitectureReport = { files: number; runtimeEdges: number; errors: string[]; cycles: string[][] };
const { checkArchitecture }: { checkArchitecture(root: string): ArchitectureReport } =
  await import(new URL("../scripts/check-architecture.mjs", import.meta.url).href);
const root = fileURLToPath(new URL("../", import.meta.url));
const ledger = readFileSync(join(root, "docs/FEATURES.md"), "utf8");

function tableIDs(heading: string, source = ledger): string[] {
  const part = source.split("\n## " + heading + "\n");
  assert.equal(part.length, 2, "missing/duplicate section: " + heading);
  const section = part[1]!.split("\n## ")[0]!;
  const ids = [...section.matchAll(/^\| `([a-z0-9-]+)` \|/gm)].map(x => x[1]!);
  assert.ok(ids.length > 0);
  assert.equal(new Set(ids).size, ids.length);
  return ids;
}
test("canonical feature ledger exactly matches delivery registries, activation and corpus", () => {
  const index = JSON.parse(readFileSync(join(root, "fixtures/profiles/index.json"), "utf8"));
  const profiles = getProfiles().map(p => p.id);
  assert.deepEqual(tableIDs("Default profile registry"), profiles);
  assert.deepEqual(tableIDs("Default automatic registry"), automaticReducers.map(p => p.id));
  assert.deepEqual(tableIDs("Explicit structured registry"), [...structuredFormats]);
  assert.deepEqual(Object.keys(structuredReducers), [...structuredFormats]);
  assert.deepEqual(tableIDs("Native activation programs"), [...globalPrograms]);
  assert.deepEqual(tableIDs("Native corpus identity-only families"), index.exactFamilies);
  assert.equal(new Set(index.families).size, index.families.length);
  assert.ok(index.exactFamilies.every((id: string) => index.families.includes(id)));
  assert.ok(ledger.includes("(" + profiles.length + " IDs)"));
  assert.ok(ledger.includes("contains " + index.families.length + " families"));
  assert.ok(ledger.includes("these " + index.exactFamilies.length + " identity-only entries"));
});
test("feature ledger local link targets exist", () => {
  const refs = [...ledger.matchAll(/\]\(([^)\s]+)\)/g)].map(m => m[1]!);
  for (const ref of refs) {
    if (/^(?:https?:|#)/.test(ref)) continue;
    const path = ref.split("#")[0]!;
    assert.ok(existsSync(join(root, "docs", decodeURIComponent(path))), "missing ledger link: " + ref);
  }
});
test("production source respects layer boundaries and has no runtime import cycles", () => {
  const report = checkArchitecture(root);
  assert.ok(report.files > 0 && report.runtimeEdges > 0);
  assert.deepEqual(report.errors, []);
  assert.deepEqual(report.cycles, []);
});
function fixture(t: TestContext, contents: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), "lean-architecture-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const [path, text] of Object.entries({ "package.json": '{"type":"module"}', ...contents })) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}
test("type-only reverse edge and pure named IP/hash utilities do not create runtime cycles", t => {
  const dir = fixture(t, {
    "src/core/automatic-registry.ts": 'import { p } from "../profiles/p.js"; export type T = string; export const x = p;',
    "src/profiles/p.ts": 'import type { T } from "../core/automatic-registry.js"; import { isIP } from "node:net"; import { createHash } from "node:crypto"; export const p: T = String(isIP("127.0.0.1")) + createHash("sha256").digest("hex");',
  });
  assert.deepEqual(checkArchitecture(dir).cycles, []);
});
test("architecture guard catches cycles, hidden imports and boundary mutations", t => {
  const examples: { files: Record<string, string>; error: RegExp }[] = [
    { files: { "src/core/automatic-registry.ts": 'import "../profiles/p.js";', "src/profiles/p.ts": 'import "../core/automatic-registry.js";' }, error: /Runtime import cycle/ },
    { files: { "src/core/engine.ts": 'import "../raw/index.js";', "src/raw/index.ts": "export {};" }, error: /Forbidden module edge/ },
    { files: { "src/core/parser.ts": 'import "../profiles/p.js";', "src/profiles/p.ts": "export {};" }, error: /outside core composition seam/ },
    { files: { "src/profiles/p.ts": 'import { readFileSync } from "node:fs";' }, error: /Pure-layer external runtime dependency/ },
    { files: { "src/profiles/p.ts": 'import { connect } from "node:net";' }, error: /Pure-layer external runtime dependency/ },
    { files: { "src/profiles/p.ts": 'import * as net from "node:net";' }, error: /Pure-layer external runtime dependency/ },
    { files: { "src/profiles/p.ts": 'void import("./missing.js");' }, error: /Unresolved\/out-of-source/ },
    { files: { "src/cli/index.ts": 'const name = "./other.js"; void import(name);' }, error: /Nonliteral dynamic/ },
    { files: { "src/core/p.ts": 'globalThis.fetch("https://example.invalid");' }, error: /Pure-layer dynamic/ },
  ];
  for (const { files, error } of examples) assert.throws(() => checkArchitecture(fixture(t, files)), error);
});
