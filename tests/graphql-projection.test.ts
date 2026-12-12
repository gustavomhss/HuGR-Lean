import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { inverseCompact, verifyCompactView } from "../src/profiles/graphql/compact-render.js";
import { FROZEN_QUERY_SHA, isFrozenQuery, verifiedProjection } from "../src/profiles/graphql/inverse.js";
import { verifiedNumericCompactProjection } from "../src/profiles/graphql/numeric-projection.js";

interface FixtureCase {
  index: number;
  identity: string;
  corpus: string;
  layout: string;
  eligible: boolean;
  oldAccepted: boolean;
  accepted: boolean;
  refusal: string | null;
  sourcePath: string;
  bodyPath: string | null;
  sourceSha: string;
  sourceBytes: number;
  bodySha: string | null;
}
interface FixtureManifest {
  candidate: string;
  query: string;
  querySha256: string;
  cases: FixtureCase[];
}
interface SchemaType {
  name: string;
  description: string | null;
  inputFields: { name: string; defaultValue: string | null }[] | null;
}
interface SchemaSource { data: { __schema: { types: SchemaType[] } } }

const root = new URL("../fixtures/graphql/", import.meta.url);
const manifestBytes = readFileSync(new URL("manifest.json", root));
const manifest = JSON.parse(manifestBytes.toString("utf8")) as FixtureManifest;
const query = readFileSync(new URL("query.graphql", root), "utf8");
const sha = (bytes: string | Buffer): string => createHash("sha256").update(bytes).digest("hex");
function source(row: FixtureCase): string {
  assert.match(row.sourcePath, /^sources\/[0-9]+\.json$/u);
  return readFileSync(new URL(row.sourcePath, root), "utf8");
}
function expectedBody(row: FixtureCase): string {
  assert.ok(row.bodyPath);
  assert.match(row.bodyPath, /^bodies\/[0-9]+\.txt$/u);
  return readFileSync(new URL(row.bodyPath, root), "utf8");
}
function fixture(identity: string): FixtureCase {
  const row = manifest.cases.find(item => item.identity === identity);
  assert.ok(row, "missing frozen GraphQL fixture: " + identity);
  return row;
}
const tiny = fixture("development/tiny-compact");
const lab = fixture("holdout/laboratory-compact");
function laboratoryDefault(literal: string): string {
  const data = JSON.parse(source(lab)) as SchemaSource;
  const options = data.data.__schema.types.find(type => type.name === "SearchOptions");
  const ranges = options?.inputFields?.find(field => field.name === "ranges");
  assert.ok(ranges);
  assert.equal(ranges.defaultValue, "[{min: 0, max: 100}]");
  ranges.defaultValue = literal;
  return JSON.stringify(data) + "\n";
}
function refused(text: string, reason?: string): void {
  const diagnostics: string[] = [];
  assert.equal(verifiedNumericCompactProjection(text, query, code => diagnostics.push(code)), undefined,
    "unsupported GraphQL source must not receive a replacement");
  if (reason) assert.equal(diagnostics.at(-1), reason);
}

test("GraphQL fixture provenance retains the exact 38-case manifest, query, source and expected bytes", () => {
  const originalManifest = manifestBytes.toString("utf8")
    .replace(/("sourcePath": "sources\/[0-9]+)\.json"/gu, "$1.bin\"");
  assert.equal(sha(originalManifest), "bbe15b563e9fd099940e669427a347e488fc5727509236f50e9a9149d7d50a3e");
  assert.equal(manifest.candidate, "18420f6eef7b05e0e2dcedb413d806ea015ff90e");
  assert.equal(query, manifest.query);
  assert.equal(Buffer.byteLength(query), 2053);
  assert.equal(sha(query), "5734100704c67c9132dcb506b454d99a042aed6b6b77faffa0b8e44d06d1a663");
  assert.equal(sha(query), manifest.querySha256);
  assert.equal(FROZEN_QUERY_SHA, manifest.querySha256);
  assert.equal(isFrozenQuery(query), true);
  assert.equal(manifest.cases.length, 38);
  assert.equal(new Set(manifest.cases.map(row => row.identity)).size, 38);
  assert.equal(manifest.cases.filter(row => row.accepted).length, 24);
  assert.equal(manifest.cases.filter(row => row.eligible).length, 24);
  assert.equal(manifest.cases.filter(row => row.oldAccepted).length, 22);
  const inventories: [string, string[]][] = [
    ["", ["SOURCES.md", "bodies/", "manifest.json", "query.graphql", "sources/"]],
    ["sources/", manifest.cases.map(row => row.sourcePath.slice("sources/".length))],
    ["bodies/", manifest.cases.flatMap(row => row.bodyPath === null ? [] : [row.bodyPath.slice("bodies/".length)])],
  ];
  for (const [directory, expected] of inventories) {
    const entries = readdirSync(new URL(directory, root), { withFileTypes: true }).map(entry => {
      assert.ok(entry.isFile() || entry.isDirectory(), `Unsupported GraphQL fixture entry: ${directory}${entry.name}`);
      return entry.name + (entry.isDirectory() ? "/" : "");
    });
    assert.deepEqual(entries.sort(), expected.sort(), `Unexpected GraphQL fixture inventory: ${directory || "."}`);
  }
  let sourceBytes = 0, bodyBytes = 0;
  for (const [index, row] of manifest.cases.entries()) {
    assert.equal(row.index, index);
    assert.equal(row.sourcePath, "sources/" + index + ".json");
    const bytes = readFileSync(new URL(row.sourcePath, root));
    assert.equal(bytes.length, row.sourceBytes);
    assert.equal(sha(bytes), row.sourceSha);
    assert.deepEqual(Buffer.from(bytes.toString("utf8"), "utf8"), bytes);
    sourceBytes += bytes.length;
    if (row.accepted) {
      assert.equal(row.bodyPath, "bodies/" + index + ".txt");
      assert.ok(row.bodyPath);
      const body = readFileSync(new URL(row.bodyPath, root));
      assert.equal(sha(body), row.bodySha);
      bodyBytes += body.length;
    } else {
      assert.equal(row.bodyPath, null);
      assert.equal(row.bodySha, null);
    }
  }
  assert.equal(sourceBytes, 1395537);
  assert.equal(bodyBytes, 201934);
});

for (const row of manifest.cases) test("GraphQL frozen corpus parity: " + row.identity, () => {
  const text = source(row), diagnostics: string[] = [];
  const body = verifiedNumericCompactProjection(text, query, code => diagnostics.push(code));
  if (row.accepted) {
    assert.equal(body, expectedBody(row), "the TypeScript port must keep the qualified complete body byte-exact");
    assert.ok(typeof body === "string");
    assert.equal(sha(body), row.bodySha);
    assert.deepEqual(inverseCompact(body), JSON.parse(text), "all source facts, values and array order must survive");
    assert.equal(verifyCompactView(text, body), true);
    assert.deepEqual(diagnostics, []);
  } else {
    assert.equal(body, undefined, "partial, error, extension and depth-limit sources remain refused");
    assert.equal(diagnostics.at(-1), row.refusal);
  }
});

test("GraphQL projection requires the exact query bytes rather than equivalent-looking selections", () => {
  assert.equal(verifiedNumericCompactProjection(source(tiny), query + "\n"), undefined);
  assert.equal(verifiedNumericCompactProjection(source(tiny), "query { __schema { types { name } } }"), undefined);
});

test("GraphQL source parsing rejects duplicate decoded keys at root and nested schema positions", () => {
  const text = source(tiny);
  assert.ok(text.startsWith("{"));
  refused('{"data":null,' + text.slice(1), "CLOSED_GRAMMAR");
  refused('{"\\u0064ata":null,' + text.slice(1), "CLOSED_GRAMMAR");
  const marker = '"description":null';
  assert.ok(text.includes(marker));
  refused(text.replace(marker, '"description":"discarded",' + marker), "CLOSED_GRAMMAR");
});

test("GraphQL projection refuses truncated sources, trailing documents and trailing non-JSON bytes", () => {
  const text = source(tiny);
  for (const changed of [text.slice(0, -10), text + "{}", text + "trailing"]) refused(changed, "CLOSED_GRAMMAR");
});

test("GraphQL nested canonical custom numeric defaults remain represented exactly", () => {
  const text = laboratoryDefault("[{min: 1.25, max: 100}]"), body = verifiedNumericCompactProjection(text, query);
  assert.ok(typeof body === "string");
  assert.deepEqual(inverseCompact(body), JSON.parse(text));
  assert.equal(verifyCompactView(text, body), true);
  assert.ok(body.includes("ranges:[Range!]=[{min: 1.25, max: 100}]"));
});

test("GraphQL numeric canonicality refuses -0 and 1.0 even when the closed fact inverse accepts them", () => {
  for (const literal of ["[{min: -0, max: 100}]", "[{min: 1.0, max: 100}]"]) {
    const text = laboratoryDefault(literal);
    assert.ok(typeof verifiedProjection(text, query) === "string", "the witness must reach semantic admission");
    refused(text, "CUSTOM_SCALAR_NUMERIC_FIXED_POINT");
  }
});

test("GraphQL changed standard descriptions cannot obtain authority from an otherwise invertible source", () => {
  const data = JSON.parse(source(tiny)) as SchemaSource;
  const standard = data.data.__schema.types.find(type => type.name === "__Schema");
  assert.ok(standard);
  standard.description = "Changed standard description";
  const text = JSON.stringify(data);
  assert.ok(typeof verifiedProjection(text, query) === "string");
  refused(text, "STANDARD_TYPE_MISMATCH");
});

test("GraphQL displayed field and custom-default mutations fail the source-fact proof", () => {
  const tinyBody = expectedBody(tiny), labBody = expectedBody(lab);
  assert.ok(tinyBody.includes("greeting:String"));
  assert.equal(verifyCompactView(source(tiny), tinyBody.replace("greeting:String", "greeting:Boolean")), false);
  const before = "ranges:[Range!]=[{min: 0, max: 100}]", after = "ranges:[Range!]=[{min: 1, max: 100}]";
  assert.equal(labBody.split(before).length, 2);
  assert.equal(verifyCompactView(source(lab), labBody.replace(before, after)), false);
});

test("GraphQL compact metadata retains source array order rather than treating the schema as a set", () => {
  const body = expectedBody(tiny), before = "Query String Boolean", after = "Query Boolean String";
  assert.equal(body.split(before).length, 2);
  assert.equal(verifyCompactView(source(tiny), body.replace(before, after)), false);
});
