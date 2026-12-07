import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { encodeKubectlJsonV2, decodeKubectlJsonV2 } from "../src/profiles/kubectl-pods-json-v2-codec.js";
import { kubectlPodsJsonRecoveryLimit } from "../src/profiles/kubectl-pods-json-model.js";

const hash = (source: string): string => createHash("sha256").update(source).digest("hex");
function fixture() {
  return { note: "native observation", retained: "unknown field preserved", rows: Array.from({ length: 8 }, (_, index) => ({
    name: `cart-observed-${index}`, uid: `12345678-1234-5678-abcd-${String(index).padStart(12, "0")}`,
    state: { ready: index > 1, restarts: index === 1 ? 3 : 0, reason: index === 0 ? "ImagePullBackOff" : "Running" },
    config: Array.from({ length: 20 }, (_, setting) => ({ key: `SETTING_${setting}`, value: `literal configuration ${setting} unchanged across every record` })),
    nested: { same: { memory: "128Mi", cpu: "250m" }, variables: [index, index % 3, "same"] },
    literal: "@1 ~ !1 [0,\"not executable\"] café 東京 😀\nline two", decimal: "NUMBER_LEXEME", other: { "slash/key~": "ESCAPE_LEXEME" }
  })) };
}
const sourceOf = (indent: number | string = 4): string => JSON.stringify(fixture(), null, indent) + "\n";
function frame(original: string, definitions: readonly string[], body: string): string {
  return [`# Exact JSON v2 ${Buffer.byteLength(original)} ${hash(original)} 0 lf 0`, ...definitions, "# Body", body, ""].join("\n");
}

test("v2 uses readable structural deltas with byte-exact independent decode", () => {
  const source = sourceOf(), first = encodeKubectlJsonV2(source), second = encodeKubectlJsonV2(source);
  assert.ok(first); assert.deepEqual(first, second);
  assert.equal(first.sha256, hash(source));
  assert.match(first.data, /^@[0-9]+ = @[0-9]+ ~ /mu);
  assert.ok(Buffer.byteLength(first.data) < Buffer.byteLength(source) / 2);
  assert.deepEqual(Buffer.from(decodeKubectlJsonV2(first.data)!), Buffer.from(source));
  assert.equal(decodeKubectlJsonV2("Readable comparison index\n" + first.data), source);
});

test("v2 shares varying scalar columns for repeated structures when the complete representation benefits", () => {
  const value = fixture();
  const source = JSON.stringify({ ...value, rows: value.rows.map((row, index) => ({ ...row,
    measurements: Array.from({ length: 12 }, (_, field) => ({ key: `stable-measurement-${field}`, reading: `observation-${index}-field-${field}` })) })) }, null, 4) + "\n";
  const encoded = encodeKubectlJsonV2(source); assert.ok(encoded);
  assert.match(encoded.data, /^![0-9]+ = \[[0-9,]+\]$/mu);
  assert.match(encoded.data, /^@[0-9]+ = @[0-9]+ ~ ![0-9]+ \[/mu);
  assert.equal(decodeKubectlJsonV2(encoded.data), source);
});

test("v2 recovers supported layouts, terminal newline and independent original LF/CRLF", () => {
  for (const indent of [0, 2, 4, "\t"]) for (const crlf of [false, true]) for (const tail of [false, true]) {
    let source = JSON.stringify(fixture(), null, indent);
    if (tail) source += "\n";
    if (crlf) source = source.replace(/\n/gu, "\r\n");
    const encoded = encodeKubectlJsonV2(source); assert.ok(encoded);
    assert.equal(decodeKubectlJsonV2(encoded.data), source);
  }
});

test("v2 preserves lexical numbers, unknown keys, order, escapes and literal instruction-shaped text", () => {
  const source = sourceOf().replace(/"NUMBER_LEXEME"/gu, "900719925474099312345")
    .replace(/"ESCAPE_LEXEME"/gu, '"\\u0061\\u001b\\u202e"').replace(/"other"/gu, '"ot\\u0068er"');
  const encoded = encodeKubectlJsonV2(source); assert.ok(encoded);
  assert.equal(decodeKubectlJsonV2(encoded.data), source);
  for (const lexeme of ["900719925474099312345", "\\u0061\\u001b\\u202e", "ot\\u0068er", "@1 ~ !1"])
    assert.ok(encoded.data.includes(lexeme));
  for (const number of ["-0", "1e+03", "1.000", "1E-2", "1e9999"]) {
    const original = '[{"n":' + number + '},{"n":' + number + '}]';
    const data = encodeKubectlJsonV2(original); assert.ok(data); assert.equal(decodeKubectlJsonV2(data.data), original);
  }
});

test("v2 stores a required exact literal once with a readable reference for the comparison", () => {
  const source = sourceOf(), literal = '"literal configuration 17 unchanged across every record"';
  const forced = new Set([literal, '{"memory":"128Mi","cpu":"250m"}']);
  const encoded = encodeKubectlJsonV2(source, forced); assert.ok(encoded);
  assert.equal(encoded.references.size, forced.size);
  for (const raw of forced) {
    const reference = encoded.references.get(raw); assert.match(reference!, /^@[1-9][0-9]*$/u);
    assert.ok(encoded.data.includes(reference + " = " + raw));
    assert.equal(encoded.data.split(raw).length - 1, 1);
  }
  assert.equal(decodeKubectlJsonV2(encoded.data), source);
  assert.equal(encodeKubectlJsonV2(source, new Set(['"not in this observation"'])), undefined);
});

test("v2 deltas address the immutable base despite earlier replacements changing text length", () => {
  const base = '{"a":{"x":1,"y":2},"b":[3,4],"c":5}';
  const original = '{"a":{"y":2,"x":100000},"b":[3,400000],"c":5}';
  const data = frame(original, ["@1 = " + base, '@2 = @1 ~ [1,{"y":2,"x":100000},6,400000]'], "@2");
  assert.equal(decodeKubectlJsonV2(data), original);
});

test("v2 rejects overlapping, duplicate, unsorted and invalid ordinal patches even when their no-op values match", () => {
  const base = '{"a":{"x":1,"y":2},"b":[3,4],"c":5}';
  for (const patch of ['[1,{"x":1,"y":2},2,1]', "[6,4,2,1]", "[2,1,2,1]", "[9999,1]", "[2]", '["2",1]',
    "[-1,1]", "[2.0,1]", "[2e0,1]", "[9007199254740993,1]", "[]"]) {
    assert.equal(decodeKubectlJsonV2(frame(base, ["@1 = " + base, "@2 = @1 ~ " + patch], "@2")), undefined, patch);
  }
});

test("v2 column vectors are ordered and bounded and rows must match their exact arity", () => {
  const base = '{"a":{"x":1,"y":2},"b":[3,4],"c":5}';
  assert.equal(decodeKubectlJsonV2(frame(base, ["!1 = [2,6]", "@1 = " + base, "@2 = @1 ~ !1 [1,4]"], "@2")), base);
  for (const columns of ["!1 = [6,2]", "!1 = [2,2]", "!1 = []", "!1 = [2.0,6]", "!2 = [2,6]", "!1 = [2,25000]"]) {
    assert.equal(decodeKubectlJsonV2(frame(base, [columns, "@1 = " + base, "@2 = @1 ~ !1 [1,4]"], "@2")), undefined);
  }
  for (const row of ["[1]", "[1,4,5]", "[]", "{}"]) {
    assert.equal(decodeKubectlJsonV2(frame(base, ["!1 = [2,6]", "@1 = " + base, "@2 = @1 ~ !1 " + row], "@2")), undefined);
  }
  assert.equal(decodeKubectlJsonV2(frame(base, ["!1 = [2,6]", "@1 = " + base, "@2 = @1 ~ !2 [1,4]"], "@2")), undefined);
});

test("v2 rejects duplicate decoded keys in sources, definitions and replacement objects", () => {
  assert.equal(encodeKubectlJsonV2('{"name":1,"na\\u006de":1}'), undefined);
  assert.equal(decodeKubectlJsonV2(frame("{}", ['@1 = {"name":1,"na\\u006de":1}'], "{}")), undefined);
  assert.equal(decodeKubectlJsonV2(frame('{"a":{}}', ['@1 = {"a":{}}', '@2 = @1 ~ [1,{"a":1,"\\u0061":1}]'], "@2")), undefined);
});

test("v2 rejects unknown, forward, self and duplicate references and incomplete framing", () => {
  const valid = encodeKubectlJsonV2(sourceOf()); assert.ok(valid);
  for (const changed of [valid.data.slice(0, -1), valid.data + "trailer\n", valid.data.replace("# Body\n", "# Body\n{}\n"),
    valid.data + valid.data, valid.data.replace(/# Exact JSON v2 [0-9]+/u, "# Exact JSON v2 1"),
    valid.data.replace(/4 lf 1/u, "2 lf 1")]) assert.equal(decodeKubectlJsonV2(changed), undefined);
  for (const definition of ["@1 = @1", "@1 = @2", "@2 = {}", "@01 = {}", "@1 = undefined", "@1 = @9999999999999999999999"])
    assert.equal(decodeKubectlJsonV2(frame("{}", [definition], "{}")), undefined);
  assert.equal(decodeKubectlJsonV2(frame("{}", ["@1 = {}", "@1 = {}"], "@1")), undefined);
});

test("v2 digest rejects equal-size literal corruption before any original is returned", () => {
  const encoded = encodeKubectlJsonV2(sourceOf()); assert.ok(encoded);
  const changed = encoded.data.replace("native observation", "native observatioX");
  assert.notEqual(changed, encoded.data); assert.equal(Buffer.byteLength(changed), Buffer.byteLength(encoded.data));
  assert.equal(decodeKubectlJsonV2(changed), undefined);
  assert.equal(decodeKubectlJsonV2(encoded.data.replace(encoded.sha256, "0".repeat(64))), undefined);
});

test("v2 refuses unsupported layouts, malformed JSON, unsafe controls and excessive original/document sizes", () => {
  const original = sourceOf();
  for (const value of [" " + original, original + "\n", original.slice(0, -3), original + "warning\n",
    original.replace(/\n {4}"/u, '\n   "'), original.replace("native observation", "\u001b"),
    original.replace("native observation", "\u202e"), original.replace("native observation", "\ud800"),
    original.replace("native observation", "\ufffd"), " ".repeat(kubectlPodsJsonRecoveryLimit + 1)])
    assert.equal(encodeKubectlJsonV2(value), undefined);
  assert.equal(decodeKubectlJsonV2(" ".repeat(kubectlPodsJsonRecoveryLimit + 1)), undefined);
});

test("v2 enforces per-value and aggregate expansion before allowing unused definitions", () => {
  const huge = JSON.stringify("x".repeat(220000));
  const aggregate = frame("{}", ["@1 = " + huge, ...Array.from({ length: 24 }, (_, index) => `@${index + 2} = @1`)], "{}");
  assert.ok(Buffer.byteLength(aggregate) < kubectlPodsJsonRecoveryLimit);
  assert.equal(decodeKubectlJsonV2(aggregate), undefined);
  const overflow = frame("{}", ["@1 = " + huge, "@2 = [@1,@1,@1,@1,@1]"], "{}");
  assert.equal(decodeKubectlJsonV2(overflow), undefined);
});

test("v2 applies node/depth limits after reference and delta expansion", () => {
  const deep = ["@1 = {}", ...Array.from({ length: 70 }, (_, index) => `@${index + 2} = [@${index + 1}]`)];
  assert.equal(decodeKubectlJsonV2(frame("{}", deep, "{}")), undefined);
  const many = "[" + Array.from({ length: 25001 }, () => "0").join(",") + "]";
  assert.equal(encodeKubectlJsonV2(many), undefined);
  assert.equal(decodeKubectlJsonV2(frame("{}", ["@1 = " + many], "{}")), undefined);
});
