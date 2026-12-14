// Independent comparison of original default table fields and displayed groups.
// The reader is only a qualification oracle, never a model-side decoder.
import assert from "node:assert/strict";
const labels = ["CONTAINER ID", "IMAGE", "COMMAND", "CREATED", "STATUS", "PORTS", "NAMES"];
export function verifyReplicaSummary(raw, view) {
  const original = raw.slice(0, -1).split("\n"), header = original.shift();
  const starts = labels.map(v => header.indexOf(v));
  assert.ok(starts.every((v, i) => v >= 0 && (i === 0 || v > starts[i - 1])));
  const rows = original.map(line => starts.map((n, i) => line.slice(n, starts[i + 1]).trimEnd()));
  const displayed = view.trimEnd().split("\n");
  assert.equal(displayed.shift(), `Docker: ${rows.length} containers. Grouped routine rows share the exact displayed fields. Individual IDs of grouped rows are in the original.`);
  let index = 0, groups = 0, groupedRows = 0, literalRows = 0;
  for (let at = 0; at < displayed.length; at++) {
    const line = displayed[at];
    if (line === "" || line === header) continue;
    const group = /^(\d+) containers with consecutive names ([A-Za-z0-9_.-]+) through ([A-Za-z0-9_.-]+) inclusive$/u.exec(line);
    if (!group) {
      assert.equal(line, original[index], "ungrouped native row changed or reordered");
      index++; literalRows++; continue;
    }
    const n = Number(group[1]), chosen = rows.slice(index, index + n);
    assert.ok(n >= 3); assert.equal(chosen.length, n);
    const first = chosen[0], last = chosen.at(-1);
    assert.equal(group[2], first[6]); assert.equal(group[3], last[6]);
    const suffixes = chosen.map(r => /^(.*?)(\d{1,9})$/u.exec(r[6]));
    assert.ok(suffixes.every(Boolean));
    const width = suffixes[0][2].startsWith("0") && suffixes[0][2].length > 1 ? suffixes[0][2].length : 0;
    const step = Number(suffixes[1][2]) - Number(suffixes[0][2]);
    assert.ok(step === 1 || step === -1);
    for (let j = 0; j < chosen.length; j++) {
      assert.equal(suffixes[j][1], suffixes[0][1]);
      assert.equal(suffixes[j][2], String(Number(suffixes[0][2]) + j * step).padStart(width, "0"));
      assert.deepEqual(chosen[j].slice(1, 6), first.slice(1, 6), "group hides differing fields");
    }
    assert.notEqual(first[1], "<no image>"); assert.equal(first[5], "");
    assert.ok(first[4] === "Created" || /^Up [^()]+(?: \(healthy\))?$/u.test(first[4]));
    assert.equal(displayed[++at], `IMAGE: ${first[1]} | COMMAND: ${first[2]} | CREATED: ${first[3]} | STATUS: ${first[4]} | PORTS: (empty)`);
    index += n; groupedRows += n; groups++;
  }
  assert.equal(index, rows.length, "missing/extra containers");
  assert.ok(groups > 0);
  return { rows: rows.length, groups, groupedRows, literalRows };
}
