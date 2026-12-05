import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtemp, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test, type TestContext } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { RawStore } from "../src/raw/index.js";

const root = fileURLToPath(new URL("..", import.meta.url));
let build: string, cli: string;
const original = "\ufeff" + ["linux", "windows"].map(job => Array.from({ length: 80 }, (_, i) =>
  `${job}\tUNKNOWN STEP\t2026-12-05T12:00:00.000Z ${i === 75 && job === "windows" ? "##[error] exact café 😀\t\x1b[31mfailure\x1b[0m" : "unchanged original payload ".repeat(6)}\r\n`
).join("")).join("");

before(async () => {
  build = await mkdtemp(join(tmpdir(), "lean-gh-recovery-build-"));
  await writeFile(join(build, "package.json"), '{"type":"module"}');
  execFileSync(process.execPath, [join(root, "node_modules/typescript/bin/tsc"), "-p", "tsconfig.build.json", "--outDir", build], { cwd: root });
  cli = join(build, "cli/index.js");
});
after(async () => { if (build) await rm(build, { recursive: true, force: true }); });

async function sandbox(t: TestContext) {
  const home = await mkdtemp(join(tmpdir(), "lean-gh-recovery-"));
  t.after(() => rm(home, { recursive: true, force: true }));
  const env = { ...process.env, HOME: home, USERPROFILE: home };
  const run = (args: string[]) => spawnSync(process.execPath, [cli, ...args], { env, timeout: 15_000 });
  return { home, env, run, ghDirectory: join(home, ".cache/hugr-lean/gh-actions"), legacyDirectory: join(home, ".cache/hugr-lean/raw") };
}

function exact(result: ReturnType<typeof spawnSync>, expected: string) {
  assert.equal(result.status, 0, result.stderr?.toString());
  assert.equal(result.stderr?.length, 0);
  assert.deepEqual(result.stdout, Buffer.from(expected));
}

function publish(env: NodeJS.ProcessEnv): { receipt: string; id: string } {
  const module = pathToFileURL(join(build, "cli/gh-actions.js")).href;
  const script = `import { readFileSync } from "node:fs";
    import { ghActionsTerminalReport } from ${JSON.stringify(module)};
    const view = await ghActionsTerminalReport(["run", "view", "123", "--log"]).reduce(readFileSync(0, "utf8"));
    if (!view) throw new Error("expected verified compact view");
    process.stdout.write(view);`;
  const view = execFileSync(process.execPath, ["--input-type=module", "-e", script], { env, input: original, timeout: 15_000 }).toString("utf8");
  const match = /\[full output: hugr-lean recall (gh-actions:([a-f0-9]{32}))\]/u.exec(view);
  assert.ok(match, "a gh receipt must identify its isolated recovery namespace");
  return { receipt: match[1]!, id: match[2]! };
}

test("published gh receipt survives default-namespace eviction and recalls the exact bytes", async t => {
  const { env, run, ghDirectory, legacyDirectory } = await sandbox(t);
  const { receipt, id } = publish(env);
  exact(run(["recall", receipt]), original);
  // The existing OpenCode writer opts into eviction in the legacy namespace.
  // A small budget forces two actual victims without allocating 64 MiB in this test.
  const summaries = new RawStore({ directory: legacyDirectory, maxBytes: 64 * 1024, evict: true });
  const first = await summaries.put("first summary original ".padEnd(16 * 1024, "a"));
  const second = await summaries.put("second summary original ".padEnd(16 * 1024, "b"));
  const latest = "replacement summary original ".padEnd(50 * 1024, "c");
  const replacement = await summaries.put(latest);
  assert.equal(await summaries.get(first), undefined);
  assert.equal(await summaries.get(second), undefined);
  assert.equal(await summaries.get(replacement), latest);
  exact(run(["recall", replacement]), latest);
  exact(run(["recall", receipt]), original);
  assert.equal(await new RawStore({ directory: ghDirectory }).get(id), original);
  const record = JSON.parse(await readFile(join(ghDirectory, id + ".json"), "utf8"));
  assert.equal(record.expiresAt - record.createdAt, 7 * 24 * 60 * 60 * 1000);
  if (process.platform !== "win32") {
    assert.equal((await stat(ghDirectory)).mode & 0o777, 0o700);
    assert.equal((await stat(join(ghDirectory, id + ".json"))).mode & 0o777, 0o600);
  }
  assert.equal((run(["recall", id])).status, 2, "a legacy ID does not silently search the gh namespace");
});

test("namespaced recall preserves explicit directory and line-range behavior", async t => {
  const { home, run } = await sandbox(t);
  const directory = join(home, "custom recovery");
  const store = new RawStore({ directory });
  const text = "\ufeffalpha café\r\nsecond\t😀\r\nthird \x1b[31mred\x1b[0m\nlast";
  const id = await store.put(text);
  exact(run(["recall", `gh-actions:${id}`, "--directory", directory]), text);
  exact(run(["recall", `gh-actions:${id}`, "--lines", "2-3", "--directory", directory]), "second\t😀\r\nthird \x1b[31mred\x1b[0m");
  exact(run(["recall", id, "--directory", directory]), text);
  assert.equal(run(["recall", `gh-actions:${id}`]).status, 2, "custom directory is not implicit");
});

test("expired namespaced receipts are unavailable without emitting original bytes", async t => {
  const { env, run, ghDirectory } = await sandbox(t);
  const { receipt, id } = publish(env);
  const file = join(ghDirectory, id + ".json");
  const record = JSON.parse(await readFile(file, "utf8"));
  record.createdAt = Date.now() - 2;
  record.expiresAt = record.createdAt + 1;
  await writeFile(file, JSON.stringify(record));
  const result = run(["recall", receipt]);
  assert.equal(result.status, 2);
  assert.equal(result.stdout.length, 0);
  assert.equal(result.stderr.toString(), "unavailable\n");
});

test("malformed receipt namespaces are rejected before creating recovery directories", async t => {
  const { home, run } = await sandbox(t);
  const id = "a".repeat(32);
  for (const receipt of [`gh-actions:${id.slice(1)}`, `gh-actions:${id}a`, `gh-actions:${id.toUpperCase()}`,
    `GH-actions:${id}`, `xgh-actions:${id}`, `gh-actions::${id}`, "gh-actions:", `gh-actions:../${id}`]) {
    const result = run(["recall", receipt]);
    assert.equal(result.status, 1, receipt);
    assert.equal(result.stdout.length, 0);
    assert.match(result.stderr.toString(), /Invalid raw identifier/u);
  }
  assert.deepEqual(await readdir(home), []);
});
