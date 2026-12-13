import assert from "node:assert/strict";
import test from "node:test";
import { createDockerReplicaSummary } from "../src/profiles/docker-replica-summary.js";
import { dockerReplicaShellReport } from "../src/cli/docker-replica-summary.js";
import { RawStore } from "../src/raw/index.js";
import type { Observation } from "../src/types.js";
const oracle = await import(new URL("../scripts/docker-replica-oracle.mjs", import.meta.url).href);
const headings = ["CONTAINER ID", "IMAGE", "COMMAND", "CREATED", "STATUS", "PORTS", "NAMES"];
const replicas = (n = 32) => Array.from({ length: n }, (_, i) => [i.toString(16).padStart(12, "0"), "busybox:1.37.0", '"sleep 600"', "2 hours ago", "Created", "", "worker-" + String(i).padStart(3, "0")]);
function table(rows: string[][]) {
  const all = [headings, ...rows], widths = headings.map((_, c) => Math.max(10, ...all.map(r => r[c]!.length + 3)));
  return all.map(r => r.map((v, c) => c === 6 ? v : v.padEnd(widths[c]!)).join("")).join("\n") + "\n";
}
const observe = (output: string, patch: Partial<Observation> = {}): Observation => ({ source: "shell", command: "docker ps -a", output,
  completeness: "complete", presentation: "unknown", termination: { kind: "exited", code: 0 }, ...patch });
test("Docker groups only exact contiguous replicas and keeps exceptions byte-exact", () => {
  const rows = replicas(); rows[12]![4] = "Exited (7) 2 hours ago"; rows[13]![4] = "Up 2 hours (unhealthy)";
  rows[14]![5] = "127.0.0.1:8080->80/tcp"; rows[15]![2] = '"sleep 601"'; rows[16]![1] = "<no image>";
  const raw = table(rows), view = createDockerReplicaSummary(observe(raw)); assert.ok(view);
  assert.deepEqual(oracle.verifyReplicaSummary(raw, view), { rows: 32, groups: 2, groupedRows: 27, literalRows: 5 });
  assert.ok(view.includes("Exited (7) 2 hours ago")); assert.ok(view.includes("Up 2 hours (unhealthy)"));
});
test("Docker never fills gaps, changes name width, combines differing fields or admits nonroutine rows", () => {
  const rows = replicas(12); rows[3]![6] = "worker-0099"; rows[6]![3] = "3 hours ago"; rows[8]![4] = "Up 2 hours (Paused)";
  const raw = table(rows), view = createDockerReplicaSummary(observe(raw)); assert.ok(view);
  assert.deepEqual(oracle.verifyReplicaSummary(raw, view), { rows: 12, groups: 2, groupedRows: 6, literalRows: 6 });
  const unequal = replicas(4); unequal[1]![2] = '"sleep 601"';
  assert.equal(createDockerReplicaSummary(observe(table(unequal))), undefined);
  const gaps = replicas(4); gaps[2]![6] = "worker-010"; gaps[3]![6] = "worker-011";
  assert.equal(createDockerReplicaSummary(observe(table(gaps))), undefined);
  const spaced = replicas(4); for (let i = 0; i < spaced.length; i++) spaced[i]![6] = "worker-" + String(i * 2).padStart(3, "0");
  assert.equal(createDockerReplicaSummary(observe(table(spaced))), undefined);
  const reverse = table(replicas().reverse()), reverseView = createDockerReplicaSummary(observe(reverse)); assert.ok(reverseView);
  assert.equal(oracle.verifyReplicaSummary(reverse, reverseView).groupedRows, 32);
});
test("Docker replica view refuses unknown commands, aliases, duplicates, invalid output and nonzero exits", () => {
  const raw = table(replicas());
  for (const input of [observe(raw.slice(0, -1)), observe(raw + "daemon warning\n"), observe(raw.replace("worker-000", "worker-001")),
    observe(raw.replace("worker-000", "worker-000,alias")), observe(raw, { command: "docker ps -q" }),
    observe(raw, { command: "docker  ps -a" }), observe(raw, { termination: { kind: "exited", code: 1 } }),
    observe(raw, { completeness: "truncated" }), observe(raw, { presentation: "terminal-rendered" })])
    assert.equal(createDockerReplicaSummary(input), undefined);
});
test("Docker explicit summary requires material reduction and verified original storage", async t => {
  const report = dockerReplicaShellReport("docker ps -a")!;
  const raw = table(replicas()), calls: string[] = [];
  const mock = t.mock.method(RawStore.prototype, "putVerified", async (source: string) => { calls.push(source); return "a".repeat(32); });
  const view = await report.reduce(raw); assert.ok(view); assert.deepEqual(calls, [raw]);
  assert.ok(Buffer.byteLength(view) * 10 <= Buffer.byteLength(raw) * 3);
  assert.equal(oracle.verifyReplicaSummary(raw, view.slice(0, view.lastIndexOf("# original "))).groupedRows, 32);
  assert.equal(await report.reduce(table(replicas(3))), undefined); assert.equal(calls.length, 1);
  mock.mock.mockImplementation(async () => { throw new Error("unavailable"); });
  assert.equal(await report.reduce(raw), undefined);
  assert.equal(dockerReplicaShellReport("docker ps --format json"), undefined);
});
