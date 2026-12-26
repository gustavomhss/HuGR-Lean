import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { summarize } from "../src/core/summarize.js";
test("marginal savings retain the actual mixed failure transcript", () => {
  const output=readFileSync(new URL("../fixtures/summarize/node-tap-real-failure.txt",import.meta.url),"utf8");
  const result=summarize({tool:"bash",output,args:{command:"node --test --test-reporter=tap app.test.mjs"},
    metadata:{exit:1,truncated:false}});
  assert.equal(result.status,"unchanged");
  assert.equal(result.outputBytes,Buffer.byteLength(output,"utf8"));
});
