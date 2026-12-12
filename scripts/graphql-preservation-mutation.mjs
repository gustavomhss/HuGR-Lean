// The canonical-body guard must be essential to the public admission tests.
// Mutate a temporary source copy; never edit the working candidate or its package.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cp, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const out = resolve(process.argv[2] ?? "graphql-mutation-evidence");
await mkdir(out, { recursive: true });
const temporary = await mkdtemp(join(tmpdir(), "lean-graphql-mutation-"));
try {
  for (const name of ["src", "fixtures/graphql"]) await cp(join(root, name), join(temporary, name), { recursive: true });
  await cp(join(root, "package.json"), join(temporary, "package.json"));
  await mkdir(join(temporary, "tests"));
  await cp(join(root, "tests/graphql-cli.test.ts"), join(temporary, "tests/graphql-cli.test.ts"));
  await symlink(join(root, "node_modules"), join(temporary, "node_modules"), "dir");
  const target = join(temporary, "src/cli/graphql.ts"), original = await readFile(target, "utf8");
  const guard = "    if (JSON.stringify({ query: value.query }) !== body) return;";
  assert.equal(original.split(guard).length, 2, "the intended preservation guard must exist exactly once");
  await writeFile(target, original.replace(guard, "    // Mutation: canonical JSON comparison removed."));
  const result = spawnSync(process.execPath, ["--import", "tsx", "--test", "--test-reporter=tap", "tests/graphql-cli.test.ts"],
    { cwd: temporary, encoding: "utf8", timeout: 30000, maxBuffer: 4 * 1024 * 1024 });
  assert.ifError(result.error);
  await writeFile(join(out, "canonical-body-mutant.tap"), result.stdout + result.stderr);
  assert.equal(result.status, 1, "removing canonical equality must fail the admission test");
  assert.match(result.stdout, /not ok \d+ - GraphQL admission reads only the exact frozen query/);
  assert.match(result.stdout, /noncanonical request body/);
  assert.doesNotMatch(result.stdout + result.stderr, /ERR_MODULE_NOT_FOUND|SyntaxError|Cannot find module/);
  const report = { schema: "hugr-lean/graphql-preservation-mutation/1", status: "KILLED", mutant: "remove-canonical-body-equality", workingTreeModified: false };
  await writeFile(join(out, "report.json"), JSON.stringify(report, null, 2) + "\n");
  console.log(JSON.stringify(report));
} finally { await rm(temporary, { recursive: true, force: true }); }
