import assert from "node:assert/strict";
import { test } from "node:test";
import { jsonReferences } from "../src/profiles/json-references.js";

test("an emitted object reference must not collide with literal data", () => {
  const owner={title:"a long repeated owner name ".repeat(12),metadata:{code:31,active:true}};
  const repeated=Array.from({length:18},(_,index)=>({index,owner,literal:"@1"}));
  assert.equal(jsonReferences(JSON.stringify(repeated)),undefined);
});
