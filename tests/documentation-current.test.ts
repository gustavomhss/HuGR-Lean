import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { test, type TestContext } from "node:test";

type Report = { documents: number; links: number };
const { checkDocumentation }: {
  checkDocumentation: (root: string, inventory?: string[], active?: string[]) => Report;
} = await import(new URL("../scripts/check-documentation.mjs", import.meta.url).href);
const root = fileURLToPath(new URL("../", import.meta.url));

test("current documentation links and headings remain valid in the normal root suite", () => {
  const report = checkDocumentation(root);
  assert.ok(report.documents >= 49);
  assert.ok(report.links > 0);
});
function fixture(t: TestContext, files: Record<string, string>) {
  const dir = mkdtempSync(join(tmpdir(), "lean-docs-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const [name, body] of Object.entries(files)) {
    const file = join(dir, name);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, body);
  }
  return { dir, inventory: Object.keys(files) };
}
test("document guard checks local paths, directories, current-branch URLs and duplicate headings", t => {
  const { dir, inventory } = fixture(t, {
    "README.md": "[guide](docs/guide.md#repeat-1)\n[dir](docs/)\n[self](#home)\n# Home\n"
      + "[current](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/guide.md#repeat)\n"
      + "[external](https://example.invalid/not-fetched)\n"
      + "~~~text\n[example](missing.md)\n~~~\n",
    "docs/guide.md": "# Repeat\n## Repeat\n",
  });
  assert.deepEqual(checkDocumentation(dir, inventory, ["README.md"]), { documents: 1, links: 4 });
});
test("document guard rejects broken or untracked targets, anchors and missing current documents", t => {
  const { dir, inventory } = fixture(t, {
    "README.md": "[missing](absent.md)\n[heading](docs/guide.md#not-here)\n[untracked](draft.md)\n",
    "docs/guide.md": "# Present\n",
    "draft.md": "# Draft\n",
  });
  const tracked = inventory.filter(p => p !== "draft.md");
  assert.throws(() => checkDocumentation(dir, tracked, ["README.md", "docs/required.md"]), e => {
    assert.match(String(e), /missing tracked link target absent\.md/);
    assert.match(String(e), /missing heading docs\/guide\.md#not-here/);
    assert.match(String(e), /missing tracked link target draft\.md/);
    assert.match(String(e), /Missing current document: docs\/required\.md/);
    return true;
  });
});
test("native process contract is discoverable from the public, contributor and operational entrypoints", () => {
  for (const name of ["README.md", "AGENTS.md", "CONTRIBUTING.md", "src/cli/MANUAL.md", "skills/hugr-lean/SKILL.md", "docs/FEATURES.md", "docs/ARCHITECTURE.md"]) {
    const body = readFileSync(join(root, name), "utf8");
    assert.match(body, /\]\([^)]*NATIVE-PROCESS-CONTRACT\.md\)/, name);
  }
});

test("document guard rejects unclosed fenced examples", t => {
  const { dir, inventory } = fixture(t, { "README.md": "# Home\n~~~text\nnot closed\n" });
  assert.throws(() => checkDocumentation(dir, inventory, ["README.md"]), /unclosed Markdown fence/);
});

test("agent usage skill is discoverable and separates the execution and recovery routes", () => {
  const skill = readFileSync(join(root, "skills/hugr-lean/SKILL.md"), "utf8");
  const extension = readFileSync(join(root, "docs/EXTENSIONS.md"), "utf8");
  assert.match(extension, /\]\(\.\.\/skills\/hugr-lean\/SKILL\.md\)/);
  assert.match(skill, /^---\nname: hugr-lean\ndescription: [^\n]+\n---\n/);
  for (const marker of [
    "hugr-lean --version", "hugr-lean status", "hugr-lean filter",
    "hugr-lean/core", "lean_recall", "hugr-lean recover kubectl-pods-json-v2",
    "not ordinary JSON", "does not register it",
  ]) assert.ok(skill.includes(marker), "missing operational boundary: " + marker);
});

test("public benchmark table uses original units, evidence counts and consistent arithmetic", () => {
  const read = (path: string) => readFileSync(join(root, path), "utf8");
  const index = read("docs/benchmark/EXTENSION-RESULTS.md");
  const number = (text: string) => Number(text.replaceAll(",", ""));
  const reduction = (a: number, b: number, decimals: number) => (100 * (1 - b / a)).toFixed(decimals);
  const rows = index.split("\n").filter(line => line.startsWith("|")).map(line => line.slice(1,-1).split("|").map(cell => cell.trim()));
  const get = (name: string) => {
    const matches = rows.filter(row => row[0] === name);
    assert.equal(matches.length, 1, "ambiguous measurement row: " + name);
    const row = matches[0];
    assert.ok(row && row.length === 4);
    const [label, native, compact, percentage] = row;
    assert.ok(label && native && compact && percentage);
    return [label, native, compact, percentage] as const;
  };
  const dockerRoot = "fixtures/profiles/docker-ps/";
  const receipt = JSON.parse(read(dockerRoot + "receipt.json"));
  for (const name of ["ps","ps-a","ps-all"]) {
    const item = receipt.cases.find((entry: { name: string }) => entry.name === name);
    assert.ok(item);
    const original = readFileSync(join(root, dockerRoot, item.stdout));
    const expected = readFileSync(join(root, dockerRoot, name + ".expected.txt"));
    const row = get(item.command.join(" "));
    assert.equal(createHash("sha256").update(original).digest("hex"), item.boundary.sha256);
    assert.equal(original.length, item.boundary.bytes);
    assert.deepEqual([number(row[1]), number(row[2]), row[3]], [original.length, expected.length, reduction(original.length, expected.length, 2) + "%"]);
  }
  const turbo = read("docs/benchmark/turbo-warnings.md").match(/\| UTF-8 bytes \| ([\d,]+) \| ([\d,]+) \|/);
  assert.ok(turbo);
  const [, turboNative, turboCompact] = turbo;
  assert.ok(turboNative && turboCompact);
  const [a,b] = [number(turboNative),number(turboCompact)] as const;
  assert.ok(index.includes(`Native ${turbo[1]} → Lean ${turbo[2]} bytes (${reduction(a,b,2)}%)`));
  const httpNames = ["GitHub repositories","GitHub issues","World Bank population","Pokémon","World Bank countries","npm registry","Codeberg projects (holdout)","GitLab projects (holdout)"];
  const http = httpNames.map(name => get(name));
  for (const row of http) assert.equal(row[3], reduction(number(row[1]),number(row[2]),2)+"%");
  const native = http.slice(0,6).reduce((n,row)=>n+number(row[1]),0);
  const compact = http.slice(0,6).reduce((n,row)=>n+number(row[2]),0);
  assert.equal(native,67281); assert.equal(compact,16381);
  assert.ok(index.includes("Original six: 67,281 native → 16,381 revised Lean tokens ("+reduction(native,compact,2)+"%)."));
  assert.ok(index.includes(reduction(25357,compact,2)+"% relative to that baseline"));
  const k = JSON.parse(read("docs/benchmark/kubectl-pods-json-v2-k3-r2-summary-2026-12-07.json"));
  for (const client of ["v1.32.2","v1.37.0"]) for (const name of ["cart","dispatch"]) {
    const capture = k.captures[client][name], row = get(client.slice(1)+" "+name);
    assert.deepEqual([number(row[1]),number(row[2]),row[3]], [capture.nativeTokens,capture.candidateTokens,reduction(capture.nativeTokens,capture.candidateTokens,4)+"%"]);
  }
  assert.equal(k.K3,"NOT_PASSED");
  assert.ok(index.includes("**NOT_PASSED**"));
  assert.equal(k.summaries.cart.candidate.correct+k.summaries.dispatch.candidate.correct,10);
  assert.equal(k.summaries.cart.native.correct+k.summaries.dispatch.native.correct,10);
  assert.equal(k.summaries.cart.warnings.correct+k.summaries.dispatch.warnings.correct,10);
});


test("delivery documentation distinguishes installed registry version from qualified source and archived evidence", () => {
  const read = (path: string) => readFileSync(join(root, path), "utf8");
  const readme = read("README.md"), extensions = read("docs/EXTENSIONS.md"), skill = read("skills/hugr-lean/SKILL.md");
  assert.ok(readme.includes("latest published registry version"));
  assert.ok(readme.includes("hugr-lean --version"));
  assert.match(extensions, /npm install -g hugr-lean\nhugr-lean --version\nhugr-lean on/u);
  assert.match(extensions, /only after its publication/u);
  assert.match(skill, /only after that version is published/u);
  const distribution = read("docs/DISTRIBUTION.md");
  assert.ok(distribution.includes("d3dfee8d759b3e6a6245184bf8577ed6783a3f38"));
  assert.ok(distribution.includes("a056a3d78e617010d49b20ff663d07929a23f13d"));
  assert.ok(distribution.includes("da2c5843f932389f8a3471f74352449671371ec0142c97859e6ac9c8cee8f456"));
  assert.ok(distribution.includes("Later source or documentation changes do not inherit"));
});

test("README offers a standalone trial before disclosing and enabling shell changes", () => {
  const readme = readFileSync(join(root, "README.md"), "utf8");
  const trial = readme.split("## Try Lean\n")[1]?.split("\n## Install\n")[0];
  assert.ok(trial && readme.indexOf("## Try Lean\n") < readme.indexOf("## Install\n"));
  const first = trial.split("```sh\n")[1]?.split("\n```")[0];
  assert.ok(first);
  assert.match(first, /i<=6/);
  assert.match(first, /cmp fail\.log fail\.out && echo 'Failure unchanged'/);
  assert.equal(first.match(/--test-reporter=tap/g)?.length, 2);
  assert.match(trial, /Since Node 23/);
  const spec = trial.split("```sh\n")[2]?.split("\n```")[0];
  assert.ok(spec && spec.includes("cmp fail.log fail.out"));
  const { version } = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  for (const demo of [first, spec]) {
    assert.ok(demo.includes(`npx --yes hugr-lean@${version} "$@"`));
    assert.ok(demo.includes("lean filter --receipt") && demo.includes('2> "$run.json"'));
    assert.ok(demo.includes("require('./pass.json').id"));
    assert.ok(demo.includes(`lean recall "$id" --test 'checkout 3' --context 0`));
    assert.ok(demo.includes('lean recall "$id" > recovered.log') && demo.includes("cmp pass.log recovered.log"));
    assert.doesNotMatch(demo, /grep .*pass\.log|raw list/);
  }
  assert.ok(spec.includes("node --test demo.cjs") && !spec.includes("--test-reporter=tap"));
  assert.ok(trial.indexOf(first) < trial.indexOf("<details>"));
  assert.match(trial, /example\.txt:\n1:lean-demo alpha\n2:lean-demo beta/);
  assert.doesNotMatch(trial, /npm install -g|hugr-lean on/);
  const setup = readme.split("### Enable Lean\n")[1]?.split("```sh")[0];
  assert.ok(setup);
  for (const term of ["startup files", "plaintext", "hugr-lean off", "saved data", "#uninstall", "#local-recovery-store"]) {
    assert.ok(setup.includes(term), term);
  }
});

test("MCP Registry metadata selects the exact local npm CLI and its mcp subcommand", () => {
  const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  const server = JSON.parse(readFileSync(join(root, "server.json"), "utf8"));
  assert.equal(pkg.mcpName, "io.github.gustavomhss/hugr-lean");
  assert.equal(server.name, pkg.mcpName);
  assert.equal(server.version, pkg.version);
  assert.equal(server.repository.url, "https://github.com/gustavomhss/HuGR-Lean");
  assert.equal(server.remotes, undefined);
  assert.deepEqual(server.packages, [{
    registryType: "npm", identifier: pkg.name, version: pkg.version, runtimeHint: "npx",
    transport: { type: "stdio" }, packageArguments: [{ type: "positional", value: "mcp" }],
  }]);
});

test("MCP setup pins this package and names the local access boundary", () => {
  const readme = readFileSync(join(root, "README.md"), "utf8");
  const { version } = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  const section = readme.split("## MCP recall\n")[1]?.split("\n## ")[0];
  assert.ok(section);
  const config = JSON.parse(section.split("```json\n")[1]!.split("\n```")[0]!);
  assert.deepEqual(config.mcpServers, { lean: { command: "npx", args: ["--yes", "hugr-lean@" + version, "mcp"] } });
  for (const term of ["lean_recall", "trusted local MCP client", "across projects", "Complete original", "next"]) {
    assert.ok(section.includes(term), term);
  }
  assert.doesNotMatch(section, /source build only|optional MCP/i);
});

test("agent check describes the conservative OpenCode default consistently", () => {
  const readme = readFileSync(join(root, "README.md"), "utf8");
  const check = readme.split("## Tool output benchmarks")[0]?.split("## Two-minute agent check").at(-1);
  assert.ok(check);
  assert.match(check, /optional OpenCode adapter defaults to\s+`lossless` in 0\.15\.0 and keeps failed commands intact/);
  assert.match(check, /Explicit `summarize`\s+mode can shorten captured failures/);
  assert.doesNotMatch(readme, /shorten\s+failures in its default mode/);
});

test("npm quickstart follows the registry and explains direct search passthrough", () => {
  const readme = readFileSync(join(root, "README.md"), "utf8");
  const install = readme.split("## Install\n")[1]?.split("\n## ")[0];
  assert.ok(install);
  assert.match(install, /npm install -g hugr-lean\nhugr-lean --version\nhugr-lean on/);
  assert.match(install, /docs\/DISTRIBUTION\.md/);
  // A packaged README cannot be updated when the next version goes live.
  assert.doesNotMatch(install, /hugr-lean@\d|(?:\bv|version )\d+\.\d+\.\d+|not yet published|proposed \d|last verified publication/i);
  assert.match(install, /NODE_OPTIONS/);
  assert.match(install, /RIPGREP_CONFIG_PATH/);
});

test("README leads with summary and recall, then backs token savings with full tool outputs", () => {
  const readme = readFileSync(join(root, "README.md"), "utf8");
  const evidence = readme.split("## Tool output benchmarks\n")[1]?.split("\n## ")[0];
  assert.ok(evidence);
  const rows = evidence.split("\n").filter(line => line.startsWith("| ") && line.endsWith("% |"));
  const rates = rows.map(line => {
    const [label, version, before, after, pct] = line.split("|").slice(1, 6).map(cell => cell.trim());
    assert.ok(label && version && before && after && pct);
    if (label.includes("HTTP JSON")) assert.match(version, /^0\.7\.0 dev .*#191/);
    else if (label.includes("Kubernetes Pods")) assert.match(version, /^0\.7\.0 dev .*a79d7560/);
    else assert.equal(version, "0.11.0", label);
    assert.doesNotMatch(label, /bytes/i);
    const rate = 100 * (1 - Number(after.replaceAll(",", "")) / Number(before.replaceAll(",", "")));
    assert.equal(pct, rate.toFixed(2) + "%", label);
    return rate;
  });
  const intro = readme.split("## Try Lean")[0];
  assert.ok(intro);
  const lead = intro.split("**90%+")[0]!;
  assert.match(lead, /summary/i);
  assert.match(lead, /original log intact/);
  assert.match(lead, /\[selective recall\]\(#inspect-a-saved-report\)/);
  assert.ok(lead.includes('hugr-lean recall "$id" --test "legacy bookmarks" --context 0'));
  assert.ok(lead.split("\n").includes('hugr-lean recall "$id"'), "show full recall alongside selective lookup");
  assert.match(intro, /Lean 0\.11\.0 replay of that\s+Node\.js report/);
  assert.match(evidence, /Lean 0\.11\.0 core replay.*lean-core-0\.11\.0\.json\)\s+preserved all 249 failed outputs in 856 cases/);
  assert.match(evidence, /separate control.*protocol\.md/);
  assert.match(evidence, /Workload \| Lean version \| Original tokens/);
  assert.equal(rows.length, 9);
  const node = rows.findIndex(row => row.startsWith("| Node.js"));
  const search = rows.findIndex(row => row.startsWith("| [ripgrep]"));
  const nodeRate = rates[node], searchRate = rates[search];
  assert.ok(nodeRate !== undefined && searchRate !== undefined);
  const cells = rows[node]?.split("|").map(cell => cell.trim());
  assert.ok(cells && cells[1]?.includes("62 passing tests"));
  assert.ok(nodeRate > 90 && intro.includes("**90%+ fewer tokens in this example.**"));
  assert.doesNotMatch(lead, /%/);
  assert.ok(intro.includes(`${cells[3]} tokens to ${cells[4]}`));
  assert.ok(intro.includes(nodeRate.toFixed(2) + "% fewer"));
  const [highlights, extra, study] = evidence.split("<details>");
  assert.ok(highlights && extra && study);
  assert.equal(highlights.split("\n").filter(line => line.endsWith("% |")).length, 5);
  for (const label of ["Node.js", "Docker replicas", "Go tests", "HTTP JSON", "Kubernetes Pods"]) {
    assert.ok(highlights.includes(label));
  }
  assert.ok(highlights.includes("· cart, kubectl"));
  assert.match(extra, /^\s*<summary>View all benchmarks<\/summary>/);
  assert.ok(extra.trimEnd().endsWith("</details>"));
  for (const label of ["GitHub Actions", "· dispatch, kubectl", "ripgrep", "Go test failure"]) {
    assert.ok(extra.includes(label));
    assert.ok(!highlights.includes(label));
  }
  assert.ok(extra.includes(searchRate.toFixed(2) + "%") && extra.includes("83 | 83 | 0.00%"));
  assert.ok(rates.includes(0), "include unchanged output");
  assert.match(intro, /measure tool output only/i);
  assert.match(evidence, /99\.84% result[^.]*managed Linux Bash/);
  assert.match(evidence, /Direct non-interactive `gh`[^.]*keep the full log/);
  assert.doesNotMatch(intro + highlights + extra, /41\.06%|18\.80%|7\.64%/);
  assert.match(study, /<summary>.*Supporting study.*<\/summary>/);
  assert.ok(study.includes("41.06% fewer") && study.includes("18.80%"));
  assert.ok(study.includes("8/8") && study.includes("4/8"));
  assert.ok(study.includes("docs/benchmark/agent-tasks/README.md") && study.includes("</details>"));
  assert.match(evidence, /50,772 to 9,911 bytes of output, an 80\.48% reduction/);
});

test("labeled task totals in both READMEs match all archived calls", () => {
  const folder = join(root, "docs/benchmark/agent-tasks");
  const records: Record<string, { usage: { total_tokens: number } }> =
    JSON.parse(readFileSync(join(folder, "receipts-8192-labeled.json"), "utf8"));
  const total = (arm: string) => Object.entries(records)
    .filter(([id]) => id.includes(`-${arm}-`))
    .reduce((sum, [, call]) => sum + call.usage.total_tokens, 0);
  const full = total("original");
  const lean = total("lean");
  const change = ((lean / full - 1) * 100).toFixed(2);
  assert.ok(lean > full);
  const readme = readFileSync(join(root, "README.md"), "utf8");
  const results = readFileSync(join(folder, "README.md"), "utf8");
  const pair = [full, lean].map(n => n.toLocaleString("en-US"));
  assert.ok(readme.includes(`full reports used ${pair[0]} tokens and Lean used ${pair[1]} (**${change}% more**)`));
  assert.ok(results.includes(`| All attempts | ${pair.join(" | ")} | -${change}% |`));
});

test("repository decision totals and request times include every call", () => {
  const folder = join(root, "docs/benchmark/agent-tasks/repository");
  const records: Record<string, { requestMs: number; usage: { total_tokens: number } }> =
    JSON.parse(readFileSync(join(folder, "receipts.json"), "utf8"));
  const totals = ["original", "lean"].map(arm => {
    const calls = Object.entries(records).filter(([id]) => id.split("-")[2] === arm);
    return [calls.length, calls.reduce((n, [, r]) => n + r.usage.total_tokens, 0),
      calls.reduce((n, [, r]) => n + r.requestMs, 0)];
  });
  assert.deepEqual(totals, [[12, 13111, 24829], [14, 13005, 34419]]);
  const study = readFileSync(join(folder, "README.md"), "utf8");
  const readme = readFileSync(join(root, "README.md"), "utf8");
  assert.ok(study.includes("13,111 | 13,005 | −0.81% | 12 / 14 | 0 / 2 | 24,829 / 34,419"));
  assert.ok(readme.includes("13,111 to 13,005 tokens") && readme.includes("24.829 to 34.419 seconds"));
});

test("README support table states the native Kubernetes prerequisites and fallback", () => {
  const readme = readFileSync(join(root, "README.md"), "utf8");
  const support = readme.split("## Where it works\n")[1]?.split("\n## ")[0];
  const row = support?.split("\n").find(line => line.startsWith("| Kubernetes "));
  assert.ok(row, "missing Kubernetes entry in the support table");
  assert.match(row, /Linux only/i);
  assert.match(row, /C compiler.*\/usr\/bin\/cc/i);
  assert.match(row, /original output/i);
});

test("uninstall instructions cover every startup block recognized by global activation", () => {
  const manual = readFileSync(join(root, "src/cli/MANUAL.md"), "utf8");
  const uninstall = manual.split("### Uninstall\n")[1]?.split("\n### ")[0];
  assert.ok(uninstall);
  const activation = readFileSync(join(root, "src/cli/global.ts"), "utf8");
  const markers = [...activation.matchAll(/# >>> (hugr-lean [^>\n]+) >>>/gu)].map(match => match[1]);
  assert.ok(markers.length > 0);
  const documented = [...uninstall.matchAll(/^- `(hugr-lean [^`\n]+)`/gmu)].map(match => match[1]);
  assert.deepEqual(documented.sort(), markers.sort());
  assert.match(uninstall, /`hugr-lean preserving SHELL`.*Linux only/u);
});

test("0.15.0 task tables include every Nemotron call and show accuracy alongside totals", () => {
  const dir = join(root, "docs/benchmark/agent-tasks/selective");
  const guide = readFileSync(join(root, "README.md"), "utf8");
  const results = readFileSync(join(dir, "README.md"), "utf8").split("## Decisions correct")[0]!;
  const ids = new Set<string>();
  type Call = { id: string; provider: string; model: string; usage: { cost: number; total_tokens: number } };
  for (const [key, name] of Object.entries({ repository: "Repository", generated: "Generated CI", named: "Known name" })) {
    const { calls }: { calls: Record<string, Call> } = JSON.parse(readFileSync(join(dir, key + ".json"), "utf8"));
    const cells = [name];
    for (const [arm, label] of Object.entries({ original: "Full", lean: "Summary", selective: "Queries" })) {
      const group = Object.entries(calls).filter(([id]) => id.includes("-" + arm + "-"));
      assert.equal(group.filter(([id]) => id.endsWith("-0")).length, 8);
      let total = 0;
      for (const [, call] of group) {
        assert.ok(call.id && !ids.has(call.id));
        ids.add(call.id);
        assert.equal(call.provider, "Nvidia");
        assert.equal(call.model, "nvidia/nemotron-3-ultra-550b-a55b:free");
        assert.equal(call.usage.cost, 0);
        total += call.usage.total_tokens;
      }
      const row = results.split("\n").find(line => line.startsWith(`| ${name} | ${label} |`));
      assert.ok(row);
      const fields = row.split("|").map(s => s.trim());
      assert.match(fields[3]!, /^[0-8]\/8$/);
      assert.equal(fields[6], total.toLocaleString("en-US"));
      assert.equal(fields[7], String(group.length));
      cells.push(`${fields[6]} (${fields[3]})`);
    }
    assert.ok(guide.includes("| " + cells.join(" | ") + " |"));
  }
});
