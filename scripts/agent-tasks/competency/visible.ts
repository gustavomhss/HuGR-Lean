import assert from "node:assert/strict";
import { test } from "node:test";
import { summarize } from "../src/core/summarize.js";
test("a read cap that cannot contain the first complete source row retains the original", () => {
  const original = "<path>/repo/a.ts</path>\n<type>file</type>\n<content>\n1: " + "x".repeat(1000) + "\n2: short\n(End of file - total 2 lines)\n</content>";
  const output = summarize({tool:"read", output:original}, {readCapBytes:200});
  assert.equal(output.status,"unchanged");
  assert.equal(output.outputBytes,Buffer.byteLength(original));
});
