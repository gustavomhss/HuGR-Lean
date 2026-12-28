import assert from "node:assert/strict";
import { test } from "node:test";
import { summarize } from "../src/core/summarize.js";
test("a read cap that cannot contain the first complete source row retains the original", () => {
  const rows = ["x".repeat(1000), ...Array.from({length:40},(_,i)=>"row "+i+" "+ "y".repeat(80))];
  const original = "<path>/repo/a.ts</path>\n<type>file</type>\n<content>\n" + rows.map((r,i)=>`${i+1}: ${r}`).join("\n") + `\n(End of file - total ${rows.length} lines)\n</content>`;
  const output = summarize({tool:"read", output:original}, {readCapBytes:200});
  assert.equal(output.status,"unchanged");
  assert.equal(output.reason,"read_cap_unsatisfiable");
  assert.equal(output.outputBytes,Buffer.byteLength(original));
});
