import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { test, type TestContext } from "node:test";

type Report = { documents: number; links: number };
const { checkDocumentation }: {
  checkDocumentation: (root: string, inventory?: string[], active?: string[]) => Report;
} = await import(new URL("../scripts/check-documentation.mjs", import.meta.url).href);
const root = fileURLToPath(new URL("../", import.meta.url));

test("current documentation links and headings remain valid in the normal root suite", () => {
  const report = checkDocumentation(root);
  assert.ok(report.documents >= 48);
  assert.ok(report.links > 0);
});
function fixture(t: TestContext, files: Record<string, string>) {
  const dir = mkdtempSync(join(tmpdir(), "lean-docs-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const [name, body] of Object.entries(files)) {
    const file = join(dir, name);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, body);
  }
  return { dir, inventory: Object.keys(files) };
}
test("document guard checks local paths, directories, current-branch URLs and duplicate headings", t => {
  const { dir, inventory } = fixture(t, {
    "README.md": "[guide](docs/guide.md#repeat-1)\n[dir](docs/)\n[self](#home)\n# Home\n"
      + "[current](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/guide.md#repeat)\n"
      + "[external](https://example.invalid/not-fetched)\n"
      + "~~~text\n[example](missing.md)\n~~~\n",
    "docs/guide.md": "# Repeat\n## Repeat\n",
  });
  assert.deepEqual(checkDocumentation(dir, inventory, ["README.md"]), { documents: 1, links: 4 });
});
test("document guard rejects broken or untracked targets, anchors and missing current documents", t => {
  const { dir, inventory } = fixture(t, {
    "README.md": "[missing](absent.md)\n[heading](docs/guide.md#not-here)\n[untracked](draft.md)\n",
    "docs/guide.md": "# Present\n",
    "draft.md": "# Draft\n",
  });
  const tracked = inventory.filter(p => p !== "draft.md");
  assert.throws(() => checkDocumentation(dir, tracked, ["README.md", "docs/required.md"]), e => {
    assert.match(String(e), /missing tracked link target absent\.md/);
    assert.match(String(e), /missing heading docs\/guide\.md#not-here/);
    assert.match(String(e), /missing tracked link target draft\.md/);
    assert.match(String(e), /Missing current document: docs\/required\.md/);
    return true;
  });
});
test("document guard rejects unclosed fenced examples", t => {
  const { dir, inventory } = fixture(t, { "README.md": "# Home\n~~~text\nnot closed\n" });
  assert.throws(() => checkDocumentation(dir, inventory, ["README.md"]), /unclosed Markdown fence/);
});

test("agent usage skill is discoverable and separates the execution and recovery routes", () => {
  const skill = readFileSync(join(root, "skills/hugr-lean/SKILL.md"), "utf8");
  const extension = readFileSync(join(root, "docs/EXTENSIONS.md"), "utf8");
  assert.match(extension, /\]\(\.\.\/skills\/hugr-lean\/SKILL\.md\)/);
  assert.match(skill, /^---\nname: hugr-lean\ndescription: [^\n]+\n---\n/);
  for (const marker of [
    "hugr-lean --version", "hugr-lean status", "hugr-lean filter",
    "hugr-lean/core", "lean_recall", "hugr-lean recover kubectl-pods-json-v2",
    "not ordinary JSON", "does not register it",
  ]) assert.ok(skill.includes(marker), "missing operational boundary: " + marker);
});
