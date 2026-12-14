import assert from "node:assert/strict";
import { spawnSync, type SpawnSyncOptionsWithStringEncoding } from "node:child_process";
import { closeSync, mkdtempSync, openSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

const command = "kubectl get deployments -n demo --chunk-size=0 -o json";
const env = { PATH: process.env.PATH, HOME: process.env.HOME };
const code = `
import { admittedShellCommand } from "./src/cli/runner.ts";
const [command,shell,mode] = process.argv.slice(1);
const selected = admittedShellCommand([mode || "-c",command], undefined, shell || undefined);
process.stdout.write(JSON.stringify(selected ?? null));
`;
function observe(source = command, shell = "/bin/bash", mode = "-c", extra: Partial<SpawnSyncOptionsWithStringEncoding> = {}) {
  const result = spawnSync(process.execPath, ["--import", "tsx", "--input-type=module", "-e", code, source, shell, mode], {
    cwd: new URL("..", import.meta.url), env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 15000, ...extra,
  });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.signal, null);
  assert.equal(result.stderr, "");
  return result.stdout ? JSON.parse(result.stdout) : null;
}

test("shared capture guard requires explicit Bash selection and preserves GH admission", { skip: process.platform !== "linux" }, () => {
  assert.equal(observe(), command);
  const gh = "gh run view 123 --log";
  const replicasets = command.replace("deployments", "replicasets");
  const nodes = "kubectl get nodes --chunk-size=0 -o json";
  const vitest = "vitest run --reporter=json --config vitest.config.mjs";
  const playwright = "playwright test --reporter=json --config playwright.config.cjs";
  const jest = "jest --runInBand --json --silent --config jest.config.cjs";
  const terraform = "terraform plan -input=false -refresh=false -lock=false -json -out=change.plan";
  assert.equal(observe(gh), gh);
  assert.equal(observe(replicasets), replicasets);
  assert.equal(observe(nodes), nodes);
  for (const source of [vitest, playwright, jest, terraform, terraform.replace("terraform", "tofu")])
    assert.equal(observe(source), source);
  for (const source of [command, replicasets, nodes, gh, vitest, terraform, jest]) {
    assert.equal(observe(source, ""), null);
    assert.equal(observe(source, "/bin/sh"), null);
    assert.equal(observe(source, "/bin/bash", "-lc"), null);
    assert.equal(observe(source + " | cat"), null);
    assert.equal(observe(source + " 2>&1"), null);
    assert.equal(observe(source, "/bin/bash", "-c", { stdio: ["pipe", "pipe", "pipe"], input: "" }), null);
    for (const key of ["BASH_ENV", "BASH_FUNC_kubectl%%", "SSH_CLIENT", "SSH2_CLIENT", "ENV", "SHELLOPTS", "BASHOPTS", "POSIXLY_CORRECT", "REMOTEHOST"]) {
      assert.equal(observe(source, "/bin/bash", "-c", { env: { ...env, [key]: "" } }), null, key);
    }
  }
  for (const source of ["echo hello", "gh run view --log", command.replace("deployments", "services")]) assert.equal(observe(source), null);
});

test("shared capture guard refuses a regular output file", { skip: process.platform !== "linux" }, t => {
  const work = mkdtempSync(join(tmpdir(), "lean-capture-guard-"));
  t.after(() => rmSync(work, { recursive: true, force: true }));
  const fd = openSync(join(work, "output"), "w+");
  try {
    assert.equal(observe(command, "/bin/bash", "-c", { stdio: ["ignore", fd, "pipe"] }), null);
  } finally { closeSync(fd); }
  assert.equal(readFileSync(join(work, "output"), "utf8"), "null");
});
