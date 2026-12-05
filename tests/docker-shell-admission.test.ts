import assert from "node:assert/strict";
import { execFile, spawnSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const exec = promisify(execFile);
const project = fileURLToPath(new URL("../", import.meta.url));
const quote = (value: string) => "'" + value.replaceAll("'", "'\\''") + "'";
const supported = process.platform === "linux" && "execve" in process;

test("nonliteral Docker spellings decline before capture and retain the launcher's descriptors", { skip: !supported }, async t => {
  const work = await mkdtemp(join(tmpdir(), "lean-docker-admission-"));
  t.after(() => rm(work, { recursive: true, force: true }));
  const build = join(work, "build"), native = join(work, "native");
  await Promise.all([mkdir(build), mkdir(native)]);
  await writeFile(join(build, "package.json"), '{"type":"module"}\n');
  await exec(process.execPath, [join(project, "node_modules/typescript/bin/tsc"), "-p", "tsconfig.build.json", "--outDir", build], { cwd: project });
  const state = join(work, "enabled");
  await writeFile(state, "");
  const identify = "fd => { const stat = fstatSync(fd, { bigint: true }); return `${stat.dev}:${stat.ino}:${stat.mode}`; }";
  await writeFile(join(native, "docker"), `#!${process.execPath}
const { appendFileSync, fstatSync, writeSync } = require('node:fs');
appendFileSync('calls.jsonl', JSON.stringify({ argv: process.argv.slice(2), descriptors: [1, 2].map(${identify}) }) + '\\n');
writeSync(1, 'unchanged native stdout\\n');
writeSync(2, 'unchanged native stderr\\n');
`, { mode: 0o700 });
  const probe = `const { fstatSync, writeFileSync } = require('node:fs'); writeFileSync('descriptors.json', JSON.stringify([3, 4].map(${identify})));`;
  const env = { HOME: work, PATH: [native, dirname(process.execPath), "/usr/bin", "/bin"].join(":"), LC_ALL: "C" };
  const commandPrefix = quote(process.execPath) + " -e " + quote(probe) + " 3>&1 4>&2\nexec " + quote(process.execPath) + " " +
    quote(join(build, "cli/global-run.js")) + " " + quote(state) + " bash /bin/bash -c ";
  const cases: [string, string[]][] = [
    ["docker 'ps'", ["ps"]], ["docker  ps", ["ps"]], ["docker\tps", ["ps"]],
    [" docker ps", ["ps"]], ["docker ps ", ["ps"]], ["docker ps '-a'", ["ps", "-a"]],
    ["docker 'ps' --all", ["ps", "--all"]],
  ];
  for (const [index, [command, argv]] of cases.entries()) {
    const result = spawnSync("/bin/bash", ["-c", commandPrefix + quote(command)], { env, cwd: work, encoding: "utf8", timeout: 15_000 });
    assert.ifError(result.error);
    assert.equal(result.status, 0, command);
    assert.equal(result.stdout, "unchanged native stdout\n");
    assert.equal(result.stderr, "unchanged native stderr\n");
    const calls = (await readFile(join(work, "calls.jsonl"), "utf8")).trim().split("\n").map(line => JSON.parse(line));
    assert.equal(calls.length, index + 1, "each invocation executes once");
    assert.deepEqual(calls[index].argv, argv);
    assert.deepEqual(calls[index].descriptors, JSON.parse(await readFile(join(work, "descriptors.json"), "utf8")), command);
  }
});
