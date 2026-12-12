import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { jsonReferences } from "../src/profiles/json-references.js";
import { expandJsonReferences, jsonLexemes } from "./json-reference-proof.js";

function exact(source: string): string {
  const view = jsonReferences(source);
  assert.ok(view);
  assert.equal(jsonLexemes(expandJsonReferences(view)), jsonLexemes(source));
  return view;
}

test("timestamp prefixes preserve seconds, fractional spelling and timezone without date conversion", () => {
  const data = JSON.stringify(Array.from({ length: 40 }, (_, index) => ({
    id: index,
    started: `2026-12-07T15:${index % 2 ? "27" : "28"}:${String(index).padStart(2, "0")}.000Z`,
    finished: `2026-12-07T15:29:${String(index).padStart(2, "0")}.00100+03:00`,
    named: "^1",
  })));
  const view = exact(data);
  assert.match(view, /\n\^[1-9]\d* = "2026-12-07T15:/u);
  assert.ok(view.includes(".00100+03:00"));
  assert.ok(Buffer.byteLength(view) < Buffer.byteLength(data) * 0.65);
});

test("escaped dates, invalid suffixes, nulls and absent members remain exact", () => {
  const normal = Array.from({ length: 24 }, (_, index) =>
    '{"id":' + index + ',"time":"2026-12-07T15:27:' + String(index).padStart(2, "0") + 'Z"}');
  const edge = [
    '{"id":24,"time":"\\u0032026-12-07T15:27:24Z"}',
    '{"id":25,"time":"2026-12-07T15:27:25Z\\n"}',
    '{"id":26,"time":"2026-12-07T15:27:26Z suffix"}',
    '{"id":27,"time":null}', '{"id":28}',
    '{"time":"2026-12-07T15:27:29-03:00","id":29}',
  ];
  const view = exact("[" + [...normal, ...edge].join(",") + "]");
  assert.ok(view.includes('"\\u0032026-12-07T15:27:24Z"'));
  assert.ok(view.includes('"2026-12-07T15:27:25Z\\n"'));
});

test("numeric URL anchors use original integer lexemes beyond the safe Number range", () => {
  const rows = Array.from({ length: 30 }, (_, index) => {
    const id = "9007199254740993123" + String(index).padStart(2, "0");
    return '{"id":' + id + ',"url":"https://example.com/retained/items/' + id +
      '/detail{\\u002fnumber}","active":true}';
  });
  const source = "[" + rows.join(",") + "]", view = exact(source);
  assert.match(view, /\["url","https:\/\/example.com\/retained\/items\/","id",/u);
  assert.ok(view.includes("900719925474099312329"));
  assert.ok(Buffer.byteLength(view) < Buffer.byteLength(source) * 0.4);
  assert.notEqual(jsonLexemes(expandJsonReferences(view.replace("900719925474099312329", "900719925474099312328"))), jsonLexemes(source));
});

test("numeric URL rules refuse exponent, signed zero and out-of-bound anchors without losing their data", () => {
  for (const [literal, path] of [["1e+03", "1000"], ["-0", "0"], ["1.00", "1"],
    ["1234567890123456789012345", "1234567890123456789012345"]]) {
    const rows = Array.from({ length: 25 }, (_, index) => {
      const id = index === 24 ? literal : String(index), suffix = index === 24 ? path : String(index);
      return '{"id":' + id + ',"url":"https://example.com/retained/items/' + suffix + '/detail","enabled":true}';
    });
    const view = exact("[" + rows.join(",") + "]");
    assert.doesNotMatch(view, /\["url","https:/u);
    assert.ok(view.includes(literal!));
  }
});

test("equal string columns copy a retained earlier field without chains or normalized escapes", () => {
  const data = "[" + Array.from({ length: 30 }, (_, index) => {
    const name = '"caf\\u00e9\\tline-' + index + '"';
    return '{"id":' + index + ',"name":' + name + ',"copy":' + name + ',"third":' + name +
      ',"last":' + (index === 29 ? '"caf\\u00e9\\tDIFFERENT"' : name) + '}';
  }).join(",") + "]";
  const view = exact(data);
  assert.ok(view.includes('["copy","","name",""]'));
  assert.ok(view.includes('["third","","name",""]'));
  assert.ok(!view.includes('["last",'));
  assert.throws(() => expandJsonReferences(view.replace('["third","","name",""]', '["third","","copy",""]')), /missing URL anchor/u);
  assert.notEqual(jsonLexemes(expandJsonReferences(view.replace('caf\\u00e9\\tDIFFERENT', 'caf\\u00e9\\tOTHER'))), jsonLexemes(data));
});

test("copy rules do not normalize alternate escapes or cause URL anchors to refer to copied cells", () => {
  const data = "[" + Array.from({ length: 24 }, (_, index) => {
    const name = '"item' + index + '"', alternate = '"\\u0069tem' + index + '"';
    return '{"name":' + name + ',"copy":' + name + ',"url":"https://example.com/items/item' + index +
      '/detail","alternate":' + alternate + '}';
  }).join(",") + "]";
  const view = exact(data);
  assert.ok(view.includes('["copy","","name",""]'));
  assert.ok(view.includes('["url","https://example.com/items/","name","/detail"]'));
  assert.ok(!view.includes('["alternate",'));
  assert.equal(jsonReferences(data.replace('"name":"item0"', '"name":"item0","name":"item0"')), undefined);
  assert.equal(jsonReferences(data.slice(0, -1)), undefined);
});

test("string copies refuse a later mixed-type cell even when both source lexemes match", () => {
  for (const ending of ["42", "900719925474099312345", "-0", "1e+03", "null", "true", "[1,2]", '{"x":1}']) {
    const data = "[" + Array.from({ length: 30 }, (_, index) => {
      const value = index === 29 ? ending : JSON.stringify("original-string-value-" + index);
      return '{"id":' + index + ',"a":' + value + ',"b":' + value + "}";
    }).join(",") + "]";
    const view = exact(data);
    assert.ok(!view.includes('["b","","a",""]'), "every copied cell must be a string: " + ending);
  }
});

test("complete retained CI metadata benefits without removing job, step or artifact evidence", () => {
  const source = readFileSync(new URL("../docs/evidence/gh-actions-logs/5fd4876/github-actions-metadata.json", import.meta.url), "utf8");
  const view = exact(source);
  // Previous row constants alone produced 8,491 bytes from this complete file.
  assert.ok(Buffer.byteLength(view) < 7_000);
  assert.ok(view.includes('["updated_at","","created_at",""]'));
  assert.ok(view.includes("16075526828"));
  assert.ok(view.includes('"failure"'));
});
