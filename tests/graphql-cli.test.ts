import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { curlJsonTerminalReport } from "../src/cli/curl-json.js";
import { exactQueryFromCurlArgs, exactQueryFromPostArgs, withGraphqlTerminalReport } from "../src/cli/graphql.js";
import { jsonReferences } from "../src/profiles/json-references.js";
import { RawStore } from "../src/raw/index.js";

const fixture = new URL("../fixtures/graphql/", import.meta.url);
const query = readFileSync(new URL("query.graphql", fixture), "utf8");
const body = JSON.stringify({ query });
const address = "https://example.invalid/graphql";
const get = ["-q", "-fsS", address + "?" + new URLSearchParams([["query", query]]).toString()];
const post = ["-q", "-fsS", "--request", "POST", "--header", "Content-Type: application/json", "--data-raw", body, address];
const source = readFileSync(new URL("sources/0.json", fixture), "utf8");
const expected = readFileSync(new URL("bodies/0.txt", fixture), "utf8");

test("GraphQL admission reads only the exact frozen query in canonical GET or literal POST argv", () => {
  assert.equal(exactQueryFromCurlArgs(get), query);
  assert.equal(exactQueryFromPostArgs(post), query);
  for (let index = 0; index < post.length; index++) {
    const changed = post.slice();
    changed[index] = "unsupported";
    assert.equal(exactQueryFromPostArgs(changed), undefined, "changed POST argument " + index);
    assert.equal(exactQueryFromPostArgs(post.filter((_, at) => at !== index)), undefined);
  }
  assert.equal(exactQueryFromPostArgs([...post, "--verbose"]), undefined);
  for (const value of [body + " ", JSON.stringify({ query }, null, 2), JSON.stringify({ query, variables: {} }),
    JSON.stringify({ query: query + "\n" }), '{"query":"other","query":' + JSON.stringify(query) + "}",
    body.replace("query", "qu\\u0065ry"), "@-", "@request.json", "null", "[]", "{}", "{" ]) {
    const changed = post.slice(); changed[7] = value;
    assert.equal(exactQueryFromPostArgs(changed), undefined, "noncanonical request body");
  }
  for (const value of ["http://example.invalid/graphql", address + "?", address + "#", address + "?a=b",
    "https://user@example.invalid/graphql", "https://EXAMPLE.invalid/graphql", "https://example.invalid:443/graphql",
    "https://example.invalid/{one,two}", "https://example.invalid/[1-2]", "https://example.invalid/\\path", address + " "]) {
    const changed = post.slice(); changed[8] = value;
    assert.equal(exactQueryFromPostArgs(changed), undefined, value);
  }
  for (const value of [get[2]! + "&query=other", get[2]! + "&variables=%7B%7D", get[2]! + "#fragment",
    get[2]!.replaceAll("+", "%20"), address + "?query=other", address]) {
    assert.equal(exactQueryFromCurlArgs(["-q", "-fsS", value]), undefined, value);
  }
});

test("GraphQL selection preserves the existing generic GET route and refuses unsupported POST", () => {
  for (const args of [["-q", "-fsS", address], ["-q", "-fsS", address + "?query=other"],
    ["-q", "-fsS", get[2]! + "&query=other"]]) {
    assert.equal(curlJsonTerminalReport(args)?.reduce, jsonReferences);
  }
  assert.equal(withGraphqlTerminalReport(get, undefined), undefined, "GET cannot bypass the prior admission gate");
  assert.equal(curlJsonTerminalReport(["-q", "-fsS", "--data-binary", "@-", address]), undefined);
  assert.equal(curlJsonTerminalReport([...post, "--header", "Authorization: example"]), undefined);
  assert.equal(curlJsonTerminalReport(["-fsS", get[2]!]), undefined);
});

test("GET and POST publish the archived view only after verified original storage", async t => {
  const id = "a".repeat(32), calls: string[] = [];
  t.mock.method(RawStore.prototype, "putVerified", async (text: string) => { calls.push(text); return id; });
  const digest = createHash("sha256").update(source).digest("hex");
  const wanted = expected + "# original " + Buffer.byteLength(source) + " bytes SHA-256 " + digest +
    "\n[full output: hugr-lean recall " + id + "]\n";
  for (const args of [get, post]) {
    const view = await curlJsonTerminalReport(args)!.reduce(source);
    assert.equal(view, wanted);
    assert.ok(Buffer.byteLength(view!) < Buffer.byteLength(source));
  }
  assert.deepEqual(calls, [source, source]);
});

test("recognized GraphQL responses with errors or partial facts retain the original without storage", async t => {
  const save = t.mock.method(RawStore.prototype, "putVerified", async () => { throw new Error("must not save refused input"); });
  const parsed = JSON.parse(source) as { data: { __schema: Record<string, unknown> } };
  const partial = structuredClone(parsed); delete partial.data.__schema.types;
  for (const refused of ["{", "{}", source.slice(0, -10), JSON.stringify(partial),
    JSON.stringify({ ...parsed, errors: [{ message: "original resolver failure", path: ["__schema"] }] }),
    JSON.stringify({ errors: [{ message: "original validation failure" }] })]) {
    for (const args of [get, post]) assert.equal(await curlJsonTerminalReport(args)!.reduce(refused), undefined);
  }
  assert.equal(save.mock.callCount(), 0);
});

test("unavailable or invalid recovery never publishes a GraphQL view", async t => {
  const save = t.mock.method(RawStore.prototype, "putVerified", async () => { throw new Error("store unavailable"); });
  for (const args of [get, post]) assert.equal(await curlJsonTerminalReport(args)!.reduce(source), undefined);
  save.mock.mockImplementation(async () => "not-a-record-id");
  for (const args of [get, post]) assert.equal(await curlJsonTerminalReport(args)!.reduce(source), undefined);
});
