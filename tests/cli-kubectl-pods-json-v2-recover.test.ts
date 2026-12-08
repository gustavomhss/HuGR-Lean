import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { prototypeKubectlPodsJsonV2 } from "../src/profiles/kubectl-pods-json-v2.js";
import { kubectlPodsJsonRecoveryLimit } from "../src/profiles/kubectl-pods-json-v2.js";

const root = fileURLToPath(new URL("../", import.meta.url));
const cli = fileURLToPath(new URL("../src/cli/index.ts", import.meta.url));
const recover = ["recover", "kubectl-pods-json-v2"];

function original(): string {
  const containers = ["app", "metrics"].map(name => ({ name, image: `registry.example.test/${name}:v2`,
    imagePullPolicy: "IfNotPresent", env: [{ name: "GREETING", value: "café 漢字 🔥" },
      { name: "CONFIG", value: "first\nsecond\tlast" }], ports: [{ containerPort: 8080, protocol: "TCP" }],
    resources: { requests: { cpu: "50m", memory: "64Mi" }, limits: { cpu: "200m", memory: "256Mi" } },
    readinessProbe: { httpGet: { path: "/ready", port: 8080 }, initialDelaySeconds: 1, periodSeconds: 2 },
    terminationMessagePath: "/dev/termination-log", terminationMessagePolicy: "File" }));
  const items = Array.from({ length: 12 }, (_, index) => ({ apiVersion: "v1", kind: "Pod",
    metadata: { name: `checkout-example-${index}`, namespace: "checkout", uid: `pod-uid-${index}`,
      labels: { app: "checkout", "pod-template-hash": "example" },
      ownerReferences: [{ apiVersion: "apps/v1", kind: "ReplicaSet", name: "checkout-example",
        uid: "replica-set-uid", controller: true, blockOwnerDeletion: true }] },
    spec: { containers, nodeName: "worker-one", restartPolicy: "Always", serviceAccountName: "default",
      dnsPolicy: "ClusterFirst", schedulerName: "default-scheduler", terminationGracePeriodSeconds: 30,
      initContainers: [{ name: "bootstrap", image: "registry.example.test/init:v1", command: ["/bin/true"] }] },
    status: { phase: "Running", conditions: [{ type: "Ready", status: index < 2 ? "False" : "True" }],
      containerStatuses: containers.map(({ name, image }) => ({ name, image, imageID: `sha256:${name}-digest`,
        ready: index >= 2, restartCount: 0, started: index !== 0,
        state: index === 0 && name === "app" ? { waiting: { reason: "ErrImagePull", message: "pull failed" } }
          : { running: { startedAt: "2026-12-06T12:00:00Z" } }, lastState: {} })),
      initContainerStatuses: [{ name: "bootstrap", ready: true, restartCount: 0,
        state: { terminated: { reason: "Completed", exitCode: 0 } }, lastState: {} }] } }));
  return JSON.stringify({ apiVersion: "v1", kind: "List", metadata: { resourceVersion: "" }, items }, null, 4) + "\n";
}

async function sandbox(t: TestContext) {
  const directory = await mkdtemp(join(tmpdir(), "hugr-lean-json-v2-recovery-"));
  const children: ReturnType<typeof spawn>[] = [];
  t.after(async () => {
    for (const child of children) if (child.exitCode === null && child.signalCode === null) child.kill();
    await rm(directory, { recursive: true, force: true });
  });
  function start(args = recover) {
    // Resolve tsx from the checkout; the process cwd contains no original capture or raw record.
    const child = spawn(process.execPath, ["--import", pathToFileURL(join(root, "node_modules/tsx/dist/loader.mjs")).href, cli, ...args], {
      cwd: directory, env: { ...process.env, HOME: directory, USERPROFILE: directory, XDG_CACHE_HOME: directory },
      stdio: ["pipe", "pipe", "pipe"], timeout: 10_000,
    });
    children.push(child);
    const stdout: Buffer[] = [], stderr: Buffer[] = [];
    child.stdout.on("data", (value: Buffer) => stdout.push(value));
    child.stderr.on("data", (value: Buffer) => stderr.push(value));
    child.stdin.on("error", (error: NodeJS.ErrnoException) => {
      if (error.code !== "EPIPE") stderr.push(Buffer.from(error.message));
    });
    const done = new Promise<{ code: number | null; output: Buffer; error: string }>((resolve, reject) => {
      child.once("error", reject);
      child.once("close", (code, signal) => signal ? reject(new Error(`recovery terminated by ${signal}`))
        : resolve({ code, output: Buffer.concat(stdout), error: Buffer.concat(stderr).toString("utf8") }));
    });
    return { child, done, stdout };
  }
  async function run(input: string | Buffer, args = recover) {
    const operation = start(args);
    operation.child.stdin.end(input);
    return operation.done;
  }
  return { directory, run, start };
}

test("recovery CLI receives only the complete view and restores exact UTF-8 and line endings", async t => {
  const box = await sandbox(t);
  for (const source of [original(), original().replaceAll("\n", "\r\n"), original().trimEnd()]) {
    const view = prototypeKubectlPodsJsonV2(source)?.text;
    assert.ok(view, "the controlled repeated PodList must admit a recoverable view");
    assert.match(view, /hugr-lean recover kubectl-pods-json-v2 < view\.txt/u);
    for (const document of [view, view.replaceAll("\n", "\r\n")]) {
      const result = await box.run(document);
      assert.equal(result.code, 0, result.error);
      assert.equal(result.error, "");
      assert.deepEqual(result.output, Buffer.from(source), "view transport must not change original JSON bytes");
    }
  }
  assert.deepEqual(await readdir(box.directory), [], "recovery must not create or consult a captured-output file");
});

test("recovery CLI waits for EOF before releasing any original bytes", async t => {
  const box = await sandbox(t), source = original(), view = prototypeKubectlPodsJsonV2(source)?.text;
  assert.ok(view);
  const { child, done, stdout } = box.start();
  child.stdin.write(view);
  await new Promise(resolve => setTimeout(resolve, 150));
  assert.equal(child.exitCode, null);
  assert.equal(Buffer.concat(stdout).length, 0, "an unclosed input is not a verified complete document");
  child.stdin.end();
  const result = await done;
  assert.equal(result.code, 0, result.error);
  assert.deepEqual(result.output, Buffer.from(source));
});

test("invalid, truncated, oversized and malformed UTF-8 documents emit no partial original", async t => {
  const box = await sandbox(t), view = prototypeKubectlPodsJsonV2(original())?.text;
  assert.ok(view);
  const cases = ["", "unsupported", "unverified index\n" + view, view.slice(0, Math.floor(view.length / 2)), view + "altered\n", view.replace("\n", "\r\n"),
    Buffer.concat([Buffer.from(view), Buffer.from([0xc3, 0x28])]), Buffer.alloc(kubectlPodsJsonRecoveryLimit + 1, 0x20)];
  for (const input of cases) {
    const result = await box.run(input);
    assert.equal(result.code, 1);
    assert.equal(result.output.length, 0);
    assert.ok(result.error.length > 0);
  }
});

test("recovery CLI rejects unsupported selectors and file arguments", async t => {
  const box = await sandbox(t);
  for (const args of [[...recover, "view.txt"], [...recover, "--directory", "raw"]]) {
    const result = await box.run("", args);
    assert.equal(result.code, 1);
    assert.equal(result.output.length, 0);
    assert.match(result.error, /Usage: hugr-lean recover kubectl-pods-json-v2 < view\.txt/u);
  }
});
