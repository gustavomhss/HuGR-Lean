import assert from "node:assert/strict";
import test from "node:test";
// Research tooling is plain JS and deliberately outside the product package surface.
// @ts-ignore research ESM has no generated declaration.
import { encodeReplayValue } from "../scripts/observed-output/codemode-supervisor.mjs";

test("Code Mode delivery preserves nested undefined, nonfinite numbers and bigint explicitly", () => {
  const source = { result: { absentValue: undefined, list: [undefined, null, -0, Infinity, NaN, 42n], "~/": undefined }, logs: [] };
  const delivered = JSON.parse(JSON.stringify(encodeReplayValue(source)));
  assert.equal(delivered.encoding, "json-with-special-values-v1");
  assert.deepEqual(delivered.value.result.list, [null, null, null, null, null, "42"]);
  assert.deepEqual(delivered.specialValues, [
    { path: "/result/absentValue", type: "undefined" }, { path: "/result/list/0", type: "undefined" },
    { path: "/result/list/2", type: "number", value: "-0" }, { path: "/result/list/3", type: "number", value: "Infinity" },
    { path: "/result/list/4", type: "number", value: "NaN" }, { path: "/result/list/5", type: "bigint", value: "42" },
    { path: "/result/~0~1", type: "undefined" },
  ]);
  assert(Object.hasOwn(source.result, "absentValue")); assert.equal(source.result.list[0], undefined);
});
test("Code Mode delivery refuses lossy types and keeps ordinary JSON keys literal", () => {
  const cyclic: any = {}; cyclic.self = cyclic;
  for (const value of [cyclic, new Date(), new Map(), new Set(), [,,], { fn() {} }]) assert.throws(() => encodeReplayValue(value));
  const input = JSON.parse('{"__proto__":{"literal":true},"constructor":"data","result":[0,false,null,""]}');
  assert.deepEqual(JSON.parse(JSON.stringify(encodeReplayValue(input))).value, input);
  assert.deepEqual(encodeReplayValue(input).specialValues, []);
});
