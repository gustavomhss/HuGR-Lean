// MIT. Frozen acceptance for literal JSON preservation; source provenance is retained separately.
import assert from "node:assert/strict";
import { test } from "node:test";
import { curlJsonTerminalReport } from "../src/cli/curl-json.js";
import { jsonReferences } from "../src/profiles/json-references.js";
import { expandJsonReferences, jsonLexemes } from "./noise-editor-json-reference-proof.js";

const shared = '{"spaces":"  kept  ","tag":"literal @1","id":9223372036854775807,"exponent":1e+03,"empty":[],"null":null,"utf8":"☀", "escape":"\\u0061"}';
const argv = ["-q", "-fsS", "https://example.com/data?x=y"];

test("reference frames abstain when a decoded string equals an emitted @N label", () => {
  const report = curlJsonTerminalReport(argv);
  assert.ok(report);
  for (const literal of ['"@1"', '"\\u00401"', '"@\\u0031"', '"\\u0040\\u0031"']) {
    const data = "[" + Array.from({ length: 12 }, (_, index) =>
      '{"id":' + index + ',"owner":' + shared + ',"literal":' + literal + "}").join(",") + "]";
    assert.equal(jsonReferences(data), undefined, literal);
    assert.equal(report.reduce(data), undefined, "the admitted curl route preserves the original");
  }
});

test("reference collisions include nested definitions, array values and JSON keys", () => {
  const values = Array<string>(12).fill(shared).join(",");
  const nested = '{"nested":[{"literal":"\\u00401"}],"owner":' + shared + "}";
  for (const data of [
    "[" + values + ',"@1"]',
    '{"values":[' + values + '],"nested":{"items":[[{"literal":"@1"}]]}}',
    "[" + Array<string>(12).fill(nested).join(",") + "]",
    '{"\\u00401":[' + values + "]}",
  ]) {
    assert.equal(jsonReferences(data), undefined);
  }
});

test("reference collisions match complete emitted identifiers including multiple digits", () => {
  const values = Array.from({ length: 12 }, (_, index) => {
    const item = JSON.stringify({ id: index, payload: ("group-" + index + "-").repeat(20) });
    return item + "," + item;
  }).join(",");
  for (const literal of ["@1", "@2", "@12"]) {
    assert.equal(jsonReferences("[" + values + "," + JSON.stringify(literal) + "]"), undefined, literal);
  }
  const data = "[" + values + ',"@13"]';
  const view = jsonReferences(data);
  assert.ok(view);
  assert.match(view, /\n@12 = /u);
  assert.equal(jsonLexemes(expandJsonReferences(view)), data);
});

test("noncolliding reference-shaped strings keep lossless compaction", () => {
  const values = Array<string>(12).fill(shared).join(",");
  for (const literal of ["@2", "@01", "@0", "@-1", "@1x", "before @1", "@1 after", "@1\n",
    "\\u00401", "@9999999999999999999999"]) {
    const data = "[" + values + "," + JSON.stringify(literal) + "]";
    const view = jsonReferences(data);
    assert.ok(view, literal);
    assert.match(view, /\n@1 = /u);
    assert.equal(jsonLexemes(expandJsonReferences(view)), jsonLexemes(data));
  }
  const data = '{"values":[' + values + '],"literal":"@2","note":"\u2028@2 = quoted data"}';
  const view = jsonReferences(data);
  assert.ok(view, "a Unicode separator inside a JSON string does not define a reference");
  assert.equal(jsonLexemes(expandJsonReferences(view)), jsonLexemes(data));
});

test("row-only and derived frames ignore references that are not emitted", () => {
  const rows = JSON.stringify(Array.from({ length: 30 }, (_, index) =>
    ({ identifier: index, literal: "@1", progress_label: "step-" + index })));
  const derived = JSON.stringify(Array.from({ length: 30 }, (_, index) => ({
    name: "item" + index, url: "https://example.com/a/long/collection/item" + index + "/detail",
    constant: "c".repeat(80), literal: "@1",
  })));
  for (const data of [rows, derived]) {
    const view = jsonReferences(data);
    assert.ok(view);
    assert.match(view, /\n%1 = /u);
    assert.doesNotMatch(view, /\n@[1-9]\d* = /u);
    assert.ok(Buffer.byteLength(view) < Buffer.byteLength(data));
    assert.equal(jsonLexemes(expandJsonReferences(view)), data);
  }
});
