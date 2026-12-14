// Independent evidence reader: compare task payloads, native order and the
// complete shared list against source bytes. Not part of the installed product.
import assert from "node:assert/strict";
export function verifySharedInventory(source, view, prefixed) {
  const groups = /^::group::([^\n]+)\n([\s\S]*?)^::endgroup::\n/gmu;
  const native = [...source.matchAll(groups)], shown = [...view.matchAll(groups)];
  assert.ok(native.length >= 2); assert.equal(shown.length, native.length);
  const head = source.slice(0, native[0].index);
  assert.ok(view.startsWith(head));
  const sharedText = view.slice(head.length, shown[0].index);
  const sections = sharedText.trimEnd().split("\n\n");
  const shared = new Map();
  for (const section of sections) {
    const [heading, ...lines] = section.split("\n");
    const all = /^Shared artifact listing — identical (\d+) lines in every one of the (\d+) task groups below:$/u.exec(heading);
    const some = /^Shared artifact listing (\d+) — identical (\d+) lines in (\d+) tasks:$/u.exec(heading);
    assert.ok(all || some, "unrecognized shared section");
    const members = all ? native.map(x => x[1]) : lines.splice(0, Number(some[3]));
    const id = all ? "" : some[1];
    assert.equal(new Set(members).size, members.length); assert.equal(members.length, Number(all?.[2] ?? some[3]));
    assert.equal(lines.length, Number(all?.[1] ?? some[2]));
    assert.ok(lines.every(l => /^artifact (?:dist|build)\/[^\s]+ bytes=\d+$/u.test(l)), "non-artifact was shared");
    assert.ok(!shared.has(id)); shared.set(id, { members: new Set(members), used: new Set(), lines });
  }
  for (let i = 0; i < native.length; i++) {
    const [, name, payload] = native[i];
    assert.equal(shown[i][1], name, "task identity/order changed");
    const original = payload.slice(0, -1).split("\n").map(line => {
      if (!prefixed) return line;
      assert.ok(line.startsWith(name + ": ")); return line.slice(name.length + 2);
    });
    let occurrences = 0;
    const displayed = shown[i][2].slice(0, -1).split("\n").flatMap(line => {
      const m = /^Shared listing(?: (\d+))? above\.$/u.exec(line);
      if (!m) return [line];
      const entry = shared.get(m[1] ?? ""); assert.ok(entry && entry.members.has(name), "shared listing applied to wrong task");
      assert.ok(!entry.used.has(name)); entry.used.add(name); occurrences++;
      return entry.lines;
    });
    assert.ok(occurrences <= 1); assert.deepEqual(displayed, original, "literal payload or position changed");
  }
  for (const s of shared.values()) assert.deepEqual(s.used, s.members, "task membership changed");
  const last = x => x.at(-1).index + x.at(-1)[0].length;
  assert.equal(view.slice(last(shown)), source.slice(last(native)), "footer changed");
  return { tasks: native.length, sharedLists: shared.size };
}
