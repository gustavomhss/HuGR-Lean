// Qualify the normally packed package, with no disposable runtime overlays.
// Reuses the archived GraphQL corpus; actual requests stay on the local fixture server.
import { primeOmniCache } from "./omni-offline-cache.mjs";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { once } from "node:events";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, readdir, realpath, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:https";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { interactiveDockerTerminal } from "../tests/docker-terminal-helper.ts";

const exec = promisify(execFile), root = fileURLToPath(new URL("../", import.meta.url));
assert.equal(process.platform, "linux", "The native proof is explicitly Linux only");
for (const path of ["/usr/bin/ruby", "/usr/bin/curl", "/bin/bash"]) assert.ok(existsSync(path), path);
const out = resolve(process.argv[2] ?? "graphql-package-evidence");
await mkdir(out, { recursive: true });
const sha = value => createHash("sha256").update(value).digest("hex");
const quote = value => "'" + value.replaceAll("'", "'\\''") + "'";
const fixtureRoot = join(root, "fixtures/graphql");
const manifest = JSON.parse(await readFile(join(fixtureRoot, "manifest.json"), "utf8"));
const query = await readFile(join(fixtureRoot, "query.graphql"), "utf8");
assert.equal(query, manifest.query); assert.equal(sha(query), manifest.querySha256);
const temporary = await mkdtemp(join(tmpdir(), "lean-graphql-package-"));
const work = join(temporary, "work"), home = join(temporary, "home"), consumer = join(temporary, "consumer");
for (const path of [work, home, consumer]) await mkdir(path);
const path = dirname(process.execPath) + ":/usr/bin:/bin";
const certificate = join(temporary, "server.crt"), key = join(temporary, "server.key");
const env = { PATH: path, HOME: home, XDG_CONFIG_HOME: join(temporary, "config"),
  SHELL: "/bin/bash", TERM: "dumb", LANG: "C.UTF-8", LC_ALL: "C.UTF-8", TZ: "UTC",
  NO_PROXY: "*", no_proxy: "*", CURL_CA_BUNDLE: certificate };
const options = { cwd: work, env, encoding: "utf8", timeout: 30000, maxBuffer: 8 * 1024 * 1024 };
async function run(binary, args, extra = {}) {
  const result = await exec(binary, args, { ...options, ...extra });
  return result;
}
const requests = [], outcomes = [];
let active, server, packageSha;
try {
  await writeFile(join(home, ".bash_profile"), "export PATH=" + quote(path) +
    "\nunset PROMPT_COMMAND\nset +o emacs\nset +o vi\nstty -echo -onlcr\nset -o pipefail\nPS1=$'\\036LEAN_PROMPT ''$?'$'\\037'\n");
  await run("/usr/bin/openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "1", "-sha256",
    "-keyout", key, "-out", certificate, "-subj", "/CN=localhost", "-addext", "subjectAltName=IP:127.0.0.1"]);
  const npm = await realpath(process.env.npm_execpath ?? join(dirname(process.execPath), "npm"));
  const npmEnv = { ...env, npm_config_cache: join(temporary, "npm-cache"), npm_config_update_notifier: "false",
    npm_config_userconfig: join(temporary, "empty.npmrc"), npm_config_globalconfig: join(temporary, "empty-global.npmrc") };
  await writeFile(npmEnv.npm_config_userconfig, ""); await writeFile(npmEnv.npm_config_globalconfig, "");
  const packed = JSON.parse((await run(process.execPath,
    [npm, "pack", "--ignore-scripts", "--json", "--pack-destination", temporary], { cwd: root, env: npmEnv })).stdout);
  assert.equal(packed.length, 1);
  const tarball = join(temporary, packed[0].filename), packageBytes = await readFile(tarball);
  packageSha = sha(packageBytes);
  await writeFile(join(out, packed[0].filename), packageBytes);
  await writeFile(join(out, "pack.json"), JSON.stringify(packed, null, 2) + "\n");
  await writeFile(join(consumer, "package.json"), '{"name":"graphql-package-consumer","private":true,"type":"module"}\n');
  primeOmniCache(npmEnv, npm);
  await run(process.execPath, [npm, "install", "--offline", "--ignore-scripts", "--no-audit", "--no-fund", tarball],
    { cwd: consumer, env: npmEnv });
  const pkg = join(consumer, "node_modules/hugr-lean"), cli = join(pkg, "dist/cli/index.js");
  assert.ok(!existsSync(join(pkg, "scripts")), "research installers must not be required in the package");
  const files = [];
  async function inventory(directory, prefix = "") {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const name = prefix + entry.name, target = join(directory, entry.name);
      if (entry.isDirectory()) await inventory(target, name + "/");
      else { assert.ok(entry.isFile(), "nonregular package entry: " + name); files.push({ path: name, sha256: sha(await readFile(target)) }); }
    }
  }
  await inventory(pkg); files.sort((a, b) => a.path.localeCompare(b.path));
  assert.ok(files.some(file => file.path === "dist/cli/graphql.js"));
  assert.ok(files.some(file => file.path === "dist/profiles/graphql/numeric-projection.js"));
  await writeFile(join(out, "installed-inventory.json"), JSON.stringify(files, null, 2) + "\n");
  // Execute all archived cases in a separate consumer process. Imports resolve
  // only from the unmodified installed package; no source-tree module is loaded.
  const evidence = [];
  for (const entry of manifest.cases) evidence.push({ ...entry,
    source: await readFile(join(fixtureRoot, entry.sourcePath), "utf8"),
    expected: entry.accepted ? await readFile(join(fixtureRoot, entry.bodyPath), "utf8") : null });
  await writeFile(join(consumer, "evidence.json"), JSON.stringify({ query, cases: evidence }));
  const inspect = `import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {verifiedNumericCompactProjection as project} from "./node_modules/hugr-lean/dist/profiles/graphql/numeric-projection.js";
import {curlJsonTerminalReport} from "./node_modules/hugr-lean/dist/cli/curl-json.js";
const evidence=JSON.parse(await readFile("evidence.json","utf8"));
for(const row of evidence.cases) assert.equal(project(row.source,evidence.query),row.expected??undefined,row.identity);
assert.ok(curlJsonTerminalReport(["-q","-fsS","--request","POST","--header","Content-Type: application/json","--data-raw",JSON.stringify({query:evidence.query}),"https://example.invalid/graphql"]));
console.log(JSON.stringify({cases:evidence.cases.length,accepted:evidence.cases.filter(row=>row.accepted).length,exact:true}));
`;
  await writeFile(join(consumer, "inspect.mjs"), inspect);
  const parity = JSON.parse((await run(process.execPath, [join(consumer, "inspect.mjs")], { cwd: consumer })).stdout);
  assert.deepEqual(parity, { cases: 38, accepted: 24, exact: true });
  server = createServer({ key: await readFile(key), cert: await readFile(certificate) }, async (request, response) => {
    const chunks = []; for await (const chunk of request) chunks.push(chunk);
    const received = Buffer.concat(chunks).toString("utf8"), selected = active;
    const receipt = { method: request.method, target: request.url, bodySha256: sha(received), bodyBytes: Buffer.byteLength(received) };
    try {
      assert.ok(selected, "unexpected local request");
      assert.equal(request.method, selected.method); assert.equal(request.url, selected.target);
      assert.equal(received, selected.requestBody);
      if (selected.method === "POST") assert.equal(request.headers["content-type"], "application/json");
      receipt.exact = true;
      response.writeHead(selected.httpStatus ?? 200, { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(selected.source) });
      response.end(selected.source);
    } catch (error) { receipt.error = String(error); response.writeHead(500); response.end(); }
    requests.push(receipt);
  });
  server.listen(0, "127.0.0.1"); await once(server, "listening");
  const origin = "https://127.0.0.1:" + server.address().port;
  async function invoke(label, method, source, { suffix = "", extra = "", requestBody = JSON.stringify({ query }), httpStatus } = {}) {
    const target = "/graphql/" + label + (method === "GET" ? "?" + new URLSearchParams([["query", query]]).toString() : "");
    const url = origin + target;
    await writeFile(join(work, "url.txt"), url + "\n");
    await writeFile(join(work, "body.json"), requestBody + "\n");
    const command = "IFS= read -r fixture_url < url.txt; " + (method === "GET" ?
      'curl -q -fsS "$fixture_url"' :
      'IFS= read -r fixture_body < body.json; curl -q -fsS --request POST --header \'Content-Type: application/json\' --data-raw "$fixture_body" "$fixture_url"') + extra + suffix;
    const before = requests.length;
    active = { method, source, target, requestBody: method === "GET" ? "" : requestBody, httpStatus };
    let result;
    try {
      const child = await run("/usr/bin/python3", ["-c", interactiveDockerTerminal, "/bin/bash", work, JSON.stringify([command])]);
      assert.equal(child.stderr, ""); result = JSON.parse(child.stdout).results[0];
    } finally { active = undefined; }
    assert.equal(requests.length, before + 1, "exactly one native request: " + label);
    assert.equal(requests[before].exact, true, JSON.stringify(requests[before]));
    await writeFile(join(out, label + ".stdout"), result.output);
    outcomes.push({ label, status: result.status, outputBytes: Buffer.byteLength(result.output), outputSha256: sha(result.output), request: requests[before] });
    return result;
  }
  const sample = evidence[0], numeric = evidence[18];
  for (const method of ["GET", "POST"]) {
    assert.deepEqual(await invoke("off-" + method, method, sample.source), { output: sample.source, status: 0 });
  }
  await run(process.execPath, [cli, "on"]);
  let recalls = 0;
  for (const [label, method, row] of [["on-get", "GET", sample], ["on-post", "POST", sample], ["on-numeric", "POST", numeric]]) {
    const result = await invoke(label, method, row.source);
    assert.equal(result.status, 0);
    const id = /\[full output: hugr-lean recall ([a-f0-9]{32})\]\n$/.exec(result.output)?.[1];
    assert.ok(id, label + " did not use installed GraphQL reduction");
    const expected = row.expected + "# original " + Buffer.byteLength(row.source) + " bytes SHA-256 " + sha(row.source) +
      "\n[full output: hugr-lean recall " + id + "]\n";
    assert.equal(result.output, expected); assert.ok(Buffer.byteLength(expected) < Buffer.byteLength(row.source));
    const recalled = await run(process.execPath, [cli, "recall", id]);
    assert.equal(recalled.stderr, ""); assert.equal(recalled.stdout, row.source); recalls++;
    await writeFile(join(out, label + ".recall"), recalled.stdout);
  }
  for (const [label, source] of [["graphql-error", JSON.stringify({ errors: [{ message: "resolver failure stays original", path: ["__schema"] }] })],
    ["partial", JSON.stringify({ data: { __schema: { queryType: { name: "Query", kind: "OBJECT" } } } })]]) {
    assert.deepEqual(await invoke(label, "POST", source), { output: source, status: 0 });
  }
  assert.deepEqual(await invoke("pipe", "POST", sample.source, { suffix: " | cat" }), { output: sample.source, status: 0 });
  assert.deepEqual(await invoke("redirect", "POST", sample.source, { suffix: " > redirected.json" }), { output: "", status: 0 });
  assert.equal(await readFile(join(work, "redirected.json"), "utf8"), sample.source);
  assert.deepEqual(await invoke("extra-header", "POST", sample.source, { extra: " --header 'X-Control: original'" }), { output: sample.source, status: 0 });
  assert.deepEqual(await invoke("duplicate-query", "POST", sample.source,
    { requestBody: '{"query":"other","query":' + JSON.stringify(query) + "}" }), { output: sample.source, status: 0 });
  const failed = await invoke("http-failure", "POST", sample.source, { httpStatus: 503 });
  assert.equal(failed.status, 22); assert.match(failed.output, /curl: \(22\)/); assert.ok(!failed.output.includes("hugr-lean recall"));
  await run(process.execPath, [cli, "off"]);
  assert.deepEqual(await invoke("disabled-post", "POST", sample.source), { output: sample.source, status: 0 });
  const beforeFiles = files.slice(); files.length = 0;
  await inventory(pkg); files.sort((a, b) => a.path.localeCompare(b.path));
  assert.deepEqual(files, beforeFiles, "the installed runtime must remain unmodified throughout the proof");
  const report = { schema: "hugr-lean/graphql-package/1", candidate: process.env.GITHUB_SHA ?? null,
    packageSha256: packageSha, installedFiles: files.length, installedInventorySha256: sha(JSON.stringify(files)),
    runtimeOverlays: 0, parity, native: { requests: requests.length, verifiedRecalls: recalls, outcomes },
    node: process.version, platform: process.platform, scope: "Linux Bash foreground; exact canonical GET and literal POST; normal npm pack/install", status: "PASS" };
  await writeFile(join(out, "report.json"), JSON.stringify(report, null, 2) + "\n");
  console.log(JSON.stringify({ status: report.status, packageSha256: packageSha, parity, requests: requests.length, recalls }));
} catch (error) {
  await writeFile(join(out, "failure.json"), JSON.stringify({ status: "FAIL", error: String(error.stack ?? error), packageSha256: packageSha, outcomes, requests }, null, 2) + "\n");
  throw error;
} finally {
  if (server) { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); }
  await rm(temporary, { recursive: true, force: true });
}
