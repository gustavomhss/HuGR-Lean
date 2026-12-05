import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { expandJsonReferences, jsonLexemes } from "../tests/json-reference-proof.ts";
import { runDockerTerminal } from "../tests/docker-terminal-helper.ts";

const cases = [
  ["github-repos", "https://api.github.com/orgs/denoland/repos?per_page=20"],
  ["github-issues", "https://api.github.com/repos/denoland/deno/issues?state=closed&per_page=15"],
  ["world-bank", "https://api.worldbank.org/v2/country/BRA/indicator/SP.POP.TOTL?format=json&date=1990:2020"],
  ["pokemon", "https://pokeapi.co/api/v2/pokemon?limit=50"],
  ["world-bank-countries", "https://api.worldbank.org/v2/country?format=json&per_page=50"],
  ["npm-registry", "https://registry.npmjs.org/typescript/5.9.3"],
];
// Run after npm ci and npm run build. Install these benchmark-only dependencies into a scratch directory.
// npm install --prefix "$bench_deps" --no-save @toon-format/toon@4.4.0 @dqbd/tiktoken@1.0.22
// node --import tsx scripts/http-json-benchmark.mjs "$bench_deps"
const [dependencies] = process.argv.slice(2);
assert.ok(dependencies, "Pass the scratch directory containing the benchmark dependencies");
const resolveBenchmark = createRequire(join(resolve(dependencies), "package.json"));
const { encode, decode } = resolveBenchmark("@toon-format/toon");
const { get_encoding } = resolveBenchmark("@dqbd/tiktoken");
const work = mkdtempSync(join(resolve(dependencies), "run-"));
const lean = fileURLToPath(new URL("../dist/cli/index.js", import.meta.url));
console.log("Evidence directory " + work);
const home = join(work, "home");
const env = { ...process.env, HOME: home, XDG_CONFIG_HOME: join(work, "config"), SHELL: "/bin/bash", TERM: "dumb" };
delete env.BASH_ENV;
delete env.ENV;
mkdirSync(home, { recursive: true });
writeFileSync(join(home, ".bash_profile"), "unset PROMPT_COMMAND\nset +o emacs\nset +o vi\nstty -echo\nPS1=$'\\036LEAN_PROMPT ''$?'$'\\037'\n");
const cli = (command) => execFileSync(process.execPath, [lean, command], { cwd: work, env }).toString().trim();
const terminal = (commands) => runDockerTerminal("/bin/bash", work, env, commands)
  .map(({ output, status }) => ({ output: output.replaceAll("\r\n", "\n"), status }));
const failureCommand = "curl -q -fsS 'https://registry.npmjs.org/typescript/0.0.0-nonexistent-lean-prototype'";
const [nativeFailure] = terminal([failureCommand]);
assert.notEqual(nativeFailure.status, 0);
assert.match(nativeFailure.output, /curl: .*404/u);
const nativeCommands = cases.map(([name, url]) => "curl -q -fsS '" + url + "' > " + name + "-native.json");
assert.ok(terminal(nativeCommands).every(({ output, status }) => output === "" && status === 0));
assert.equal(cli("on"), "on");
const [route] = terminal(["command -v curl"]);
assert.equal(route.output.trim(), join(work, "config/hugr-lean/global/bin/curl"));
const encoding = get_encoding("o200k_base");
const measure = (output) => ({ bytes: Buffer.byteLength(output), tokens: encoding.encode(output, [], []).length });
const sha = (s) => createHash("sha256").update(s).digest("hex");
const results = [];
for (const [name, url] of cases) {
  const command = "curl -q -fsS '" + url + "'";
  const file = name + "-live.json";
  const pipeFile = name + "-pipe.json";
  const [visible, pipe, redirected] = terminal([command, command + " | cat > " + pipeFile, command + " > " + file]);
  const rawBytes = readFileSync(join(work, file));
  const raw = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(rawBytes);
  const baseline = readFileSync(join(work, name + "-native.json"));
  assert.deepEqual([visible.status, pipe.status, redirected.status], [0, 0, 0], name);
  assert.equal(redirected.output, "");
  assert.equal(pipe.output, "");
  assert.equal(sha(readFileSync(join(work, pipeFile))), sha(rawBytes), name + " active pipe differs from active redirection");
  assert.equal(sha(rawBytes), sha(baseline), name + " live bytes differ from native (pre-activation) snapshot");

  const acted = visible.output.startsWith("Lean JSON |");
  const reconstructed = acted ? expandJsonReferences(visible.output) : visible.output;
  assert.equal(sha(jsonLexemes(reconstructed)), sha(jsonLexemes(raw)), name + " lexical round trip");
  const jq = execFileSync("jq", ["-c", "."], { input: raw }).toString();
  const value = JSON.parse(raw);
  const toon = encode(value) + "\n";
  assert.deepEqual(decode(toon), value, name + " TOON data-model round trip");
  assert.deepEqual(JSON.parse(jq), value, name + " jq data-model round trip");
  writeFileSync(join(work, name + "-lean.txt"), visible.output);
  const result = { name, url, sha256: sha(rawBytes), acted, raw: measure(raw), jq: measure(jq), toon: measure(toon), lean: measure(visible.output),
    lexicalRoundtrip: true, activePipeAndFileExact: true, jqLexemesEqual: jsonLexemes(jq) === jsonLexemes(raw) };
  results.push(result);
  console.log(JSON.stringify(result));
}
const [failure] = terminal([failureCommand]);
assert.deepEqual(failure, nativeFailure);
assert.equal(cli("off"), "off");
const [disabled] = terminal(["curl -q -fsS '" + cases[0][1] + "' > disabled.json"]);
assert.deepEqual(disabled, { output: "", status: 0 });
assert.equal(sha(readFileSync(join(work, "disabled.json"))), results[0].sha256);
const receipt = join(work, "results.json");
writeFileSync(receipt, JSON.stringify({ results, failure, leanOffRestoresBytes: true, encoding: "o200k_base" }, null, 2) + "\n");
console.log("Receipt " + receipt);
encoding.free();
