import assert from "node:assert/strict";
import { test } from "node:test";
import { jsonReferences } from "../src/profiles/json-references.js";
import { expandJsonReferences, jsonLexemes } from "./json-reference-proof.js";

const owner = '{\n "team": "caf\\u00e9/ops", "note": "alpha\\tbeta\\nline2", "wide": 900719925474099312345,\n "zero": -0, "exponent": 1e+03, "nested": {"__proto__": [null, true]}\n}';
const tags = '[ ["retry", {"escape":"caf\\u00e9\\ud83d\\udd25"}], null, [], {} ]';
const rows = (value: (index: number) => string) => "[" + Array.from({ length: 30 }, (_, index) =>
  '{"id":"node-' + index + '","owner":' + value(index) + ',"enabled":' + (index % 2 === 0) + ',"tags":' + tags + "}").join(",") + "]";

test("fixed objects and arrays are emitted once with exact scalar lexemes and nesting", () => {
  const source = rows(() => owner);
  const view = jsonReferences(source);
  assert.ok(view);
  assert.equal(jsonLexemes(expandJsonReferences(view)), jsonLexemes(source));
  assert.ok(view.includes('["owner",' + jsonLexemes(owner) + "]"));
  assert.ok(view.includes('["tags",' + jsonLexemes(tags) + "]"));
  assert.doesNotMatch(view, /^@\d+ = /mu);
  assert.match(view, /%1\["node-29",false\]/u);
  assert.ok(Buffer.byteLength(view) * 10 < Buffer.byteLength(source) * 3);
});

test("a different last compound value stays visible, including equal-valued alternate lexemes", () => {
  for (const changed of [
    owner.replace('"team": "caf\\u00e9/ops"', '"team": "other/ops"'),
    owner.replace("1e+03", "1000"),
    owner.replace("-0", "0"),
    owner.replace("caf\\u00e9", "café"),
    owner.replace("[null, true]", "[true, null]"),
    owner.replace('"zero": -0, "exponent": 1e+03', '"exponent": 1e+03, "zero": -0'),
    owner.replace('"team"', '"\\u0074eam"'),
  ]) {
    const source = rows(index => index === 29 ? changed : owner);
    const view = jsonReferences(source);
    assert.ok(view);
    assert.equal(jsonLexemes(expandJsonReferences(view)), jsonLexemes(source));
    assert.ok(!view.includes('["owner",' + jsonLexemes(owner) + "]"), "a nonuniform compound field is not fixed");
  }
});

test("fixed compound bounds count UTF-8 bytes and retain larger values through ordinary references", () => {
  const large = JSON.stringify({ unicode: "🔥".repeat(70) });
  assert.ok(large.length < 256 && Buffer.byteLength(large) > 256);
  const source = rows(() => large);
  const view = jsonReferences(source);
  assert.ok(view);
  assert.equal(jsonLexemes(expandJsonReferences(view)), jsonLexemes(source));
  assert.match(view, /^@\d+ = /mu);
  assert.ok(!view.includes('["owner",' + large + "]"));
});

test("a literal @1 is unambiguous after fixed compounds remove all emitted @ references", () => {
  for (const literal of ['"@1"', '"\\u0040\\u0031"']) {
    const source = rows(() => owner).replaceAll('"enabled":', '"literal":' + literal + ',"enabled":');
    const view = jsonReferences(source);
    assert.ok(view);
    assert.doesNotMatch(view, /^@\d+ = /mu);
    assert.equal(jsonLexemes(expandJsonReferences(view)), jsonLexemes(source));
    assert.ok(view.includes('["literal",' + literal + "]"));
  }
});

test("independent expansion rejects a malformed fixed compound and detects altered nested evidence", () => {
  const source = rows(() => owner);
  const view = jsonReferences(source);
  assert.ok(view);
  assert.throws(() => expandJsonReferences(view.replace('["tags",', '["tags",null,')), /invalid schema/);
  const changed = view.replace("900719925474099312345", "900719925474099312346");
  assert.notEqual(jsonLexemes(expandJsonReferences(changed)), jsonLexemes(source));
});
