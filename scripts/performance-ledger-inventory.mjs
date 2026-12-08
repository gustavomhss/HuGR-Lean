import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
const groups = [
  ["surface", "Product surfaces"], ["profile", "Default profile registry"],
  ["automatic", "Default automatic registry"], ["structured", "Explicit structured registry"],
  ["activation", "Native activation programs"], ["corpus", "Native corpus remaining families"],
  ["corpus-identity", "Native corpus identity-only families"], ["research", "Research and pending integration"],
];
export function parseInventory(markdown) {
  const rows = [];
  for (const [group, heading] of groups) {
    const lines = markdown.split("\n"), start = lines.indexOf("## " + heading);
    assert.ok(start >= 0 && lines.lastIndexOf("## " + heading) === start, "missing/duplicate section: " + heading);
    const stop = lines.findIndex((l, i) => i > start && l.startsWith("## "));
    const entries = lines.slice(start + 1, stop < 0 ? undefined : stop).filter(l => l.startsWith("|")).slice(2);
    assert.ok(entries.length, heading);
    for (const line of entries) {
      const cells = line.split("|").slice(1, -1).map(s => s.trim());
      assert.ok(cells.length >= 2 && cells[0]);
      const id = cells[0].replaceAll(String.fromCharCode(96), "");
      rows.push({ key: group + "/" + id, group, id, description: cells.slice(1).join(" — "),
        classification: group === "research" ? (id === "GitHub Actions matrix logs" ? "released-special-route" : "research-not-promoted") :
          group === "corpus-identity" ? "identity-only-corpus" : "released-inventory" });
    }
  }
  assert.equal(new Set(rows.map(r => r.key)).size, rows.length, "duplicate inventory row");
  return rows;
}
export async function inventory(root, installed) {
  const rows = parseInventory(await readFile(path.join(root, "docs/FEATURES.md"), "utf8"));
  const ids = group => rows.filter(r => r.group === group).map(r => r.id);
  assert.deepEqual(ids("profile"), installed.profiles);
  assert.deepEqual(ids("automatic"), installed.automatic);
  assert.deepEqual(ids("structured"), installed.structured);
  assert.deepEqual(ids("activation"), installed.activation);
  const index = JSON.parse(await readFile(path.join(root, "fixtures/profiles/index.json"), "utf8"));
  assert.deepEqual(ids("corpus-identity"), index.exactFamilies);
  assert.deepEqual(ids("corpus"), index.families.filter(x => !index.exactFamilies.includes(x)));
  return rows;
}
