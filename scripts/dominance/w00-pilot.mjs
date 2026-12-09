// W00 native-volume pilot only. No product code, provider calls or source repo execution.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { TextDecoder } from "node:util";

const [sourcesArg, outputArg, dependencyArg] = process.argv.slice(2);
if (!sourcesArg || !outputArg || !dependencyArg) {
  throw new Error("Usage: node w00-pilot.mjs <sources> <output> <tokenizer-prefix>");
}
const sources = resolve(sourcesArg);
const output = resolve(outputArg);
const require = createRequire(join(resolve(dependencyArg), "package.json"));
const { get_encoding } = require("@dqbd/tiktoken");
const encoding = get_encoding("o200k_base");
const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
const repos = [
  { id: "hugr-lean", repo: "gustavomhss/HuGR-Lean", sha: "624da70d48e601b9e602790db987ecf7e57284d3" },
  { id: "ripgrep", repo: "BurntSushi/ripgrep", sha: "3e85c6c148fdce38a99ceeb9d2780dc7b03b4a4f" },
  { id: "flask", repo: "pallets/flask", sha: "49943b5a94413a530761350f04e896f76e8d620e" },
  { id: "vite", repo: "vitejs/vite", sha: "e6dcf986d63006cf31fdaa3dc31fdfa4237f11b6" },
];
const cases = [
  ["status-human", "git status", ["status"]],
  ["status-porcelain", "git status", ["status", "--porcelain=v1"]],
  ["diff-empty", "git diff", ["diff", "--no-ext-diff", "--no-textconv"]],
  ["diff-1", "git diff", ["diff", "--no-ext-diff", "--no-textconv", "HEAD~1", "HEAD"]],
  ["diff-10", "git diff", ["diff", "--no-ext-diff", "--no-textconv", "HEAD~10", "HEAD"]],
  ["diff-stat-10", "git diff", ["diff", "--stat", "--no-ext-diff", "--no-textconv", "HEAD~10", "HEAD"]],
  ["log-50", "git log", ["log", "-n", "50"]],
  ["log-stat-25", "git log", ["log", "--stat", "-n", "25"]],
  ["show-patch", "git show patch", ["show", "--no-ext-diff", "--no-textconv", "HEAD"]],
  ["show-metadata", "git show metadata", ["show", "--no-patch", "--format=fuller", "HEAD"]],
  ["ls-files", "git ls-files", ["ls-files"]],
  ["ls-tree", "git ls-tree", ["ls-tree", "-r", "HEAD"]],
  ["grep-todo", "git grep", ["grep", "-n", "-I", "-e", "TODO", "--"]],
  ["grep-test", "git grep", ["grep", "-n", "-I", "-e", "test", "--"]],
  ["shortlog-50", "git shortlog", ["shortlog", "-sn", "HEAD~50..HEAD"]],
];
const gitPrefix = [
  "--no-pager", "-c", "color.ui=false", "-c", "core.quotepath=true",
  "-c", "core.hooksPath=/dev/null", "-c", "core.fsmonitor=false",
];
const env = {
  PATH: process.env.PATH,
  HOME: process.env.HOME,
  LANG: "C", LC_ALL: "C", TZ: "UTC", GIT_CONFIG_NOSYSTEM: "1",
  GIT_CONFIG_GLOBAL: "/dev/null", GIT_OPTIONAL_LOCKS: "0", GIT_TERMINAL_PROMPT: "0",
};
function run(cwd, argv) {
  return spawnSync("git", [...gitPrefix, ...argv], {
    cwd, env, maxBuffer: 64 * 1024 * 1024, timeout: 60_000,
    stdio: ["ignore", "pipe", "pipe"],
  });
}
function meta(cwd, argv) {
  const r = run(cwd, argv);
  if (r.error || r.status !== 0) throw new Error("Metadata command failed: " + argv.join(" "));
  return decoder.decode(r.stdout).trim();
}
function metrics(buffer) {
  if (!Buffer.isBuffer(buffer)) return null;
  const sha256 = createHash("sha256").update(buffer).digest("hex");
  try {
    const text = decoder.decode(buffer);
    if (!Buffer.from(text, "utf8").equals(buffer)) throw new Error("non-exact UTF-8");
    // Explicitly tokenize literal special-token spellings as ordinary text.
    return { bytes: buffer.length, sha256, tokens: encoding.encode(text, [], []).length };
  } catch {
    return { bytes: buffer.length, sha256, tokens: null };
  }
}
const results = [];
const repositoryFacts = [];
let failures = 0;
try {
  mkdirSync(output, { recursive: true });
  for (const repo of repos) {
    const cwd = join(sources, repo.id);
    let facts;
    try {
      const actual = meta(cwd, ["rev-parse", "HEAD"]);
      if (actual !== repo.sha) throw new Error("source pin mismatch: " + repo.id);
      facts = {
        ...repo, actual, git: meta(cwd, ["--version"]),
        shallow: meta(cwd, ["rev-parse", "--is-shallow-repository"]) === "true",
        visibleCommits: Number(meta(cwd, ["rev-list", "--count", "HEAD"])),
        detached: meta(cwd, ["rev-parse", "--abbrev-ref", "HEAD"]) === "HEAD",
        clean: meta(cwd, ["status", "--porcelain=v1"]) === "",
      };
      if (!facts.clean || !facts.detached) throw new Error("checkout is not clean and detached");
      repositoryFacts.push(facts);
    } catch (error) {
      failures++;
      repositoryFacts.push({ ...repo, error: String(error) });
      for (const [id, operation, argv] of cases) {
        results.push({ repository: repo.id, id, operation, argv: [...gitPrefix, ...argv],
          state: "NOT_RUN_SOURCE_GATE", stdout: null, stderr: null });
      }
      continue;
    }
    for (const [id, operation, argv] of cases) {
      const start = process.hrtime.bigint();
      const r = run(cwd, argv);
      const elapsedMs = Number(process.hrtime.bigint() - start) / 1e6;
      const stdout = metrics(r.stdout);
      const stderr = metrics(r.stderr);
      const complete = !r.error && r.signal === null && Number.isInteger(r.status)
        && stdout?.tokens != null && stderr?.tokens != null;
      const expectedExit = r.status === 0 || (operation === "git grep" && r.status === 1);
      const state = complete ? (expectedExit ? "CAPTURED" : "CAPTURED_UNEXPECTED_EXIT") : "CAPTURE_ERROR";
      if (state !== "CAPTURED") failures++;
      results.push({
        repository: repo.id, id, operation, argv: [...gitPrefix, ...argv], state,
        exit: r.status, signal: r.signal, errorCode: r.error?.code ?? null,
        stdout, stderr, elapsedMs,
      });
    }
  }
  const aggregates = new Map();
  for (const result of results) {
    const row = aggregates.get(result.operation) ?? { operation: result.operation, planned: 0,
      captured: 0, stdoutTokens: 0, stderrTokens: 0, failedOrMissing: 0 };
    row.planned++;
    if (result.state === "CAPTURED") {
      row.captured++;
      row.stdoutTokens += result.stdout.tokens;
      row.stderrTokens += result.stderr.tokens;
    } else {
      row.failedOrMissing++;
    }
    aggregates.set(result.operation, row);
  }
  const summary = [...aggregates.values()].sort((a, b) =>
    b.stdoutTokens + b.stderrTokens - a.stdoutTokens - a.stderrTokens);
  const report = {
    schema: "hugr-lean/dominance/native-volume-pilot/1",
    scope: "fixed, deliberately sampled native Git observations; not real-session weights, compression, or matched competitor evidence",
    tokenizer: "@dqbd/tiktoken@1.0.22/o200k_base",
    node: process.version, platform: process.platform, arch: process.arch,
    candidate: process.env.GITHUB_SHA ?? null,
    planned: repos.length * cases.length, recorded: results.length, failures,
    repositories: repositoryFacts, aggregates: summary, results,
  };
  writeFileSync(join(output, "w00-native-volume.json"), JSON.stringify(report, null, 2) + "\n");
  const lines = [
    "# W00 native output volume pilot", "",
    "Not a compression benchmark or real-session frequency estimate.", "",
    "Planned: " + report.planned + "; recorded: " + report.recorded + "; failed/missing: " + failures, "",
    "| Operation | Captured / planned | stdout tokens | stderr tokens |",
    "| --- | ---: | ---: | ---: |",
    ...summary.map(x => "| " + x.operation + " | " + x.captured + "/" + x.planned + " | "
      + x.stdoutTokens + " | " + x.stderrTokens + " |"),
  ];
  const markdown = lines.join("\n") + "\n";
  writeFileSync(join(output, "w00-native-volume.md"), markdown);
  if (process.env.GITHUB_STEP_SUMMARY) {
    // This step owns its summary; no raw captured text enters workflow logs.
    writeFileSync(process.env.GITHUB_STEP_SUMMARY, markdown, { flag: "a" });
  }
  if (results.length !== report.planned || failures !== 0) process.exitCode = 1;
} finally {
  encoding.free();
}
