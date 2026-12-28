import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { curlJsonTerminalReport } from "../src/cli/curl-json.js";
import { jsonReferences } from "../src/profiles/json-references.js";
import { runDockerTerminal } from "./docker-terminal-helper.js";
import { expandJsonReferences, jsonLexemes } from "./json-reference-proof.js";

const shared = '{"spaces":"  kept  ","tag":"literal @1","id":9223372036854775807,"exponent":1e+03,"empty":[],"null":null,"utf8":"☀", "escape":"\\u0061"}';
const raw = "[" + Array.from({ length: 54 }, (_, index) => '{"i":' + index + ',"owner":' + shared + ',"zero":-0}').join(",") + "]";
const url = "https://example.com/data?x=y";
const argv = ["-q", "-fsS", url];
const quote = (value: string) => "'" + value.replaceAll("'", "'\\''") + "'";

test("reference expansion preserves every source token including large numeric lexemes and repeated values", () => {
  const compact = jsonReferences(raw);
  assert.ok(compact);
  assert.ok(Buffer.byteLength(compact) < Buffer.byteLength(raw) / 2);
  assert.equal(jsonLexemes(expandJsonReferences(compact)), jsonLexemes(raw));
  const unicode = JSON.stringify(Array<string>(12).fill("😀".repeat(10)));
  const unicodeView = jsonReferences(unicode);
  assert.ok(unicodeView);
  assert.equal(jsonLexemes(expandJsonReferences(unicodeView)), unicode);
  assert.equal(jsonReferences(JSON.stringify(Array<string>(12).fill("😀".repeat(3000)))), undefined);
  assert.equal(jsonReferences('[{"id":1},{"id":2}]'), undefined);
  assert.equal(jsonReferences(raw.slice(0, -1)), undefined);
  assert.equal(jsonReferences(raw + "\n{}"), undefined);
  assert.equal(jsonReferences('{"a":' + raw + ',"a":' + raw + '}'), undefined);
  assert.equal(jsonReferences('{"jsonrpc":"2.0","id":42,"error":{"code":-1,"message":"stop"},"data":' + raw + '}'), undefined);
});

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

test("an outer reference leaves independently repeated children eligible", () => {
  const item = "sample".repeat(24);
  const nested = [item, true];
  const outer = [nested, null];
  const data = JSON.stringify([outer, outer, nested, item]);
  const view = jsonReferences(data);
  assert.ok(view);
  assert.match(view, /\n@2 = "sample/);
  assert.equal(jsonLexemes(expandJsonReferences(view)), data);
});

test("row schemas and URL prefixes preserve escaped and reordered JSON lexemes", () => {
  const origin = "https://example.com/a/long/collection/";
  const rows = Array.from({ length: 18 }, (_, index) =>
    '{"id":' + index + ',"target_url":"' + origin + index + '\\u002Fdetail","meta":{"name":"^1","null":null}}');
  rows.push('{"target_url":"https:\\/\\/example.com/unique","id":-0,"\\u006deta":{"name":"%1","null":null}}');
  const data = "[" + rows.join(",") + "]";
  const view = jsonReferences(data);
  assert.ok(view);
  assert.match(view, /\n%[1-9]\d* = \["id","target_url","meta"\]/u);
  assert.match(view, /\n\^[1-9]\d* = "https:\/\/example.com\//u);
  assert.ok(Buffer.byteLength(view) < Buffer.byteLength(data) * 0.6);
  assert.equal(jsonLexemes(expandJsonReferences(view)), data);
  const invalidSchema = view.replace(/(%[1-9]\d* = )\["id","target_url","meta"\]/u, '$1["id",0,"target_url","meta"]');
  assert.throws(() => expandJsonReferences(invalidSchema), /invalid schema/);
});

test("rows elide fixed lexemes and URLs only when every named anchor rebuilds them", () => {
  const rows = Array.from({ length: 20 }, (_, index) => {
    const fullName = "organizations/project-" + index;
    const base = "https://example.com/a/long/repository/prefix/" + fullName;
    return '{"full_name":"' + fullName + '","issues_url":"' + base +
      '/issues{\\u002fnumber}","others_url":"' + (index === 9 ? base + "/different" : base + "/other") +
      '","exact":9223372036854775807,"private":false,"variance":' + (index === 1 ? "0" : "-0") + '}';
  });
  const data = "[" + rows.join(",") + "]";
  const view = jsonReferences(data);
  assert.ok(view);
  assert.match(view, /\["issues_url","https:\/\/example.com\/a\/long\/repository\/prefix\/","full_name",/u);
  assert.match(view, /\["exact",9223372036854775807\]/u);
  assert.doesNotMatch(view, /\["others_url","https:/u);
  assert.doesNotMatch(view, /\["variance",/u);
  assert.equal(jsonLexemes(expandJsonReferences(view)), data);
});

test("URL templates keep a literal scheme and can match a later path occurrence", () => {
  const data = JSON.stringify(Array.from({ length: 30 }, (_, index) => {
    const name = index === 0 ? "com" : "project" + index;
    const pseudoScheme = index === 0 ? "https" : "not-a-scheme/path" + index;
    return { name, pseudoScheme, url: "https://example.com/items/" + name + "/detail",
      link: pseudoScheme + "://example.com/items/unique-detail", constant: "c".repeat(42) };
  }));
  const view = jsonReferences(data);
  assert.ok(view);
  assert.match(view, /\["url","https:\/\/example.com\/items\/","name","\/detail"\]/u);
  assert.doesNotMatch(view, /\["link","",/u);
  assert.doesNotMatch(view, /^@\d+ = /mu);
  assert.equal(jsonLexemes(expandJsonReferences(view)), data);
});

test("round-trip proof handles Unicode separators and rejects unconsumed syntax", () => {
  const value = "value with a literal " + String.fromCharCode(0x2028, 0x2029) + " separator";
  const data = JSON.stringify(Array.from({ length: 30 }, (_, index) => ({ ["key" + String.fromCharCode(0x2028)]: index, value })));
  const view = jsonReferences(data);
  assert.ok(view);
  assert.equal(jsonLexemes(expandJsonReferences(view)), data);
  for (const invalid of ["@", "%", "^", String.fromCharCode(0xa0)]) {
    assert.throws(() => expandJsonReferences(view + invalid), /unknown syntax/);
  }
});

test("native admission is limited to a single quiet HTTPS call with config disabled", () => {
  assert.ok(curlJsonTerminalReport(argv));
  for (const args of [[...argv, url], ["-fsS", url], ["-q", "-sS", url],
    ["-q", "-fsS", "https://user@example.com"], ["-q", "-fsS", "https://example.com/{one,two}"],
    ["-q", "-fsS", "http://example.com"], ["-q", "-fsS", "file:///tmp/output"]]) {
    assert.equal(curlJsonTerminalReport(args), undefined);
  }
});

const root = fileURLToPath(new URL("..", import.meta.url));
const supported = ["darwin", "linux"].includes(process.platform) && "execve" in process && existsSync("/usr/bin/ruby");
test("lean on compacts the same interactive curl and bypasses pipes, files, errors and unsupported calls", { skip: !supported }, async t => {
  const work = await mkdtemp(join(tmpdir(), "hugr-lean-curl-"));
  t.after(() => rm(work, { recursive: true, force: true }));
  const home = join(work, "user"), native = join(work, "native"), build = join(work, "build");
  await Promise.all([mkdir(home), mkdir(native), mkdir(build)]);
  await writeFile(join(build, "package.json"), '{"type":"module"}');
  execFileSync(process.execPath, [join(root, "node_modules/typescript/bin/tsc"), "-p", "tsconfig.build.json", "--outDir", build], { cwd: root });
  const path = [native, dirname(process.execPath), "/usr/bin", "/bin"].join(":");
  await writeFile(join(home, ".bash_profile"),
    "export PATH=" + quote(path) + "\nunset PROMPT_COMMAND\nset +o emacs\nset +o vi\nstty -echo\nPS1=$'\\036LEAN_PROMPT ''$?'$'\\037'\n");
  await writeFile(join(native, "curl"), `#!${process.execPath}
const { appendFileSync, writeSync } = require("node:fs");
const args = process.argv.slice(2);
appendFileSync("calls.jsonl", JSON.stringify(args) + "\\n");
writeSync(1, ${JSON.stringify(raw)});
if (args.at(-1).endsWith("failure")) {
  writeSync(2, "curl: controlled failure\\n");
  process.exitCode = 22;
}
`, { mode: 0o700 });
  const env = { HOME: home, XDG_CONFIG_HOME: join(work, "config"), SHELL: "/bin/bash", PATH: path, TERM: "dumb" };
  const command = "curl -q -fsS '" + url + "'";
  const terminal = (commands: string[]) => runDockerTerminal("/bin/bash", work, env, commands)
    .map(result => ({ ...result, output: result.output.replaceAll("\r\n", "\n") }));
  assert.deepEqual(terminal([command]), [{ output: raw, status: 0 }]);
  execFileSync(process.execPath, [join(build, "cli/index.js"), "on"], { cwd: work, env });
  const failure = "curl -q -fsS https://example.com/failure";
  const [filtered, pipe, file, failed, declined] = terminal([command, command + " | cat", command + " > response.json", failure, "curl -fsS '" + url + "'"]);
  assert.equal(filtered?.status, 0);
  assert.equal(jsonLexemes(expandJsonReferences(filtered!.output)), jsonLexemes(raw));
  assert.deepEqual(pipe, { output: raw, status: 0 });
  assert.deepEqual(file, { output: "", status: 0 });
  assert.equal(await readFile(join(work, "response.json"), "utf8"), raw);
  assert.deepEqual(failed, { output: raw + "curl: controlled failure\n", status: 22 });
  assert.deepEqual(declined, { output: raw, status: 0 });
  const calls = (await readFile(join(work, "calls.jsonl"), "utf8")).trim().split("\n").map(line => JSON.parse(line));
  assert.deepEqual(calls, [argv, argv, argv, argv, ["-q", "-fsS", "https://example.com/failure"], ["-fsS", url]]);

  const smoke = execFileSync("python3", [join(root, "scripts/curl-terminal-sigkill-smoke.py"),
    process.execPath, join(build, "cli/index.js")], { encoding: "utf8", timeout: 75_000 });
  const proof = JSON.parse(smoke) as { normal_status: number; killed_collector_status: number; exact: string[] };
  assert.equal(proof.normal_status, 0);
  assert.equal(proof.killed_collector_status, 137);
  assert.deepEqual(proof.exact, ["kill-during-transfer", "kill-after-curl-exit", "pipe", "redirect"]);
  t.diagnostic(smoke.trim());
});

test("decoded escaped key inside repeated data cannot alias a generated reference", () => {
  const item=JSON.stringify({name:"novel-component ".repeat(25),nested:[true,12,"value"]});
  const group="["+Array.from({length:36},(_,i)=>'{"index":'+i+',"info":'+item+'}').join(",")+"]";
  const noCollision='{"records":'+group+',"literal":"prefix @1"}';
  const view=jsonReferences(noCollision);
  assert.ok(view);
  assert.match(view,/\n@1 = /u);
  assert.equal(jsonLexemes(expandJsonReferences(view)),jsonLexemes(noCollision));
  const ambiguous='{"records":'+group+',"\\u00401":"literal data"}';
  assert.equal(jsonReferences(ambiguous),undefined);
});
